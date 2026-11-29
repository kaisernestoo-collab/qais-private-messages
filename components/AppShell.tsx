"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, MessageSquare, Plus, Settings, User, Users, Check, Info, AlertCircle } from "lucide-react";
import { AppContext, type ToastKind } from "./AppContext";
import Avatar from "./Avatar";
import Logo from "./Logo";
import StartChatModal from "./StartChatModal";
import { createClient } from "@/lib/supabase/client";
import { cn, formatListTime } from "@/lib/utils/format";
import type { ConversationItem, Profile } from "@/types";

type ToastItem = { id: number; kind: ToastKind; text: string };

export default function AppShell({
  initialProfile,
  email,
  children,
}: {
  initialProfile: Profile;
  email: string;
  children: React.ReactNode;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState(initialProfile);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showStart, setShowStart] = useState(false);

  const activeId = pathname.match(/^\/chat\/([^/]+)/)?.[1] ?? null;
  const activeRef = useRef<string | null>(activeId);
  const convRef = useRef<ConversationItem[]>([]);
  activeRef.current = activeId;
  convRef.current = conversations;

  const toast = useCallback((kind: ToastKind, text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const refresh = useCallback(async () => {
    const { data: mine } = await supabase
      .from("conversation_members")
      .select("conversation_id, conversations!inner(id,last_message_at,last_message_preview,last_message_sender)")
      .eq("user_id", me.id);
    const rows = (mine ?? []) as any[];
    const ids = rows.map((r) => r.conversation_id);
    if (!ids.length) {
      setConversations([]);
      setLoading(false);
      return;
    }
    const [{ data: others }, { data: unread }] = await Promise.all([
      supabase
        .from("conversation_members")
        .select("conversation_id, profiles!inner(id,uid,username,display_name,bio,avatar_url,created_at)")
        .in("conversation_id", ids)
        .neq("user_id", me.id),
      supabase.rpc("unread_counts"),
    ]);
    const partners = new Map<string, Profile>((others ?? []).map((o: any) => [o.conversation_id, o.profiles]));
    const unreadMap = new Map<string, number>((unread ?? []).map((u: any) => [u.conversation_id, Number(u.unread)]));
    const list: ConversationItem[] = rows
      .filter((r) => partners.has(r.conversation_id))
      .map((r) => ({
        id: r.conversation_id,
        partner: partners.get(r.conversation_id)!,
        last_message_at: r.conversations.last_message_at,
        last_message_preview: r.conversations.last_message_preview,
        last_message_sender: r.conversations.last_message_sender,
        unread: activeRef.current === r.conversation_id ? 0 : unreadMap.get(r.conversation_id) ?? 0,
      }))
      .sort((a, b) => +new Date(b.last_message_at) - +new Date(a.last_message_at));
    setConversations(list);
    setLoading(false);
  }, [supabase, me.id]);

  // Realtime: inbox updates (RLS ensures we only receive our own conversations)
  useEffect(() => {
    refresh();
    let timer: ReturnType<typeof setTimeout>;
    const debounced = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 250);
    };
    const channel = supabase
      .channel("inbox:" + me.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload: any) => {
        const m = payload.new;
        if (m.sender_id !== me.id && m.conversation_id !== activeRef.current) {
          const from = convRef.current.find((c) => c.id === m.conversation_id)?.partner.display_name ?? "New message";
          toast("info", `${from}: ${String(m.content).slice(0, 60)}`);
          if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
            new Notification(from, { body: String(m.content).slice(0, 100) });
          }
        }
        debounced();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "conversation_members" }, debounced)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_members" }, debounced)
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [supabase, me.id, refresh, toast]);

  // Presence: online status across tabs (same key → still online while any tab is open)
  useEffect(() => {
    const channel = supabase.channel("presence:online", { config: { presence: { key: me.id } } });
    channel
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") await channel.track({ online_at: new Date().toISOString() });
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, me.id]);

  const totalUnread = conversations.reduce((n, c) => n + c.unread, 0);
  useEffect(() => {
    document.title = totalUnread > 0 ? `(${totalUnread}) ERNESTO CHAT` : "ERNESTO CHAT";
  }, [totalUnread]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }, [supabase, router]);

  const ctx = useMemo(
    () => ({ me, email, setMe, conversations, loading, online, refresh, toast, openStartChat: () => setShowStart(true), signOut }),
    [me, email, conversations, loading, online, refresh, toast, signOut]
  );

  const onList = pathname === "/dashboard";
  const isChat = !!activeId;
  const nav = [
    { href: "/contacts", label: "Contacts", icon: Users },
    { href: "/profile", label: "Profile", icon: User },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <AppContext.Provider value={ctx}>
      <div className="flex h-dvh w-full overflow-hidden bg-white">
        {/* Sidebar */}
        <aside
          className={cn(
            "w-full shrink-0 flex-col border-r border-neutral-200 bg-white pb-16 md:w-80 md:pb-0 lg:w-96",
            onList ? "flex" : "hidden md:flex"
          )}
        >
          <div className="flex items-center justify-between px-4 pb-3 pt-4">
            <Logo />
          </div>
          <div className="px-4 pb-3">
            <button className="btn-primary w-full" onClick={() => setShowStart(true)}>
              <Plus size={16} /> Start chat
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <div className="space-y-3 px-4 py-2">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex animate-pulse items-center gap-3">
                    <div className="h-11 w-11 rounded-full bg-neutral-200" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-1/2 rounded bg-neutral-200" />
                      <div className="h-3 w-3/4 rounded bg-neutral-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-neutral-500">
                <MessageSquare className="mx-auto mb-3 text-neutral-300" size={32} />
                No conversations yet. Use <b>Start chat</b> and enter someone&apos;s UID.
              </div>
            ) : (
              <ul>
                {conversations.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/chat/${c.id}`}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-neutral-50",
                        activeId === c.id && "bg-neutral-100 hover:bg-neutral-100"
                      )}
                    >
                      <Avatar profile={c.partner} size={44} online={online.has(c.partner.id)} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={cn("truncate text-sm", c.unread ? "font-semibold" : "font-medium")}>
                            {c.partner.display_name}
                          </span>
                          {c.last_message_preview && (
                            <span className="shrink-0 text-xs text-neutral-400">{formatListTime(c.last_message_at)}</span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn("truncate text-sm", c.unread ? "text-neutral-900" : "text-neutral-500")}>
                            {c.last_message_preview
                              ? (c.last_message_sender === me.id ? "You: " : "") + c.last_message_preview
                              : "No messages yet"}
                          </span>
                          {c.unread > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">
                              {c.unread > 99 ? "99+" : c.unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* Desktop footer nav */}
          <nav className="hidden border-t border-neutral-200 p-2 md:block">
            {nav.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100",
                  pathname.startsWith(href) && "bg-neutral-100 font-medium"
                )}
              >
                <Icon size={17} /> {label}
              </Link>
            ))}
            <button
              onClick={signOut}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
            >
              <LogOut size={17} /> Log out
            </button>
          </nav>
        </aside>

        {/* Main */}
        <main className={cn("min-w-0 flex-1 flex-col", onList ? "hidden md:flex" : "flex", !isChat && "pb-16 md:pb-0")}>
          {children}
        </main>

        {/* Mobile bottom nav */}
        {!isChat && (
          <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
            {[{ href: "/dashboard", label: "Chats", icon: MessageSquare }, ...nav].map(({ href, label, icon: Icon }) => {
              const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn("relative flex flex-col items-center gap-0.5 py-2.5 text-[11px]", active ? "text-brand-600" : "text-neutral-500")}
                >
                  <Icon size={20} />
                  {label}
                  {href === "/dashboard" && totalUnread > 0 && (
                    <span className="absolute right-[28%] top-1.5 h-2 w-2 rounded-full bg-brand-600" />
                  )}
                </Link>
              );
            })}
          </nav>
        )}

        {showStart && <StartChatModal onClose={() => setShowStart(false)} />}

        {/* Toasts */}
        <div className="pointer-events-none fixed left-1/2 top-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2">
          {toasts.map((t) => (
            <div key={t.id} role="status" className="pointer-events-auto flex animate-slide items-start gap-2.5 rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg">
              {t.kind === "success" ? <Check size={16} className="mt-0.5 shrink-0 text-green-400" /> : t.kind === "error" ? <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-400" /> : <Info size={16} className="mt-0.5 shrink-0 text-blue-300" />}
              <span className="min-w-0 break-words">{t.text}</span>
            </div>
          ))}
        </div>
      </div>
    </AppContext.Provider>
  );
}
