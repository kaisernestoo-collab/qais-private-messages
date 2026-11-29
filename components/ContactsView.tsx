"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageSquare, Trash2, UserPlus, Users } from "lucide-react";
import Avatar from "./Avatar";
import Modal from "./Modal";
import { useApp } from "./AppContext";
import { createClient } from "@/lib/supabase/client";
import { PROFILE_COLUMNS, type Profile } from "@/types";

type Row = { id: string; contact: Profile };

export default function ContactsView() {
  const { me, online, refresh, toast } = useApp();
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [uid, setUid] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Profile | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("contacts")
      .select(`id, contact:profiles!contacts_contact_id_fkey(${PROFILE_COLUMNS})`)
      .order("created_at", { ascending: false });
    setRows((data ?? []) as unknown as Row[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const v = uid.trim();
    if (!/^\d{1,15}$/.test(v)) return setError("Enter a numeric UID.");
    if (Number(v) === me.uid) return setError("You can't add yourself.");
    setAdding(true);
    const { data: p } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("uid", Number(v)).maybeSingle();
    if (!p) {
      setAdding(false);
      return setError("No user found with that UID.");
    }
    const { error: err } = await supabase.from("contacts").insert({ contact_id: p.id });
    setAdding(false);
    if (err?.code === "23505") return setError("This person is already in your contacts.");
    if (err) return setError("Could not add contact.");
    setUid("");
    toast("success", `${p.display_name} added to contacts.`);
    load();
  }

  async function remove(r: Row) {
    const { error: err } = await supabase.from("contacts").delete().eq("id", r.id);
    if (err) return toast("error", "Could not remove contact.");
    setRows((p) => p.filter((x) => x.id !== r.id));
    setSelected(null);
    toast("success", "Contact removed.");
  }

  async function message(p: Profile) {
    const { data, error: err } = await supabase.rpc("start_direct_conversation", { other_uid: p.uid });
    if (err || !data) return toast("error", "Could not open the conversation.");
    await refresh();
    router.push(`/chat/${data}`);
  }

  const selectedRow = rows.find((r) => r.contact.id === selected?.id);

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-4 md:p-8">
      <h1 className="mb-1 text-xl font-semibold">Contacts</h1>
      <p className="mb-5 text-sm text-neutral-500">Save people by UID so you can message them in one tap.</p>
      <form onSubmit={add} className="flex gap-2">
        <input className="input" inputMode="numeric" placeholder="Add contact by UID" value={uid} onChange={(e) => setUid(e.target.value)} aria-label="UID" />
        <button className="btn-primary shrink-0" disabled={adding}>
          {adding ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />} Add
        </button>
      </form>
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mt-6 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
        {loading ? (
          <div className="flex justify-center p-8 text-neutral-400"><Loader2 className="animate-spin" /></div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">
            <Users className="mx-auto mb-3 text-neutral-300" size={32} />
            No contacts yet. Add someone using their UID.
          </div>
        ) : (
          rows.map((r) => (
            <div key={r.id} className="flex items-center gap-3 p-3">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setSelected(r.contact)}>
                <Avatar profile={r.contact} size={42} online={online.has(r.contact.id)} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.contact.display_name}</p>
                  <p className="truncate text-xs text-neutral-500">@{r.contact.username} · UID {r.contact.uid}</p>
                </div>
              </button>
              <button className="btn-secondary !px-3 !py-2" onClick={() => message(r.contact)} aria-label="Message">
                <MessageSquare size={16} />
              </button>
              <button className="btn-danger !px-3 !py-2" onClick={() => remove(r)} aria-label="Remove contact">
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>

      {selected && (
        <Modal title="Contact" onClose={() => setSelected(null)}>
          <div className="flex flex-col items-center text-center">
            <Avatar profile={selected} size={72} online={online.has(selected.id)} />
            <p className="mt-3 font-semibold">{selected.display_name}</p>
            <p className="text-sm text-neutral-500">@{selected.username}</p>
            <p className="mt-1 text-xs text-neutral-400">UID {selected.uid}</p>
            <p className="mt-4 whitespace-pre-wrap text-sm text-neutral-700">{selected.bio || "No bio yet."}</p>
            <p className="mt-3 text-xs text-neutral-400">Joined {new Date(selected.created_at).toLocaleDateString()}</p>
            <div className="mt-5 flex w-full gap-2">
              <button className="btn-primary flex-1" onClick={() => message(selected)}><MessageSquare size={16} /> Message</button>
              {selectedRow && <button className="btn-danger" onClick={() => remove(selectedRow)}><Trash2 size={16} /></button>}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
