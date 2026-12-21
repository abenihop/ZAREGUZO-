import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · Zareguzo" }, robots: { index: false } };

/** Admins only. Hub staff and everyone else get a 404, not a hint that it exists. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireRole("admin", "/admin");
  return (
    <div className="container-page py-8 lg:py-10">
      <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Zareguzo admin</p>
      <div className="mt-3">
        <AdminNav />
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
