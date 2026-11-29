"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import AuthCard from "@/components/AuthCard";
import GoogleButton, { OrDivider } from "@/components/GoogleButton";
import { createClient } from "@/lib/supabase/client";
import { USERNAME_RE } from "@/lib/utils/format";

export default function RegisterPage() {
  const router = useRouter();
  const [f, setF] = useState({ displayName: "", username: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const displayName = f.displayName.trim();
    const username = f.username.trim();
    if (!displayName || displayName.length > 50) return setError("Display name must be 1–50 characters.");
    if (!USERNAME_RE.test(username)) return setError("Username must be 3–20 characters: letters, numbers or underscore.");
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError("Enter a valid email address.");
    if (f.password.length < 8) return setError("Password must be at least 8 characters.");
    if (f.password !== f.confirm) return setError("Passwords do not match.");

    setLoading(true);
    const supabase = createClient();
    const { data: free } = await supabase.rpc("username_available", { name: username });
    if (free === false) {
      setLoading(false);
      return setError("That username is already taken.");
    }
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: { data: { username, display_name: displayName } },
    });
    if (error) {
      setLoading(false);
      return setError(
        /database error/i.test(error.message)
          ? "Could not create the account. The username may already be taken."
          : error.message
      );
    }
    if (data.user && data.user.identities?.length === 0) {
      setLoading(false);
      return setError("An account with this email already exists.");
    }
    if (!data.session) {
      setLoading(false);
      return setNotice("Account created. Check your email to confirm your address, then log in.");
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <AuthCard title="Create your account" subtitle="You'll get a unique UID others can use to find you.">
      <GoogleButton label="Sign up with Google" />
      <OrDivider />
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="dn">Display name</label>
          <input id="dn" className="input" autoComplete="name" value={f.displayName} onChange={set("displayName")} />
        </div>
        <div>
          <label className="label" htmlFor="un">Username</label>
          <input id="un" className="input" autoComplete="username" autoCapitalize="none" value={f.username} onChange={set("username")} />
        </div>
        <div>
          <label className="label" htmlFor="em">Email</label>
          <input id="em" type="email" className="input" autoComplete="email" value={f.email} onChange={set("email")} />
        </div>
        <div>
          <label className="label" htmlFor="pw">Password</label>
          <input id="pw" type="password" className="input" autoComplete="new-password" value={f.password} onChange={set("password")} />
        </div>
        <div>
          <label className="label" htmlFor="cf">Confirm password</label>
          <input id="cf" type="password" className="input" autoComplete="new-password" value={f.confirm} onChange={set("confirm")} />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</p>}
        <button className="btn-primary w-full" disabled={loading}>
          {loading && <Loader2 size={16} className="animate-spin" />} Create account
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-neutral-500">
        Already registered? <Link href="/login" className="font-medium text-brand-600 hover:underline">Log in</Link>
      </p>
    </AuthCard>
  );
}
