"use client";

import { signOut } from "@/lib/auth/actions";

/** Log out, first stopping phone notifications on this device so the next person doesn't get them. */
export function SignOutButton({ label, className = "btn-secondary" }: { label: string; className?: string }) {
  async function action() {
    try {
      const reg = await navigator.serviceWorker?.getRegistration("/");
      const sub = await reg?.pushManager?.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }), keepalive: true });
        await sub.unsubscribe();
      }
    } catch {
      // Never block logging out.
    }
    await signOut();
  }
  return (
    <form action={action}>
      <button type="submit" className={className} data-testid="sign-out">
        {label}
      </button>
    </form>
  );
}
