"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const token = z.string().regex(/^[a-f0-9]{64}$/);
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
type Err = "not_found" | "not_collected" | "too_late" | "limit" | "invalid" | "upload";

/** Recipient (no account): returns a one-time upload link for one photo, if the tracking link allows it. */
export async function startRecipientPhoto(t: string, mime: string): Promise<{ ok: true; path: string; uploadToken: string } | { ok: false; error: Err }> {
  if (!token.safeParse(t).success || !EXT[mime]) return { ok: false, error: "invalid" };
  const admin = createAdminClient();
  const { data } = await admin.rpc("recipient_photo_check", { p_token: t });
  const r = data as { ok: boolean; error?: Err; match_id?: string } | null;
  if (!r?.ok || !r.match_id) return { ok: false, error: r?.error ?? "not_found" };
  const path = `${r.match_id}/recipient-${crypto.randomUUID()}.${EXT[mime]}`;
  const { data: up, error } = await admin.storage.from("handover-photos").createSignedUploadUrl(path);
  if (error || !up) return { ok: false, error: "upload" };
  return { ok: true, path, uploadToken: up.token };
}

/** Records the photo once the file is uploaded. */
export async function finishRecipientPhoto(t: string, path: string): Promise<{ ok: boolean; error?: Err }> {
  if (!token.safeParse(t).success || !/^[0-9a-f-]{36}\/recipient-[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path)) return { ok: false, error: "invalid" };
  const admin = createAdminClient();
  const [folder, file] = path.split("/");
  const { data: found } = await admin.storage.from("handover-photos").list(folder, { search: file, limit: 1 });
  if (!found?.some((f) => f.name === file)) return { ok: false, error: "upload" };
  const { data } = await admin.rpc("recipient_photo_add", { p_token: t, p_path: path });
  const r = data as { ok: boolean; error?: Err; match_id?: string } | null;
  if (!r?.ok || r.match_id !== folder) {
    await admin.storage.from("handover-photos").remove([path]);
    return { ok: false, error: r?.error ?? "invalid" };
  }
  return { ok: true };
}
