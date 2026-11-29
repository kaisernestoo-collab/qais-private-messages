import type { Timestamp } from "firebase/firestore";

export interface UserProfile {
  /** Firebase Auth UID (document id). Never shown to people. */
  id: string;
  /** Public numeric ERNESTO CHAT UID, e.g. "76587". */
  uid: string;
  displayName: string;
  username: string;
  bio: string;
  photoURL: string;
  createdAt: Timestamp | null;
  online: boolean;
  lastSeen: Timestamp | null;
}

export interface Conversation {
  id: string;
  participants: string[];
  createdAt: Timestamp | null;
  lastMessage: { text: string; senderId: string } | null;
  lastMessageAt: Timestamp | null;
  unread: Record<string, number>;
  lastRead: Record<string, Timestamp | null>;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  createdAt: Timestamp | null;
  pending: boolean;
}

export interface Contact {
  /** Firebase Auth UID of the contact (document id). */
  id: string;
  uid: string;
  addedAt: Timestamp | null;
}
