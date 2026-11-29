"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, MessageCircle, Search, UserCheck, UserPlus, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useChatData } from "@/components/ChatDataProvider";
import { Avatar } from "@/components/Avatar";
import { AppError, addContact, findUserByNumericUid, friendlyError, getOrCreateConversation } from "@/lib/services";
import { NUMERIC_UID_RE, conversationIdFor } from "@/lib/utils";
import type { UserProfile } from "@/types";

export function StartChatModal() {
  const { user, profile: me } = useAuth();
  const { startChatOpen, closeStartChat, conversations, contacts } = useChatData();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [searching, setSearching] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<UserProfile | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  useEffect(() => {
    if (!startChatOpen) return;
    setValue("");
    setFound(null);
    setError(null);
    setContactError(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeStartChat();
    window.addEventListener("keydown", onKey);
    setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.removeEventListener("keydown", onKey);
  }, [startChatOpen, closeStartChat]);

  if (!startChatOpen || !user || !me) return null;

  const existingId = found ? conversationIdFor(user.uid, found.id) : null;
  const hasConversation = existingId ? conversations.some((c) => c.id === existingId) : false;
  const inContacts = found ? contacts.some((c) => c.id === found.id) : false;

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFound(null);
    setContactError(null);
    const uid = value.trim();
    if (!NUMERIC_UID_RE.test(uid)) return setError("Enter a valid UID: 5 or 6 digits, numbers only.");
    if (uid === me!.uid) return setError("That's your own UID. Enter someone else's to start a chat.");
    setSearching(true);
    try {
      const result = await findUserByNumericUid(uid);
      if (!result) setError(`No user has the UID ${uid}. Check the number and try again.`);
      else if (result.id === user!.uid) setError("That's your own UID. Enter someone else's to start a chat.");
      else setFound(result);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSearching(false);
    }
  }

  async function start() {
    if (!found) return;
    setStarting(true);
    setError(null);
    try {
      const id = await getOrCreateConversation(user!.uid, found.id);
      closeStartChat();
      router.push(`/chat/${id}`);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setStarting(false);
    }
  }

  async function saveContact() {
    if (!found) return;
    setContactError(null);
    try {
      await addContact(user!.uid, found);
    } catch (err) {
      setContactError(err instanceof AppError ? err.message : friendlyError(err));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={closeStartChat}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="start-chat-title"
        className="animate-pop w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 id="start-chat-title" className="text-xl font-bold tracking-tight">Start a chat</h2>
            <p className="mt-1 text-sm text-neutral-600">Enter the numeric UID of the person you want to message.</p>
          </div>
          <button onClick={closeStartChat} aria-label="Close" className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={search} className="mt-5 flex gap-2">
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            placeholder="e.g. 76587"
            aria-label="UID"
            className="input text-lg font-semibold tracking-widest"
          />
          <button className="btn-dark shrink-0" disabled={searching || value.length < 5}>
            {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            Search
          </button>
        </form>

        {error && (
          <div className="alert-error mt-4" role="alert">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {found && (
          <div className="animate-rise mt-5 rounded-2xl border border-neutral-200 p-4">
            <div className="flex items-center gap-3">
              <Avatar profile={found} size={56} showStatus />
              <div className="min-w-0">
                <p className="truncate font-semibold">{found.displayName}</p>
                <p className="truncate text-sm text-neutral-600">@{found.username}</p>
                <p className="mt-0.5 text-xs font-semibold tracking-widest text-brand-600">UID {found.uid}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button onClick={start} disabled={starting} className="btn-primary flex-1">
                {starting ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
                {hasConversation ? "Open conversation" : "Start conversation"}
              </button>
              <button onClick={saveContact} disabled={inContacts} className="btn-outline">
                {inContacts ? <UserCheck size={16} /> : <UserPlus size={16} />}
                {inContacts ? "In contacts" : "Add contact"}
              </button>
            </div>
            {contactError && <p className="mt-2 text-sm text-red-700">{contactError}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
