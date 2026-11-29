"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Check, CheckCheck, Clock, MessageSquareOff, Send, Smile } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useChatData } from "@/components/ChatDataProvider";
import { Avatar } from "@/components/Avatar";
import { EmojiPicker } from "@/components/EmojiPicker";
import { useMessages, useProfile } from "@/hooks/useFirestore";
import { useNow } from "@/hooks/useNow";
import { friendlyError, markRead, sendMessage } from "@/lib/services";
import { cn, formatClock, formatDayLabel, isOnline } from "@/lib/utils";
import type { Message } from "@/types";

export function ChatView({ id }: { id: string }) {
  const { user } = useAuth();
  const me = user!.uid;
  const { conversations, conversationsLoading } = useChatData();
  const conv = conversations.find((c) => c.id === id) ?? null;
  const otherId = conv?.participants.find((p) => p !== me) ?? null;
  const { profile: other } = useProfile(otherId);
  const { messages, loading, error } = useMessages(conv ? id : null);
  const now = useNow();

  const [text, setText] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const didInit = useRef(false);

  // Mark as read while the conversation is open and the tab is visible.
  const unread = conv?.unread?.[me] ?? 0;
  const hasConv = Boolean(conv);
  useEffect(() => {
    if (!hasConv || unread <= 0) return;
    const run = () => {
      if (document.visibilityState === "visible") markRead(id, me).catch(() => undefined);
    };
    run();
    document.addEventListener("visibilitychange", run);
    return () => document.removeEventListener("visibilitychange", run);
  }, [id, me, unread, hasConv]);

  // Auto-scroll: always on first load and for your own messages; otherwise only if already near the bottom.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || messages.length === 0) return;
    const last = messages[messages.length - 1];
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 260;
    if (!didInit.current) {
      el.scrollTop = el.scrollHeight;
      didInit.current = true;
    } else if (near || last.senderId === me) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, me]);

  function resize() {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }

  function send() {
    const t = text.trim();
    if (!t || !conv || !otherId) return;
    setText("");
    setSendError(null);
    setEmojiOpen(false);
    requestAnimationFrame(resize);
    // The message appears instantly (Firestore local write) and is confirmed by the server.
    sendMessage(id, me, otherId, t).catch((e) => {
      setText((cur) => cur || t);
      setSendError(friendlyError(e));
    });
  }

  function insertEmoji(e: string) {
    const el = areaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText(text.slice(0, start) + e + text.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + e.length, start + e.length);
    });
  }

  if (conversationsLoading) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-neutral-200 p-4">
          <div className="skeleton h-10 w-10 rounded-full" />
          <div className="skeleton h-4 w-40" />
        </div>
        <div className="flex-1 space-y-3 p-6">
          <div className="skeleton h-10 w-1/3" />
          <div className="skeleton ml-auto h-10 w-1/2" />
          <div className="skeleton h-10 w-2/5" />
        </div>
      </div>
    );
  }

  if (!conv) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500">
          <MessageSquareOff size={26} />
        </div>
        <p className="text-lg font-semibold">Conversation not found</p>
        <p className="mt-1 max-w-sm text-sm text-neutral-600">It may not exist, or you may not be a participant.</p>
        <Link href="/dashboard" className="btn-primary mt-5">Back to chats</Link>
      </div>
    );
  }

  const online = isOnline(other, now);
  const otherRead = otherId ? conv.lastRead?.[otherId]?.toMillis() ?? 0 : 0;

  // Group by day and by sender run.
  const rows: React.ReactNode[] = [];
  let lastDay = "";
  messages.forEach((m: Message, i) => {
    const d = m.createdAt?.toDate() ?? new Date();
    const dayKey = d.toDateString();
    if (dayKey !== lastDay) {
      lastDay = dayKey;
      rows.push(
        <div key={`day-${dayKey}`} className="my-4 flex justify-center">
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600">{formatDayLabel(d)}</span>
        </div>
      );
    }
    const mine = m.senderId === me;
    const nextSame = messages[i + 1]?.senderId === m.senderId;
    const read = mine && !m.pending && (m.createdAt?.toMillis() ?? 0) <= otherRead;
    rows.push(
      <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start", nextSame ? "mb-1" : "mb-3")}>
        <div
          className={cn(
            "animate-rise max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug md:max-w-[65%]",
            mine ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md bg-neutral-100 text-ink"
          )}
        >
          {m.text}
          <div className={cn("mt-1 flex items-center justify-end gap-1 text-[11px]", mine ? "text-white/75" : "text-neutral-500")}>
            {formatClock(m.createdAt)}
            {mine && (m.pending ? <Clock size={12} aria-label="Sending" /> : read ? <CheckCheck size={14} aria-label="Read" /> : <Check size={14} aria-label="Sent" />)}
          </div>
        </div>
      </div>
    );
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-neutral-200 px-3 py-3 md:px-5">
        <Link href="/dashboard" aria-label="Back to chats" className="rounded-lg p-2 text-neutral-700 hover:bg-neutral-100 md:hidden">
          <ArrowLeft size={22} />
        </Link>
        <Avatar profile={other} size={42} showStatus />
        <div className="min-w-0">
          <p className="truncate font-semibold leading-tight">{other?.displayName ?? "Loading…"}</p>
          <p className={cn("text-xs", online ? "font-medium text-emerald-600" : "text-neutral-500")}>
            {other ? (online ? "Online" : "Offline") : ""}
            {other ? <span className="text-neutral-400"> · @{other.username}</span> : null}
          </p>
        </div>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-4 md:px-6">
        {error ? (
          <div className="alert-error" role="alert"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div>
        ) : loading ? (
          <div className="space-y-3">
            <div className="skeleton h-10 w-1/3" />
            <div className="skeleton ml-auto h-10 w-1/2" />
            <div className="skeleton h-10 w-2/5" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Avatar profile={other} size={72} />
            <p className="mt-4 font-semibold">{other?.displayName}</p>
            <p className="mt-1 text-sm text-neutral-600">This is the start of your conversation. Say hello.</p>
          </div>
        ) : (
          rows
        )}
      </div>

      <div className="safe-bottom shrink-0 border-t border-neutral-200 bg-white px-3 pt-3 md:px-5">
        {sendError && (
          <div className="alert-error mb-2" role="alert"><AlertCircle size={18} className="mt-0.5 shrink-0" />Message not sent. {sendError}</div>
        )}
        <div className="relative flex items-end gap-2 pb-3">
          {emojiOpen && <EmojiPicker onPick={insertEmoji} />}
          <button
            type="button"
            onClick={() => setEmojiOpen((v) => !v)}
            aria-label="Insert emoji"
            aria-expanded={emojiOpen}
            className="mb-0.5 rounded-xl p-2.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-ink"
          >
            <Smile size={22} />
          </button>
          <textarea
            ref={areaRef}
            value={text}
            rows={1}
            maxLength={2000}
            placeholder="Write a message"
            aria-label="Message"
            onChange={(e) => {
              setText(e.target.value);
              resize();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            className="input max-h-36 flex-1 resize-none !rounded-2xl !py-3"
          />
          <button onClick={send} disabled={!text.trim()} aria-label="Send message" className="btn-primary mb-0.5 !h-11 !w-11 !rounded-full !p-0">
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
