"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, UserPlus } from "lucide-react";
import Modal from "./Modal";
import Avatar from "./Avatar";
import { useApp } from "./AppContext";
import { createClient } from "@/lib/supabase/client";
import { PROFILE_COLUMNS, type Profile } from "@/types";

export default function StartChatModal({ onClose }: { onClose: () => void }) {
  const { me, refresh, toast, online } = useApp();
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [uid, setUid] = useState("");
  const [found, setFound] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFound(null);
    const v = uid.trim();
    if (!/^\d{1,15}$/.test(v)) return setError("Enter a numeric UID.");
    if (Number(v) === me.uid) return setError("You can't start a chat with yourself.");
    setSearching(true);
    const { data, error: err } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("uid", Number(v)).maybeSingle();
    setSearching(false);
    if (err) return setError("Search failed. Please try again.");
    if (!data) return setError("No user found with that UID.");
    setFound(data as Profile);
  }

  async function start() {
    if (!found) return;
    setBusy(true);
    const { data, error: err } = await supabase.rpc("start_direct_conversation", { other_uid: found.uid });
    if (err || !data) {
      setBusy(false);
      return toast("error", "Could not start the conversation.");
    }
    await refresh();
    router.push(`/chat/${data}`);
    onClose();
  }

  async function addContact() {
    if (!found) return;
    const { error: err } = await supabase.from("contacts").insert({ contact_id: found.id });
    if (err?.code === "23505") return toast("info", "Already in your contacts.");
    if (err) return toast("error", "Could not add contact.");
    toast("success", `${found.display_name} added to contacts.`);
  }

  return (
    <Modal title="Start a chat" onClose={onClose}>
      <form onSubmit={search} className="flex gap-2">
        <input
          autoFocus
          inputMode="numeric"
          className="input"
          placeholder="Enter a UID, e.g. 76587421"
          value={uid}
          onChange={(e) => setUid(e.target.value)}
          aria-label="UID"
        />
        <button className="btn-primary shrink-0" disabled={searching} aria-label="Search">
          {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {found && (
        <div className="mt-4 animate-slide rounded-xl border border-neutral-200 p-4">
          <div className="flex items-center gap-3">
            <Avatar profile={found} size={52} online={online.has(found.id)} />
            <div className="min-w-0">
              <p className="truncate font-medium">{found.display_name}</p>
              <p className="truncate text-sm text-neutral-500">@{found.username}</p>
              <p className="text-xs text-neutral-400">UID {found.uid}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button className="btn-primary flex-1" onClick={start} disabled={busy}>
              {busy && <Loader2 size={16} className="animate-spin" />} Start conversation
            </button>
            <button className="btn-secondary" onClick={addContact} aria-label="Add to contacts" title="Add to contacts">
              <UserPlus size={16} />
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
