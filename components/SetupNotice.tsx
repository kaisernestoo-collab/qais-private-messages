import { Wrench } from "lucide-react";

export function SetupNotice() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6 py-12">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <Wrench size={22} />
      </div>
      <h1 className="text-2xl font-bold tracking-tight">Connect Firebase to start</h1>
      <p className="mt-2 text-neutral-600">
        ERNESTO CHAT can&apos;t find your Firebase settings. Create a file named <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-sm">.env.local</code>{" "}
        (copy <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-sm">.env.example</code>), fill in these values, then restart the
        dev server:
      </p>
      <ul className="mt-4 space-y-1 rounded-xl bg-neutral-50 p-4 font-mono text-xs text-neutral-700">
        <li>NEXT_PUBLIC_FIREBASE_API_KEY</li>
        <li>NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN</li>
        <li>NEXT_PUBLIC_FIREBASE_PROJECT_ID</li>
        <li>NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID</li>
        <li>NEXT_PUBLIC_FIREBASE_APP_ID</li>
      </ul>
      <p className="mt-4 text-sm text-neutral-600">On Vercel, add the same variables under Project Settings → Environment Variables, then redeploy. The README has every step.</p>
    </main>
  );
}
