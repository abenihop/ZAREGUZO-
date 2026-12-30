# Zareguzo: project overview

A peer-to-peer parcel delivery marketplace. Senders in the UK, US, Canada, Europe, the Gulf and South Africa send items to Addis Ababa with ID-verified travellers who have spare luggage space. Payment is held in escrow until the parcel is collected.

- **Live site:** https://www.zareguzo.site
- **Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Supabase (Postgres, Auth, Storage), Resend + React Email.
- **Deployment:** see [deployment.md](deployment.md). **Payments:** see [payments-handoff.md](payments-handoff.md).

---

## 1. Folder structure

```
app/
  layout.tsx                    Fonts (Inter + Noto Sans Ethiopic), language provider, site metadata
  sitemap.ts, robots.ts         SEO (private areas excluded)
  (site)/                       Every page shares the navbar and footer
    page.tsx                    Homepage
    how-it-works/ pricing/ about/ trust-safety/ business/ help/ blog/
    terms/ privacy/ cookies/ carrier-agreement/ equality-diversity/
    routes/                     /routes (all routes) and /routes/[from]-to-[to]
    live-journeys/              Traveller search + /live-journeys/[tripId] (book)
    post/item, post/trip        Post forms
    login/ signup/ forgot-password/ reset-password/
    dashboard/                  Sender + traveller dashboard, kyc/, matches/[id] (booking page), trips/[id]
    hub/                        Hub staff handover screen
    admin/                      Overview + setup check, kyc, users, matches, disputes, hubs, audit, emails
  auth/confirm/route.ts         Where every email link lands
  api/emails/test               Admin-only email test
  api/cron/kyc-purge            Daily deletion of ID files and old dispute evidence
  api/cron/release-escrow       Hourly automatic escrow release (GitHub workflow; Vercel daily fallback)
  api/webhooks/{chapa,telebirr,paypal,stripe}   Payment webhook stubs (do nothing yet)
components/                     UI by area: layout, home, content, journeys, post, match, kyc, hub, admin, auth, i18n
lib/
  site.ts                       Company details (TODO_PLACEHOLDER), navigation, CITIES (22 cities)
  routes-data.ts                ROUTES (20 route pages): price, time, region, direct flight, related routes
  corridors.ts                  The 6 homepage corridor cards + live traveller counts
  env.ts                        Environment variables
  supabase/                     Browser, server (per request, with access rules) and admin (service role) clients
  auth/                         Session helpers, sign up/in/out, password reset
  admin/                        Admin actions (KYC review, users, escrow, disputes, hubs, roles)
  marketplace/                  Post item/trip, booking, chat, handovers, notifications
  kyc/                          ID upload rules by country
  email/                        Resend wrapper, 13 bilingual templates, email_logs
  payments/                     PaymentProvider, ManualPaymentProvider, gateway stubs, webhook helper
  i18n/messages/{en,am}.json    All site text in English and Amharic
supabase/
  migrations/                   Tables, functions & triggers, access rules, storage, later changes
  seed.sql                      The 7 hubs
  tests/                        Business-rule tests, run on every database change
scripts/                        seed.ts (development data), make-admin.ts
types/database.ts               Database types, CURRENCY_CODES
docs/                           This file, deployment.md, payments-handoff.md
.github/workflows/              database.yml (migrations), ci.yml (pull request checks)
```

## 2. Database

The 12 tables from the brief (`users`, `kyc_documents`, `trips`, `items`, `matches`, `handovers`, `payments`, `disputes`, `hubs`, `messages`, `audit_log`, `email_logs`) plus:

- `match_codes`: the drop-off and collection codes, hidden from the traveller.
- `reviews`: one review per side per completed booking; the average shows on traveller cards.

Differences from the brief, all agreed during the build: no `password_hash` (Supabase Auth stores passwords); `matches` has `sender_contact_consent_at` and `traveler_contact_consent_at`; `audit_entity_type` includes `kyc_document` and `hub`; a fourth storage bucket `dispute-evidence`; the currency list is GBP, USD, EUR, CAD, AED, SAR, SEK, PLN, ZAR, ETB.

## 3. Roles and the rules that protect them

The rules live **in the database** (functions, triggers and row-level security), so no page, API call or browser trick can skip them.

| Role | Can | Cannot |
|---|---|---|
| Member (`sender` or `traveler`) | One account does both: post own items and own trips, book travellers, accept/offer to carry, pay, chat, hand over with codes, confirm, dispute, review | Post anything before ID approval; be booked as traveller before both document ticks; book their own trip with their own item; post for others; see others' contact details before consent; see the handover codes of a parcel they carry |
| `hub_staff` | Confirm handovers at their own hubs (`/hub`) | See ID documents, admin screens, or create trips/items for anyone |
| `admin` | Everything in `/admin`: KYC review, users, payments, escrow, disputes, hubs, audit log | Create trips/items for users; release escrow early |

- **One account for sending and travelling** (migration `20261229005200_unified_accounts.sql`, `lib/auth/member.ts`). The sign-up choice ("Send items" / "Travel and earn") is stored as `users.role` but only decides which side the dashboard shows first and where the sign-up lands; it never locks the account. The dashboard shows both sides: the chosen one in full, the other in full once used, otherwise as a one-line prompt. Staff roles are set by an admin.
- **Account status:** suspended or banned accounts are blocked by every access rule, can't be matched, and are banned in Supabase Auth so they can't log in. Suspending needs a reason; it's audited and emailed.
- **Admin user tools** (`/admin/users/[id]`): suspend/reactivate with reason, send a password reset (Supabase link, Zareguzo email), change email with reason (audited, both addresses notified), change role.
- **Two-step login for admins:** every admin login needs a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…) as well as the password. The first login after this was added shows a QR code to link the app (`/two-step`). Until the code is entered, the admin is treated as an ordinary member: the admin pages redirect to `/two-step`, admin actions are refused, and the database's `is_admin()` is false (it needs `aal2` in the login token). Uses Supabase Auth's built-in TOTP MFA, which is on by default (Supabase → Authentication → Multi-Factor). If an admin loses their phone, another admin uses **Reset two-step login** on their page in Admin → Users (audited, and the admin is emailed). If the **only** admin loses their phone: Supabase → Authentication → Users → that user → remove the MFA factor, then log in and scan a new QR code.
- **Matching** needs: traveller ID approved, visa and route-document boxes both ticked, both accounts active, trip open with space, weight ≤ space left. Space is reserved at booking and returned on cancel or refund.
- **Contact details** are hidden until payment is in escrow **and** both people tap Share. Until then, phone numbers and emails in chat are masked by the database.
- **Handovers** need the sender's 6-digit drop-off code, then the recipient's collection code. Five wrong codes in an hour locks the booking.
- **Escrow release** needs a collection handover, 24 hours passed and no open dispute. This is enforced even for the service role.
- **Audit log:** every status change (users, KYC, trips, items, bookings, payments, disputes, handovers, hubs) is recorded with who did it.

## 4. Payments (placeholder)

No gateway is integrated, by design. `ManualPaymentProvider` is the working default:

- **Where travellers are paid:** travellers add a bank account or telebirr number at **/dashboard/payout** (`payout_details`; only the owner can change it, the owner and admins can read it, every change is audited). The admin payout email and the booking page show it once escrow is released.
- **Where senders pay:** admins enter bank, telebirr and cash-hub details under **Admin → Payment details**. The booking page and the "How to pay" email show the active ones for the booking's currency. Every change is in the audit log.

1. The sender picks a method (bank transfer, telebirr or cash today) and gets a reference like `ZG-1A2B3C4D`.
2. Staff email the account details (they aren't on the site yet).
3. An admin clicks **Mark as paid** on the booking and enters the transaction reference. The payment becomes `held_in_escrow`.
4. After collection + 24 hours with no open dispute, the hourly **Release escrow** workflow releases the payment, emails the traveller and sends admins a list of payouts to make. Admins can also click **Release** (or **Refund** with a reason) by hand.

**Amharic legal and company pages:** Terms, Privacy, Cookies, Carrier Agreement and Equality & Diversity have Amharic versions in `components/content/am/` (shown when the visitor picks አማርኛ, with a note that the English version applies if they differ). About and For Business keep both languages in a `COPY` object in the page. When you change a legal page, change its Amharic file too, and have both reviewed.

**Saved recipients and favourite travellers:** naming a recipient on a booking also saves them to `saved_recipients` (trigger on `match_recipients`, up to 20 per sender, most recent first); the recipient form offers them as one-tap chips. `traveller_follows` (♥ Follow on `/travellers/<id>`, up to 50): when a verified traveller posts a trip, `notifyFollowers` (`lib/marketplace/follow-notify.ts`, run after `notifyRouteAlerts`) sends `followed_trip`, which shares the route-alerts email opt-out. Members manage both at `/dashboard/saved`. Both are removed when an account is deleted.

**Price suggestions:** the trip form (`components/post/TripForm.tsx`) calls `getPriceSuggestion` (`lib/marketplace/price-actions.ts`) → `route_price_stats(from, to, currency)`: the middle range (25th–75th percentile, rounded to 0.5) of price per kg for that route and currency over the last 180 days, only with 3+ trips, else across all routes in that currency, else nothing. Signed-in members only. The traveller can tap "Use £8" for the typical price, and gets a gentle warning when their price is over twice the top of the range or under half the bottom.

**Admin daily summary:** Vercel cron `/api/cron/admin-summary` at 06:07 UTC (`lib/admin/daily-summary.ts`) emails each active admin with `email_admin_summary` on: the last 24 hours (sign-ups, bookings, payments into escrow, collections, releases, cancellations), what's waiting (ID checks, payments to check, open disputes, new enquiries, unpaid bookings) and urgent items (reported payments, disputes open over a day, 5+ ID checks). Skipped on a completely quiet day and never sent twice within 20 hours (checked in `email_logs`). Admins turn it off in Email settings.

**Sender ratings:** after delivery each side rates the other (1–5 stars, optional quick tags from `lib/reviews.ts`, optional comment; `reviews.tags`, checked against an allowed list). Ratings are split by role: `public_profiles.avg_rating`/`review_count` and `traveller_profile()` count only reviews from bookings the member carried; `sender_avg_rating`/`sender_review_count` and `sender_profile()` only bookings they sent. Sender profiles (`/senders/<id>`) are for signed-in members only (not public). Travellers see the sender's rating and profile link on booking requests, the booking page and matching parcels for their trip (`open_items_for_trip` returns it). Admin review hiding applies to both.

**Business enquiries:** form on `/business#enquiry` (`components/business/EnquiryForm.tsx`, `lib/business/actions.ts`). The server inserts into `business_enquiries` with the service role (members and visitors have no direct access), after spam checks: hidden honeypot field, at least 3 seconds on the page, at most 3 enquiries per email per day and 50 per hour overall. It emails the team at `SITE.email` (`business_enquiry`) and the company a confirmation (`enquiry_received`). Admins handle them at `/admin/enquiries` (status new/contacted/closed and team notes; who and when stamped by trigger, audited `enquiry_updated`). Housekeeping deletes enquiries after 2 years (`purge_old_enquiries`).

**Request my city:** `components/city-requests/CityRequestForm.tsx` on `/routes#request`, on Live Journeys when a search for a city we have no route for finds nothing (pre-filled), and linked from the search's "no results". `lib/city-requests/actions.ts` inserts into `city_requests` with the service role after spam checks (honeypot, 2 seconds on the page, 5 per email per day, 100 per hour overall); one waiting request per email and route (unique index); a city we already cover links to its route page instead. The visitor gets `city_request_received`. Admins see the most requested routes at `/admin/city-requests` and press "Route is open" to send each waiting person `city_route_open` once (audited `city_route_opened`). Housekeeping deletes requests 90 days after that email, or after 2 years (`purge_old_city_requests`); account deletion removes them by account or email; they're included in the data export. New requests appear in the admin daily summary.

**Email settings:** `/dashboard/emails`. Optional emails (`lib/email/preferences.ts`: `route_alert` → `email_route_alerts`, `chat_unread` → `email_chat_reminders`) are skipped in `sendEmail` when the member has turned them off; `email_news` is opt-in (off by default, `email_news_consent_at` recorded) for future news/offers. Optional emails carry an Unsubscribe and Email settings footer and RFC 8058 `List-Unsubscribe` / `List-Unsubscribe-Post` headers. Links are signed with an HMAC of the service role key (rotating that key invalidates old links); `/unsubscribe` asks before acting (so mail-app link scanners can't unsubscribe), `/api/unsubscribe` (POST) applies it and audits `email_unsubscribed`. Account, booking, payment, handover, ID-check and dispute emails are always sent.

**Phase 1 operating model** (`20261229004500_phase1_direct_handover.sql`):
- **Contacts:** both people see each other's phone and email as soon as the payment is held in escrow (`contact_revealed_at` is set automatically on `paid_escrow`). Chat is masked until then.
- **Drop-off is direct:** the sender hands the parcel to the traveller in person. The traveller records it with the sender's drop-off code; admins and hub staff can also record it, with no hub. UK/US partner drop-off points are inactive (the public `/hubs` page shows "coming soon").
- **Refusing a parcel:** a traveller who checks the parcel and can't carry it asks to cancel with the reason "I checked the parcel and can't carry it" (`parcel_refused`, details required, audited). An admin decides the refund at `/admin/cancellations`.
- **Collection at the destination hub:** where the destination city has an active hub (Addis Ababa), only hub staff or admins can record the collection, after checking the recipient's ID/Fayda and collection code. On routes with no hub at the destination (UK rail feeders to Heathrow) the traveller still records it.
- **Turning hubs back on:** set a UK/US hub to active at `/admin/hubs`. Drop-offs there are still recorded as direct handovers; to require hub drop-off again, change `confirm_handover`.

**Cookie consent:** `components/consent/CookieConsent.tsx` shows a banner on the first visit (not on `/admin`) with equal **Accept all** / **Decline optional** buttons and **Manage settings** (essential always on, analytics switch off by default). The choice is saved in the browser as `zareguzo_cookie_consent` (`{ essential: true, analytics, timestamp }`, `lib/consent.ts`); the footer's **Cookie settings** link reopens the settings at any time. Visitor statistics (`components/analytics/PageTracker.tsx` → `/api/a`, cookieless) are only sent once analytics is allowed, and never with Do Not Track / Global Privacy Control. Anonymous product counters recorded on the server (`lib/analytics/track.ts`, e.g. "a booking was made") store nothing on the device and don't identify anyone, so they don't depend on the banner. The "Get the app" message waits until the banner has been answered.

**Micro-interactions (no libraries):** `lift` class for cards (2px lift and soft shadow on desktop hover only, never on touch); `BusyText` / `Spinner` (`components/ui/BusyText.tsx`) for busy buttons, which keeps the button width while showing a spinner; `BackToTop` on long reading pages, stacked above the support button and bottom bar; scroll reveal via `components/layout/RevealScript.tsx`: mark a block with `data-reveal`, or a grid with `data-reveal-stagger` (children fade in 60ms apart), once, off for reduced motion and in print. Actions confirm with toasts (`lib/toast.ts`).

**Nearby suggestions:** when Live Journeys finds nothing, or a route page has no trips yet, the empty state offers 2–3 one-tap chips for nearby routes that do have travellers, with live counts (`lib/nearby.ts`: city groups such as UK, US East, US West, Europe, Gulf, Asia; same direction, to or from Addis Ababa). If nothing nearby has travellers, it shows the busiest routes instead. Counts come from one grouped database call, `open_route_counts()` (migration `20261229005100_open_route_counts.sql`), which only counts verified, active travellers.

**Profile editing:** `/dashboard/profile` (linked from the dashboard header and the admin menu). Members change their full name, phone, country, preferred language and an optional profile photo; email stays read-only (changed by the team on request). Photos are shrunk in the browser to 600px, stored in the public `avatars` bucket under the member's own folder (migration `20261229005000_profile_photos.sql`; the database refuses any other link) and shown on public traveller profiles; replaced or removed photos, and the photo of a deleted account, are deleted. Role, ID status, account status and payout details can't be changed here. Each save writes `profile_updated` to the audit log with the fields changed.

**Notification centre:** the bell (navbar, signed-in members) and `/dashboard/notifications`. Rows live in `notifications` (migration `20261229004900_notifications.sql`), written by database triggers (ID decisions, bookings, payments, handover, collection, recipient photos, payouts, disputes, chat messages, followed travellers' trips) and by the route-alert job; each event once per person (`dedupe_key`), chat messages collapse into one notification per conversation until read. Members can only read theirs and mark them read; text is translated from `type` + `metadata` (`lib/notifications/text.ts`). Read ones are deleted after 90 days, unread after a year (daily housekeeping).

**Chat status lines:** booking, payment and dispute changes add a grey line to the booking chat ("Booking created.", "Payment received into escrow.", "Abebe has the parcel." …). They are `messages` rows with `sender_id` null and a `system_event` (migration `20261229004800_chat_system_messages.sql`), written only by database triggers, once per event, translated when shown, and never emailed. There is no "arrived at hub" event yet, so that line (`arrived_hub`) is ready but not used.

**Smarter post forms:** `components/post/SmartPost.tsx` adds "Recent" route chips (the member's last 3 routes from `/api/account/recent-routes`, plus routes remembered on the device) and a one-line price estimate. Ranges live in `lib/price-estimate.ts` (TODO_PLACEHOLDER: diaspora estimates; outbound ETB ranges run from the route's starting price to about 1.6x). Package sizes suggest 0.5 / 2 / 7 / 15 / 23 kg; "23KG and above" shows an optional exact weight.

**Send again:** delivered bookings (booking page and dashboard card) and saved recipients link to `/post/item?again=<booking>` or `?recipient=<saved>`. The item form opens as a new, fully editable draft (description, weights, route, note, photos as removable thumbnails; the prohibited-items box must be ticked again). An optional "Who collects it" is kept in `item_recipients` and copied onto the booking when the item is booked (migration `20261229004700_item_recipients.sql`). Old photos are only referenced, never deleted.

**Loading, empty states and toasts:** `loading.tsx` skeletons for Live Journeys, Blog and the dashboard, and a streamed skeleton for live trips on route pages (`components/ui/Skeleton.tsx`). `components/ui/EmptyState.tsx` is the shared "nothing here yet" block (`empty.*` keys). Short confirmations use `toast("toast.saved")` from `lib/toast.ts`, shown by `components/ui/Toaster.tsx` (top-right on desktop, top-centre under the header on phones, 2.5 s).

**Search and mobile bar:** site search (`components/search/SearchDialog.tsx`, `app/api/search/route.ts`) covers routes, open trips, blog articles and help pages, in English or Amharic city names. It opens from the navbar, the "/" key, the mobile menu and the mobile bar. On phones and tablets, public pages (list in `lib/mobile-bar.ts`) have a fixed Send · Travel · Search bar; booking pages have their own Timeline · Chat · Pay/Handover/Help bar. `/post?tab=send|travel` opens the homepage form on that tab.

**Support button and share buttons:** a floating help button (bottom right, `components/support/SupportWidget.tsx`) opens WhatsApp, Telegram and email links. Its numbers come from `NEXT_PUBLIC_WHATSAPP_NUMBER` and `NEXT_PUBLIC_TELEGRAM_USERNAME` in Vercel (redeploy after changing them, since `NEXT_PUBLIC_` values are built in); if either is empty that button is hidden. It is not shown on `/admin`, `/hub`, booking pages or the printed label. `components/share/ShareButtons.tsx` (WhatsApp, Telegram, Facebook, Copy link, and the phone's share sheet) is on route pages, blog articles, traveller profiles and the recipient tracking link.

**Both directions** (`20261229004600_items_departure_city.sql`): trips always had both cities, and `create_match` never checked direction, so parcels can go to or from Addis Ababa. Items now have an optional `departure_city` ("Leaving from" on the item form; older items have none). The "parcels that fit your trip" list matches it when set. Outbound route pages are `/routes/addis-ababa-to-[city]` (12 cities in `lib/routes-data.ts`, `kind: "outbound"`, region "From Addis Ababa", ETB starting prices marked TODO_PLACEHOLDER). Trips from Addis Ababa default to ETB. Handovers follow Phase 1: direct in Addis Ababa, or at the Addis Ababa hub (hub staff record it as a direct drop-off); at a destination with no active hub the traveller records the collection.

**Recipient details:** on the booking page the sender names who collects at the destination (name, phone, optional email; `set_match_recipient`, table `match_recipients`, no direct access). The recipient gets a private tracking page `/track/<64-char token>` (`recipient_tracking`, no account needed) showing progress and, once paid, the collection code; if an email was given they're emailed it once the booking is paid (`recipient_tracking` template, `lib/marketplace/recipient-notify.ts`). The sender can share the link on WhatsApp. `get_match_recipient` controls visibility: sender and admins see everything, the traveller the name (and the phone once contacts are shared or the parcel is with them), hub staff the name only, shown at collection with an ID-check reminder. Housekeeping runs `purge_old_recipients()` (90 days after delivery, 30 after cancellation). Tracking paths are recorded in analytics as `/track/:token`.

**Download my data / delete my account (UK GDPR):** `/dashboard/account`. "Download my data" (`/api/account/export`, `lib/account/export.ts`) returns a JSON file of the member's own data; other people appear by first name and initial, and file paths and staff notes are left out; audited `data_exported`. "Delete my account" (`lib/account/actions.ts`) requires typing the account email and is refused for staff and while a booking, unreleased payment or dispute is in progress (`account_deletion_blockers`). `delete_account()` (service role) cancels open trips and unbooked items, deletes ID documents, route alerts, payout details and the invite code, anonymises the member row (name "Deleted member", placeholder email, `deleted_at`, suspended) and audits `account_deleted`; the app then removes the storage files, bans the Supabase Auth login and replaces its email, sends an `account_deleted` email and signs out. Booking, payment, handover and chat records are kept (name removed) for accounting and claims.

**Install as a phone app (PWA):** `app/manifest.ts` (start URL `/dashboard`, standalone, Zareguzo blue), icons at `/brand/icon-192.png`, `/brand/icon-512.png`, `/brand/icon-maskable-512.png` (`lib/og/app-icon.tsx`), `apple-icon` for iPhone. `public/sw.js` registers from `components/app/InstallPrompt.tsx`; it caches nothing and only shows a bilingual offline page when a page can't load. On phones, Android shows an Install button (browser prompt) and iPhone a "Share → Add to Home Screen" tip, 8 seconds after arriving; not on admin or hub pages; "Not now" hides it for 30 days (`localStorage` key `zg-install-dismissed`, listed in the Cookie Policy).

**Unread chat emails:** a booking chat message unread for 15 minutes triggers one `chat_unread` email to the recipient (who wrote, how many messages, the booking reference and a link to `#chat`; never the message text). At most one email per conversation per person per hour; cancelled and refunded bookings are skipped. `claim_unread_chat_emails()` marks the messages (`messages.notified_at`) and throttles via `chat_email_log`; `lib/marketplace/chat-emails.ts` sends. Runs every 15 minutes from the "Chat emails" GitHub workflow (`/api/cron/chat-emails`) and in the hourly housekeeping run as a backup. Opening the chat marks messages read, so nothing is sent.

**Route alerts:** members save a route (from, to, optional dates and minimum free kg) at `/dashboard/alerts`, linked from Live Journeys (prefilled with the current search) and the dashboard. Up to 10 active alerts each; alerts whose end date has passed switch off. `claim_route_alert_hits()` (service role) matches open trips from active, ID-verified travellers posted after the alert, records each alert/trip pair once in `route_alert_hits`, and `lib/route-alerts/notify.ts` sends one `route_alert` email per member (up to 5 trips listed). It runs right after a trip is posted (`after()` in `postTrip`) and again in the hourly housekeeping run.

**Share previews and Google data:** every share card (WhatsApp, Telegram, Facebook, LinkedIn, X) is 1200×630 with the airplane-and-luggage photo (`assets/og/plane-luggage.jpg`, from `public/images/photo_2026-12-29_00-07-10.jpg`) under a dark navy fade; design in `lib/og/card.tsx` (Inter fonts in `assets/fonts`), output as JPEG (~80 KB) with sharp. The default is the static `public/images/og-share.jpg`, set in the root layout and by `withShare(path, metadata)` (`lib/share-meta.ts`), which gives each public page its own og/twitter title ("<page> — Zareguzo"), description and URL. Route pages use `app/(site)/routes/[slug]/opengraph-image.tsx` (city, price, built at deploy); articles use `app/(site)/blog/[slug]/opengraph-image.tsx` (the cover photo when it can be fetched, else the airplane photo); traveller profiles use the profile photo as a small card when there is one. To change the default card's wording, render `ogCard()` once and save it over `og-share.jpg`. WhatsApp caches previews: test a new one by sharing the link with `?v=2` added. schema.org JSON-LD (`lib/seo.ts`, `components/seo/JsonLd.tsx`): Organization and WebSite on every page, Service and BreadcrumbList on route pages, BlogPosting and BreadcrumbList on articles, FAQPage on /help. Placeholder company details (phone, address, numbers) are deliberately left out of the JSON-LD; add them to `organizationLd()` once real. `/brand/logo.png` is a 512×512 logo for Google; `icon.svg` and `apple-icon` give the browser and home-screen icons.

**Traveller profiles:** `/travellers/<id>` (public, linked from Live Journeys cards and journey pages) shows an ID-verified traveller's first name and initial, country, member since, deliveries and trips completed, star rating with breakdown, senders' review comments and upcoming trips, from `traveller_profile()`. Admins can hide a review with a reason from the user's admin page (`admin_set_review_hidden`, audited); hidden reviews leave the profile and the rating everywhere.

**Referrals:** every sender and traveller gets a personal invite link (`/join/<8-letter code>`, shown on their dashboard with copy and WhatsApp buttons). Signing up from it records who invited them in `referrals` (via `apply_referral`, service role only); members see counts only, admins see everything at `/admin/referrals`. No reward is given yet: `referrals.rewarded_at` is there for when one launches.

**Accounting exports** (`/admin/exports`, admins only): CSV downloads for any date range (UTC, both days included): a per-currency summary, bookings (by booking date), payments received (by the day they were marked received), and traveller payouts (by release date, with payout account details). Files open in Excel with Amharic names intact, text that could run as a spreadsheet formula is neutralised, and every download is recorded in the audit log as `export_downloaded`.

**Hourly housekeeping** (same workflow, `/api/cron/housekeeping`, database function `run_housekeeping`):
- Trips whose flight date has passed and that have no active booking are marked **completed**. Live Journeys, route pages and the homepage counts already hide past trips.
- Bookings still **unpaid 24 hours** after they were made (or whose flight has gone) are cancelled automatically, unless the sender tapped "I've paid". The space goes back to the trip and the item reopens. Both people are emailed. Change the window in `PAYMENT_WINDOW_HOURS` (`lib/marketplace/housekeeping.ts`).
- Reminders, each sent once: the sender gets "pay within 12 hours" halfway through the window (after 12 hours); both people get "the flight is tomorrow, drop-off still pending" when a paid booking's parcel hasn't been handed over the day before the flight.

**Where the payments developer plugs in:** implement the stubs in `lib/payments/` (`chapa.ts`, `telebirr.ts`, `paypal.ts`, `stripe.ts`), route methods to them in `lib/payments/index.ts`, and finish signature checks in `lib/payments/webhook.ts`. The webhook endpoints at `/api/webhooks/*` refuse everything until then. Full guide: [payments-handoff.md](payments-handoff.md).

## 5. ID checks (KYC) and the 30-day deletion

- **Who needs it:** travellers before anyone can book them, and senders before they can post an item or book (database policy on `items` plus a check on every new booking). Unverified senders see a "Verify your ID first" card instead of the item form.
- Users upload at `/dashboard/kyc`, by file or phone camera. Document types depend on country: UK → passport, driving licence, ARC, Home Office travel document; Ethiopia → Fayda (12-digit number stored as text, no expiry), passport, national ID; everyone else → passport, national ID.
- Every submission needs **an ID photo and a selfie** (front camera or gallery), enforced by the database. The user sees both side by side before submitting.
- The ID goes to the private `kyc-documents` bucket and the selfie to the private `kyc-selfies` bucket, each under the user's own folder. Only the owner, admins and hub staff can open them, through signed links that expire in 10 minutes. No face-recognition service is used.
- Admins review at `/admin/kyc`, hub staff at `/hub/kyc`: ID and selfie side by side (tap to zoom), the account's full name, document type, number and expiry. **Approve** is only possible after three ticks: name matches, ID not expired (skipped for Fayda), face matches. Reject needs a reason from a list or a custom one. Each tick, note, approval and rejection is written to the audit log; both outcomes are emailed.
- Each document gets `delete_after` and `selfie_delete_after` = upload date + 30 days. The daily job `/api/cron/kyc-purge` (03:17 UTC, `vercel.json`) deletes the ID file and the selfie and sets `deleted_at` / `selfie_deleted_at`; the type, number and decision stay as a record. Dispute evidence is deleted 90 days after resolution. The user-facing pages deliberately don't mention the deletion; the Privacy Policy does, as the law requires.
- The admin **Setup check** warns if any ID file is past its deletion date.

## 6. Seeding

| What | How |
|---|---|
| **7 hubs** (London, Manchester, Birmingham, Leeds, Glasgow, DMV, Addis Ababa) | Automatic: `supabase/seed.sql`, applied by the Database workflow. Phase 1: only the Addis Ababa hub is active; the UK/US ones are inactive until drop-off points open. Switch them on at `/admin/hubs`. |
| **Routes and cities** | Code, not data: `ROUTES` in `lib/routes-data.ts` and `CITIES` in `lib/site.ts`. Add a line, push, and the page appears. |
| **Homepage corridor cards** | `HOME_CORRIDORS` in `lib/corridors.ts`. Traveller counts come live from open trips. |
| **Test accounts, trips, items** (development projects only) | From a computer: `SEED_ALLOW=1 SEED_PASSWORD='a-strong-password' npm run seed`. Creates 7 `@example.com` accounts. Don't run against production; if you do, delete those users before launch. On production, test with real sign-ups instead. |
| **First admin** | See [deployment.md §9](deployment.md#9-first-admin). |

## 7. Languages

English by default; the "English / አማርኛ" toggle in the navbar and mobile menu switches the whole site and is remembered for a year (`zg_lang` cookie). Emails use each user's `preferred_language`. All text is in `lib/i18n/messages/en.json` and `am.json`. About, For Business, Blog and the legal pages are English only, with a short Amharic notice. The admin area is English only.

## 8. What's finished, and what's left

### Finished
- All public pages from the brief, plus a full routes list, in English and Amharic, responsive from 320px to 1440px+ (audited at 6 widths).
- Accounts, roles, dashboards, posting, search, booking, chat with masking, contacts shown once paid, direct handover codes, hub screen, disputes with evidence, reviews.
- ID verification with 30-day deletion; full admin area with audit log, email tests and a setup check.
- 13 bilingual transactional emails through Resend, logged in `email_logs`.
- Manual escrow payments end to end; payment interface, gateway stubs and webhook stubs.
- 29 cities, 27 route pages, 12 currencies (China: Guangzhou, Shanghai and Beijing direct, Shenzhen connecting; Thailand: Bangkok direct, Phuket and Chiang Mai via Bangkok — `connectsVia` in `lib/routes-data.ts`).
- Automatic database migrations and pull-request checks on GitHub; deployment on Vercel.

### Left for the payments developer
- Chapa / telebirr (Ethiopia), card and PayPal (UK, US, others), and traveller payouts. Everything is listed in [payments-handoff.md](payments-handoff.md).

### Left for the Zareguzo team (content and business)
- Replace `TODO_PLACEHOLDER` company details; ICO registration; solicitor review of the legal pages.
- **£20 welcome credit (switched off):** the offer is hidden from the homepage, Pricing page and welcome email, which say "Free to join" instead. When you decide to launch it, decide how it's applied (for example an admin takes £20 off a new member's first payment), then set `welcomeCreditActive: true` in `lib/site.ts`. The original wording comes back in both languages.
- Real hero photo; real testimonials; social links; blog articles.
- Real prices, journey times, and confirmation of direct-flight flags per route.
- Native-speaker review of the Amharic.
- Bank and telebirr details to send to senders until a gateway is live.

## 9. Checked against the original brief

| Area | Status |
|---|---|
| Brand, tagline, entity line, colours, fonts, 44px controls, 16px inputs | ✅ |
| Navbar, language toggle, full-screen mobile menu with scroll lock | ✅ |
| Homepage: every section and the copy from the brief | ✅ The comparison heading reads "Why not just use a courier?" rather than naming DHL, under the brief's no-third-party-brands rule. Say if you want DHL named. |
| Route pages with all sections | ✅ 20 routes. Route pages name Ethiopian Airlines, as you asked later in the build. |
| Live Journeys with filters and traveller cards | ✅ |
| Core and legal pages | ✅ |
| Roles and every critical rule | ✅ Enforced in the database, with tests |
| KYC types, Fayda as 12-digit text, camera capture, 30-day deletion | ✅ |
| Payment methods enum, ManualPaymentProvider, handoff doc | ✅ |
| 13 email templates, `/api/emails/test`, `email_logs`, preferred language | ✅ |
| 12 tables, plus `match_codes` and `reviews` | ✅ |
| Admin screens: dashboard, KYC, users, bookings, handovers, disputes, hubs, audit log, email test | ✅ Handover confirmation is at `/hub`, which admins can also use |
| Responsive rules 320–1920px, Amharic line height, next/image, lazy loading | ✅ |
| `.env.example`, no secrets in the repo | ✅ |
| £20 welcome credit | ⏸️ Switched off until you launch it (see §8). The spec's promo lines are kept and return when it's switched on. |
