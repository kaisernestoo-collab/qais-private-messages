import type { DocumentData } from "firebase/firestore";
import type { Contact, Conversation, Message, UserProfile } from "@/types";

export function toProfile(id: string, d: DocumentData): UserProfile {
  return {
    id,
    uid: String(d.uid ?? ""),
    displayName: d.displayName ?? "",
    username: d.username ?? "",
    bio: d.bio ?? "",
    photoURL: d.photoURL ?? "",
    createdAt: d.createdAt ?? null,
    online: Boolean(d.online),
    lastSeen: d.lastSeen ?? null,
  };
}

export function toConversation(id: string, d: DocumentData): Conversation {
  return {
    id,
    participants: d.participants ?? [],
    createdAt: d.createdAt ?? null,
    lastMessage: d.lastMessage ?? null,
    lastMessageAt: d.lastMessageAt ?? null,
    unread: d.unread ?? {},
    lastRead: d.lastRead ?? {},
  };
}

export function toMessage(id: string, d: DocumentData, pending: boolean): Message {
  return { id, senderId: d.senderId, text: d.text ?? "", createdAt: d.createdAt ?? null, pending };
}

export function toContact(id: string, d: DocumentData): Contact {
  return { id, uid: String(d.uid ?? ""), addedAt: d.addedAt ?? null };
}
