"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle, MessageSquarePlus, SquarePen } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useChatData } from "@/components/ChatDataProvider";
import { useProfile } from "@/hooks/useFirestore";
import { Avatar } from "@/components/Avatar";
import { Wordmark } from "@/components/Logo";
import { cn, formatListTime } from "@/lib/utils";
import type { Conversation } from "@/types";

function Item({ conversation, me }: { conversation: Conversation; me: string }) {
  const pathname = usePathname();
  const otherId = conversation.participants.find((p) => p !== me) ?? null;
  const { profile } = useProfile(otherId);
  const unread = conversation.unread?.[me] ?? 0;
  const active = pathname === `/chat/${conversation.id}`;
  const last = conversation.lastMessage;

  return (
    <Link
      href={`/chat/${conversation.id}`}
      className={cn(
        "flex items-center gap-3 rounded-2xl px-3 py-2.5 transition",
        active ? "bg-brand-50" : "hover:bg-neutral-100"
      )}
    >
      <Avatar profile={profile} size={46} showStatus />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cn("truncate text-[15px]", unread > 0 ? "font-bold" : "font-semibold")}>
            {profile ? profile.displayName : <span className="skeleton inline-block h-4 w-28 align-middle" />}
          </p>
          <span className={cn("shrink-0 text-xs", unread > 0 ? "font-semibold text-brand-600" : "text-neutral-500")}>
            {last ? formatListTime(conversation.lastMessageAt) : ""}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className={cn("truncate text-sm", unread > 0 ? "font-medium text-ink" : "text-neutral-500")}>
            {last ? `${last.senderId === me ? "You: " : ""}${last.text}` : "No messages yet"}
          </p>
          {unread > 0 && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function ConversationList() {
  const { user } = useAuth();
  const { conversations, conversationsLoading, conversationsError, openStartChat } = useChatData();
  const me = user?.uid ?? "";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
        <div>
          <Wordmark className="text-lg" />
        </div>
        <button onClick={openStartChat} className="btn-primary !px-3.5 !py-2">
          <SquarePen size={16} />
          Start chat
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {conversationsError ? (
          <div className="alert-error m-3" role="alert">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {conversationsError}
          </div>
        ) : conversationsLoading ? (
          <div className="space-y-1 px-1 pt-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 px-2 py-2.5">
                <div className="skeleton h-[46px] w-[46px] rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3.5 w-1/2" />
                  <div className="skeleton h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500">
              <MessageSquarePlus size={22} />
            </div>
            <p className="font-semibold">No conversations yet</p>
            <p className="mt-1 text-sm text-neutral-600">Ask a friend for their UID, then start a chat with it.</p>
            <button onClick={openStartChat} className="btn-outline mt-5">Start chat</button>
          </div>
        ) : (
          <nav aria-label="Conversations" className="space-y-0.5">
            {conversations.map((c) => (
              <Item key={c.id} conversation={c} me={me} />
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
