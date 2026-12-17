import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole, UserRow } from "@/types/database";

export type CurrentUser = { id: string; email: string | null; profile: UserRow | null };

/**
 * The signed-in user for this request (deduplicated per render).
 * `profile` is null when the account is not active, because RLS hides it.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const { data: profile } = await supabase.from("users").select("*").eq("id", claims.sub).maybeSingle();
  return { id: claims.sub, email: (claims.email as string | undefined) ?? null, profile };
});

/** Use in pages/layouts: signed-in AND active, otherwise redirect to login. */
export async function requireUser(nextPath?: string): Promise<CurrentUser & { profile: UserRow }> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
  }
  if (!user.profile || user.profile.account_status !== "active") {
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/login?error=account_suspended");
  }
  if (user.profile.force_password_reset) {
    redirect("/reset-password?forced=1");
  }
  return user as CurrentUser & { profile: UserRow };
}

/** Use in pages/layouts that only some roles may open. Other roles get a 404. */
export async function requireRole(roles: UserRole | UserRole[], nextPath?: string) {
  const user = await requireUser(nextPath);
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(user.profile.role)) notFound();
  return user;
}

/** Use in Route Handlers and Server Actions: returns null instead of redirecting. */
export async function getActiveUserWithRole(roles: UserRole | UserRole[]) {
  const user = await getCurrentUser();
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!user?.profile || user.profile.account_status !== "active" || !allowed.includes(user.profile.role)) {
    return null;
  }
  return user as CurrentUser & { profile: UserRow };
}
