import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { GuardedDialogContent as DialogContent } from "@/components/admin/guarded-dialog";
import { useTrashDelete } from "@/components/admin/use-trash-delete";
import { useToast } from "@/hooks/use-toast";
import { useProjects } from "@/hooks/useProjects";
import { useTestimonialSubmissions, type SubmissionEdits } from "@/hooks/useTestimonialSubmissions";
import { TESTIMONIALS_COLLECTION } from "@/hooks/useTestimonials";
import { logAdminEvent } from "@/lib/admin-events";
import { projectSlug } from "@/lib/project-slug";
import { LIMITS, SUBMISSIONS_COLLECTION, testimonialRequestLink, type TestimonialSubmission } from "@/lib/testimonial-submission";
import { Check, Copy, Edit, ExternalLink, Inbox, Loader2, Star, Trash2, Undo2, X } from "lucide-react";

const ANY_PROJECT = "__any";

const label = (s: Pick<TestimonialSubmission, "name" | "company">) => `${s.name}${s.company ? ` — ${s.company}` : ""}`;

function Stars({ rating }: { rating?: number }) {
  if (!rating) return <span className="text-xs text-muted-foreground">No rating</span>;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden="true" className={`h-3.5 w-3.5 ${n <= rating ? "fill-yellow-400 text-yellow-500" : "text-muted-foreground/40"}`} />
      ))}
    </span>
  );
}

/** "Copy request link": the /testimonial URL to send a client, optionally about one project. */
export function RequestLinkButton() {
  const { projects } = useProjects(true);
  const { toast } = useToast();
  const [project, setProject] = useState(ANY_PROJECT);
  const options = useMemo(
    () =>
      projects
        .filter((p) => !p.disabled)
        .map((p) => ({ slug: projectSlug(p.title), name: p.title.split(/\s+[—–]\s+/)[0] }))
        .filter((p, i, all) => p.slug && all.findIndex((x) => x.slug === p.slug) === i),
    [projects],
  );

  async function copy() {
    const link = testimonialRequestLink(project === ANY_PROJECT ? undefined : project, window.location.origin);
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Request link copied", description: link });
    } catch {
      // Clipboard blocked (permissions, insecure context): show it to copy by hand.
      toast({ title: "Copy this link", description: link });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={project} onValueChange={setProject}>
        <SelectTrigger className="h-9 w-48" aria-label="Project for the request link">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value={ANY_PROJECT}>Any project</SelectItem>
          {options.map((p) => (
            <SelectItem key={p.slug} value={p.slug}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="outline" size="sm" onClick={copy}>
        <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
        Copy request link
      </Button>
    </div>
  );
}

/**
 * Moderation queue for testimonials sent from /testimonial. Approve copies a
 * submission into `testimonials` (visible, not featured) and marks it
 * approved; Reject keeps it for reference; Trash is restorable.
 */
export function TestimonialSubmissions() {
  const { submissions, pending, loading, approve, reject, reopen } = useTestimonialSubmissions();
  const { toast } = useToast();
  const removeToTrash = useTrashDelete();
  const [showReviewed, setShowReviewed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<TestimonialSubmission | null>(null);
  const [edits, setEdits] = useState<SubmissionEdits>({});
  const reviewed = submissions.filter((s) => s.status !== "pending");

  async function doApprove(s: TestimonialSubmission, changes: SubmissionEdits = {}) {
    setBusyId(s.id);
    try {
      const testimonialId = await approve(s, changes);
      const name = changes.name ?? s.name;
      logAdminEvent("content.created", `Approved testimonial from ${name}`, TESTIMONIALS_COLLECTION, testimonialId);
      toast({ title: "Testimonial published", description: `${name} is now on the site (not featured).` });
      setEditing(null);
    } catch (e) {
      toast({ title: "Could not approve", description: String(e), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  async function doReject(s: TestimonialSubmission) {
    setBusyId(s.id);
    try {
      await reject(s.id);
      logAdminEvent("content.updated", `Rejected testimonial submission from ${s.name}`, SUBMISSIONS_COLLECTION, s.id);
      toast({ title: "Submission rejected", description: label(s) });
    } catch (e) {
      toast({ title: "Could not reject", description: String(e), variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  async function doReopen(s: TestimonialSubmission) {
    try {
      await reopen(s.id);
      logAdminEvent("content.updated", `Moved testimonial submission from ${s.name} back to pending`, SUBMISSIONS_COLLECTION, s.id);
    } catch (e) {
      toast({ title: "Could not update", description: String(e), variant: "destructive" });
    }
  }

  function openEdit(s: TestimonialSubmission) {
    setEditing(s);
    setEdits({ name: s.name, role: s.role, company: s.company ?? "", url: s.url ?? "", project: s.project ?? "", rating: s.rating, content: s.content });
  }

  const setEdit = <K extends keyof SubmissionEdits>(k: K, v: SubmissionEdits[K]) => setEdits((e) => ({ ...e, [k]: v }));
  const cleanEdits = (): SubmissionEdits => ({
    ...edits,
    name: edits.name?.trim(),
    role: edits.role?.trim(),
    company: edits.company?.trim() || undefined,
    url: edits.url?.trim() || undefined,
    project: edits.project?.trim() || undefined,
    content: edits.content?.trim(),
  });

  const renderItem = (s: TestimonialSubmission) => {
    const busy = busyId === s.id;
    return (
      <li key={s.id}>
        <Card className="border-border/60 shadow-sm">
          <CardContent className="space-y-2 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{s.name}</span>
              <span className="text-xs text-muted-foreground">
                {s.role}
                {s.company ? ` · ${s.company}` : ""}
              </span>
              <Stars rating={s.rating} />
              {s.status !== "pending" && (
                <Badge variant="outline" className={`text-xs capitalize ${s.status === "approved" ? "text-green-700 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                  {s.status}
                </Badge>
              )}
            </div>
            <p className="whitespace-pre-line text-sm text-muted-foreground">“{s.content}”</p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              {s.project && <span>Project: {s.project}</span>}
              {s.createdAt > 0 && <span>{new Date(s.createdAt).toLocaleString()}</span>}
              {s.url && (
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                  <ExternalLink className="h-3 w-3" aria-hidden="true" /> Profile
                </a>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {s.status === "pending" ? (
                <>
                  <Button size="sm" onClick={() => doApprove(s)} disabled={busy} aria-label={`Approve testimonial from ${s.name}`}>
                    {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />}
                    Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openEdit(s)} disabled={busy} aria-label={`Edit, then approve testimonial from ${s.name}`}>
                    <Edit className="mr-1.5 h-4 w-4" aria-hidden="true" /> Edit &amp; approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => doReject(s)} disabled={busy} aria-label={`Reject testimonial from ${s.name}`}>
                    <X className="mr-1.5 h-4 w-4" aria-hidden="true" /> Reject
                  </Button>
                </>
              ) : (
                s.status === "rejected" && (
                  <Button size="sm" variant="outline" onClick={() => doReopen(s)} aria-label={`Move testimonial from ${s.name} back to pending`}>
                    <Undo2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Back to pending
                  </Button>
                )
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-red-600 hover:text-red-700"
                onClick={() => removeToTrash(SUBMISSIONS_COLLECTION, s.id, label(s), "submission")}
                disabled={busy}
                aria-label={`Move submission from ${s.name} to Trash`}
              >
                <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Trash
              </Button>
            </div>
          </CardContent>
        </Card>
      </li>
    );
  };

  return (
    <section aria-labelledby="ts-heading" className="space-y-3 rounded-2xl border border-border/60 bg-card/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="ts-heading" className="flex items-center gap-2 font-semibold">
          <Inbox className="h-4 w-4" aria-hidden="true" />
          Submissions
          <Badge
            className={`rounded-full px-2 text-xs ${pending.length ? "bg-amber-500 text-white" : "bg-muted text-muted-foreground"}`}
            aria-label={`${pending.length} pending`}
          >
            {pending.length}
          </Badge>
        </h3>
        <RequestLinkButton />
      </div>

      {loading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading submissions" />
        </div>
      ) : pending.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No testimonials waiting. Send a client the request link; what they write appears here for approval.
        </p>
      ) : (
        <ul className="space-y-3" aria-label="Pending submissions">
          {pending.map(renderItem)}
        </ul>
      )}

      {reviewed.length > 0 && (
        <div className="space-y-3">
          <Button variant="ghost" size="sm" aria-expanded={showReviewed} onClick={() => setShowReviewed((v) => !v)}>
            {showReviewed ? "Hide" : "Show"} reviewed ({reviewed.length})
          </Button>
          {showReviewed && (
            <ul className="space-y-3" aria-label="Reviewed submissions">
              {reviewed.map(renderItem)}
            </ul>
          )}
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit before approving</DialogTitle>
            <DialogDescription>Fix typos or trim the text. The original submission is kept as sent.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            {(
              [
                ["name", "Name", LIMITS.name],
                ["role", "Role", LIMITS.role],
                ["company", "Company", LIMITS.company],
                ["url", "LinkedIn or website", LIMITS.url],
              ] as const
            ).map(([k, text, max]) => (
              <div key={k} className="space-y-1.5">
                <Label htmlFor={`ts-edit-${k}`}>{text}</Label>
                <Input id={`ts-edit-${k}`} maxLength={max} value={edits[k] ?? ""} onChange={(e) => setEdit(k, e.target.value)} />
              </div>
            ))}
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ts-edit-project">Project</Label>
              <Input id="ts-edit-project" maxLength={LIMITS.project} value={edits.project ?? ""} onChange={(e) => setEdit("project", e.target.value)} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ts-edit-rating">Rating</Label>
              <Select value={String(edits.rating ?? 0)} onValueChange={(v) => setEdit("rating", Number(v) || undefined)}>
                <SelectTrigger id="ts-edit-rating">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">No rating</SelectItem>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} / 5
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ts-edit-content">Testimonial</Label>
              <Textarea id="ts-edit-content" rows={6} value={edits.content ?? ""} onChange={(e) => setEdit("content", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => editing && doApprove(editing, cleanEdits())}
              disabled={!editing || busyId === editing.id || !edits.name?.trim() || !edits.content?.trim()}
            >
              {editing && busyId === editing.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              Approve with edits
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
