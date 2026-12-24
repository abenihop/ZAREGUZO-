import type { KycDocumentType } from "@/types/database";

/** ID documents offered for each signup country. The first one is the suggested default. */
export function kycTypesFor(country: string | null | undefined): KycDocumentType[] {
  switch (country) {
    case "United Kingdom":
      return ["passport", "driving_licence", "arc", "travel_document"];
    case "Ethiopia":
      return ["fayda", "passport", "national_id"];
    default:
      return ["passport", "national_id"];
  }
}

/** Fayda has no expiry; a national ID may not print one. Everything else must. */
export const expiryRequired = (t: KycDocumentType) => t !== "fayda" && t !== "national_id";

export const KYC_MAX_BYTES = 10 * 1024 * 1024;
export const KYC_MIME = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
export const SELFIE_MIME = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
