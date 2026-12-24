import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { todayIso } from "@/lib/format";

/**
 * Daily data-retention job (scheduled in vercel.json).
 *  - ID documents: files are deleted from the kyc-documents bucket once
 *    delete_after (upload date + 30 days) is reached; the row keeps
 *    deleted_at as proof of deletion. Selfies (kyc-selfies bucket) follow the
 *    same rule using selfie_delete_after / selfie_deleted_at.
 *  - Dispute evidence: files are deleted 90 days after the dispute is resolved.
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
 */
export const dynamic = "force-dynamic";

const BATCH = 100;

export async function GET(request: NextRequest) {
  const secret = serverEnv.cronSecret();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const result = { kycDeleted: 0, selfiesDeleted: 0, evidenceCleared: 0, errors: [] as string[] };

  // ── ID documents ──
  for (let round = 0; round < 50; round++) {
    const { data: due, error } = await admin
      .from("kyc_documents")
      .select("id, file_url")
      .lte("delete_after", todayIso())
      .is("deleted_at", null)
      .limit(BATCH);
    if (error) {
      result.errors.push(error.message);
      break;
    }
    if (!due?.length) break;

    const paths = due.map((d) => d.file_url).filter((p): p is string => Boolean(p));
    if (paths.length) {
      const { error: rmError } = await admin.storage.from("kyc-documents").remove(paths);
      if (rmError) {
        result.errors.push(rmError.message);
        break; // try again tomorrow rather than mark files deleted that may still exist
      }
    }
    const { error: upError } = await admin
      .from("kyc_documents")
      .update({ deleted_at: new Date().toISOString(), file_url: null })
      .in("id", due.map((d) => d.id));
    if (upError) {
      result.errors.push(upError.message);
      break;
    }
    result.kycDeleted += due.length;
    if (due.length < BATCH) break;
  }

  // ── Selfies ──
  for (let round = 0; round < 50; round++) {
    const { data: due, error } = await admin
      .from("kyc_documents")
      .select("id, selfie_file_url")
      .lte("selfie_delete_after", todayIso())
      .is("selfie_deleted_at", null)
      .not("selfie_file_url", "is", null)
      .limit(BATCH);
    if (error) {
      result.errors.push(error.message);
      break;
    }
    if (!due?.length) break;
    const { error: rmError } = await admin.storage.from("kyc-selfies").remove(due.map((d) => d.selfie_file_url!));
    if (rmError) {
      result.errors.push(rmError.message);
      break;
    }
    const { error: upError } = await admin
      .from("kyc_documents")
      .update({ selfie_deleted_at: new Date().toISOString() })
      .in("id", due.map((d) => d.id));
    if (upError) {
      result.errors.push(upError.message);
      break;
    }
    result.selfiesDeleted += due.length;
    if (due.length < BATCH) break;
  }

  // ── Dispute evidence (90 days after resolution) ──
  const cutoff = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
  const { data: old, error: dError } = await admin
    .from("disputes")
    .select("id, evidence_urls")
    .lt("resolved_at", cutoff)
    .not("evidence_urls", "eq", "{}")
    .limit(BATCH);
  if (dError) result.errors.push(dError.message);
  for (const d of old ?? []) {
    const { error: rmError } = await admin.storage.from("dispute-evidence").remove(d.evidence_urls);
    if (rmError) {
      result.errors.push(rmError.message);
      continue;
    }
    const { error: upError } = await admin.from("disputes").update({ evidence_urls: [] }).eq("id", d.id);
    if (upError) result.errors.push(upError.message);
    else result.evidenceCleared += 1;
  }

  // ── Analytics: keep 13 months ──
  const analyticsCutoff = new Date(Date.now() - 395 * 864e5).toISOString();
  const { error: aErr } = await admin.from("analytics_events").delete().lt("created_at", analyticsCutoff);
  if (aErr) result.errors.push(aErr.message);

  return NextResponse.json(result, { status: result.errors.length ? 500 : 200 });
}
