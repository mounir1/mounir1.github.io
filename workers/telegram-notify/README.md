# Telegram notifier

A Cloudflare Worker that sends a Telegram message to the site owner for every
contact-form message and call request. The bot token lives only in the Worker;
the static site just posts a summary to `POST /notify` after it has stored the
message in Firestore (`src/lib/notify.ts`).

```
browser ──(1) addDoc──▶ Firestore contact_messages
        └─(2) POST /notify──▶ Worker ──sendMessage──▶ Telegram (your chat)
Telegram ──webhook /telegram──▶ Worker   (/start, /id, /status, /help)
```

If the Worker is down or not configured, nothing breaks: the message is still
saved and shows in Admin → Inbox & Calls.

Testimonials sent from the unlisted `/testimonial` page post `kind: "testimonial"`
(name, role, company, project, rating 1–5, text of 40–1200 characters; no email).
The message reads "New testimonial to review" with a **Review testimonial** button
that opens Admin → Testimonials (`ADMIN_URL` with its hash swapped for `#testimonials`).
A Worker deployed before this kind existed treats it as a message without an email
and answers 400; the testimonial itself is still saved.

## Current deployment

Live since 2026-12-24: `https://portfolio-telegram-notify.mounir-webdev.workers.dev`, bot
@mabportfoliobot (groups disabled), webhook registered, `VITE_NOTIFY_URL` set in
`.env.production`. Check it with `curl <worker>/` (`{"ok":true,"configured":true}`) or the
Telegram card in Admin → Settings.

**Scheduled messages** (`[triggers]` in wrangler.toml): every 15 minutes the Worker reads
the public `busy_slots` collection and sends "Call in 1 hour" for calls starting 45–60 min
later; at 07:00 UTC (08:00 Algiers) it sends the day's remaining calls, or nothing. No visitor
data leaves Firestore: `busy_slots` holds only start and length; details stay in the inbox.

**Rotating the token:** `/revoke` in @BotFather, then
`npx wrangler secret put TELEGRAM_BOT_TOKEN` and run `scripts/set-webhook.mjs` again with the
same webhook secret. Secrets piped in on Windows may carry a trailing CRLF; the Worker trims them.

## One-time setup (about 10 minutes)

1. **Create the bot.** In Telegram, message [@BotFather](https://t.me/BotFather),
   send `/newbot`, pick a name. Copy the token it gives you.
2. **Deploy the Worker** (needs a free Cloudflare account):

   ```bash
   cd workers/telegram-notify
   npm install
   npx wrangler login
   npx wrangler secret put TELEGRAM_BOT_TOKEN       # paste the BotFather token
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET  # any long random string
   npx wrangler secret put TELEGRAM_CHAT_ID         # temporary value, e.g. 0
   npx wrangler deploy                              # prints https://portfolio-telegram-notify.<you>.workers.dev
   ```

3. **Register the webhook** so the bot answers commands:

   ```bash
   TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... \
   WORKER_URL=https://portfolio-telegram-notify.<you>.workers.dev \
   node scripts/set-webhook.mjs
   ```

4. **Find your chat id.** Open your bot in Telegram and send `/id`. Then store it:
   `npx wrangler secret put TELEGRAM_CHAT_ID`. Send `/status` — it should answer
   "Notifier is running".
5. **Point the site at the Worker.** Add to `.env.production` (it is public, like
   the Firebase keys — the URL is not a secret):

   ```
   VITE_NOTIFY_URL=https://portfolio-telegram-notify.<you>.workers.dev/notify
   ```

   Commit and push; the next deploy sends notifications.
6. **Deploy the Firestore rules** so call requests are stored with their slot:
   `npx firebase deploy --only firestore:rules` (from the repo root). Until then
   requests are still saved, with the slot written into the message text.

## Abuse limits

`/notify` must be callable from the browser, so it is guarded rather than
secret: only `ALLOWED_ORIGINS`, bodies up to 8 KB, strict field validation,
HTML-escaped output and 5 requests per minute per IP (Cloudflare rate-limit
binding). The contact form also has a honeypot field.

## Tests

`npm test` at the repo root runs `src/index.test.ts` with the rest of the suite.
