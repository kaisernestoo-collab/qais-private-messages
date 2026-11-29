-- =====================================================================
-- ERNESTO CHAT — schema.sql (Supabase PostgreSQL)
-- Jalankan seluruh isi file ini di Supabase → SQL Editor → Run.
-- Aman dijalankan berulang kali (idempoten): tidak menghapus data.
-- Isi: tabel, UID unik, constraint, index, trigger, RPC, RLS,
--      publikasi realtime, bucket storage "avatars" + policy-nya.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. UID generator (8 digit, dicek tabrakan; unique constraint = jaring pengaman)
-- ---------------------------------------------------------------------
create or replace function public.generate_uid() returns bigint
language plpgsql as $$
declare candidate bigint; tries int := 0;
begin
  loop
    candidate := floor(random() * 90000000 + 10000000)::bigint;
    exit when not exists (select 1 from public.profiles where uid = candidate);
    tries := tries + 1;
    if tries > 50 then raise exception 'Could not generate a unique UID'; end if;
  end loop;
  return candidate;
end $$;

-- ---------------------------------------------------------------------
-- 2. Tabel
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  uid bigint not null unique default public.generate_uid(),
  username text not null,
  display_name text not null,
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_uid_range check (uid between 10000000 and 99999999),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  constraint profiles_display_name_len check (char_length(display_name) between 1 and 50),
  constraint profiles_bio_len check (char_length(bio) <= 200)
);
create unique index if not exists profiles_username_lower_key on public.profiles (lower(username));

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  contact_id uuid not null,
  created_at timestamptz not null default now(),
  constraint contacts_contact_id_fkey foreign key (contact_id) references public.profiles(id) on delete cascade,
  constraint contacts_unique unique (owner_id, contact_id),
  constraint contacts_not_self check (owner_id <> contact_id)
);
create index if not exists contacts_owner_idx on public.contacts (owner_id);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  direct_key text unique,  -- "<uuid kecil>:<uuid besar>" → mencegah percakapan privat ganda
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  last_message_preview text,
  last_message_sender uuid
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  constraint messages_content_len check (char_length(btrim(content)) between 1 and 4000)
);
create index if not exists messages_conv_created_idx on public.messages (conversation_id, created_at desc);

-- ---------------------------------------------------------------------
-- 3. Trigger & fungsi pendukung
-- ---------------------------------------------------------------------
-- UID & id profil tidak boleh berubah; updated_at otomatis.
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if new.uid <> old.uid or new.id <> old.id then
    raise exception 'uid and id are immutable';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_guard_trg on public.profiles;
create trigger profiles_guard_trg before update on public.profiles
  for each row execute function public.profiles_guard();

-- Buat profil otomatis saat user mendaftar (data dari raw_user_meta_data).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  explicit_name text; base text; uname text; dname text; avatar text; attempts int := 0;
begin
  explicit_name := nullif(trim(new.raw_user_meta_data->>'username'), '');
  if explicit_name is not null then
    uname := explicit_name;                       -- pendaftaran manual: username dari form
    if exists (select 1 from public.profiles where lower(username) = lower(uname)) then
      raise exception 'USERNAME_TAKEN';
    end if;
  else
    -- Google / OAuth: buat username otomatis dari email (bisa diubah nanti di Profile)
    base := left(regexp_replace(lower(split_part(coalesce(new.email, ''), '@', 1)), '[^a-z0-9_]', '', 'g'), 14);
    if char_length(base) < 3 then base := 'user' || substr(replace(new.id::text, '-', ''), 1, 6); end if;
    uname := base;
    while exists (select 1 from public.profiles where lower(username) = lower(uname)) loop
      uname := base || '_' || substr(md5(random()::text), 1, 5);
    end loop;
  end if;

  dname := left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
                         nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                         nullif(trim(new.raw_user_meta_data->>'name'), ''),
                         uname), 50);
  avatar := coalesce(nullif(new.raw_user_meta_data->>'avatar_url', ''), nullif(new.raw_user_meta_data->>'picture', ''));

  loop
    begin
      insert into public.profiles (id, username, display_name, avatar_url) values (new.id, uname, dname, avatar);
      exit;
    exception when unique_violation then
      attempts := attempts + 1;
      if attempts >= 5 then raise; end if;
      if explicit_name is not null then
        if exists (select 1 from public.profiles where lower(username) = lower(uname)) then
          raise exception 'USERNAME_TAKEN';
        end if;
      else
        uname := base || '_' || substr(md5(random()::text), 1, 5);
      end if;
    end;
  end loop;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Perbarui ringkasan percakapan saat ada pesan baru.
create or replace function public.on_message_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.conversations
     set last_message_at = new.created_at,
         last_message_preview = left(new.content, 120),
         last_message_sender = new.sender_id
   where id = new.conversation_id;
  return new;
end $$;
drop trigger if exists messages_after_insert on public.messages;
create trigger messages_after_insert after insert on public.messages
  for each row execute function public.on_message_insert();

-- Helper keanggotaan (security definer → tanpa rekursi RLS).
create or replace function public.is_conversation_member(conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members
                  where conversation_id = conv and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- 4. RPC
-- ---------------------------------------------------------------------
create or replace function public.username_available(name text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(name));
$$;

create or replace function public.start_direct_conversation(other_uid bigint) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); other_id uuid; dkey text; conv uuid;
begin
  if me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select id into other_id from public.profiles where uid = other_uid;
  if other_id is null then raise exception 'USER_NOT_FOUND'; end if;
  if other_id = me then raise exception 'CANNOT_CHAT_SELF'; end if;
  dkey := least(me::text, other_id::text) || ':' || greatest(me::text, other_id::text);
  insert into public.conversations (direct_key) values (dkey)
    on conflict (direct_key) do nothing returning id into conv;
  if conv is null then select id into conv from public.conversations where direct_key = dkey; end if;
  insert into public.conversation_members (conversation_id, user_id)
    values (conv, me), (conv, other_id) on conflict do nothing;
  return conv;
end $$;

create or replace function public.unread_counts() returns table (conversation_id uuid, unread bigint)
language sql stable set search_path = public as $$
  select m.conversation_id, count(*)::bigint
    from public.messages m
    join public.conversation_members cm
      on cm.conversation_id = m.conversation_id and cm.user_id = auth.uid()
   where m.sender_id <> auth.uid() and m.created_at > cm.last_read_at
   group by m.conversation_id;
$$;

create or replace function public.mark_conversation_read(conv uuid) returns void
language sql set search_path = public as $$
  update public.conversation_members set last_read_at = now()
   where conversation_id = conv and user_id = auth.uid();
$$;

revoke execute on function public.start_direct_conversation(bigint) from public, anon;
revoke execute on function public.unread_counts() from public, anon;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.start_direct_conversation(bigint) to authenticated;
grant execute on function public.unread_counts() to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.username_available(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

-- Hak akses tabel seminimal mungkin (RLS tetap berlaku di atasnya).
revoke all on public.profiles, public.contacts, public.conversations,
              public.conversation_members, public.messages from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, username, bio, avatar_url) on public.profiles to authenticated;
grant select, insert, delete on public.contacts to authenticated;
grant select on public.conversations to authenticated;
grant select on public.conversation_members to authenticated;
grant update (last_read_at) on public.conversation_members to authenticated;
grant select, insert on public.messages to authenticated;  -- tanpa update/delete: riwayat permanen

-- profiles: user login boleh mencari profil (tanpa email); hanya pemilik yang boleh mengubah.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- contacts: privat milik pemilik.
drop policy if exists contacts_select on public.contacts;
create policy contacts_select on public.contacts for select to authenticated using (owner_id = auth.uid());
drop policy if exists contacts_insert on public.contacts;
create policy contacts_insert on public.contacts for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists contacts_delete on public.contacts;
create policy contacts_delete on public.contacts for delete to authenticated using (owner_id = auth.uid());

-- conversations & members: hanya peserta (pembuatan lewat start_direct_conversation).
drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations for select to authenticated
  using (public.is_conversation_member(id));
drop policy if exists members_select on public.conversation_members;
create policy members_select on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id));
drop policy if exists members_update_own on public.conversation_members;
create policy members_update_own on public.conversation_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- messages: baca jika anggota; kirim hanya sebagai diri sendiri ke percakapan sendiri.
drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id));
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id));

-- ---------------------------------------------------------------------
-- 6. Realtime
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['messages', 'conversation_members', 'conversations'] loop
    if not exists (select 1 from pg_publication_tables
                    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 7. Storage: bucket avatars
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists avatars_select on storage.objects;
create policy avatars_select on storage.objects for select to authenticated using (bucket_id = 'avatars');
drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
