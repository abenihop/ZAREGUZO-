/**
 * Opens the phone's own share sheet. Returns "shared", "cancelled" (the
 * person closed it) or "unavailable" (no share sheet, or it failed, as it
 * often does on computers), so the caller can fall back to its own menu.
 */
export async function nativeShare(data: ShareData): Promise<"shared" | "cancelled" | "unavailable"> {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return "unavailable";
  // Computers' share dialogs are unreliable: use our own menu there.
  if (!window.matchMedia("(pointer: coarse)").matches) return "unavailable";
  if (typeof navigator.canShare === "function" && !navigator.canShare(data)) return "unavailable";
  try {
    await navigator.share(data);
    return "shared";
  } catch (e) {
    return (e as { name?: string })?.name === "AbortError" ? "cancelled" : "unavailable";
  }
}

/** Copies text; falls back to the old method where the clipboard API is blocked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    el.remove();
    return ok;
  }
}
