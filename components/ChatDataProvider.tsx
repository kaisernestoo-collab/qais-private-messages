"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useContacts, useConversations } from "@/hooks/useFirestore";
import type { Contact, Conversation } from "@/types";

export const NOTIFY_KEY = "ernesto:desktop-notifications";

interface ChatData {
  conversations: Conversation[];
  conversationsLoading: boolean;
  conversationsError: string | null;
  contacts: Contact[];
  contactsLoading: boolean;
  totalUnread: number;
  startChatOpen: boolean;
  openStartChat: () => void;
  closeStartChat: () => void;
}

const Ctx = createContext<ChatData | null>(null);

export function useChatData() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useChatData must be used inside ChatDataProvider");
  return v;
}

/** One shared set of realtime listeners for the whole signed-in area. */
export function ChatDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const me = user?.uid ?? "";
  const pathname = usePathname();
  const { conversations, loading: conversationsLoading, error: conversationsError } = useConversations(me || null);
  const { contacts, loading: contactsLoading } = useContacts(me || null);
  const [startChatOpen, setStartChatOpen] = useState(false);

  const totalUnread = useMemo(
    () => conversations.reduce((n, c) => n + (c.unread?.[me] ?? 0), 0),
    [conversations, me]
  );

  // Tab title shows unread count.
  useEffect(() => {
    document.title = totalUnread > 0 ? `(${totalUnread}) ERNESTO CHAT` : "ERNESTO CHAT";
  }, [totalUnread]);

  // Optional desktop notifications for new messages in conversations you're not looking at.
  const prev = useRef<Record<string, number> | null>(null);
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  useEffect(() => {
    if (conversationsLoading) return;
    const cur: Record<string, number> = {};
    conversations.forEach((c) => (cur[c.id] = c.unread?.[me] ?? 0));
    const before = prev.current;
    prev.current = cur;
    if (!before) return;
    try {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      if (localStorage.getItem(NOTIFY_KEY) !== "1") return;
      conversations.forEach((c) => {
        const increased = (cur[c.id] ?? 0) > (before[c.id] ?? 0);
        const watching = !document.hidden && pathRef.current === `/chat/${c.id}`;
        if (increased && !watching) new Notification("New message", { body: c.lastMessage?.text ?? "", tag: c.id });
      });
    } catch {
      /* notifications are optional */
    }
  }, [conversations, conversationsLoading, me]);

  const value: ChatData = {
    conversations,
    conversationsLoading,
    conversationsError,
    contacts,
    contactsLoading,
    totalUnread,
    startChatOpen,
    openStartChat: () => setStartChatOpen(true),
    closeStartChat: () => setStartChatOpen(false),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
