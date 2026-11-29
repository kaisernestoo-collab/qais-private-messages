import { MessageCircle } from "lucide-react";

export default function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-11 w-11" : "h-8 w-8";
  const icon = size === "lg" ? 22 : 17;
  return (
    <div className="flex items-center gap-2.5">
      <div className={`${box} flex items-center justify-center rounded-xl bg-neutral-900 text-white`}>
        <MessageCircle size={icon} strokeWidth={2.2} />
      </div>
      <span className={`${size === "lg" ? "text-xl" : "text-[15px]"} font-semibold tracking-tight`}>
        ERNESTO CHAT
      </span>
    </div>
  );
}
