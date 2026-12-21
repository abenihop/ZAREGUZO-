import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { EmptyRow, FilterBar, PageTitle, Pager } from "@/components/admin/ui";
import type { AuditEntityType } from "@/types/database";

export const metadata: Metadata = { title: "Audit log" };
const PAGE = 50;
const TYPES: AuditEntityType[] = ["user", "kyc_document", "trip", "item", "match", "payment", "handover", "dispute", "hub"];

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : undefined);
  const type = TYPES.find((t) => t === one("type"));
  const entity = one("entity");
  const action = one("action")?.replace(/[%_,()]/g, "");
  const page = Math.max(1, Number(one("page")) || 1);

  const supabase = await createClient();
  let q = supabase.from("audit_log").select("*").order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE);
  if (type) q = q.eq("entity_type", type);
  if (entity && /^[0-9a-f-]{36}$/i.test(entity)) q = q.eq("entity_id", entity);
  if (action) q = q.ilike("action", `%${action}%`);
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);

  const actorIds = [...new Set(rows.map((r) => r.performed_by).filter((x): x is string => Boolean(x)))];
  const { data: actors } = actorIds.length ? await supabase.from("users").select("id, email").in("id", actorIds) : { data: [] };
  const who = (id: string | null) => (id ? (actors?.find((a) => a.id === id)?.email ?? id.slice(0, 8)) : "system");

  return (
    <>
      <PageTitle title="Audit log" hint="Every status change, admin action and handover. Entries cannot be edited or deleted." />
      <FilterBar>
        <div>
          <label htmlFor="type" className="field-label">Record type</label>
          <select id="type" name="type" defaultValue={type ?? ""} className="field-input">
            <option value="">All</option>
            {TYPES.map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="action" className="field-label">Action contains</label>
          <input id="action" name="action" defaultValue={action} placeholder="status_changed" className="field-input" />
        </div>
        <div>
          <label htmlFor="entity" className="field-label">Record id</label>
          <input id="entity" name="entity" defaultValue={entity} placeholder="uuid" className="field-input" />
        </div>
      </FilterBar>

      <div className="mt-6">
        {rows.length === 0 ? (
          <EmptyRow>No entries.</EmptyRow>
        ) : (
          <table className="rtable">
            <thead>
              <tr>
                <th scope="col">When (UTC)</th>
                <th scope="col">Record</th>
                <th scope="col">Action</th>
                <th scope="col">By</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label="When" className="whitespace-nowrap">{r.created_at.slice(0, 19).replace("T", " ")}</td>
                  <td data-label="Record">
                    <a href={`?entity=${r.entity_id}`} className="inline-flex min-h-11 items-center font-mono text-brand-600">{r.entity_type}:{r.entity_id.slice(0, 8)}</a>
                  </td>
                  <td data-label="Action" className="font-semibold">{r.action}</td>
                  <td data-label="By" className="break-all">{who(r.performed_by)}</td>
                  <td data-label="Details">
                    <code className="block max-w-md whitespace-pre-wrap break-all text-xs text-ink-muted">{JSON.stringify(r.metadata)}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} params={{ type, entity, action }} />
      </div>
    </>
  );
}
