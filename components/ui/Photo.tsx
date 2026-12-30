"use client";

import Image from "next/image";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useState } from "react";

/** Site photos live in /public/images. Fills its (relatively positioned)
 * parent with object-cover; shows a plain light-blue panel if the file is
 * missing. */
export const PHOTOS = {
  portraitMan: { src: "/images/photo_2026-12-27_23-41-07.jpg" },
  portraitWoman: { src: "/images/photo_2026-12-27_23-41-04.jpg" },
  portraitTraveller: { src: "/images/photo_2026-12-27_23-41-02.jpg" },
  airportTraveller: { src: "/images/photo_2026-12-27_23-40-59.jpg" },
  shopPacking: { src: "/images/photo_2026-12-27_23-40-56.jpg" },
  motionTraveller: { src: "/images/photo_2026-12-27_23-40-54.jpg" },
  electronics: { src: "/images/photo_2026-12-27_23-40-52.jpg" },
  medical: { src: "/images/usecase-medical.jpg" },
  parts: { src: "/images/usecase-parts.jpg" },
  documents: { src: "/images/photo_2026-12-27_23-40-48.jpg" },
  handover: { src: "/images/photo_2026-12-27_23-40-46.jpg" },
  deliverPhone: { src: "/images/photo_2026-12-27_23-40-44.jpg" },
  suitcasePacking: { src: "/images/photo_2026-12-27_23-40-40.jpg" },
  sealingBox: { src: "/images/photo_2026-12-27_23-40-39.jpg" },
  couple: { src: "/images/photo_2026-12-27_23-40-36.jpg" },
  authSignup: { src: "/images/auth-signup.jpg" },
  clothes: { src: "/images/usecase-clothes.jpg" },
  gifts: { src: "/images/usecase-gifts.jpg" },
  food: { src: "/images/usecase-food.jpg" },
  laptop: { src: "/images/photo_2026-12-27_23-40-33.jpg" },
} as const;
export type PhotoKey = keyof typeof PHOTOS;

export function Photo({
  name,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  priority = false,
  className = "",
  position,
}: {
  name: PhotoKey;
  sizes?: string;
  priority?: boolean;
  className?: string;
  position?: string;
}) {
  const [failed, setFailed] = useState(false);
  const { t } = useLanguage();
  const p = PHOTOS[name];
  if (failed) return <div aria-hidden className={`absolute inset-0 bg-tint-blue ${className}`} />;
  return (
    <Image
      src={p.src}
      alt={t(`photoAlt.${name}`)}
      fill
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : "lazy"}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
      style={position ? { objectPosition: position } : undefined}
    />
  );
}
