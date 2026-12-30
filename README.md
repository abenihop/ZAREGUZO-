# Zareguzo

Peer-to-peer parcel delivery to Addis Ababa from the UK, US, Canada, Europe, the Gulf and South Africa — connecting senders with ID-verified travellers who have spare luggage space. *Send it with today's journey.*

Zareguzo Ltd · Registered in England & Wales · info@zareguzo.site · www.zareguzo.site

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Resend + React Email.

> **Start here:** [`docs/project-overview.md`](docs/project-overview.md) (how it all fits together) · [`docs/deployment.md`](docs/deployment.md) (Vercel, Supabase, Resend, go-live checklist).

> Payments: no gateway is integrated. Payments are recorded manually by an admin through `ManualPaymentProvider`. See [`docs/payments-handoff.md`](docs/payments-handoff.md).

## Status

| Step | Scope | State |
|---|---|---|
| 1 | Setup, database, auth, i18n, email, payments interface | ✅ done |
| 2 | Global layout & homepage | ✅ done |
| 3 | Post forms, Live Journeys, route pages | ✅ done |
| 4 | Dashboards, booking flow, chat, manual escrow | ✅ done |
| 5 | KYC, hub handovers, Dispute Centre, admin area | ✅ done |
| 6 | Content & legal pages, payments handoff, webhook stubs | ✅ done |
| 7 | Responsive, Amharic and performance audit | ✅ done |
| 8 | Deployment prep & handover docs | ✅ done |

### Operations

- **ID checks:** users upload at `/dashboard/kyc`; admins review at `/admin/kyc`. Only admins can see ID files.
- **30-day deletion:** `vercel.json` runs `/api/cron/kyc-purge` daily at 03:17 UTC. Set `CRON_SECRET` in Vercel; Vercel Cron sends it automatically. The same job deletes dispute evidence 90 days after a dispute is resolved.
- **Hub staff:** in `/admin/users/[id]` change the role to `hub_staff`, then add their email to a hub in `/admin/hubs`. They then use `/hub`.
- **Admin area:** `/admin` (overview, KYC, users, bookings, disputes, hubs, audit log, email tests). Admins only; everyone else gets a 404.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase + Resend values
npm run dev                  # http://localhost:3000
```

### Connect your Supabase project (one time, no local machine needed)

Migrations are applied by the **Database** GitHub Action (`.github/workflows/database.yml`). It needs one repository secret, added in GitHub → **Settings → Secrets and variables → Actions → New repository secret**:

- **Name:** `SUPABASE_DB_URL`
- **Value:** in Supabase click **Connect** (top of the dashboard) → **Connection string** → method **Session pooler** → copy the URI and replace `[YOUR-PASSWORD]` with your database password (reset it under Project Settings → Database if you don't know it). It looks like `postgresql://postgres.abcdxyz:PASSWORD@aws-0-eu-west-2.pooler.supabase.com:5432/postgres`.

Then open GitHub → **Actions → Database → Run workflow**. It tests the migrations on a throwaway database, then applies them to Supabase (tables, rules, access policies, storage buckets and the 7 hubs). It also runs automatically whenever a change to `supabase/` reaches `main`.

**Make yourself an admin:** sign up on the site (or add a user in Supabase → Authentication → Users), then in Supabase → **SQL Editor** run:

```sql
update public.users set role = 'admin' where email = 'you@example.com';
```

From a computer instead: `npx supabase db push --remote=YOUR_REF` and `npm run make-admin -- you@example.com`.

Optional test data for a development project (hubs, 7 `@example.com` accounts, trips, items): `SEED_ALLOW=1 SEED_PASSWORD='a-strong-password' npm run seed`.

### Supabase dashboard settings

- **Authentication → URL Configuration:** Site URL `https://www.zareguzo.site`; redirect URLs `http://localhost:3000/**`, `https://www.zareguzo.site/**`, `https://zareguzo-*-zareguzo.vercel.app/**`.
- **Authentication → Emails → SMTP:** host `smtp.resend.com`, port `465`, user `resend`, password = Resend API key, sender `noreply@zareguzo.site`.
- **Authentication → Emails → Templates → Confirm signup:** set the link to
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard`
  (the default link also works; this one avoids an extra redirect).

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript (also run on every pull request by the CI workflow) |
| `npm run db:push` | Apply migrations to the linked Supabase project (normally done by the GitHub Action) |
| `npm run db:test` | Apply migrations to a throwaway **local** Postgres and run the business-rule tests (needs `psql`/`createdb` as a superuser) |
| `npm run seed` | Development seed (guarded by `SEED_ALLOW=1`) |
| `npm run make-admin -- email` | Promote an account to admin |

## Project structure

See the folder map in [`docs/project-overview.md`](docs/project-overview.md#1-folder-structure).

## How the rules are enforced

The important rules live **in the database**, so no page or API route can skip them:

- **Roles** `traveler`, `sender`, `hub_staff`, `admin`. Sign-up can only choose traveller or sender; staff roles are set by an admin.
- **Users post their own data.** Trips can only be created by the traveller themselves, items by the sender themselves — hub staff and admins cannot create them for users.
- **Matching** (`create_match()`): traveller KYC must be `approved`, both travel-document boxes ticked, accounts active, trip open with `remaining_kg > 0`.
- **Booking requests** (`20261230005500_booking_requests.sql`): a sender's booking starts as `pending_traveller_approval` and reserves no space; it may ask for more than is left (the sender is warned). The traveller answers with `respond_to_booking_request()`: accept as asked, accept with a different weight or price (the trip grows if they accept more than is left, up to 100 kg), or decline with an optional note (contact details masked). Accepting moves it to `pending_payment` and reserves the space; only then can the sender pay. Unanswered requests expire after 48 hours or once the flight has gone; unpaid accepted bookings are cancelled 24 hours after acceptance. A traveller offering to carry an item is treated as already accepted. Contact details stay hidden until the payment is held in escrow (`contact_revealed_at`). Requests, answers, payment held and contact reveal are all in the audit log.
- **Account status:** every RLS policy requires `account_status = 'active'`. Suspending also bans the user in Supabase Auth so they cannot log in.
- **Contact details** stay hidden until escrow is held **and** both parties consent (`contact_revealed_at`). Before that, phone numbers and emails in chat are masked by the database.
- **Handovers** need the one-time 6-digit code held by the sender (drop-off) or recipient (collection). The traveller never sees the codes. 5 wrong codes per hour locks the match.
- **Escrow release** requires a `collection` handover, 24 hours passed, and no open dispute — enforced even for the service role.
- **KYC:** passport, driving licence, ARC, travel document, Fayda (12-digit text, no expiry), national ID. Only admins can see or review documents. Files are deleted 30 days after upload by the daily `/api/cron/kyc-purge` job.
- **Audit log:** every status change to users, KYC, trips, items, matches, payments, disputes, handovers and hubs is recorded with who did it.

### Schema notes (differences from the original brief)

- `users` has no `password_hash` — passwords are stored only by Supabase Auth.
- `matches` adds `sender_contact_consent_at` and `traveler_contact_consent_at`.
- New `match_codes` table (handover codes, hidden from the traveller) and `reviews` table (traveller ratings).
- `audit_entity_type` adds `kyc_document` and `hub`.
- Extra storage bucket `dispute-evidence`.

## Before commercial launch: replace placeholders

Development placeholders are marked `TODO_PLACEHOLDER`. List them with:

```bash
grep -rn TODO_PLACEHOLDER app components lib
```

They are the company number, registered office, ICO number, phone and governing law in `lib/site.ts`, shown on the Terms, Privacy Policy, footer and Help pages.

## Route network

- **Cities** (suggestions in every form, with Amharic names and default currency): `CITIES` in `lib/site.ts`. People can still type any other city.
- **Route pages** (`/routes/<from>-to-addis-ababa`, listed at `/routes`): `ROUTES` in `lib/routes-data.ts`, with "from" price, journey time, region and related routes. Adding a route is one line.
- **Direct-flight line:** a route page says "Direct Ethiopian Airlines flights from …" only when its `directFlight` flag is true. It is off for Los Angeles, Seattle, Warsaw, Manchester, Birmingham and Glasgow, which have no confirmed direct service. Check the airline's current schedule before changing a flag.
- **Currencies:** GBP, USD, EUR, CAD, AED, SAR, SEK, PLN, ZAR, CNY, THB, ETB (`CURRENCY_CODES` in `types/database.ts`, matching the `currency_code` enum). To add one, add a migration with `alter type public.currency_code add value …` and add it to that list.
