"use client";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Avatar } from "@/components/Avatar";
import { CopyButton } from "@/components/CopyButton";
import { friendlyError, removeAvatar, saveAvatar, updateMyProfile } from "@/lib/services";
import { formatDate } from "@/lib/utils";

export default function ProfilePage() {
  const { user, profile } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ displayName: "", username: "", bio: "" });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    if (profile) setForm({ displayName: profile.displayName, username: profile.username, bio: profile.bio });
    // Only reset the form when the signed-in profile identity changes, not on every presence heartbeat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  if (!profile || !user) return null;

  const dirty = form.displayName !== profile.displayName || form.username !== profile.username || form.bio !== profile.bio;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);
    setSaving(true);
    try {
      await updateMyProfile(profile!, form);
      setOk("Profile saved.");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setOk(null);
    setUploading(true);
    try {
      await saveAvatar(profile!, file);
      setOk("Profile picture updated.");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl px-5 py-8">
        <h1 className="text-2xl font-bold tracking-tight">Profile</h1>

        <div className="mt-6 flex items-center gap-5">
          <div className="relative">
            <Avatar profile={profile} size={96} />
            {uploading && <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/70"><Loader2 className="animate-spin text-brand-600" /></span>}
          </div>
          <div className="flex flex-col items-start gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={onFile} />
            <button className="btn-outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Camera size={16} />{profile.photoURL ? "Replace photo" : "Upload photo"}
            </button>
            {profile.photoURL && (
              <button className="text-sm font-medium text-neutral-600 hover:text-red-600" onClick={() => removeAvatar(profile).catch((e) => setError(friendlyError(e)))}>
                Remove photo
              </button>
            )}
            <p className="text-xs text-neutral-500">JPG, PNG, WebP or GIF. Up to 5 MB.</p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-ink p-6 text-white">
          <div>
            <p className="text-sm text-neutral-400">Your UID · permanent, can&apos;t be changed</p>
            <p className="mt-1 text-6xl font-extrabold leading-none tracking-tighter text-brand-500 tabular-nums">{profile.uid}</p>
          </div>
          <CopyButton text={profile.uid} label="Copy UID" className="!border-neutral-700 !bg-neutral-900 !text-white hover:!bg-neutral-800" />
        </div>

        <form onSubmit={save} className="mt-8 space-y-4">
          {error && <div className="alert-error" role="alert"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div>}
          {ok && <div className="alert-ok" role="status"><CheckCircle2 size={18} className="mt-0.5 shrink-0" />{ok}</div>}
          <div>
            <label htmlFor="dn" className="label">Display name</label>
            <input id="dn" className="input" maxLength={50} required value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          </div>
          <div>
            <label htmlFor="un" className="label">Username</label>
            <input id="un" className="input" maxLength={20} required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s/g, "") })} />
          </div>
          <div>
            <label htmlFor="bio" className="label">Bio</label>
            <textarea id="bio" rows={3} maxLength={200} className="input resize-none" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            <p className="mt-1 text-right text-xs text-neutral-500">{form.bio.length}/200</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Email</label>
              <p className="input !bg-neutral-50 text-neutral-600">{user.email}</p>
              <p className="mt-1 text-xs text-neutral-500">Only you can see this.</p>
            </div>
            <div>
              <label className="label">Member since</label>
              <p className="input !bg-neutral-50 text-neutral-600">{formatDate(profile.createdAt)}</p>
            </div>
          </div>
          <button className="btn-primary" disabled={!dirty || saving}>
            {saving && <Loader2 size={16} className="animate-spin" />}Save changes
          </button>
        </form>
      </div>
    </div>
  );
}
