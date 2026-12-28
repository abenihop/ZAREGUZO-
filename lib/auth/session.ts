import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole, UserRow } from "@/types/database";

/** `aal` is "aal2" once the session has passed the second login step (authenticator code). */
export type CurrentUser = { id: string; email: string | null; aal: string | null; profile: UserRow | null };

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
  const aal = typeof claims.aal === "string" ? claims.aal : null;
  return { id: claims.sub, email: (claims.email as string | undefined) ?? null, aal, profile };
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

/**
 * True only for an admin whose session has passed two-step login. Admin
 * powers (pages, actions and database rules) need both.
 */
export function isAdminSession(user: Pick<CurrentUser, "aal"> & { profile: Pick<UserRow, "role"> | null }) {
  return user.profile?.role === "admin" && user.aal === "aal2";
}

/** Where an admin goes to enter (or set up) their authenticator code. */
export const twoStepPath = (nextPath?: string) => `/two-step${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`;

/**
 * Use in pages/layouts that only some roles may open. Other roles get a 404.
 * Admins who signed in with only a password are sent to the two-step screen.
 */
export async function requireRole(roles: UserRole | UserRole[], nextPath?: string) {
  const user = await requireUser(nextPath);
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(user.profile.role)) notFound();
  if (user.profile.role === "admin" && !isAdminSession(user)) redirect(twoStepPath(nextPath));
  return user;
}

/** Use in Route Handlers and Server Actions: returns null instead of redirecting. */
export async function getActiveUserWithRole(roles: UserRole | UserRole[]) {
  const user = await getCurrentUser();
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!user?.profile || user.profile.account_status !== "active" || !allowed.includes(user.profile.role)) {
    return null;
  }
  if (user.profile.role === "admin" && !isAdminSession(user)) return null;
  return user as CurrentUser & { profile: UserRow };
}
