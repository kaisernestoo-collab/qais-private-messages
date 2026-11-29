"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Hash, Lock, Zap } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { LogoMark, Wordmark } from "@/components/Logo";

export default function Landing() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && user && profile) router.replace("/dashboard");
  }, [loading, user, profile, router]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-6">
      <header className="flex items-center justify-between py-6">
        <div className="flex items-center gap-2.5">
          <LogoMark size={36} />
          <Wordmark className="text-lg" />
        </div>
        <nav className="flex items-center gap-2">
          <Link href="/login" className="btn-ghost">Log in</Link>
          <Link href="/register" className="btn-dark">Create account</Link>
        </nav>
      </header>

      <main className="grid flex-1 items-center gap-12 pb-16 pt-6 lg:grid-cols-2">
        <div>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">Message people by their number.</h1>
          <p className="mt-5 max-w-lg text-lg text-neutral-600">
            Every ERNESTO CHAT account has its own permanent UID. Share it, and anyone can start a private, realtime conversation with you.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="btn-primary !px-6 !py-3 text-base">Create your account</Link>
            <Link href="/login" className="btn-outline !px-6 !py-3 text-base">Log in</Link>
          </div>
        </div>

        <div className="rounded-3xl bg-ink p-8 text-white sm:p-12">
          <p className="text-sm font-medium text-neutral-400">Your UID</p>
          <p className="mt-1 text-7xl font-extrabold leading-none tracking-tighter text-brand-500 tabular-nums sm:text-[8rem]">76587</p>
          <ul className="mt-10 space-y-4 text-neutral-300">
            <li className="flex items-center gap-3"><Hash size={20} className="text-brand-500" />Find anyone with a 5–6 digit UID</li>
            <li className="flex items-center gap-3"><Zap size={20} className="text-brand-500" />Messages arrive the moment they&apos;re sent</li>
            <li className="flex items-center gap-3"><Lock size={20} className="text-brand-500" />Only the two people in a chat can read it</li>
          </ul>
        </div>
      </main>
    </div>
  );
}
