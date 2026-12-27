import { useEffect, useRef, useState } from "react";
import { Check, Link2, Linkedin, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { linkedInShareUrl } from "@/lib/project-nav";

export interface ShareRowProps {
  /** Absolute URL to share (the canonical page URL, not location.href). */
  url: string;
  /** Used by the system share sheet. */
  title: string;
}

/**
 * Copy link, LinkedIn and (where the browser has one) the system share sheet.
 * The copy result is announced twice on purpose: the toast for sighted users,
 * a polite live region for screen readers (toasts can be missed or dismissed).
 */
export function ShareRow({ url, title }: ShareRowProps) {
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [canShare] = useState(() => typeof navigator !== "undefined" && typeof navigator.share === "function");
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setStatus("Link copied to the clipboard.");
      toast({ title: "Link copied", description: url });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatus("Could not copy the link.");
      toast({ title: "Could not copy the link", description: url, variant: "destructive" });
    }
  };

  const share = () => {
    navigator.share({ title, url }).catch(() => {
      // Dismissed by the visitor, or not allowed: nothing to report.
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm text-muted-foreground">Share</span>
      <Button type="button" variant="outline" size="sm" onClick={copy}>
        {copied ? <Check className="mr-1.5 h-4 w-4" aria-hidden="true" /> : <Link2 className="mr-1.5 h-4 w-4" aria-hidden="true" />}
        {copied ? "Copied" : "Copy link"}
      </Button>
      <Button variant="outline" size="sm" asChild>
        <a href={linkedInShareUrl(url)} target="_blank" rel="noopener noreferrer">
          <Linkedin className="mr-1.5 h-4 w-4" aria-hidden="true" /> LinkedIn
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </Button>
      {canShare && (
        <Button type="button" variant="outline" size="sm" onClick={share}>
          <Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> More…
        </Button>
      )}
      <span role="status" aria-live="polite" className="sr-only">
        {status}
      </span>
    </div>
  );
}
