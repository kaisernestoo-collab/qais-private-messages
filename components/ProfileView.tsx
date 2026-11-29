"use client";
import { useMemo, useRef, useState } from "react";
import { Camera, Copy, Loader2 } from "lucide-react";
import Avatar from "./Avatar";
import { useApp } from "./AppContext";
import { createClient } from "@/lib/supabase/client";
import { USERNAME_RE } from "@/lib/utils/format";
import type { Profile } from "@/types";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ProfileView() {
  const { me, email, setMe, toast } = useApp();
  const supabase = useMemo(() => createClient(), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState(me.display_name);
  const [username, setUsername] = useState(me.username);
  const [bio, setBio] = useState(me.bio);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const dn = displayName.trim();
    const un = username.trim();
    if (!dn || dn.length > 50) return setError("Display name must be 1–50 characters.");
    if (!USERNAME_RE.test(un)) return setError("Username must be 3–20 characters: letters, numbers or underscore.");
    if (bio.length > 200) return setError("Bio can be at most 200 characters.");
    setSaving(true);
    const { data, error: err } = await supabase
      .from("profiles")
      .update({ display_name: dn, username: un, bio })
      .eq("id", me.id)
      .select()
      .single();
    setSaving(false);
    if (err) return setError(err.code === "23505" ? "That username is already taken." : "Could not save your profile.");
    setMe(data as Profile);
    toast("success", "Profile saved.");
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!TYPES.includes(file.type)) return toast("error", "Use a JPG, PNG or WebP image.");
    if (file.size > 2 * 1024 * 1024) return toast("error", "Image must be 2 MB or smaller.");
    setUploading(true);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${me.id}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, cacheControl: "3600" });
    if (upErr) {
      setUploading(false);
      return toast("error", "Upload failed. Please try again.");
    }
    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    const { data, error: err } = await supabase.from("profiles").update({ avatar_url: pub.publicUrl }).eq("id", me.id).select().single();
    setUploading(false);
    if (err) return toast("error", "Could not update your picture.");
    const old = me.avatar_url?.split("/avatars/")[1];
    if (old) await supabase.storage.from("avatars").remove([old]);
    setMe(data as Profile);
    toast("success", "Profile picture updated.");
  }

  return (
    <div className="mx-auto w-full max-w-xl flex-1 overflow-y-auto p-4 md:p-8">
      <h1 className="mb-6 text-xl font-semibold">Profile</h1>

      <div className="mb-6 flex items-center gap-4">
        <div className="relative">
          <Avatar profile={me} size={80} />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white shadow-sm hover:bg-neutral-50"
            aria-label="Change profile picture"
          >
            {uploading ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
          </button>
          <input ref={fileRef} type="file" accept={TYPES.join(",")} className="hidden" onChange={onFile} />
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold">{me.display_name}</p>
          <p className="truncate text-sm text-neutral-500">@{me.username}</p>
          <p className="mt-0.5 text-xs text-green-600">Online</p>
        </div>
      </div>

      <div className="mb-6 grid gap-3 rounded-xl border border-neutral-200 p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-neutral-500">UID</span>
          <span className="flex items-center gap-2 font-medium">
            {me.uid}
            <button
              className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100"
              aria-label="Copy UID"
              onClick={async () => {
                await navigator.clipboard.writeText(String(me.uid));
                toast("success", "UID copied.");
              }}
            >
              <Copy size={15} />
            </button>
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-neutral-500">Email</span>
          <span className="truncate font-medium">{email}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-neutral-500">Joined</span>
          <span className="font-medium">{new Date(me.created_at).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" })}</span>
        </div>
        <p className="text-xs text-neutral-400">Your UID is permanent. Your email is visible only to you.</p>
      </div>

      <form onSubmit={save} className="space-y-4">
        <div>
          <label className="label" htmlFor="dn">Display name</label>
          <input id="dn" className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} />
        </div>
        <div>
          <label className="label" htmlFor="un">Username</label>
          <input id="un" className="input" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={20} />
        </div>
        <div>
          <label className="label" htmlFor="bio">Bio</label>
          <textarea id="bio" className="input min-h-24 resize-y" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} />
          <p className="mt-1 text-right text-xs text-neutral-400">{bio.length}/200</p>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary" disabled={saving}>
          {saving && <Loader2 size={16} className="animate-spin" />} Save changes
        </button>
      </form>
    </div>
  );
}
