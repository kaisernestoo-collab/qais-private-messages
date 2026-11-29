import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/Logo";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden flex-col justify-between bg-ink p-12 text-white lg:flex">
        <Link href="/" className="flex items-center gap-3">
          <LogoMark size={40} />
          <Wordmark className="text-lg" />
        </Link>
        <div>
          <p className="text-sm font-medium text-neutral-400">Your UID</p>
          <p className="mt-1 text-[8rem] font-extrabold leading-none tracking-tighter text-brand-500 tabular-nums">76587</p>
          <p className="mt-6 max-w-sm text-lg text-neutral-300">
            Every account gets a permanent number. Share yours, and anyone can open a private chat with you.
          </p>
        </div>
        <p className="text-sm text-neutral-500">Private one-to-one conversations. Nothing public.</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <LogoMark size={34} />
            <Wordmark className="text-base" />
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-neutral-600">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-6 text-center text-sm text-neutral-600">{footer}</p>
        </div>
      </main>
    </div>
  );
}
