import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";

/**
 * Scheduled endpoints accept either Vercel Cron's `Bearer $CRON_SECRET` or a
 * one-time token the GitHub workflow writes to public.cron_tokens (only its
 * hash is stored; valid once, for a few minutes).
 */
function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function cronAuthorised(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return false;
  const secret = serverEnv.cronSecret();
  if (secret && same(token, secret)) return true;
  if (!/^[0-9a-f]{64}$/.test(token)) return false;
  // One-time token: valid once, for a few minutes.
  const hash = createHash("sha256").update(token).digest("hex");
  const { data, error } = await createAdminClient()
    .from("cron_tokens")
    .delete()
    .eq("token_hash", hash)
    .gt("expires_at", new Date().toISOString())
    .select("token_hash");
  if (error) console.error("cron: token check failed:", error.message);
  return Boolean(data?.length);
}

