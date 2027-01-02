/**
 * Database types for Zareguzo — hand-written to mirror supabase/migrations.
 * When connected to a project you can regenerate with:
 *   npx supabase gen types typescript --linked > types/database.generated.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole = "traveler" | "sender" | "hub_staff" | "admin";
export type KycStatus = "not_submitted" | "pending" | "approved" | "rejected";
export type AppLanguage = "en" | "am";
export type AccountStatus = "active" | "suspended" | "banned";
export type KycDocumentType = "passport" | "driving_licence" | "arc" | "travel_document" | "fayda" | "national_id";
/** Order used in currency pickers. Keep in step with the currency_code enum in the database. */
export const CURRENCY_CODES = ["GBP", "USD", "EUR", "CAD", "AED", "SAR", "SEK", "PLN", "ZAR", "CNY", "THB", "ETB"] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];
export type TripStatus = "open" | "matched" | "completed" | "cancelled";
export type ItemStatus = "open" | "matched" | "in_transit" | "delivered" | "cancelled" | "disputed";
export type MatchStatus =
  | "pending_traveller_approval" | "pending_payment" | "paid_escrow" | "handed_to_traveler" | "in_transit"
  | "delivered" | "disputed" | "cancelled" | "refunded";
export type HandoverType = "drop_off" | "collection";
export type PaymentMethod = "telebirr" | "chapa" | "paypal" | "card" | "bank_transfer" | "cash";
export type PaymentStatus = "pending" | "held_in_escrow" | "released" | "refunded" | "failed";
export type DisputeStatus = "open" | "under_review" | "resolved_traveler" | "resolved_sender" | "resolved_split" | "closed";
export type HubType = "partner_shop" | "owned_hub";
export type HubStatus = "active" | "inactive";
export type AuditEntityType = "user" | "trip" | "item" | "match" | "payment" | "dispute" | "handover" | "kyc_document" | "hub" | "payment_account" | "payout_details" | "city_request";
export type EmailStatus = "sent" | "failed";

export type SavedRecipientRow = { id: string; user_id: string; full_name: string; phone: string; email: string | null; last_used_at: string; created_at: string };
export type TravellerFollowRow = { follower_id: string; traveller_id: string; created_at: string };

export type UserRow = {
  id: string;
  email: string;
  phone: string | null;
  full_name: string;
  role: UserRole;
  country: string | null;
  avatar_url?: string | null;
  kyc_status: KycStatus;
  kyc_reviewed_by: string | null;
  kyc_reviewed_at: string | null;
  kyc_rejection_reason: string | null;
  preferred_language: AppLanguage;
  visa_status_confirmed: boolean;
  route_document_valid_confirmed: boolean;
  account_status: AccountStatus;
  status_reason: string | null;
  status_changed_by: string | null;
  status_changed_at: string | null;
  force_password_reset: boolean;
  email_verified: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  email_route_alerts: boolean;
  email_chat_reminders: boolean;
  email_news: boolean;
  email_news_consent_at: string | null;
  email_admin_summary: boolean;
  text_reminders: "off" | "sms" | "whatsapp";
  text_consent_at: string | null;
};

export type KycDocumentRow = {
  id: string;
  user_id: string;
  document_type: KycDocumentType;
  document_number: string;
  file_url: string | null;
  expiry_date: string | null;
  uploaded_at: string;
  reviewed_at: string | null;
  delete_after: string;
  deleted_at: string | null;
  selfie_file_url: string | null;
  selfie_uploaded_at: string | null;
  selfie_delete_after: string | null;
  selfie_deleted_at: string | null;
  name_match_confirmed: boolean;
  expiry_checked: boolean;
  face_match_confirmed: boolean;
  review_notes: string | null;
};

export type KycCheck = "name_match_confirmed" | "expiry_checked" | "face_match_confirmed";

export type TripRow = {
  id: string;
  traveler_id: string;
  departure_city: string;
  destination_city: string;
  flight_date: string;
  airline: string | null;
  available_kg: number;
  remaining_kg: number;
  price_per_kg: number;
  currency: CurrencyCode;
  traveller_note: string | null;
  status: TripStatus;
  created_at: string;
  updated_at: string;
};

export type ItemRow = {
  id: string;
  sender_id: string;
  description: string;
  weight_kg: number;
  photo_urls: string[];
  /** Where the parcel leaves from; null on items posted before both directions. */
  departure_city: string | null;
  destination_city: string;
  preferred_date: string | null;
  declared_value: number | null;
  prohibited_items_ack: boolean;
  sender_note: string | null;
  status: ItemStatus;
  created_at: string;
  updated_at: string;
};

export type MatchRow = {
  id: string;
  trip_id: string;
  item_id: string;
  traveler_id: string;
  sender_id: string;
  agreed_weight_kg: number;
  agreed_price: number;
  currency: CurrencyCode;
  status: MatchStatus;
  sender_contact_consent_at: string | null;
  traveler_contact_consent_at: string | null;
  contact_revealed_at: string | null;
  payment_reminder_sent_at: string | null;
  dropoff_reminder_sent_at: string | null;
  auto_cancelled_at: string | null;
  requested_weight_kg: number | null;
  requested_price: number | null;
  accepted_at: string | null;
  declined_at: string | null;
  decline_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type BusinessEnquiryRow = {
  id: string;
  company: string;
  contact_name: string;
  email: string;
  phone: string | null;
  country: string | null;
  routes: string | null;
  frequency: "one_off" | "monthly" | "weekly" | "daily" | null;
  items: string | null;
  message: string | null;
  status: "new" | "contacted" | "closed";
  admin_notes: string | null;
  handled_by: string | null;
  handled_at: string | null;
  created_at: string;
};

export type CityRequestRow = {
  id: string;
  from_city: string;
  to_city: string;
  email: string;
  user_id: string | null;
  locale: "en" | "am";
  created_at: string;
  notified_at: string | null;
  notified_by: string | null;
};

export type MatchRecipientRow = {
  match_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  track_token: string;
  notified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MatchCodesRow = {
  match_id: string;
  drop_off_code: string;
  collection_code: string;
  created_at: string;
};

export type HandoverRow = {
  id: string;
  match_id: string;
  handover_type: HandoverType;
  hub_id: string | null;
  confirmed_by_user_id: string;
  counterparty_user_id: string | null;
  signature_data: string | null;
  photo_url: string | null;
  notes: string | null;
  handover_at: string;
  created_at: string;
};

export type PaymentRow = {
  id: string;
  match_id: string;
  payer_id: string;
  payee_id: string;
  amount: number;
  currency: CurrencyCode;
  method: PaymentMethod;
  status: PaymentStatus;
  platform_fee: number;
  external_reference: string | null;
  held_at: string | null;
  released_at: string | null;
  release_notified_at: string | null;
  sender_reported_paid_at: string | null;
  sender_payment_note: string | null;
  refund_amount: number | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CancellationReason = "plans_changed" | "flight_changed" | "item_not_ready" | "other_person" | "other" | "parcel_refused";
export type CancellationStatus = "pending" | "approved" | "refused" | "withdrawn" | "closed";
export type CancellationRequestRow = {
  id: string;
  match_id: string;
  requested_by: string;
  reason: CancellationReason;
  details: string | null;
  status: CancellationStatus;
  refund_amount: number | null;
  decision_note: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
};

export type PayoutDetailsRow = {
  id: string;
  user_id: string;
  method: "bank_transfer" | "telebirr";
  currency: CurrencyCode;
  account_name: string;
  details: string;
  created_at: string;
  updated_at: string;
};

export type RouteAlertRow = {
  id: string;
  user_id: string;
  departure_city: string;
  destination_city: string;
  date_from: string;
  date_to: string | null;
  min_kg: number | null;
  active: boolean;
  notified_count: number;
  last_notified_at: string | null;
  created_at: string;
};

export type ReferralCodeRow = { user_id: string; code: string; created_at: string };
export type ReferralRow = { referred_id: string; referrer_id: string; code: string; rewarded_at: string | null; created_at: string };

export type BlogPostRow = {
  id: string;
  slug: string;
  title_en: string;
  title_am: string | null;
  excerpt_en: string;
  excerpt_am: string | null;
  body_en: string;
  body_am: string | null;
  cover_url: string | null;
  cover_alt: string | null;
  status: "draft" | "published";
  published_at: string | null;
  author_id: string | null;
  created_at: string;
  updated_at: string;
};

export type AnalyticsEventRow = {
  id: number;
  created_at: string;
  kind: "pageview" | "event";
  name: string;
  referrer_host: string | null;
  visitor: string | null;
  device: "mobile" | "tablet" | "desktop" | null;
  country: string | null;
  locale: "en" | "am" | null;
};

export type CronTokenRow = { token_hash: string; expires_at: string };

export type DisputeRow = {
  id: string;
  match_id: string;
  raised_by_user_id: string;
  reason: string;
  evidence_urls: string[];
  status: DisputeStatus;
  resolved_by: string | null;
  resolution_notes: string | null;
  opened_at: string;
  resolved_at: string | null;
};

export type PaymentAccountRow = {
  id: string;
  method: "bank_transfer" | "telebirr" | "cash";
  currency: CurrencyCode | null;
  label: string;
  details: string;
  notes: string | null;
  active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type HubRow = {
  id: string;
  name: string;
  type: HubType;
  city: string;
  country: string;
  address: string | null;
  contact_phone: string | null;
  opening_hours: string | null;
  staff_user_ids: string[];
  status: HubStatus;
  created_at: string;
};

export type MessageRow = {
  id: string;
  match_id: string;
  /** Null for system lines ("Booking created." etc.), written by the database. */
  sender_id: string | null;
  body: string;
  contains_contact_info: boolean;
  system_event?: string | null;
  system_data?: Record<string, string> | null;
  sent_at: string;
  read_at: string | null;
  notified_at?: string | null;
};

export type NotificationRow = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  is_read: boolean;
  metadata: Record<string, unknown> | null;
  dedupe_key: string | null;
  created_at: string;
  pushed_at: string | null;
};

export type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device: string | null;
  created_at: string;
  last_success_at: string | null;
  failures: number;
};

export type AppSecretRow = { key: string; value: string; created_at: string };

export type PendingPushRow = Pick<NotificationRow, "id" | "user_id" | "type" | "title" | "body" | "link" | "metadata" | "created_at" | "is_read"> & { locale: string };

export type AuditLogRow = {
  id: string;
  entity_type: AuditEntityType;
  entity_id: string;
  action: string;
  performed_by: string | null;
  metadata: Json;
  created_at: string;
};

export type EmailLogRow = {
  id: string;
  user_id: string | null;
  to_email: string;
  template: string;
  resend_id: string | null;
  status: EmailStatus;
  error: string | null;
  created_at: string;
};

export type TextLogRow = {
  id: string;
  user_id: string | null;
  to_masked: string | null;
  channel: "sms" | "whatsapp";
  template: string;
  provider: string | null;
  provider_id: string | null;
  status: "sent" | "failed" | "skipped";
  error: string | null;
  created_at: string;
};

export type DeliveryPhotoRow = {
  id: string;
  match_id: string;
  path: string;
  added_by: "recipient";
  created_at: string;
};

export type SupportTopic = "payment" | "handover" | "item" | "booking" | "account" | "other";
export type SupportStatus = "open" | "answered" | "closed";
export type SupportTicketRow = {
  id: string;
  reference: string;
  user_id: string;
  match_id: string | null;
  topic: SupportTopic;
  subject: string;
  status: SupportStatus;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  closed_at: string | null;
};
export type SupportMessageRow = {
  id: string;
  ticket_id: string;
  author_id: string | null;
  from_team: boolean;
  body: string;
  created_at: string;
};

export type PayoutRow = {
  id: string;
  payment_id: string;
  match_id: string;
  traveller_id: string;
  amount: number;
  currency: CurrencyCode;
  method: "bank_transfer" | "telebirr" | "other";
  reference: string;
  paid_on: string;
  note: string | null;
  recorded_by: string | null;
  notified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ReviewRow = {
  id: string;
  match_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  hidden_at: string | null;
  hidden_by: string | null;
  hidden_reason: string | null;
  tags: string[];
};

export type PublicProfileRow = {
  id: string;
  display_name: string;
  role: UserRole;
  country: string | null;
  kyc_verified: boolean;
  avg_rating: number | null;
  review_count: number;
  member_since: string;
  avatar_url?: string | null;
  sender_avg_rating: number | null;
  sender_review_count: number;
};

/** Columns with database defaults become optional on insert. */
type Insertable<Row, Required extends keyof Row> = Pick<Row, Required> & Partial<Omit<Row, Required>>;

type Table<Row, Insert> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      users: Table<UserRow, Insertable<UserRow, "id" | "email">>;
      kyc_documents: Table<KycDocumentRow, Insertable<KycDocumentRow, "user_id" | "document_type" | "document_number">>;
      trips: Table<TripRow, Insertable<TripRow, "traveler_id" | "departure_city" | "flight_date" | "available_kg" | "price_per_kg">>;
      items: Table<ItemRow, Insertable<ItemRow, "sender_id" | "description" | "weight_kg" | "prohibited_items_ack">>;
      matches: Table<MatchRow, Insertable<MatchRow, "trip_id" | "item_id" | "traveler_id" | "sender_id" | "agreed_weight_kg" | "agreed_price" | "currency">>;
      business_enquiries: Table<BusinessEnquiryRow, Insertable<BusinessEnquiryRow, "company" | "contact_name" | "email">>;
      city_requests: Table<CityRequestRow, Insertable<CityRequestRow, "from_city" | "email">>;
      match_recipients: Table<MatchRecipientRow, Insertable<MatchRecipientRow, "match_id" | "full_name" | "phone">>;
      match_codes: Table<MatchCodesRow, Insertable<MatchCodesRow, "match_id" | "drop_off_code" | "collection_code">>;
      handovers: Table<HandoverRow, Insertable<HandoverRow, "match_id" | "handover_type" | "confirmed_by_user_id">>;
      payments: Table<PaymentRow, Insertable<PaymentRow, "match_id" | "payer_id" | "payee_id" | "amount" | "currency">>;
      disputes: Table<DisputeRow, Insertable<DisputeRow, "match_id" | "raised_by_user_id" | "reason">>;
      hubs: Table<HubRow, Insertable<HubRow, "name" | "city" | "country">>;
      messages: Table<MessageRow, Insertable<MessageRow, "match_id" | "sender_id" | "body">>;
      audit_log: Table<AuditLogRow, Insertable<AuditLogRow, "entity_type" | "entity_id" | "action">>;
      email_logs: Table<EmailLogRow, Insertable<EmailLogRow, "to_email" | "template" | "status">>;
      text_logs: Table<TextLogRow, Insertable<TextLogRow, "channel" | "template" | "status">>;
      payment_accounts: Table<PaymentAccountRow, Insertable<PaymentAccountRow, "method" | "label" | "details">>;
      payout_details: Table<PayoutDetailsRow, Insertable<PayoutDetailsRow, "user_id" | "method" | "currency" | "account_name" | "details">>;
      route_alerts: Table<RouteAlertRow, Insertable<RouteAlertRow, "user_id" | "departure_city">>;
      support_tickets: Table<SupportTicketRow, Insertable<SupportTicketRow, "user_id" | "topic" | "subject">>;
      support_messages: Table<SupportMessageRow, Insertable<SupportMessageRow, "ticket_id" | "body">>;
      cancellation_requests: Table<CancellationRequestRow, Insertable<CancellationRequestRow, "match_id" | "requested_by" | "reason">>;
      payouts: Table<PayoutRow, Insertable<PayoutRow, "payment_id" | "match_id" | "traveller_id" | "amount" | "currency" | "method" | "reference" | "paid_on">>;
      delivery_photos: Table<DeliveryPhotoRow, Insertable<DeliveryPhotoRow, "match_id" | "path">>;
      notifications: Table<NotificationRow, Insertable<NotificationRow, "user_id" | "type" | "title">>;
      push_subscriptions: Table<PushSubscriptionRow, Insertable<PushSubscriptionRow, "user_id" | "endpoint" | "p256dh" | "auth">>;
      app_secrets: Table<AppSecretRow, Insertable<AppSecretRow, "key" | "value">>;
      saved_recipients: Table<SavedRecipientRow, Insertable<SavedRecipientRow, "user_id" | "full_name" | "phone">>;
      traveller_follows: Table<TravellerFollowRow, Insertable<TravellerFollowRow, "follower_id" | "traveller_id">>;
      referral_codes: Table<ReferralCodeRow, Insertable<ReferralCodeRow, "user_id" | "code">>;
      referrals: Table<ReferralRow, Insertable<ReferralRow, "referred_id" | "referrer_id" | "code">>;
      blog_posts: Table<BlogPostRow, Insertable<BlogPostRow, "slug" | "title_en" | "excerpt_en" | "body_en">>;
      analytics_events: Table<AnalyticsEventRow, Insertable<AnalyticsEventRow, "kind" | "name">>;
      cron_tokens: Table<CronTokenRow, Insertable<CronTokenRow, "token_hash">>;
      reviews: Table<ReviewRow, Insertable<ReviewRow, "match_id" | "reviewer_id" | "reviewee_id" | "rating">>;
    };
    Views: {
      public_profiles: { Row: PublicProfileRow; Relationships: [] };
    };
    Functions: {
      create_match: { Args: { p_trip_id: string; p_item_id: string; p_weight_kg?: number | null }; Returns: string };
      get_match_codes: { Args: { p_match_id: string }; Returns: { drop_off_code: string; collection_code: string }[] };
      get_match_contacts: { Args: { p_match_id: string }; Returns: { user_id: string; full_name: string; email: string; phone: string | null }[] };
      confirm_handover: {
        Args: {
          p_match_id: string; p_type: HandoverType; p_code: string; p_hub_id?: string | null;
          p_signature_data?: string | null; p_photo_url?: string | null; p_notes?: string | null;
        };
        Returns: Json;
      };
      open_dispute: { Args: { p_match_id: string; p_reason: string; p_evidence_urls?: string[] }; Returns: string };
      resolve_dispute: { Args: { p_dispute_id: string; p_outcome: DisputeStatus; p_notes: string }; Returns: DisputeRow };
      admin_mark_payment_held: { Args: { p_payment_id: string; p_method: PaymentMethod; p_external_reference?: string | null }; Returns: PaymentRow };
      admin_release_payment: { Args: { p_payment_id: string }; Returns: PaymentRow };
      report_payment_sent: { Args: { p_match_id: string; p_note?: string | null }; Returns: string };
      analytics_summary: { Args: { p_days?: number }; Returns: Json };
      release_due_payments: { Args: { p_limit?: number }; Returns: { payment_id: string; payment_match_id: string }[] };
      admin_refund_payment: { Args: { p_payment_id: string; p_reason: string }; Returns: PaymentRow };
      my_referral_code: { Args: Record<string, never>; Returns: string };
      my_referral_stats: { Args: Record<string, never>; Returns: Json };
      referral_inviter: { Args: { p_code: string }; Returns: string | null };
      apply_referral: { Args: { p_user: string; p_code: string }; Returns: boolean };
      traveller_profile: { Args: { p_id: string }; Returns: Json };
      admin_set_review_hidden: { Args: { p_review: string; p_hidden: boolean; p_reason?: string | null }; Returns: undefined };
      delete_account: { Args: { p_user: string }; Returns: Json };
      set_match_recipient: { Args: { p_match: string; p_name: string; p_phone: string; p_email?: string | null }; Returns: Json };
      get_match_recipient: { Args: { p_match: string }; Returns: Json };
      notify: { Args: { p_user: string; p_type: string; p_title: string; p_body: string; p_link: string | null; p_meta?: Json; p_key?: string | null }; Returns: undefined };
      purge_old_notifications: { Args: Record<string, never>; Returns: number };
      claim_pending_pushes: { Args: { p_limit?: number }; Returns: PendingPushRow[] };
      traveller_trust: {
        Args: { p_ids: string[] };
        Returns: { id: string; deliveries_completed: number; reply_minutes: number | null; reply_samples: number; top_traveller: boolean }[];
      };
      push_health: { Args: Record<string, never>; Returns: { pg_net: boolean; configured: boolean; devices: number; members: number; last_sent: string | null } };
      open_route_counts: { Args: Record<string, never>; Returns: { departure_city: string; destination_city: string; travellers: number }[] };
      set_item_recipient: { Args: { p_item: string; p_name: string; p_phone: string; p_email?: string | null; p_save?: boolean }; Returns: undefined };
      recipient_tracking: { Args: { p_token: string }; Returns: Json };
      purge_old_recipients: { Args: Record<string, never>; Returns: number };
      support_ticket_create: { Args: { p_topic: string; p_subject: string; p_body: string; p_match_id?: string | null }; Returns: SupportTicketRow };
      support_reply: { Args: { p_ticket: string; p_body: string }; Returns: SupportTicketRow };
      support_set_status: { Args: { p_ticket: string; p_status: string }; Returns: SupportTicketRow };
      request_cancellation: { Args: { p_match: string; p_reason: string; p_details?: string | null }; Returns: string };
      withdraw_cancellation: { Args: { p_request: string }; Returns: undefined };
      admin_decide_cancellation: { Args: { p_request: string; p_approve: boolean; p_refund?: number | null; p_note?: string | null }; Returns: Json };
      record_payout: { Args: { p_payment_id: string; p_paid_on: string; p_method: string; p_reference: string; p_amount?: number | null; p_note?: string | null }; Returns: Json };
      recipient_photo_check: { Args: { p_token: string }; Returns: Json };
      recipient_photo_add: { Args: { p_token: string; p_path: string }; Returns: Json };
      delivery_photos_due: { Args: Record<string, never>; Returns: DeliveryPhotoRow[] };
      text_reminders_stop: { Args: { p_phone: string }; Returns: number };
      route_price_stats: { Args: { p_from: string; p_to: string; p_currency: CurrencyCode }; Returns: Json };
      sender_profile: { Args: { p_id: string }; Returns: Json };
      purge_old_enquiries: { Args: Record<string, never>; Returns: number };
      purge_old_city_requests: { Args: Record<string, never>; Returns: number };
      my_account_deletion_blockers: { Args: Record<string, never>; Returns: Json };
      claim_unread_chat_emails: { Args: { p_minutes?: number; p_throttle_minutes?: number }; Returns: Json };
      claim_route_alert_hits: { Args: { p_trip?: string | null }; Returns: Json };
      run_housekeeping: { Args: { p_payment_hours?: number; p_request_hours?: number }; Returns: Json };
      respond_to_booking_request: {
        Args: { p_match_id: string; p_accept: boolean; p_weight_kg?: number | null; p_price?: number | null; p_reason?: string | null };
        Returns: MatchRow;
      };
      kyc_set_check: { Args: { p_document_id: string; p_check: KycCheck; p_value: boolean }; Returns: KycDocumentRow };
      kyc_set_review_notes: { Args: { p_document_id: string; p_notes: string }; Returns: undefined };
      kyc_review_queue: { Args: { p_status: KycStatus; p_limit?: number }; Returns: Json };
      admin_review_kyc: { Args: { p_user_id: string; p_decision: KycStatus; p_reason?: string | null }; Returns: UserRow };
      admin_set_account_status: { Args: { p_user_id: string; p_status: AccountStatus; p_reason: string }; Returns: UserRow };
      log_admin_action: {
        Args: { p_actor_id: string; p_entity: AuditEntityType; p_entity_id: string; p_action: string; p_metadata?: Json };
        Returns: undefined;
      };
      mask_contact_info: { Args: { p_body: string }; Returns: { masked_body: string; has_contact: boolean }[] };
      is_admin: { Args: Record<string, never>; Returns: boolean };
      open_items_for_trip: {
        Args: { p_trip_id: string };
        Returns: {
          item_id: string; description: string; weight_kg: number; photo_urls: string[];
          preferred_date: string | null; sender_name: string; created_at: string;
          sender_id: string; sender_avg_rating: number | null; sender_review_count: number;
        }[];
      };
    };
    Enums: {
      user_role: UserRole;
      kyc_status: KycStatus;
      app_language: AppLanguage;
      account_status: AccountStatus;
      kyc_document_type: KycDocumentType;
      currency_code: CurrencyCode;
      trip_status: TripStatus;
      item_status: ItemStatus;
      match_status: MatchStatus;
      handover_type: HandoverType;
      payment_method: PaymentMethod;
      payment_status: PaymentStatus;
      dispute_status: DisputeStatus;
      hub_type: HubType;
      hub_status: HubStatus;
      audit_entity_type: AuditEntityType;
      email_status: EmailStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
