"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Images, X, ZoomIn, ZoomOut } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";

/**
 * Item photos with a zoomable lightbox.
 * - grid:  thumbnails, 2 columns on phones, up to 5 on desktop (booking page)
 * - strip: one swipeable row of small thumbnails (dashboard cards)
 * - cover: the cover photo with a photo count (parcel cards)
 */
export function PhotoGallery({
  urls,
  alt,
  variant = "grid",
  unoptimized = false,
  coverBadge = true,
}: {
  urls: string[] | null | undefined;
  alt: string;
  variant?: "grid" | "strip" | "cover";
  /** For private, short-lived signed links: load directly, never through the image cache. */
  unoptimized?: boolean;
  /** Label the first photo "Cover" (item photos only). */
  coverBadge?: boolean;
}) {
  const t = useT();
  const photos = (urls ?? []).slice(0, 10);
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const open = (i: number) => {
    setIndex(i);
    setZoomed(false);
    dialog.current?.showModal();
  };
  const go = useCallback(
    (step: number) => {
      setZoomed(false);
      setIndex((i) => (i + step + photos.length) % photos.length);
    },
    [photos.length],
  );

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    d.addEventListener("keydown", onKey);
    return () => d.removeEventListener("keydown", onKey);
  }, [go]);

  if (photos.length === 0) return null;
  const label = (i: number) => t("photos.open", { n: i + 1, total: photos.length });

  return (
    <>
      {variant === "cover" ? (
        <button type="button" onClick={() => open(0)} aria-label={label(0)} className="relative block aspect-video w-full overflow-hidden rounded-lg border border-line bg-tint-blue">
          <Image src={photos[0]} alt={alt} unoptimized={unoptimized} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
          {photos.length > 1 && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold text-white">
              <Images aria-hidden className="h-3.5 w-3.5" /> {t("photos.count", { n: photos.length })}
            </span>
          )}
        </button>
      ) : (
        <ul
          className={
            variant === "grid"
              ? "grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5"
              : "-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]"
          }
        >
          {photos.map((src, i) => (
            <li key={src} className={variant === "strip" ? "shrink-0 snap-start" : undefined}>
              <button
                type="button"
                onClick={() => open(i)}
                aria-label={label(i)}
                className={`relative block overflow-hidden rounded-lg border border-line bg-tint-blue ${variant === "grid" ? "aspect-square w-full" : "h-16 w-16"}`}
              >
                <Image src={src} alt={i === 0 ? alt : ""} unoptimized={unoptimized} fill sizes={variant === "grid" ? "(min-width: 1024px) 20vw, (min-width: 640px) 25vw, 50vw" : "64px"} className="object-cover" />
                {coverBadge && i === 0 && photos.length > 1 && variant === "grid" && (
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-white/90 px-2 py-0.5 text-xs font-bold text-ink">{t("photos.cover")}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto h-dvh max-h-none w-screen max-w-none bg-black p-0 backdrop:bg-black"
        aria-label={alt}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-2 p-3 text-white">
            <span className="font-semibold">{t("photos.position", { n: index + 1, total: photos.length })}</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setZoomed((z) => !z)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/15" aria-label={zoomed ? t("photos.zoomOut") : t("photos.zoomIn")} aria-pressed={zoomed}>
                {zoomed ? <ZoomOut aria-hidden className="h-5 w-5" /> : <ZoomIn aria-hidden className="h-5 w-5" />}
              </button>
              <button type="button" onClick={() => dialog.current?.close()} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/15" aria-label={t("photos.close")}>
                <X aria-hidden className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="relative min-h-0 flex-1">
            <div className={`h-full ${zoomed ? "overflow-auto" : "flex items-center justify-center overflow-hidden"} p-3`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- full-size view; zoom shows the photo at its own size */}
              <img
                src={photos[index]}
                alt={alt}
                onClick={() => setZoomed((z) => !z)}
                className={zoomed ? "max-w-none cursor-zoom-out" : "max-h-full max-w-full cursor-zoom-in object-contain"}
              />
            </div>
            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white" aria-label={t("photos.prev")}>
                  <ChevronLeft aria-hidden className="h-6 w-6" />
                </button>
                <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white" aria-label={t("photos.next")}>
                  <ChevronRight aria-hidden className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
