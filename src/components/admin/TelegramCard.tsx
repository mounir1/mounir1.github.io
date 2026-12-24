import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { checkNotifier, sendTestNotification, NOTIFY_URL, type NotifierStatus } from "@/lib/notify";

const STATUS: Record<NotifierStatus | "checking", { label: string; tone: string; help: string }> = {
  checking: { label: "Checking…", tone: "bg-muted text-muted-foreground", help: "" },
  ready: {
    label: "Connected",
    tone: "bg-green-500/15 text-green-700 border-green-500/30",
    help: "Every contact message and call request is sent to your Telegram chat, plus a reminder 1 hour before each confirmed call and a summary of the day's calls at 08:00.",
  },
  "missing-secrets": {
    label: "Needs setup",
    tone: "bg-yellow-500/15 text-yellow-700 border-yellow-500/30",
    help: "The notifier is deployed but its bot token or chat id is not set. Run `npx wrangler secret put` in workers/telegram-notify.",
  },
  unreachable: {
    label: "Unreachable",
    tone: "bg-red-500/15 text-red-700 border-red-500/30",
    help: "The notifier did not answer. Messages are still saved here; check the Worker in Cloudflare.",
  },
  "not-set-up": {
    label: "Not set up",
    tone: "bg-muted text-muted-foreground",
    help: "Deploy workers/telegram-notify and set VITE_NOTIFY_URL. Messages are saved here either way.",
  },
};

/**
 * Status and test button for the Telegram notifier. The bot token is a
 * Cloudflare Worker secret on purpose: anything stored here would be readable
 * by the browser, and the token lets its holder send messages as the bot.
 */
export function TelegramCard() {
  const { toast } = useToast();
  const [status, setStatus] = useState<NotifierStatus | "checking">("checking");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void checkNotifier().then((s) => !cancelled && setStatus(s));
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleTest() {
    setSending(true);
    const code = await sendTestNotification();
    setSending(false);
    if (code === 204) toast({ title: "Test sent", description: "Check your Telegram chat." });
    else if (code === 429) toast({ title: "Too many tests", description: "Wait a minute and try again.", variant: "destructive" });
    else toast({ title: "Test failed", description: code ? `The notifier answered ${code}.` : "The notifier could not be reached.", variant: "destructive" });
  }

  const info = STATUS[status];
  return (
    <Card className="border-0 shadow-medium lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <Send className="h-4 w-4" />
          Telegram notifications
          <Badge className={info.tone}>{info.label}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-sm text-muted-foreground">
          {info.help && <p>{info.help}</p>}
          <p>
            Bot: <a className="underline underline-offset-2 hover:text-foreground" href="https://t.me/mabportfoliobot" target="_blank" rel="noreferrer">@mabportfoliobot</a>. The token stays in the Cloudflare Worker, never in this page.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={!NOTIFY_URL || status !== "ready" || sending} onClick={handleTest}>
          {sending ? "Sending…" : "Send test notification"}
        </Button>
      </CardContent>
    </Card>
  );
}
