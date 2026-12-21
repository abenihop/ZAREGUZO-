"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/kyc", label: "KYC review" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/matches", label: "Bookings" },
  { href: "/admin/disputes", label: "Disputes" },
  { href: "/hub", label: "Handovers" },
  { href: "/admin/hubs", label: "Hubs" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/emails", label: "Emails" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 border-b border-line">
        {LINKS.map((l) => {
          const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold ${
                  active ? "border-brand-500 text-brand-600" : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
