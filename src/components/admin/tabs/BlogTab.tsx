import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { GuardedDialogContent as DialogContent } from "@/components/admin/guarded-dialog";
import { useTrashDelete } from "@/components/admin/use-trash-delete";
import { PostContent } from "@/components/blog/PostContent";
import { usePosts, savePost } from "@/hooks/usePosts";
import { useSettings } from "@/hooks/useSettings";
import { EMPTY_POST, POSTS_COLLECTION, formatPostDate, postPath, postSlug, readingMinutes, type Post, type PostInput } from "@/lib/blog";
import { logAdminEvent } from "@/lib/admin-events";
import { useAdminFocus } from "@/lib/admin-focus";
import { useToast } from "@/hooks/use-toast";
import { Edit, ExternalLink, Eye, EyeOff, Loader2, Newspaper, Plus, Trash2 } from "lucide-react";

const SYNTAX_HELP = "## Heading · ### Subheading · - list · 1. list · > quote · ``` code ``` · **bold** · *italic* · `code` · [text](https://…)";

export function BlogTab() {
  const { posts, loading } = usePosts(true);
  const { settings } = useSettings();
  const { toast } = useToast();
  const removeToTrash = useTrashDelete();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<PostInput>({ ...EMPTY_POST });
  const [slugTouched, setSlugTouched] = useState(false);
  const [tagsText, setTagsText] = useState("");
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof PostInput>(k: K, v: PostInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  function openNew() {
    setEditId(null);
    setForm({ ...EMPTY_POST });
    setTagsText("");
    setSlugTouched(false);
    setPreview(false);
    setOpen(true);
  }

  function openEdit(p: Post) {
    setEditId(p.id);
    setForm({ title: p.title, slug: p.slug, excerpt: p.excerpt, content: p.content, tags: p.tags ?? [], coverImage: p.coverImage ?? "", published: p.published, publishedAt: p.publishedAt ?? 0 });
    setTagsText((p.tags ?? []).join(", "));
    setSlugTouched(true);
    setPreview(false);
    setOpen(true);
  }
  useAdminFocus("blog", posts, loading, openEdit);

  async function handleSave() {
    const slug = postSlug(form.slug || form.title);
    if (!form.title.trim() || !slug) { toast({ title: "A title is required", variant: "destructive" }); return; }
    if (posts.some((p) => p.slug === slug && p.id !== editId)) { toast({ title: "Another post already uses this URL", description: postPath(slug), variant: "destructive" }); return; }
    const data: PostInput = { ...form, title: form.title.trim(), slug, tags: tagsText.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8) };
    setSaving(true);
    try {
      const id = await savePost(editId, data);
      setOpen(false);
      toast({ title: editId ? "Post updated" : "Post created", description: data.published ? "Live on the site." : "Saved as a draft." });
      logAdminEvent(editId ? "content.updated" : "content.created", `${editId ? "Edited" : "Added"} post "${data.title}"${data.published ? "" : " (draft)"}`, POSTS_COLLECTION, id);
    } catch (e) {
      toast({ title: "Failed to save post", description: String(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished(p: Post) {
    try {
      await savePost(p.id, { ...p, published: !p.published });
      toast({ title: p.published ? "Post unpublished" : "Post published" });
      logAdminEvent("content.updated", `${p.published ? "Unpublished" : "Published"} post "${p.title}"`, POSTS_COLLECTION, p.id);
    } catch (e) {
      toast({ title: "Update failed", description: String(e), variant: "destructive" });
    }
  }

  const published = posts.filter((p) => p.published).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Blog</h2>
          <p className="text-sm text-muted-foreground">{posts.length} posts · {published} published</p>
        </div>
        <Button onClick={openNew} className="shadow-glow"><Plus className="mr-2 h-4 w-4" />New post</Button>
      </div>

      {!settings.features.showBlog && (
        <p className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-800 dark:text-yellow-200">
          The Blog section is switched off in Settings → Feature Flags, so visitors don't see these posts on the home page yet (post links still work).
        </p>
      )}
      {settings.features.showBlog && published === 0 && !loading && (
        <p className="rounded-lg border border-border/60 bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          The Blog section is on, and appears on the home page as soon as one post is published.
        </p>
      )}

      {loading && <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}

      {!loading && posts.length === 0 && (
        <Card className="border-0 shadow-medium">
          <CardContent className="py-14 text-center text-muted-foreground">
            <Newspaper className="mx-auto mb-3 h-12 w-12 opacity-30" />
            <p className="font-medium">No posts yet</p>
            <p className="text-sm">Write about a project, a migration or a lesson learned.</p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {posts.map((p) => (
          <Card key={p.id} className={`border-0 shadow-medium ${p.published ? "" : "opacity-70"}`}>
            <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{p.title}</h3>
                  <Badge variant={p.published ? "default" : "outline"}>{p.published ? "Published" : "Draft"}</Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.excerpt || "No excerpt"}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {postPath(p.slug)} · {readingMinutes(p.content)} min read{p.published && p.publishedAt ? ` · ${formatPostDate(p.publishedAt)}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                {p.published && (
                  <Button variant="ghost" size="sm" asChild aria-label="Open post">
                    <a href={postPath(p.slug)} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a>
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => togglePublished(p)} aria-label={p.published ? "Unpublish" : "Publish"} title={p.published ? "Unpublish" : "Publish"}>
                  {p.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => openEdit(p)} aria-label="Edit post"><Edit className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" onClick={() => removeToTrash(POSTS_COLLECTION, p.id, p.title, "post")} aria-label="Delete post" className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>{editId ? "Edit post" : "New post"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="post-title">Title</Label>
              <Input id="post-title" value={form.title} onChange={(e) => { set("title", e.target.value); if (!slugTouched) set("slug", postSlug(e.target.value)); }} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="post-slug">URL</Label>
                <Input id="post-slug" value={form.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} placeholder="auto from title" />
                <p className="text-xs text-muted-foreground">{postPath(postSlug(form.slug || form.title) || "…")}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="post-tags">Tags (comma-separated)</Label>
                <Input id="post-tags" value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="Odoo, Magento, React" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="post-excerpt">Excerpt (card text and search description)</Label>
              <Textarea id="post-excerpt" rows={2} maxLength={300} value={form.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
              <p className="text-xs text-muted-foreground">{form.excerpt.length}/300 · aim for 120–160 characters</p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="post-content">Content</Label>
                <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((v) => !v)}>{preview ? "Edit" : "Preview"}</Button>
              </div>
              {preview ? (
                <div className="max-h-[50vh] overflow-y-auto rounded-lg border border-border/60 p-4"><PostContent content={form.content || "*Nothing to preview yet.*"} /></div>
              ) : (
                <Textarea id="post-content" rows={14} className="font-mono text-sm" value={form.content} onChange={(e) => set("content", e.target.value)} />
              )}
              <p className="text-xs text-muted-foreground">{SYNTAX_HELP} · {readingMinutes(form.content)} min read</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="post-cover">Cover image URL (optional)</Label>
              <Input id="post-cover" value={form.coverImage ?? ""} onChange={(e) => set("coverImage", e.target.value)} placeholder="/my-image.webp or https://…" />
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-border/60 p-3">
              <Switch id="post-published" checked={form.published} onCheckedChange={(v) => set("published", v)} />
              <Label htmlFor="post-published" className="cursor-pointer">{form.published ? "Published: visible on the site" : "Draft: only you can see it"}</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{editId ? "Save" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
