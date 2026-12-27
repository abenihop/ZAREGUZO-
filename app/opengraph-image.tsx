import { ogCard, OG_SIZE } from "@/lib/og/card";

export const alt = "Zareguzo: send parcels to Ethiopia with verified travellers";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    eyebrow: "Send it with today's journey",
    title: "Send parcels home to Ethiopia with a verified traveller",
    subtitle: "Our deliveries are affordable price. You agree the price, and your payment is held in escrow until collection.",
  });
}
