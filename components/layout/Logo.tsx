import Link from "next/link";

/** Blue route-and-plane mark + bold black wordmark. */
export function Logo({ className = "", onClick }: { className?: string; onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 font-extrabold tracking-tight text-ink ${className}`}
      aria-label="Zareguzo — home"
    >
      <svg viewBox="0 0 32 32" aria-hidden className="h-8 w-8 shrink-0">
        <rect width="32" height="32" rx="9" fill="#2563EB" />
        <path d="M7 23c4-1 6-4 9-8s6-6 9-7" fill="none" stroke="#BFDBFE" strokeWidth="2" strokeDasharray="2 3" strokeLinecap="round" />
        <path
          d="M24.6 6.4a1.3 1.3 0 0 1 1.8 1.8l-3.3 3.3 1.3 7.2-1.6 1.6-3-5.6-3 3 .3 2.2-1.2 1.2-1.4-2.7-2.7-1.4 1.2-1.2 2.2.3 3-3-5.6-3 1.6-1.6 7.2 1.3z"
          fill="#fff"
        />
      </svg>
      <span className="text-xl">Zareguzo</span>
    </Link>
  );
}
