"use client";
import { cn, initials, isOnline } from "@/lib/utils";
import { useNow } from "@/hooks/useNow";
import type { UserProfile } from "@/types";

const TONES = [
  "bg-brand-100 text-brand-700",
  "bg-neutral-200 text-neutral-800",
  "bg-ink text-white",
  "bg-brand-600 text-white",
];

function tone(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
}

export function Avatar({
  profile,
  size = 40,
  showStatus = false,
  className,
}: {
  profile: Pick<UserProfile, "id" | "displayName" | "photoURL" | "online" | "lastSeen"> | null;
  size?: number;
  showStatus?: boolean;
  className?: string;
}) {
  const now = useNow();
  const online = showStatus && isOnline(profile, now);
  return (
    <span className={cn("relative inline-flex shrink-0", className)} style={{ width: size, height: size }}>
      {profile?.photoURL ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.photoURL} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span
          className={cn(
            "flex h-full w-full items-center justify-center rounded-full font-semibold",
            profile ? tone(profile.id) : "skeleton"
          )}
          style={{ fontSize: size * 0.38 }}
        >
          {profile ? initials(profile.displayName) : ""}
        </span>
      )}
      {showStatus && (
        <span
          title={online ? "Online" : "Offline"}
          className={cn(
            "absolute bottom-0 right-0 rounded-full border-2 border-white",
            online ? "bg-emerald-500" : "bg-neutral-300"
          )}
          style={{ width: size * 0.3, height: size * 0.3 }}
        />
      )}
    </span>
  );
}
