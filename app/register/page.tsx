"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AuthShell } from "@/components/AuthShell";
import { friendlyError, registerUser, validateUsername } from "@/lib/services";

export default function RegisterPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ displayName: "", username: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user && profile) router.replace("/dashboard");
  }, [loading, user, profile, router]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: k === "username" ? e.target.value.toLowerCase().replace(/\s/g, "") : e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const name = form.displayName.trim();
    if (name.length < 1 || name.length > 50) return setError("Display name must be 1–50 characters.");
    const nameError = validateUsername(form.username);
    if (nameError) return setError(nameError);
    if (form.password.length < 8) return setError("Password must be at least 8 characters.");
    if (form.password !== form.confirm) return setError("Passwords don't match.");
    setBusy(true);
    try {
      await registerUser({ displayName: name, username: form.username, email: form.email, password: form.password });
      // The auth listener picks up the new profile and redirects to /dashboard.
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="You'll get your own numeric UID right away."
      footer={<>Already registered? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <div className="alert-error" role="alert"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div>
        )}
        <div>
          <label htmlFor="displayName" className="label">Display name</label>
          <input id="displayName" required maxLength={50} autoComplete="name" value={form.displayName} onChange={set("displayName")} className="input" disabled={busy} />
        </div>
        <div>
          <label htmlFor="username" className="label">Username</label>
          <input id="username" required maxLength={20} autoComplete="username" value={form.username} onChange={set("username")} className="input" placeholder="letters, numbers, _" disabled={busy} />
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" required autoComplete="email" value={form.email} onChange={set("email")} className="input" disabled={busy} />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" required autoComplete="new-password" value={form.password} onChange={set("password")} className="input" placeholder="At least 8 characters" disabled={busy} />
        </div>
        <div>
          <label htmlFor="confirm" className="label">Confirm password</label>
          <input id="confirm" type="password" required autoComplete="new-password" value={form.confirm} onChange={set("confirm")} className="input" disabled={busy} />
        </div>
        <button className="btn-primary w-full !py-3" disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" />}
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}
