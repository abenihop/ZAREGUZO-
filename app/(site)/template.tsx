/**
 * Re-mounts on every navigation, so each new page fades in quickly (140ms,
 * CSS only; skipped for visitors who prefer less motion). The navbar and
 * footer live in the layout and stay put, so there's never a white flash.
 */
export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
