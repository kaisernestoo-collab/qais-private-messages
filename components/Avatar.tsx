import { cn } from "@/lib/utils/format";

export default function Avatar({
  profile,
  size = 40,
  online,
}: {
  profile: { display_name: string; avatar_url: string | null };
  size?: number;
  online?: boolean;
}) {
  const initials = profile.display_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {profile.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatar_url} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center rounded-full bg-neutral-200 font-medium text-neutral-700"
          style={{ fontSize: size * 0.38 }}
        >
          {initials || "?"}
        </div>
      )}
      {online !== undefined && (
        <span
          className={cn(
            "absolute bottom-0 right-0 rounded-full border-2 border-white",
            online ? "bg-green-500" : "bg-neutral-300"
          )}
          style={{ width: Math.max(10, size * 0.27), height: Math.max(10, size * 0.27) }}
        />
      )}
    </div>
  );
}
