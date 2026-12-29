"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useState } from "react";

/** A backdrop photo that removes itself if it fails to load, so no broken-image icon shows. */
export function CtaSlide(props: Omit<ImageProps, "alt" | "onError" | "ref">) {
  const [failed, setFailed] = useState(false);
  // Catch a failure that happened before hydration.
  const check = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return null;
  return <Image {...props} alt="" ref={check} onError={() => setFailed(true)} />;
}
