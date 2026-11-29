"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Shell } from "@/components/Shell";
import { LogoMark } from "@/components/Logo";
import { logout } from "@/lib/services";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, profileError } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <LogoMark size={48} className="animate-pulse" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        {profileError ? (
          <>
            <div className="alert-error max-w-md" role="alert"><AlertCircle size={18} className="mt-0.5 shrink-0" />{profileError}</div>
            <button className="btn-outline" onClick={() => logout(user.uid).then(() => router.replace("/login"))}>Log out</button>
          </>
        ) : (
          <>
            <Loader2 className="animate-spin text-brand-600" />
            <p className="text-neutral-600">Setting up your account…</p>
          </>
        )}
      </div>
    );
  }

  return <Shell>{children}</Shell>;
}
