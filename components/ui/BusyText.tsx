import type { ReactNode } from "react";

/** Small white (or current-colour) spinner for buttons. CSS only. */
export function Spinner({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`spinner ${className}`} />;
}

/**
 * Button content that swaps to a spinner + busy text while working, without
 * the button changing width: both labels sit in the same grid cell and the
 * hidden one still takes up space.
 */
export function BusyText({ busy, busyText, children }: { busy: boolean; busyText: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-grid items-center justify-items-center" aria-live="polite">
      <span className={`col-start-1 row-start-1 inline-flex items-center gap-2 ${busy ? "invisible" : ""}`} aria-hidden={busy || undefined}>
        {children}
      </span>
      <span className={`col-start-1 row-start-1 inline-flex items-center gap-2 ${busy ? "" : "invisible"}`} aria-hidden={!busy || undefined} data-testid={busy ? "busy" : undefined}>
        <Spinner />
        {busyText}
      </span>
    </span>
  );
}
