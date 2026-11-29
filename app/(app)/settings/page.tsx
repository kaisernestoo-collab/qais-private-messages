"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, LogOut } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { NOTIFY_KEY } from "@/components/ChatDataProvider";
import { friendlyError, logout, requestPasswordReset } from "@/lib/services";

export default function SettingsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [notify, setNotify] = useState(false);
  const [supported, setSupported] = useState(true);
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (typeof Notification === "undefined") return setSupported(false);
    setNotify(Notification.permission === "granted" && localStorage.getItem(NOTIFY_KEY) === "1");
  }, []);

  async function toggleNotify() {
    if (notify) {
      localStorage.setItem(NOTIFY_KEY, "0");
      return setNotify(false);
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      localStorage.setItem(NOTIFY_KEY, "1");
      setNotify(true);
    } else {
      setMsg({ type: "error", text: "Your browser blocked notifications. Allow them in the site settings and try again." });
    }
  }

  async function reset() {
    setMsg(null);
    try {
      await requestPasswordReset(user!.email!);
      setMsg({ type: "ok", text: `Password reset email sent to ${user!.email}.` });
    } catch (e) {
      setMsg({ type: "error", text: friendlyError(e) });
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        {msg && (
          <div className={`${msg.type === "ok" ? "alert-ok" : "alert-error"} mt-5`} role="status">
            {msg.type === "ok" ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <AlertCircle size={18} className="mt-0.5 shrink-0" />}
            {msg.text}
          </div>
        )}

        <section className="mt-8 divide-y divide-neutral-200 rounded-2xl border border-neutral-200">
          <div className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-semibold">Desktop notifications</p>
              <p className="text-sm text-neutral-600">
                {supported ? "Get an alert for new messages when you're not viewing that chat." : "Not supported in this browser."}
              </p>
            </div>
            <button
              role="switch"
              aria-checked={notify}
              disabled={!supported}
              onClick={toggleNotify}
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${notify ? "bg-brand-600" : "bg-neutral-300"} disabled:opacity-50`}
            >
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${notify ? "left-[22px]" : "left-0.5"}`} />
            </button>
          </div>
          <div className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-semibold">Password</p>
              <p className="text-sm text-neutral-600">We&apos;ll email a reset link to {user?.email}.</p>
            </div>
            <button className="btn-outline shrink-0" onClick={reset}>Send reset email</button>
          </div>
          <div className="p-4">
            <p className="font-semibold">Online status</p>
            <p className="text-sm text-neutral-600">
              You appear online while ERNESTO CHAT is open and visible. Switching tabs or closing the page marks you offline.
            </p>
          </div>
        </section>

        <button
          className="btn-dark mt-8"
          onClick={async () => {
            await logout(user?.uid);
            router.replace("/login");
          }}
        >
          <LogOut size={16} />Log out
        </button>
      </div>
    </div>
  );
}
