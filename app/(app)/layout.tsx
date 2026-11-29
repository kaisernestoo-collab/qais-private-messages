import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";
import { PROFILE_COLUMNS, type Profile } from "@/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", user.id).single();
  if (!profile) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6 text-center text-sm text-neutral-600">
        Your profile could not be loaded. Make sure supabase/schema.sql was executed, then sign in again.
      </main>
    );
  }
  return (
    <AppShell initialProfile={profile as Profile} email={user.email ?? ""}>
      {children}
    </AppShell>
  );
}
