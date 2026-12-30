import { BadgeCheck, Banknote, Bell, Camera, CheckCircle2, ClipboardCheck, Clock, MessageSquare, Package, Plane, Scale, ShieldCheck, Users, XCircle, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  kyc_approved: BadgeCheck,
  kyc_rejected: BadgeCheck,
  new_match: Users,
  booking_request: ClipboardCheck,
  request_accepted: CheckCircle2,
  request_declined: XCircle,
  request_expired: Clock,
  request_withdrawn: XCircle,
  payment_held: ShieldCheck,
  payment_released: ShieldCheck,
  payout_paid: Banknote,
  handed: Package,
  delivered: Package,
  collection_photo: Camera,
  new_message: MessageSquare,
  dispute_opened: Scale,
  dispute_resolved: Scale,
  booking_cancelled: XCircle,
  trip_posted: Plane,
  route_alert: Plane,
};

export function NotificationIcon({ type }: { type: string }) {
  const Icon = ICONS[type] ?? Bell;
  return (
    <span aria-hidden className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-50 text-brand-600">
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </span>
  );
}
