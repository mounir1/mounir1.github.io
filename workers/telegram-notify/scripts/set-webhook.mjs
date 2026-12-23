// Registers the Worker's /telegram route as the bot webhook.
// Usage: TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... WORKER_URL=https://<name>.<account>.workers.dev node scripts/set-webhook.mjs
const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: secret, WORKER_URL: base } = process.env;
if (!token || !secret || !base) {
  console.error("Set TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and WORKER_URL first.");
  process.exit(1);
}
const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ url: `${base.replace(/\/$/, "")}/telegram`, secret_token: secret, allowed_updates: ["message"] }),
});
console.log(res.status, await res.text());
