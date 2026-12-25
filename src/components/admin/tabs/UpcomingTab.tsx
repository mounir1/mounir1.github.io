import { useState } from "react";
import { UPCOMING_COLLECTION } from "@/hooks/useUpcoming";
import { useTrashDelete } from "@/components/admin/use-trash-delete";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { formatTarget, isTargetPast, targetEnd } from "@/lib/roadmap";
import { useAdminFocus } from "@/lib/admin-focus";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { GuardedDialogContent as DialogContent } from "@/components/admin/guarded-dialog";
import { useUpcoming, type UpcomingProject, type UpcomingProjectInput, type UpcomingStatus } from "@/hooks/useUpcoming";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Calendar, Loader2, Clock, Edit, Eye, EyeOff, ExternalLink, Download } from "lucide-react";

function downloadJSON(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const STATUS_COLORS: Record<UpcomingStatus, string> = {
  idea:             "bg-gray-500/10 text-gray-600 border-gray-400/20",
  planned:          "bg-blue-500/10 text-blue-600 border-blue-400/20",
  "in-development": "bg-primary/10 text-primary border-primary/20",
  beta:             "bg-orange-500/10 text-orange-600 border-orange-400/20",
  soon:             "bg-green-500/10 text-green-600 border-green-400/20",
};

const STATUS_LIST: UpcomingStatus[] = ["idea", "planned", "in-development", "beta", "soon"];

const EMPTY: UpcomingProjectInput = {
  title: "",
  description: "",
  status: "planned",
  targetDate: "",
  technologies: [],
  category: undefined,
  estimatedDuration: "",
  publicVisible: true,
  priority: 50,
  githubUrl: "",
};

export function UpcomingTab() {
  const { upcoming, loading, addUpcoming, updateUpcoming } = useUpcoming();
  const { toast } = useToast();
  const removeToTrash = useTrashDelete();

  // ── Dialog state ──────────────────────────────────────────────────────────────
  const [open, setOpen]         = useState(false);
  const [editId, setEditId]     = useState<string | null>(null);
  const [form, setForm]         = useState<UpcomingProjectInput>(EMPTY);
  const [techInput, setTechInput] = useState("");
  const [saving, setSaving]     = useState(false);

  // ── Helpers ───────────────────────────────────────────────────────────────────

  function setF<K extends keyof UpcomingProjectInput>(key: K, value: UpcomingProjectInput[K]) {
    setForm(f => ({ ...f, [key]: value }));
  }

  function openAdd() {
    setEditId(null);
    setForm(EMPTY);
    setTechInput("");
    setOpen(true);
  }

  function openEdit(p: UpcomingProject) {
    setEditId(p.id);
    setForm({
      title:             p.title             ?? "",
      description:       p.description       ?? "",
      status:            p.status            ?? "planned",
      targetDate:        p.targetDate        ?? "",
      technologies:      p.technologies      ?? [],
      category:          p.category          ?? undefined,
      estimatedDuration: p.estimatedDuration ?? "",
      publicVisible:     p.publicVisible     ?? true,
      priority:          p.priority          ?? 50,
      githubUrl:         p.githubUrl         ?? "",
    });
    setTechInput((p.technologies ?? []).join(", "));
    setOpen(true);
  }
  useAdminFocus("upcoming", upcoming, loading, openEdit);

  async function handleSave() {
    if (!form.title) { toast({ title: "Title is required", description: "Give the upcoming project a name before saving.", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const techArr = techInput.split(",").map(t => t.trim()).filter(Boolean);
      const payload = { ...form, technologies: techArr };
      if (editId) {
        await updateUpcoming(editId, payload);
      } else {
        await addUpcoming(payload);
      }
      setOpen(false);
      toast({ title: editId ? "Upcoming project updated" : "Upcoming project added", description: form.title });
    } catch (e) {
      toast({ title: "Failed to save", description: String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, title: string) {
    await removeToTrash(UPCOMING_COLLECTION, id, title, "upcoming project");
  }

  async function toggleVisibility(id: string, current: boolean) {
    try {
      await updateUpcoming(id, { publicVisible: !current });
      toast({ title: !current ? "Visible on site" : "Hidden from site" });
    } catch (e) {
      toast({ title: "Failed to toggle visibility", description: String(e), variant: "destructive" });
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Upcoming Projects</h2>
          <p className="text-sm text-muted-foreground">
            {upcoming.length} planned · Stored in Firebase
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { const ts = new Date().toISOString().slice(0,10); downloadJSON(upcoming, `upcoming-${ts}.json`); }} disabled={!upcoming.length}>
            <Download className="h-4 w-4 mr-2" />Export JSON
          </Button>
          <Button onClick={openAdd} className="shadow-glow">
            <Plus className="h-4 w-4 mr-2" />
            Add Upcoming
          </Button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}

      {!loading && upcoming.length === 0 && (
        <Card className="border-0 shadow-medium">
          <CardContent className="py-12 text-center text-muted-foreground">
            <Clock className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No upcoming projects yet</p>
            <p className="text-sm">Plan something exciting and share it on your portfolio!</p>
          </CardContent>
        </Card>
      )}

      {/* Project list */}
      <div className="space-y-3">
        {[...upcoming].sort((a, b) => b.priority - a.priority).map(project => (
          <Card key={project.id} className={`border-0 shadow-medium transition-opacity ${!project.publicVisible ? "opacity-60" : ""}`}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="font-semibold text-sm">{project.title}</h3>
                    <Badge className={`text-xs border ${STATUS_COLORS[project.status as UpcomingStatus] ?? STATUS_COLORS.planned} capitalize`}>
                      {project.status}
                    </Badge>
                    {!project.publicVisible && (
                      <Badge variant="secondary" className="text-xs">Admin-only</Badge>
                    )}
                    <Badge variant="outline" className="text-xs text-muted-foreground">
                      P{project.priority}
                    </Badge>
                  </div>

                  {project.description && (
                    <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{project.description}</p>
                  )}

                  <div className="flex flex-wrap gap-2 items-center">
                    {project.technologies?.map(t => (
                      <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                    ))}
                    {project.targetDate && (
                      isTargetPast(project.targetDate) ? (
                        <span className="text-xs text-amber-500 flex items-center gap-1" title="Hidden on the public page until you set a new target">
                          <Calendar className="h-3 w-3" />
                          {formatTarget(project.targetDate)} passed — update it
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatTarget(project.targetDate)}
                        </span>
                      )
                    )}
                    {project.estimatedDuration && (
                      <span className="text-xs text-muted-foreground">⏱ {project.estimatedDuration}</span>
                    )}
                    {project.githubUrl && (
                      <a
                        href={project.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />GitHub
                      </a>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-1 shrink-0">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => toggleVisibility(project.id, project.publicVisible)}
                    title={project.publicVisible ? "Hide from public" : "Show publicly"}
                  >
                    {project.publicVisible
                      ? <EyeOff className="h-4 w-4 text-muted-foreground" />
                      : <Eye className="h-4 w-4" />
                    }
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => openEdit(project)}
                    title="Edit"
                  >
                    <Edit className="h-4 w-4 text-muted-foreground" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                    onClick={() => handleDelete(project.id, project.title)}
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Add / Edit Dialog ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Upcoming Project" : "Add Upcoming Project"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid md:grid-cols-2 gap-3">

              {/* Title */}
              <div className="space-y-1.5 md:col-span-2">
                <Label>Project Title *</Label>
                <Input
                  value={form.title}
                  onChange={e => setF("title", e.target.value)}
                  placeholder="Next SaaS Platform"
                />
              </div>

              {/* Status */}
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setF("status", v as UpcomingStatus)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_LIST.map(s => (
                      <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Priority */}
              <div className="space-y-1.5">
                <Label>Priority (1–100)</Label>
                <Input
                  type="number" min={1} max={100}
                  value={form.priority}
                  onChange={e => setF("priority", Number(e.target.value))}
                />
              </div>

              {/* Target Date */}
              <div className="space-y-1.5">
                <Label htmlFor="upcoming-target">Target</Label>
                <Input
                  id="upcoming-target"
                  placeholder="2027-Q2, 2027-06 or 2027-06-30"
                  value={form.targetDate ?? ""}
                  onChange={e => setF("targetDate", e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {form.targetDate && targetEnd(form.targetDate) === null
                    ? "Shown as typed; use a quarter, month or date so it can expire."
                    : "Hidden on the site once the period has passed."}
                </p>
              </div>

              {/* Estimated Duration */}
              <div className="space-y-1.5">
                <Label>Estimated Duration</Label>
                <Input
                  value={form.estimatedDuration ?? ""}
                  onChange={e => setF("estimatedDuration", e.target.value)}
                  placeholder="2–3 months"
                />
              </div>

              {/* Technologies */}
              <div className="space-y-1.5 md:col-span-2">
                <Label>Technologies (comma-separated)</Label>
                <Input
                  value={techInput}
                  onChange={e => setTechInput(e.target.value)}
                  placeholder="React, Node.js, TypeScript…"
                />
              </div>

              {/* GitHub URL */}
              <div className="space-y-1.5 md:col-span-2">
                <Label>GitHub URL</Label>
                <Input
                  value={form.githubUrl ?? ""}
                  onChange={e => setF("githubUrl", e.target.value)}
                  placeholder="https://github.com/username/repo"
                  type="url"
                />
              </div>

              {/* Description */}
              <div className="space-y-1.5 md:col-span-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={e => setF("description", e.target.value)}
                  rows={3}
                  placeholder="What will this project do and who is it for?"
                />
              </div>
            </div>

            {/* Visibility toggle */}
            <div className="flex items-center gap-2 pt-1">
              <Switch
                checked={form.publicVisible}
                onCheckedChange={v => setF("publicVisible", v)}
              />
              <Label className="text-sm">Show publicly on portfolio</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={saving || !form.title}
              className="shadow-glow"
            >
              {saving
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</>
                : editId ? "Save Changes" : "Add Project"
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
