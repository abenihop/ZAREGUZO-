"use client";

import Image from "next/image";
import { useState } from "react";

/** Site photos live in /public/images. Fills its (relatively positioned)
 * parent with object-cover; shows a plain light-blue panel if the file is
 * missing. */
export const PHOTOS = {
  portraitMan: { src: "/images/photo_2026-12-27_23-41-07.jpg", alt: "Smiling man against a dark background" },
  portraitWoman: { src: "/images/photo_2026-12-27_23-41-04.jpg", alt: "Smiling Ethiopian woman with a green beaded earring" },
  portraitTraveller: { src: "/images/photo_2026-12-27_23-41-02.jpg", alt: "Young man smiling outdoors, in black and white" },
  airportTraveller: { src: "/images/photo_2026-12-27_23-40-59.jpg", alt: "Smiling traveller with a suitcase and passport in a bright airport hall" },
  shopPacking: { src: "/images/photo_2026-12-27_23-40-56.jpg", alt: "Shop staff checking a tablet beside boxes ready to send" },
  motionTraveller: { src: "/images/photo_2026-12-27_23-40-54.jpg", alt: "Traveller pulling a black suitcase through a terminal" },
  electronics: { src: "/images/photo_2026-12-27_23-40-52.jpg", alt: "Phones, headphones, a power bank and accessories on a yellow background" },
  medical: { src: "/images/usecase-medical.jpg", alt: "Medicine bottles, tablets and face masks spilling from a brown paper bag" },
  parts: { src: "/images/usecase-parts.jpg", alt: "Metal car and engine spare parts, including a pump, a pulley and brake pads" },
  documents: { src: "/images/photo_2026-12-27_23-40-48.jpg", alt: "A stack of documents and folders on a desk" },
  handover: { src: "/images/photo_2026-12-27_23-40-46.jpg", alt: "A parcel being handed from one person to another" },
  deliverPhone: { src: "/images/photo_2026-12-27_23-40-44.jpg", alt: "Photographing a parcel label with a smartphone to confirm delivery" },
  suitcasePacking: { src: "/images/photo_2026-12-27_23-40-40.jpg", alt: "An open suitcase being packed with clothes and a small gift" },
  sealingBox: { src: "/images/photo_2026-12-27_23-40-39.jpg", alt: "Hands sealing a cardboard box with a tape gun" },
  couple: { src: "/images/photo_2026-12-27_23-40-36.jpg", alt: "Smiling couple at the airport with a yellow suitcase" },
  authSignup: { src: "/images/auth-signup.jpg", alt: "Traveller in a light hoodie standing with a suitcase and duffel bag at the airport." },
  clothes: { src: "/images/usecase-clothes.jpg", alt: "An open suitcase packed with clothes, shoes, sunglasses and a watch" },
  gifts: { src: "/images/usecase-gifts.jpg", alt: "Parcels wrapped in brown paper and tied with twine" },
  food: { src: "/images/usecase-food.jpg", alt: "Brown paper bags on a wooden kitchen counter" },
  laptop: { src: "/images/photo_2026-12-27_23-40-33.jpg", alt: "Young woman smiling on a sofa while using a laptop" },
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
  const p = PHOTOS[name];
  if (failed) return <div aria-hidden className={`absolute inset-0 bg-tint-blue ${className}`} />;
  return (
    <Image
      src={p.src}
      alt={p.alt}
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
