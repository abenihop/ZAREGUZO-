"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/kyc", label: "KYC review" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/matches", label: "Bookings" },
  { href: "/admin/referrals", label: "Referrals" },
  { href: "/admin/payouts", label: "Payouts" },
  { href: "/admin/cancellations", label: "Cancellations" },
  { href: "/admin/disputes", label: "Disputes" },
  { href: "/hub", label: "Handovers" },
  { href: "/admin/payment-details", label: "Payment details" },
  { href: "/admin/exports", label: "Exports" },
  { href: "/admin/hubs", label: "Hubs" },
  { href: "/admin/support", label: "Support" },
  { href: "/admin/enquiries", label: "Enquiries" },
  { href: "/admin/city-requests", label: "City requests" },
  { href: "/admin/blog", label: "Blog" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/emails", label: "Emails" },
  { href: "/dashboard/profile", label: "My profile" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <div className="relative">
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
      {/* Fade on the right edge shows that the tabs scroll sideways on small screens. */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 -right-4 w-10 bg-gradient-to-l from-white lg:hidden" />
    </div>
  );
}
