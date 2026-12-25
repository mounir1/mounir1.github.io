import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, ChevronRight, Info, Loader2, Stethoscope } from "lucide-react";
import type { HealthIssue, HealthTab } from "@/lib/content-health";

const TAB_LABELS: Record<HealthTab, string> = {
  projects: "Projects",
  upcoming: "Roadmap",
  links: "Links",
  blog: "Blog",
  settings: "Settings",
};

const COLLAPSED = 6;

interface ContentHealthCardProps {
  issues: HealthIssue[];
  loading?: boolean;
  onOpen: (issue: HealthIssue) => void;
}

export function ContentHealthCard({ issues, loading = false, onOpen }: ContentHealthCardProps) {
  const [expanded, setExpanded] = useState(false);
  const warnings = issues.filter((i) => i.severity === "warning").length;
  const shown = expanded ? issues : issues.slice(0, COLLAPSED);

  return (
    <Card className="border border-border/60 shadow-soft" aria-labelledby="content-health-title">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle id="content-health-title" className="flex items-center gap-2 text-base">
          <Stethoscope className="h-4 w-4" />
          Content health
          {!loading && issues.length > 0 && (
            <Badge
              aria-label={`${issues.length} issue${issues.length > 1 ? "s" : ""}`}
              className={`h-5 px-1.5 text-[11px] text-white ${warnings > 0 ? "bg-amber-500" : "bg-blue-500"}`}
            >
              {issues.length}
            </Badge>
          )}
        </CardTitle>
        {!loading && issues.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {warnings} warning{warnings === 1 ? "" : "s"} · {issues.length - warnings} tip{issues.length - warnings === 1 ? "" : "s"}
          </span>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking content…
          </p>
        ) : issues.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" /> All good — no stale dates, missing links or placeholder text found.
          </div>
        ) : (
          <>
            <ul className="grid gap-2 md:grid-cols-2">
              {shown.map((issue) => {
                const Icon = issue.severity === "warning" ? AlertTriangle : Info;
                return (
                  <li key={issue.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(issue)}
                      aria-label={`${issue.title} — open in ${TAB_LABELS[issue.target.tab]}`}
                      className="flex h-full w-full items-start gap-3 rounded-lg border border-border/60 p-3 text-left transition-colors hover:border-primary/40"
                    >
                      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${issue.severity === "warning" ? "text-amber-500" : "text-blue-500"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium break-words">{issue.title}</span>
                        <span className="block text-xs text-muted-foreground break-words">{issue.detail}</span>
                      </span>
                      <span className="flex shrink-0 items-center text-xs text-muted-foreground">
                        {TAB_LABELS[issue.target.tab]}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {issues.length > COLLAPSED && (
              <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setExpanded((v) => !v)}>
                {expanded ? "Show fewer" : `Show all ${issues.length}`}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
