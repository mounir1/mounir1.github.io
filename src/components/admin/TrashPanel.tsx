import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { confirmAction } from "@/components/admin/confirm-store";
import { TRASH_RETENTION_DAYS, purgeFromTrash, restoreFromTrash, useTrash } from "@/lib/admin-trash";
import { logAdminEvent } from "@/lib/admin-events";
import { RotateCcw, Trash2, ShieldAlert } from "lucide-react";

const COLLECTION_LABELS: Record<string, string> = {
  projects: "Project",
  experiences: "Experience",
  skills: "Skill",
  testimonials: "Testimonial",
  upcoming_projects: "Upcoming",
  links: "Link",
};

export function TrashPanel() {
  const { entries, available } = useTrash();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  async function run(id: string, fn: () => Promise<void>, done: string) {
    setBusy(id);
    try {
      await fn();
      toast({ title: done });
    } catch (e) {
      toast({ title: "Action failed", description: String(e), variant: "destructive" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="border border-border/60 shadow-soft">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Trash2 className="h-5 w-5" /> Trash
          {entries.length > 0 && <Badge variant="outline">{entries.length}</Badge>}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Deleted content stays here so you can restore it. Items older than {TRASH_RETENTION_DAYS} days are flagged for purging.
        </p>
      </CardHeader>
      <CardContent>
        {!available ? (
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
            <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
            Trash needs the updated firestore.rules. Run <code className="mx-1">npx firebase deploy --only firestore:rules</code>.
          </div>
        ) : entries.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Trash is empty.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {entries.map((e) => {
              const ageDays = Math.floor((now - e.deletedAt) / 86400000);
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Badge variant="outline" className="text-xs">{COLLECTION_LABELS[e.collection] ?? e.collection}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{e.label}</div>
                    <div className={`text-xs ${ageDays >= TRASH_RETENTION_DAYS ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}>
                      Deleted {new Date(e.deletedAt).toLocaleString("en-GB")}
                      {ageDays >= TRASH_RETENTION_DAYS && " · past retention"}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" disabled={busy === e.id} onClick={() => run(e.id, async () => { await restoreFromTrash(e.id); logAdminEvent("content.restored", `Restored "${e.label}"`, e.collection, e.docId); }, `Restored "${e.label}"`)}>
                    <RotateCcw className="h-4 w-4 mr-1" /> Restore
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600 hover:text-red-700"
                    disabled={busy === e.id}
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: "Delete permanently?",
                        description: `"${e.label}" cannot be restored afterwards.`,
                        confirmLabel: "Delete permanently",
                        destructive: true,
                      });
                      if (ok) await run(e.id, async () => { await purgeFromTrash(e.id); logAdminEvent("content.purged", `Permanently deleted "${e.label}"`, e.collection, e.docId); }, "Deleted permanently");
                    }}
                  >
                    Delete forever
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
