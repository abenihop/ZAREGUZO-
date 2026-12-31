export type OAuthProvider = "google" | "apple";

/** Short-lived cookie with the sign-up choices (role, invite code) for /auth/callback. */
export const OAUTH_INTENT_COOKIE = "zg_oauth";

/**
 * Providers to show, from NEXT_PUBLIC_AUTH_PROVIDERS ("google,apple").
 * Switch one on only after it is set up in Supabase → Authentication → Providers.
 */
export function enabledProviders(): OAuthProvider[] {
  return (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is OAuthProvider => s === "google" || s === "apple");
}
