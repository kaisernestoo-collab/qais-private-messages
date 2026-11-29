"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase";
import { toProfile } from "@/lib/mappers";
import { friendlyError } from "@/lib/services";
import { usePresence } from "@/hooks/usePresence";
import { SetupNotice } from "@/components/SetupNotice";
import type { UserProfile } from "@/types";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  /** True until Firebase has told us whether someone is signed in. */
  loading: boolean;
  profileError: string | null;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  profileError: null,
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    // Firebase persists the session in the browser (IndexedDB) by default.
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) setProfile(null);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    setProfileError(null);
    return onSnapshot(
      doc(db, "users", user.uid),
      (snap) => setProfile(snap.exists() ? toProfile(snap.id, snap.data({ serverTimestamps: "estimate" })) : null),
      (e) => setProfileError(friendlyError(e))
    );
  }, [user]);

  usePresence(user?.uid ?? null, Boolean(profile));

  if (!isFirebaseConfigured) return <SetupNotice />;

  return (
    <AuthContext.Provider value={{ user, profile, loading, profileError }}>{children}</AuthContext.Provider>
  );
}
