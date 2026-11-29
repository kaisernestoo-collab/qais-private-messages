"use client";
import { useEffect, useState } from "react";
import {
  collection,
  doc,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { toContact, toConversation, toMessage, toProfile } from "@/lib/mappers";
import { friendlyError } from "@/lib/services";
import type { Contact, Conversation, Message, UserProfile } from "@/types";

const EST = { serverTimestamps: "estimate" } as const;

export function useProfile(authUid: string | null | undefined) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!authUid) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    return onSnapshot(
      doc(db, "users", authUid),
      (s) => {
        setProfile(s.exists() ? toProfile(s.id, s.data(EST)) : null);
        setLoading(false);
      },
      () => {
        setProfile(null);
        setLoading(false);
      }
    );
  }, [authUid]);
  return { profile, loading };
}

export function useConversations(meId: string | null) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!meId) return;
    setLoading(true);
    const q = query(collection(db, "conversations"), where("participants", "array-contains", meId));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => toConversation(d.id, d.data(EST)));
        // Sorted here (newest first) so no composite index is needed.
        list.sort((a, b) => (b.lastMessageAt?.toMillis() ?? 0) - (a.lastMessageAt?.toMillis() ?? 0));
        setConversations(list);
        setError(null);
        setLoading(false);
      },
      (e) => {
        setError(friendlyError(e));
        setLoading(false);
      }
    );
  }, [meId]);
  return { conversations, loading, error };
}

export function useMessages(conversationId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, "conversations", conversationId, "messages"),
      orderBy("createdAt", "asc"),
      limitToLast(300)
    );
    return onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => toMessage(d.id, d.data(EST), d.metadata.hasPendingWrites)));
        setError(null);
        setLoading(false);
      },
      (e) => {
        setError(friendlyError(e));
        setLoading(false);
      }
    );
  }, [conversationId]);
  return { messages, loading, error };
}

export function useContacts(meId: string | null) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!meId) return;
    setLoading(true);
    return onSnapshot(
      collection(db, "users", meId, "contacts"),
      (snap) => {
        const list = snap.docs.map((d) => toContact(d.id, d.data(EST)));
        list.sort((a, b) => (b.addedAt?.toMillis() ?? 0) - (a.addedAt?.toMillis() ?? 0));
        setContacts(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
  }, [meId]);
  return { contacts, loading };
}
