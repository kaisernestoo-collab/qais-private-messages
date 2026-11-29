import { cn } from "@/lib/utils";

export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center justify-center rounded-xl bg-brand-600 font-extrabold text-white", className)}
      style={{ width: size, height: size, fontSize: size * 0.5 }}
      aria-hidden
    >
      E
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn("font-extrabold tracking-tight", className)}>ERNESTO CHAT</span>;
}
