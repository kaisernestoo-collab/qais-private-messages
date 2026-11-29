"use client";
import { SquarePen } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useChatData } from "@/components/ChatDataProvider";
import { CopyButton } from "@/components/CopyButton";

export default function Dashboard() {
  const { profile } = useAuth();
  const { openStartChat } = useChatData();
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <p className="text-sm font-medium text-neutral-500">Your UID</p>
      <p className="mt-1 text-8xl font-extrabold leading-none tracking-tighter text-brand-600 tabular-nums">{profile?.uid}</p>
      <h1 className="mt-8 text-2xl font-bold tracking-tight">Hi, {profile?.displayName}</h1>
      <p className="mt-2 max-w-md text-neutral-600">
        Pick a conversation on the left, or start a new one. Share your UID so friends can find you.
      </p>
      <div className="mt-6 flex gap-3">
        <button onClick={openStartChat} className="btn-primary"><SquarePen size={16} />Start chat</button>
        {profile && <CopyButton text={profile.uid} label="Copy my UID" />}
      </div>
    </div>
  );
}
