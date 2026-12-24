"use client";

import { useRef } from "react";
import { X, ZoomIn } from "lucide-react";

/**
 * A photo in a fixed-shape frame; tap or click to see it full screen.
 * Used for ID and selfie previews (signed or local URLs, so a plain <img>).
 */
export function ZoomImage({ src, alt, label, closeLabel, zoomLabel, fit = "cover" }: {
  src: string;
  alt: string;
  label: string;
  closeLabel: string;
  zoomLabel: string;
  fit?: "cover" | "contain";
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 text-sm font-bold">{label}</figcaption>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-card border border-line bg-surface"
        aria-label={`${label}: ${zoomLabel}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL or a local preview */}
        <img src={src} alt={alt} loading="lazy" decoding="async" className={`h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`} />
        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">
          <ZoomIn aria-hidden className="h-3.5 w-3.5" /> {zoomLabel}
        </span>
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto h-dvh max-h-none w-screen max-w-none bg-black/90 p-0 backdrop:bg-black/80"
        aria-label={label}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 p-3 text-white">
            <span className="truncate font-semibold">{label}</span>
            <button type="button" onClick={() => dialog.current?.close()} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/15" aria-label={closeLabel}>
              <X aria-hidden className="h-5 w-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- full-size view of the same image */}
            <img src={src} alt={alt} className="mx-auto h-full max-h-full w-auto max-w-full object-contain" />
          </div>
        </div>
      </dialog>
    </figure>
  );
}
