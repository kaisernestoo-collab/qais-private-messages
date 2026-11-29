"use client";
import { createContext, useContext } from "react";
import type { ConversationItem, Profile } from "@/types";

export type ToastKind = "success" | "error" | "info";

export type AppCtx = {
  me: Profile;
  email: string;
  setMe: (p: Profile) => void;
  conversations: ConversationItem[];
  loading: boolean;
  online: Set<string>;
  refresh: () => Promise<void>;
  toast: (kind: ToastKind, text: string) => void;
  openStartChat: () => void;
  signOut: () => Promise<void>;
};

export const AppContext = createContext<AppCtx | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppShell");
  return ctx;
}
