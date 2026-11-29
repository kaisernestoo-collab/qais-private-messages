import type { Timestamp } from "firebase/firestore";
import type { UserProfile } from "@/types";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/** Deterministic conversation id: both Firebase uids, sorted. One pair = one conversation. */
export function conversationIdFor(a: string, b: string) {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const NUMERIC_UID_RE = /^[1-9][0-9]{4,5}$/;

/** Heartbeat is sent every 60s, so anything older than 150s is treated as offline. */
export const ONLINE_WINDOW_MS = 150_000;

export function isOnline(p: Pick<UserProfile, "online" | "lastSeen"> | null | undefined, now = Date.now()) {
  if (!p || !p.online) return false;
  const ms = p.lastSeen?.toMillis();
  if (ms == null) return true;
  return now - ms < ONLINE_WINDOW_MS;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? "" : "";
  return (first + last).toUpperCase();
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function formatClock(ts: Timestamp | null | undefined) {
  if (!ts) return "";
  return ts.toDate().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatDayLabel(d: Date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: d.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
  });
}

export function formatListTime(ts: Timestamp | null | undefined) {
  if (!ts) return "";
  const d = ts.toDate();
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return formatClock(ts);
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function formatDate(ts: Timestamp | null | undefined) {
  if (!ts) return "—";
  return ts.toDate().toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" });
}
