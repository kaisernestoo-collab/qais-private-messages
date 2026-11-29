"use client";
import { Copy, MessageCircle, Plus } from "lucide-react";
import { useApp } from "@/components/AppContext";

export default function Dashboard() {
  const { me, openStartChat, toast } = useApp();
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-900 text-white">
        <MessageCircle size={26} />
      </div>
      <h1 className="text-xl font-semibold">Welcome, {me.display_name}</h1>
      <p className="mt-2 max-w-sm text-sm text-neutral-500">
        Select a conversation, or start a new one with someone&apos;s UID. Share yours so they can find you.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button className="btn-primary" onClick={openStartChat}>
          <Plus size={16} /> Start chat
        </button>
        <button
          className="btn-secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(String(me.uid));
            toast("success", "UID copied.");
          }}
        >
          <Copy size={16} /> Copy my UID ({me.uid})
        </button>
      </div>
    </div>
  );
}
