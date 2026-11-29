"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Check, CheckCheck, Clock, Loader2, Send, Smile } from "lucide-react";
import Avatar from "./Avatar";
import { useApp } from "./AppContext";
import { createClient } from "@/lib/supabase/client";
import { cn, formatDay, formatTime } from "@/lib/utils/format";
import type { Message, Profile } from "@/types";

const PAGE = 50;
const EMOJIS = ["😀","😂","😊","😍","🥰","😎","🤔","😢","😭","😡","👍","👎","🙏","👏","🙌","💪","🔥","✨","🎉","❤️","💙","💯","✅","👀","😅","🤝","😴","🤗","😉","🙂"];

export default function ChatRoom({ id }: { id: string }) {
  const { me, online, refresh, toast } = useApp();
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [partner, setPartner] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [partnerRead, setPartnerRead] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);

  const markRead = useCallback(async () => {
    await supabase.rpc("mark_conversation_read", { conv: id });
    refresh();
  }, [supabase, id, refresh]);

  // Initial load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: mem, error: e1 } = await supabase
        .from("conversation_members")
        .select("user_id,last_read_at,profiles!inner(id,uid,username,display_name,bio,avatar_url,created_at)")
        .eq("conversation_id", id)
        .neq("user_id", me.id)
        .maybeSingle();
      if (cancelled) return;
      if (e1 || !mem) {
        setError("This conversation doesn't exist or you don't have access to it.");
        setLoading(false);
        return;
      }
      setPartner((mem as any).profiles);
      setPartnerRead((mem as any).last_read_at);
      const { data: msgs, error: e2 } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", id)
        .order("created_at", { ascending: false })
        .limit(PAGE);
      if (cancelled) return;
      if (e2) {
        setError("Could not load messages. Please try again.");
        setLoading(false);
        return;
      }
      setMessages(((msgs ?? []) as Message[]).reverse());
      setHasMore((msgs?.length ?? 0) === PAGE);
      setLoading(false);
      markRead();
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, id, me.id, markRead]);

  // Realtime for this conversation
  useEffect(() => {
    const channel = supabase
      .channel("chat:" + id)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        (p: any) => {
          const m = p.new as Message;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          if (m.sender_id !== me.id) markRead();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "conversation_members", filter: `conversation_id=eq.${id}` },
        (p: any) => {
          if (p.new.user_id !== me.id) setPartnerRead(p.new.last_read_at);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, id, me.id, markRead]);

  // Auto-scroll
  useEffect(() => {
    if (stick.current) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, loading]);

  function onScroll() {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }

  async function loadOlder() {
    if (!messages.length) return;
    setLoadingMore(true);
    const el = listRef.current;
    const prevH = el?.scrollHeight ?? 0;
    const { data, error: err } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", id)
      .lt("created_at", messages[0].created_at)
      .order("created_at", { ascending: false })
      .limit(PAGE);
    setLoadingMore(false);
    if (err) return toast("error", "Could not load older messages.");
    stick.current = false;
    setMessages((prev) => [...((data ?? []) as Message[]).reverse(), ...prev]);
    setHasMore((data?.length ?? 0) === PAGE);
    requestAnimationFrame(() => {
      if (el) el.scrollTop = el.scrollHeight - prevH;
    });
  }

  async function deliver(content: string, tempId: string) {
    const { data, error: err } = await supabase.from("messages").insert({ conversation_id: id, content }).select().single();
    if (err || !data) {
      setMessages((p) => p.map((m) => (m.id === tempId ? { ...m, status: "failed" } : m)));
      return;
    }
    setMessages((p) => {
      const without = p.filter((m) => m.id !== tempId);
      return without.some((m) => m.id === data.id) ? without : [...without, data as Message];
    });
  }

  function send() {
    const content = text.trim();
    if (!content) return;
    setText("");
    setShowEmoji(false);
    if (inputRef.current) inputRef.current.style.height = "auto";
    const tempId = "tmp-" + crypto.randomUUID();
    stick.current = true;
    setMessages((p) => [
      ...p,
      { id: tempId, conversation_id: id, sender_id: me.id, content, created_at: new Date().toISOString(), status: "sending" },
    ]);
    deliver(content, tempId);
  }

  function retry(m: Message) {
    setMessages((p) => p.map((x) => (x.id === m.id ? { ...x, status: "sending" } : x)));
    deliver(m.content, m.id);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  function onChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <AlertCircle className="text-neutral-300" size={36} />
        <p className="max-w-xs text-sm text-neutral-600">{error}</p>
        <button className="btn-secondary" onClick={() => router.push("/dashboard")}>Back to chats</button>
      </div>
    );
  }

  const isOnline = partner ? online.has(partner.id) : false;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-neutral-200 bg-white px-3 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-5">
        <button className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100 md:hidden" onClick={() => router.push("/dashboard")} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        {partner ? (
          <>
            <Avatar profile={partner} size={40} online={isOnline} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{partner.display_name}</p>
              <p className={cn("text-xs", isOnline ? "text-green-600" : "text-neutral-400")}>{isOnline ? "Online" : "Offline"}</p>
            </div>
          </>
        ) : (
          <div className="h-10 w-40 animate-pulse rounded bg-neutral-100" />
        )}
      </header>

      {/* Messages */}
      <div ref={listRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto bg-neutral-50 px-3 py-4 md:px-6">
        {loading ? (
          <div className="flex h-full items-center justify-center text-neutral-400">
            <Loader2 className="animate-spin" />
          </div>
        ) : (
          <>
            {hasMore && (
              <div className="mb-4 text-center">
                <button className="btn-secondary !py-1.5 text-xs" onClick={loadOlder} disabled={loadingMore}>
                  {loadingMore && <Loader2 size={14} className="animate-spin" />} Load older messages
                </button>
              </div>
            )}
            {messages.length === 0 && (
              <p className="py-16 text-center text-sm text-neutral-500">No messages yet. Say hello 👋</p>
            )}
            {messages.map((m, i) => {
              const mine = m.sender_id === me.id;
              const newDay = i === 0 || new Date(messages[i - 1].created_at).toDateString() !== new Date(m.created_at).toDateString();
              const read = mine && !m.status && partnerRead && new Date(m.created_at) <= new Date(partnerRead);
              return (
                <div key={m.id}>
                  {newDay && (
                    <div className="my-4 text-center">
                      <span className="rounded-full bg-white px-3 py-1 text-xs text-neutral-500 shadow-sm">{formatDay(m.created_at)}</span>
                    </div>
                  )}
                  <div className={cn("mb-1.5 flex", mine ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[82%] rounded-2xl px-3.5 py-2 text-sm shadow-sm md:max-w-[65%]",
                        mine ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md bg-white text-neutral-900",
                        m.status === "sending" && "opacity-70"
                      )}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.content}</p>
                      <div className={cn("mt-1 flex items-center justify-end gap-1 text-[10px]", mine ? "text-blue-100" : "text-neutral-400")}>
                        {formatTime(m.created_at)}
                        {mine &&
                          (m.status === "sending" ? <Clock size={11} /> : m.status === "failed" ? <AlertCircle size={11} className="text-red-200" /> : read ? <CheckCheck size={13} /> : <Check size={13} />)}
                      </div>
                    </div>
                  </div>
                  {m.status === "failed" && (
                    <div className="mb-1.5 text-right text-xs text-red-600">
                      Not sent.{" "}
                      <button className="font-medium underline" onClick={() => retry(m)}>Retry</button>
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Composer */}
      <div className="relative border-t border-neutral-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:px-5">
        {showEmoji && (
          <div className="absolute bottom-full left-3 mb-2 grid animate-pop grid-cols-6 gap-1 rounded-xl border border-neutral-200 bg-white p-2 shadow-lg md:left-5">
            {EMOJIS.map((e) => (
              <button
                key={e}
                className="rounded-md p-1.5 text-xl hover:bg-neutral-100"
                onClick={() => {
                  setText((t) => t + e);
                  inputRef.current?.focus();
                }}
              >
                {e}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <button className="rounded-lg p-2.5 text-neutral-500 hover:bg-neutral-100" onClick={() => setShowEmoji((v) => !v)} aria-label="Emoji">
            <Smile size={20} />
          </button>
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            onChange={onChange}
            onKeyDown={onKeyDown}
            placeholder="Write a message"
            maxLength={4000}
            className="input max-h-36 resize-none !rounded-2xl"
            aria-label="Message"
          />
          <button className="btn-primary !rounded-full !p-3" onClick={send} disabled={!text.trim()} aria-label="Send">
            <Send size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
