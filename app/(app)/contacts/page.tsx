"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, MessageCircle, Search, Trash2, UserPlus, Users } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useChatData } from "@/components/ChatDataProvider";
import { Avatar } from "@/components/Avatar";
import { useProfile } from "@/hooks/useFirestore";
import { AppError, addContact, findUserByNumericUid, friendlyError, getOrCreateConversation, removeContact } from "@/lib/services";
import { NUMERIC_UID_RE } from "@/lib/utils";
import type { Contact, UserProfile } from "@/types";

function Row({ contact, me }: { contact: Contact; me: string }) {
  const router = useRouter();
  const { profile } = useProfile(contact.id);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function open() {
    if (!profile) return;
    setBusy(true);
    try {
      router.push(`/chat/${await getOrCreateConversation(me, profile.id)}`);
    } catch (e) {
      setErr(friendlyError(e));
      setBusy(false);
    }
  }

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <Avatar profile={profile} size={48} showStatus />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{profile?.displayName ?? "…"}</p>
          <p className="truncate text-sm text-neutral-600">@{profile?.username} <span className="text-neutral-400">· UID {contact.uid}</span></p>
        </div>
        {confirm ? (
          <div className="flex items-center gap-1.5">
            <button className="btn-ghost !px-3 !py-2" onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn-dark !px-3 !py-2" onClick={() => removeContact(me, contact.id).catch((e) => setErr(friendlyError(e)))}>Remove</button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <button onClick={open} disabled={busy || !profile} className="btn-primary !px-3 !py-2">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
              <span className="hidden sm:inline">Message</span>
            </button>
            <button onClick={() => setConfirm(true)} aria-label={`Remove ${profile?.displayName ?? "contact"}`} className="rounded-xl p-2.5 text-neutral-500 hover:bg-neutral-100 hover:text-red-600">
              <Trash2 size={18} />
            </button>
          </div>
        )}
      </div>
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
    </li>
  );
}

export default function ContactsPage() {
  const { user, profile: me } = useAuth();
  const { contacts, contactsLoading } = useChatData();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<UserProfile | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFound(null);
    if (!NUMERIC_UID_RE.test(value)) return setError("Enter a valid UID: 5 or 6 digits.");
    if (value === me?.uid) return setError("You can't add yourself as a contact.");
    setBusy(true);
    try {
      const p = await findUserByNumericUid(value);
      if (!p) setError(`No user has the UID ${value}.`);
      else if (contacts.some((c) => c.id === p.id)) setError("This person is already in your contacts.");
      else setFound(p);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (!found || !user) return;
    try {
      await addContact(user.uid, found);
      setFound(null);
      setValue("");
    } catch (err) {
      setError(err instanceof AppError ? err.message : friendlyError(err));
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <h1 className="text-2xl font-bold tracking-tight">Contacts</h1>
        <p className="mt-1 text-neutral-600">People you&apos;ve saved. Add someone with their UID.</p>

        <form onSubmit={search} className="mt-6 flex gap-2">
          <input value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="Enter a UID" aria-label="UID" className="input" />
          <button className="btn-dark shrink-0" disabled={busy || value.length < 5}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}Find
          </button>
        </form>
        {error && <div className="alert-error mt-3" role="alert"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div>}
        {found && (
          <div className="animate-rise mt-3 flex items-center gap-3 rounded-2xl border border-neutral-200 p-3">
            <Avatar profile={found} size={48} showStatus />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{found.displayName}</p>
              <p className="truncate text-sm text-neutral-600">@{found.username} · UID {found.uid}</p>
            </div>
            <button onClick={add} className="btn-primary !px-3 !py-2"><UserPlus size={16} />Add</button>
          </div>
        )}

        <div className="mt-8">
          {contactsLoading ? (
            <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>
          ) : contacts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500"><Users size={22} /></div>
              <p className="font-semibold">No contacts yet</p>
              <p className="mt-1 text-sm text-neutral-600">Search a UID above to save your first contact.</p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-200">
              {contacts.map((c) => <Row key={c.id} contact={c} me={user!.uid} />)}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
