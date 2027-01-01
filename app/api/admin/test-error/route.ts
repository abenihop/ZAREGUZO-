import { requireRole } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** Admin-only: throws on purpose so you can see a report arrive in Sentry. */
export async function GET() {
  await requireRole("admin", "/admin");
  throw new Error(`Zareguzo test error (sent from Admin → Setup check at ${new Date().toISOString()})`);
}
