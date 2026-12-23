/**
 * Browser-side clean-up of an image before upload: phone photos are often
 * 5–15 MB, and some browsers report no file type (or HEIC, which only Safari
 * can display). Any image the browser can decode is redrawn as a JPEG no wider
 * than `maxSide` px, which keeps ID text sharp and the file around 0.5–2 MB.
 * PDFs, and images the browser can't decode, are returned unchanged.
 */

const EXT_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
};

/** The file's type, falling back to its extension when the browser reports none. */
export function fileMime(file: File): string {
  const type = file.type.toLowerCase();
  // Some phones label photos as a generic binary file, or not at all.
  if (type && type !== "application/octet-stream") return type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_MIME[ext] ?? "";
}

async function decode(file: File): Promise<{ draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; width: number; height: number } | null> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { draw: (ctx, w, h) => ctx.drawImage(bmp, 0, 0, w, h), width: bmp.width, height: bmp.height };
  } catch {
    // Older Safari: fall back to an <img> element.
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      return { draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h), width: img.naturalWidth, height: img.naturalHeight };
    } catch {
      return null;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
}

export async function prepareImage(file: File, maxSide = 2400, quality = 0.85): Promise<{ file: File; mime: string }> {
  const mime = fileMime(file);
  // An unknown type ("") may still be a photo: try to decode it.
  if (mime === "application/pdf" || (mime !== "" && !mime.startsWith("image/"))) return { file, mime };

  const decoded = await decode(file);
  if (!decoded || !decoded.width || !decoded.height) return { file, mime };

  const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
  const w = Math.round(decoded.width * scale);
  const h = Math.round(decoded.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { file, mime };
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  decoded.draw(ctx, w, h);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) return { file, mime };
  const name = `${file.name.replace(/\.[^.]+$/, "") || "document"}.jpg`;
  return { file: new File([blob], name, { type: "image/jpeg" }), mime: "image/jpeg" };
}
