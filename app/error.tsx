"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("ERNESTO CHAT error:", error);
  }, [error]);

  async function logoutAndRetry() {
    try {
      await createClient().auth.signOut();
    } catch {
      /* ignore */
    }
    window.location.href = "/login";
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="mt-1 text-sm text-neutral-500">The page hit an error. Details (send this to the developer):</p>
        <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-neutral-100 p-3 text-xs text-neutral-800">
          {error.name}: {error.message}
          {error.digest ? `\nDigest: ${error.digest}` : ""}
        </pre>
        <div className="mt-4 flex gap-2">
          <button className="btn-primary flex-1" onClick={reset}>Try again</button>
          <button className="btn-secondary flex-1" onClick={logoutAndRetry}>Log out</button>
        </div>
      </div>
    </main>
  );
}
