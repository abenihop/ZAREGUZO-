# Deployment guide

How Zareguzo runs in production, and how to set it up again from scratch (for a new environment, a staging copy or a new team member).

**Today:** the site is live at **https://www.zareguzo.site**, hosted on Vercel, deployed automatically from the `main` branch of `abenihop/zareguzo-`. The database is a Supabase project. Email goes through Resend from `noreply@zareguzo.site`.

---

## 1. How a change reaches production

```
push to main ──► Vercel builds and deploys the site (2–3 min)
             └─► if supabase/** changed: GitHub "Database" workflow
                 tests the migrations on a throwaway database,
                 then applies them to Supabase
pull request ──► GitHub "CI" workflow: lint, type check, build
             └─► Vercel preview deployment with its own URL
```

Nobody needs to run anything on their own computer.

## 2. Accounts and plans

| Service | Used for | Plan note |
|---|---|---|
| GitHub | Code, Actions (database + CI) | Free is fine. Consider making the repo private. |
| Vercel | Hosting, daily cron job | **Hobby is for non-commercial use only. Move to Pro before commercial launch.** |
| Supabase | Database, login, file storage | Free projects pause after a week without traffic and have no daily backups. **Move to Pro before launch** (backups, no pausing). |
| Resend | Transactional email | Free allows 3,000 emails/month, 100/day. Upgrade when volume grows. |

Choose a **London (eu-west-2)** region for Supabase if you create a new project, so UK personal data stays in the UK.

## 3. Environment variables (Vercel → Settings → Environment Variables)

Set each for **Production** and **Preview**. All are listed in `.env.example`.

| Variable | Required | Value |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase → Project Settings → API → anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase → Project Settings → API → service_role key (secret) |
| `RESEND_API_KEY` | yes | Resend → API Keys (sending access) |
| `NEXT_PUBLIC_APP_URL` | yes | `https://www.zareguzo.site`, exactly: with **www**, no trailing slash. Email links and the Supabase redirect list depend on it. |
| `CRON_SECRET` | yes | Any long random string. Protects the daily ID-deletion job. |
| `EMAIL_FROM` | no | Default `Zareguzo <noreply@zareguzo.site>` |
| `EMAIL_REPLY_TO` | no | Default `info@zareguzo.site` |
| `PLATFORM_FEE_PERCENT` | no | Default `10` |
| `PAYMENT_PROVIDER` | no | `manual` until a gateway is integrated |
| `CHAPA_*`, `TELEBIRR_*`, `PAYPAL_*`, `STRIPE_*` | no | Leave empty: for the payments developer |

`NEXT_PUBLIC_*` values are built into the site, so **redeploy after changing them** (Deployments → ⋯ → Redeploy).

**Check:** log in as an admin and open `/admin`. The **Setup check** panel shows whether each setting is in place, whether email is being delivered and whether the ID-deletion job is running. It never shows secret values.

## 4. GitHub (Settings → Secrets and variables → Actions)

| Secret | Value |
|---|---|
| `SUPABASE_DB_URL` | Supabase → **Connect** → Connection string → **Session pooler** URI, with your database password filled in |

The **Database** workflow (Actions → Database → Run workflow) has four modes:

| Mode | Use |
|---|---|
| `apply` | Normal. Tests, then applies new migrations and the hub seed. Runs automatically on `main`. |
| `inspect` | Read-only report of what exists in the database. |
| `adopt-existing` | For a database set up by hand in the SQL Editor: records existing migrations as applied without changing anything. |
| `reset-and-apply` | **Deletes all Zareguzo tables and data.** Only runs if you type `RESET`. Never use on production with real users. |

## 5. Supabase settings (dashboard)

1. **Authentication → URL Configuration**
   - Site URL: `https://www.zareguzo.site`
   - Redirect URLs: `https://www.zareguzo.site/**`, `https://zareguzo-*-zareguzo.vercel.app/**` (previews), `http://localhost:3000/**` (developers)
2. **Authentication → Emails → SMTP Settings** (so sign-up emails come from your domain)
   - Host `smtp.resend.com`, port `465`, username `resend`, password = Resend API key, sender `noreply@zareguzo.site`, name `Zareguzo`
3. **Authentication → Emails → Templates → Confirm signup** (recommended): replace the link with
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&flow=signup&next=/dashboard`
   With Supabase's default link, the confirmation only logs people in automatically on the same browser they signed up in. Opened on another device or inside an email app, the email is still confirmed, and the site then asks them to log in. With this link they're logged in on any device.
4. **Authentication → Sign In / Providers → Email:** keep **Confirm email** on.
5. **Storage:** the four buckets (`kyc-documents`, `item-photos`, `handover-photos`, `dispute-evidence`) and their access rules are created by the migrations. Don't change them by hand.
6. **Database → Backups:** on Pro, check daily backups are on. Consider Point-in-Time Recovery once money is moving.

## 5b. Sign in with Google or Apple (optional)

The login and sign-up pages show "Continue with Google" and "Continue with
Apple" only for the providers listed in `NEXT_PUBLIC_AUTH_PROVIDERS`
(`google`, `apple` or `google,apple`). Set each one up first:

**Google** (free)
1. Google Cloud Console → APIs & Services → OAuth consent screen: app name
   Zareguzo, support email, logo, links to /privacy and /terms. Publish it.
2. Credentials → Create credentials → OAuth client ID → Web application.
   Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
   (Supabase shows the exact address on the Google provider page).
3. Supabase → Authentication → Sign In / Providers → Google: turn on, paste
   the Client ID and Client secret, save.

**Apple** (needs an Apple Developer account, $99 a year)
1. developer.apple.com → Identifiers → an App ID with "Sign in with Apple",
   then a Services ID (e.g. `site.zareguzo.web`) with the domain
   `<project-ref>.supabase.co` and the return URL
   `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Keys → a new key with "Sign in with Apple"; download the .p8 file and
   note the Key ID and your Team ID.
3. Supabase → Authentication → Sign In / Providers → Apple: turn on, enter
   the Services ID and the secret Supabase helps you generate from the key.
   Apple's secret expires after 6 months: set a reminder to renew it.

**Then**
4. Supabase → Authentication → URL Configuration → Redirect URLs: add
   `https://www.zareguzo.site/auth/callback`.
5. Vercel → Environment Variables: `NEXT_PUBLIC_AUTH_PROVIDERS=google,apple`
   (or just `google`), then redeploy.

What the site does: people come back to `/auth/callback`. Suspended accounts
are signed out, admins still need their two-step code, and new members get
their language, their "send or travel" choice and any invite code applied.
Someone who already has an account with the same Google email is signed in
to that same account. Apple's "Hide my email" gives a private relay address,
so that becomes a separate account.

## 5c. Error monitoring and uptime (Sentry, optional but recommended)

When something breaks for a visitor, Sentry emails you with the page, the
browser and the error, before anyone writes in. Reports travel through
`www.zareguzo.site/monitoring` (so ad blockers don't drop them) and have email
addresses, phone numbers, ID numbers and one-time links removed first. Sentry
sets no cookies, and nothing is sent while the site works normally: no
performance tracing, session replay or per-visit pings. Server `console.error`
lines are sent too, cleaned the same way.

1. Sign up at sentry.io (the free **Developer** plan is enough to start).
   Choose the **EU (Frankfurt)** data region if offered, to keep data in Europe.
2. Create a project: platform **Next.js**, name `zareguzo` (the live project is called `javascript-nextjs`). Copy the **DSN**
   (Settings → Projects → zareguzo → Client Keys).
3. Already done: the live site's DSN is in `next.config.ts` (used only on production builds). To point at a different Sentry project, set `NEXT_PUBLIC_SENTRY_DSN` in Vercel, which overrides it, and redeploy.
4. Check: Admin → Setup check shows "Error monitoring: Sentry is on". Click
   **Send a test error**; the issue appears in Sentry within a minute, and you
   get an email (Sentry's default alert for new issues).
5. Optional, readable stack traces: in Sentry, Settings → Developer Settings →
   Organization Tokens → create a token. Add `SENTRY_AUTH_TOKEN` (mark it
   Sensitive), `SENTRY_ORG` (your organisation slug) and `SENTRY_PROJECT`
   (`javascript-nextjs`) in Vercel, then redeploy.

**Uptime check:** in Sentry → Insights/Alerts → Uptime Monitors → Add
monitor: URL `https://www.zareguzo.site/api/health`, every 5 minutes. It
answers 200 when the site and database work and 503 when the database is
down, and alerts you by email if it stops answering.

## 5d. Phone notifications (no setup needed)

Members turn them on under **Dashboard → Notifications**. There is nothing to add in Vercel:

- The signing keys are created automatically the first time someone turns notifications on, and are kept in the database (`app_secrets` table, readable only by the server).
- When a notification is created, the database calls `/api/push/dispatch` straight away through Supabase's `pg_net` extension (on by default in Supabase). If `pg_net` is ever off, the 15-minute `chat-emails` job sends them instead. **Admin → Setup check** shows which.
- Android: works in Chrome, Samsung Internet, Edge and Firefox, and in the installed app.
- iPhone/iPad (iOS 16.4 or later): Apple only allows them once Zareguzo is added to the Home Screen and opened from there. The page explains this to iPhone users.
- Alerts older than 30 minutes are dropped rather than sent late. Logging out or deleting the account stops them on that phone.

## 6. Resend

- Domain `zareguzo.site` must show **Verified** (SPF, DKIM records in your DNS).
- Optional but recommended: add a DMARC record (`_dmarc.zareguzo.site`, `v=DMARC1; p=none; rua=mailto:info@zareguzo.site`) to improve delivery.
- Test from `/admin/emails`; results are logged in the `email_logs` table and on the same page.
- Resend sends mail but has no inbox. `info@zareguzo.site` needs a mailbox (Google Workspace, Zoho, or Resend Inboxes) to receive replies and support requests.

## 7. Domain (Vercel → Settings → Domains)

- `www.zareguzo.site`: production.
- `zareguzo.site`: **redirect** to `www.zareguzo.site` (already in place).

## 8. Scheduled job

**Escrow release:** the GitHub workflow **Release escrow** runs every hour at :07. It uses the existing `SUPABASE_DB_URL` secret to write a one-time token, then calls `/api/cron/release-escrow`, which releases due payments and sends the emails. `vercel.json` also calls it daily (06:41 UTC) with `CRON_SECRET` as a fallback. Run it on demand from GitHub → Actions → Release escrow → Run workflow.

`vercel.json` runs `GET /api/cron/kyc-purge` daily at 03:17 UTC. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically. It deletes ID files 30 days after upload and dispute evidence 90 days after a dispute is resolved. Check it in Vercel → Settings → Cron Jobs (you can also run it once from there), and in the admin **Setup check** ("Overdue ID files" should say None).

## 9. First admin

1. Sign up on the site, or Supabase → Authentication → Users → Add user.
2. Supabase → SQL Editor:
   ```sql
   update public.users set role = 'admin' where email = 'you@example.com';
   ```
3. After that, promote people from `/admin/users` → the person → **Change role**.

## 10. Go-live checklist

- [ ] Vercel on Pro, Supabase on Pro with backups.
- [ ] All required environment variables set; admin **Setup check** shows "All good".
- [ ] Test email received from `/admin/emails`, in English and Amharic.
- [ ] Sign up, confirm email, log in, reset password: all links land on www.zareguzo.site.
- [ ] One full booking on production with two test accounts: post trip → ID approved → book → mark paid → handover codes → release. Then delete the test accounts.
- [ ] `TODO_PLACEHOLDER` company details replaced (`grep -rn TODO_PLACEHOLDER app components lib`).
- [ ] Legal pages reviewed by a solicitor; ICO registration done.
- [ ] Payment details are real: replace the TODO_PLACEHOLDER bank, telebirr and Chapa details in Admin → Payment details (seeded by migration 20261223001000).
- [ ] £20 welcome credit stays switched off (`welcomeCreditActive` in `lib/site.ts`) until you actually apply it.
- [ ] Example testimonials replaced by real reviews (`SITE.testimonialsAreExamples = false`).
- [ ] Route prices, journey times and direct-flight flags confirmed (`lib/routes-data.ts`).
- [ ] Amharic reviewed by a native speaker.
- [ ] Payment account details ready to send to senders (until a gateway is live).

## 11. If something goes wrong

| Symptom | Likely cause |
|---|---|
| Vercel shows "This page doesn't exist" for every page | Framework preset not Next.js. `vercel.json` sets it; check the build log. |
| Email links go to localhost | `NEXT_PUBLIC_APP_URL` missing or wrong, then redeploy. Also check Supabase Site URL. |
| Sign-up email never arrives | Supabase SMTP settings, Resend domain status, spam folder. |
| "Missing environment variable …" in Vercel logs | Add it, then redeploy. |
| Database workflow fails with "already exists" | Tables were created by hand. Run the workflow in `adopt-existing` mode. |
| Users can't log in after suspension was lifted | Reactivate from `/admin/users` (it also lifts the Supabase Auth ban). |
| To roll back a bad deploy | Vercel → Deployments → previous deployment → ⋯ → **Promote to Production**. Database migrations are not rolled back automatically: write a new migration that undoes the change. |
