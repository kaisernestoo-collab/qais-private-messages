"use client";
import { useEffect, useMemo, useState } from "react";
import { Bell, Loader2, LogOut } from "lucide-react";
import { useApp } from "./AppContext";
import { createClient } from "@/lib/supabase/client";

export default function SettingsView() {
  const { email, toast, signOut } = useApp();
  const supabase = useMemo(() => createClient(), []);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);

  async function enableNotifications() {
    const r = await Notification.requestPermission();
    setPerm(r);
    if (r === "granted") toast("success", "Desktop notifications enabled.");
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pw.length < 8) return setError("Password must be at least 8 characters.");
    if (pw !== confirm) return setError("Passwords do not match.");
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password: pw });
    setSaving(false);
    if (err) return setError(err.message);
    setPw("");
    setConfirm("");
    toast("success", "Password updated.");
  }

  return (
    <div className="mx-auto w-full max-w-xl flex-1 space-y-6 overflow-y-auto p-4 md:p-8">
      <h1 className="text-xl font-semibold">Settings</h1>

      <section className="rounded-xl border border-neutral-200 p-4">
        <h2 className="mb-1 text-sm font-semibold">Notifications</h2>
        <p className="mb-3 text-sm text-neutral-500">Get an alert when a message arrives while this tab is in the background.</p>
        {perm === "unsupported" ? (
          <p className="text-sm text-neutral-500">Your browser doesn&apos;t support notifications.</p>
        ) : perm === "granted" ? (
          <p className="text-sm text-green-600">Enabled.</p>
        ) : perm === "denied" ? (
          <p className="text-sm text-neutral-500">Blocked. Allow notifications for this site in your browser settings.</p>
        ) : (
          <button className="btn-secondary" onClick={enableNotifications}><Bell size={16} /> Enable notifications</button>
        )}
      </section>

      <section className="rounded-xl border border-neutral-200 p-4">
        <h2 className="mb-1 text-sm font-semibold">Password</h2>
        <p className="mb-3 text-sm text-neutral-500">Signed in as {email}</p>
        <form onSubmit={changePassword} className="space-y-3">
          <input type="password" autoComplete="new-password" className="input" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <input type="password" autoComplete="new-password" className="input" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button className="btn-primary" disabled={saving}>{saving && <Loader2 size={16} className="animate-spin" />} Update password</button>
        </form>
      </section>

      <button className="btn-danger w-full" onClick={signOut}><LogOut size={16} /> Log out</button>
    </div>
  );
}
