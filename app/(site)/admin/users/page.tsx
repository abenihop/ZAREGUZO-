import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { EmptyRow, FilterBar, PageTitle, Pager, StatusBadge } from "@/components/admin/ui";
import type { AccountStatus, KycStatus, UserRole } from "@/types/database";

export const metadata: Metadata = { title: "Users" };
const PAGE = 25;
const ROLES: UserRole[] = ["traveler", "sender", "hub_staff", "admin"];
const STATUSES: AccountStatus[] = ["active", "suspended", "banned"];
const KYC: KycStatus[] = ["not_submitted", "pending", "approved", "rejected"];

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const q = one("q")?.replace(/[,()*%\\]/g, " ").trim();
  const role = ROLES.find((r) => r === one("role"));
  const status = STATUSES.find((s) => s === one("status"));
  const kyc = KYC.find((s) => s === one("kyc"));
  const page = Math.max(1, Number(one("page")) || 1);

  const supabase = await createClient();
  let query = supabase
    .from("users")
    .select("id, full_name, email, phone, role, country, kyc_status, account_status, created_at, last_login_at")
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE); // one extra row tells us there is another page
  if (q) query = query.or(`email.ilike.*${q}*,full_name.ilike.*${q}*,phone.ilike.*${q}*`);
  if (role) query = query.eq("role", role);
  if (status) query = query.eq("account_status", status);
  if (kyc) query = query.eq("kyc_status", kyc);
  const { data } = await query;
  const rows = (data ?? []).slice(0, PAGE);

  return (
    <>
      <PageTitle title="Users" hint="Suspend, reactivate, reset passwords and change emails. Every change needs a reason and is written to the audit log." />
      <FilterBar>
        <div>
          <label htmlFor="q" className="field-label">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name, email or phone" className="field-input" />
        </div>
        <div>
          <label htmlFor="role" className="field-label">Role</label>
          <select id="role" name="role" defaultValue={role ?? ""} className="field-input">
            <option value="">All</option>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="status" className="field-label">Account</label>
          <select id="status" name="status" defaultValue={status ?? ""} className="field-input">
            <option value="">All</option>
            {STATUSES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="kyc" className="field-label">ID check</label>
          <select id="kyc" name="kyc" defaultValue={kyc ?? ""} className="field-input">
            <option value="">All</option>
            {KYC.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
          </select>
        </div>
      </FilterBar>

      <div className="mt-6">
        {rows.length === 0 ? (
          <EmptyRow>No users match these filters.</EmptyRow>
        ) : (
          <table className="rtable">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">ID check</th>
                <th scope="col">Account</th>
                <th scope="col">Joined</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td data-label="">
                    <Link href={`/admin/users/${u.id}`} className="inline-flex min-h-11 items-center font-bold text-brand-600">
                      {u.full_name || "(no name)"}
                    </Link>
                  </td>
                  <td data-label="Email" className="break-all">{u.email}</td>
                  <td data-label="Role">{u.role}</td>
                  <td data-label="ID check"><StatusBadge status={u.kyc_status} /></td>
                  <td data-label="Account"><StatusBadge status={u.account_status} /></td>
                  <td data-label="Joined">{formatDate(u.created_at.slice(0, 10), "en", false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} hasMore={(data?.length ?? 0) > PAGE} params={{ q, role, status, kyc }} />
      </div>
    </>
  );
}
