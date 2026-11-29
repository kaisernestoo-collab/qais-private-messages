"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MessageCircle, Settings, UserRound, Users, LogOut, type LucideIcon } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ChatDataProvider, useChatData } from "@/components/ChatDataProvider";
import { ConversationList } from "@/components/ConversationList";
import { StartChatModal } from "@/components/StartChatModal";
import { Avatar } from "@/components/Avatar";
import { LogoMark } from "@/components/Logo";
import { logout } from "@/lib/services";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: LucideIcon; match: (p: string) => boolean }[] = [
  { href: "/dashboard", label: "Chats", icon: MessageCircle, match: (p) => p === "/dashboard" || p.startsWith("/chat") },
  { href: "/contacts", label: "Contacts", icon: Users, match: (p) => p.startsWith("/contacts") },
  { href: "/profile", label: "Profile", icon: UserRound, match: (p) => p.startsWith("/profile") },
  { href: "/settings", label: "Settings", icon: Settings, match: (p) => p.startsWith("/settings") },
];

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white ring-2 ring-ink md:ring-ink">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function NavRail() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile } = useAuth();
  const { totalUnread } = useChatData();
  return (
    <aside className="hidden w-[76px] shrink-0 flex-col items-center bg-ink py-5 md:flex">
      <LogoMark size={40} />
      <nav aria-label="Main" className="mt-8 flex flex-1 flex-col items-center gap-2">
        {NAV.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-11 w-11 items-center justify-center rounded-xl transition",
                active ? "bg-brand-600 text-white" : "text-neutral-400 hover:bg-neutral-800 hover:text-white"
              )}
            >
              <Icon size={21} />
              {href === "/dashboard" && <Badge n={totalUnread} />}
            </Link>
          );
        })}
      </nav>
      <Link href="/profile" title="Your profile" className="mb-3">
        <Avatar profile={profile} size={36} />
      </Link>
      <button
        title="Log out"
        aria-label="Log out"
        onClick={async () => {
          await logout(user?.uid);
          router.replace("/login");
        }}
        className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
      >
        <LogOut size={20} />
      </button>
    </aside>
  );
}

function BottomNav() {
  const pathname = usePathname();
  const { totalUnread } = useChatData();
  return (
    <nav aria-label="Main" className="safe-bottom flex shrink-0 border-t border-neutral-200 bg-white md:hidden">
      {NAV.map(({ href, label, icon: Icon, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold", active ? "text-brand-600" : "text-neutral-500")}
          >
            <span className="relative">
              <Icon size={22} />
              {href === "/dashboard" && totalUnread > 0 && (
                <span className="absolute -right-2 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                  {totalUnread > 99 ? "99+" : totalUnread}
                </span>
              )}
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const inChat = pathname.startsWith("/chat/");
  const home = pathname === "/dashboard";
  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <NavRail />
      <div className="flex min-h-0 min-w-0 flex-1">
        {/* Conversation list: always visible on desktop; on mobile it IS the Chats screen. */}
        <section className={cn("min-h-0 w-full shrink-0 border-r border-neutral-200 md:w-[340px] md:flex-col", home ? "flex flex-col" : "hidden md:flex")}>
          <ConversationList />
        </section>
        <main className={cn("min-h-0 min-w-0 flex-1 flex-col bg-white", home ? "hidden md:flex" : "flex")}>{children}</main>
      </div>
      {!inChat && <BottomNav />}
      <StartChatModal />
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <ChatDataProvider>
      <ShellInner>{children}</ShellInner>
    </ChatDataProvider>
  );
}
