# Text message reminders (SMS and WhatsApp): handoff

Members can turn on text reminders in **Dashboard → Email settings → Text message reminders**
(`/dashboard/emails#texts`). They choose **Off**, **SMS** or **WhatsApp** and give a mobile number
in `+country` format. The choice and consent time are stored on `users.text_reminders` and
`users.text_consent_at`. Off is the default.

Until a provider is connected, nothing is sent: every reminder is written to `text_logs` with
status `skipped` ("No text provider connected yet"), so you can see in **Admin → Emails → Text
message reminders** what would have gone out.

## What is texted today

| Template | Who | When |
|---|---|---|
| `dropoff_reminder_traveller` | Traveller | Flight is close and the parcel isn't handed over yet (same run as the email) |
| `dropoff_reminder_sender` | Sender | Same moment, asking them to hand over |
| `payment_reminder` | Sender | 12 hours after booking if still unpaid |
| `test` | Any number | Admin → Emails → "Send test text" |

Texts are sent by the hourly housekeeping job (`lib/marketplace/housekeeping.ts`), right after the
matching emails. Emails always go too. Wording (English and Amharic) is in `lib/text/templates.ts`.
Amharic texts use Unicode, so each SMS part holds 70 characters instead of 160; keep them short.

## Code

- `lib/text/provider.ts`: the `TextProvider` interface.
- `lib/text/twilio-provider.ts`: Twilio over its REST API (no SDK). Ready, but off.
- `lib/text/console-provider.ts`: prints texts to the server log (local testing only).
- `lib/text/send.ts`: `sendText()`: checks opt-in, number and account status, picks the language,
  sends, logs with a masked number, never throws.
- `app/api/webhooks/text/route.ts`: incoming replies. Verifies the Twilio signature; a `STOP`
  reply switches the member off (`text_reminders_stop()`).
- Database: `supabase/migrations/20261228003900_text_reminders.sql`.

## Switching it on (Twilio)

1. Create a Twilio account and buy a number that can send SMS to the UK, US and Ethiopia
   (check Ethiopia's sender rules; an alphanumeric sender ID may need registration).
2. For WhatsApp, connect a WhatsApp Business sender in Twilio. **TODO:** messages outside the
   24-hour reply window need pre-approved templates. Register the three reminder texts as
   templates and change `TwilioTextProvider.send` to pass `ContentSid` and `ContentVariables`
   for the `whatsapp` channel.
3. In Vercel → Settings → Environment Variables (Production), add:
   - `TEXT_PROVIDER=twilio`
   - `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`
   - `TWILIO_SMS_FROM` (e.g. `+447700900000`) and/or `TWILIO_WHATSAPP_FROM`
   Then redeploy.
4. In Twilio, set the number's "A message comes in" webhook to
   `https://www.zareguzo.site/api/webhooks/text` (HTTP POST). `NEXT_PUBLIC_APP_URL` must be exactly
   `https://www.zareguzo.site`, or signature checks fail.
5. Admin → Emails → **Send test text** to your own phone, for SMS and WhatsApp.
6. Admin → Setup check shows the provider status.

Another provider can be added by implementing `TextProvider` and selecting it in `textProvider()`.

## Testing checklist

- [ ] Test text arrives by SMS and by WhatsApp, in English and Amharic.
- [ ] A member with reminders on gets the drop-off and payment reminders; a member with them off does not.
- [ ] Replying STOP switches the member to Off in their settings.
- [ ] `text_logs` shows `sent` with the provider message id; failures show the provider's error.
