import { useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Github, PlayCircle, BookOpen, Calendar, Users, Briefcase } from "lucide-react";
import type { Project } from "@/hooks/useProjects";
import { Link } from "react-router-dom";
import { Maximize2 } from "lucide-react";
import { projectPath } from "@/lib/project-slug";
import { STATUS_LABELS } from "@/lib/project-display";

function List({ title, items, heading: H }: { title: string; items?: string[]; heading: "h2" | "h3" }) {
  if (!items?.length) return null;
  return (
    <section className="space-y-2.5">
      <H className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{title}</H>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex gap-3 text-sm leading-relaxed text-foreground/85">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Facts, highlights, stack and links: shared by the dialog (headings h3 under its h2 title) and the project page (h2 under its h1). */
export function ProjectBody({ project, headingLevel = 3 }: { project: Project; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <>
      {(project.role || project.duration || project.teamSize || project.clientInfo?.isPublic) && (
        <dl className="grid gap-3 rounded-xl border border-border/60 bg-muted/20 p-4 text-sm sm:grid-cols-3">
          {project.role && (
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Briefcase className="h-3.5 w-3.5" /> Role</dt>
              <dd className="mt-0.5 font-medium">{project.role}</dd>
            </div>
          )}
          {project.duration && (
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Calendar className="h-3.5 w-3.5" /> Duration</dt>
              <dd className="mt-0.5 font-medium">{project.duration}</dd>
            </div>
          )}
          {project.teamSize ? (
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" /> Team</dt>
              <dd className="mt-0.5 font-medium">{project.teamSize === 1 ? "Solo" : `${project.teamSize} people`}</dd>
            </div>
          ) : null}
          {project.clientInfo?.isPublic && (
            <div>
              <dt className="text-xs text-muted-foreground">Client</dt>
              <dd className="mt-0.5 font-medium">{project.clientInfo.name}</dd>
            </div>
          )}
        </dl>
      )}

      <List heading={H} title="Highlights" items={project.achievements} />
      <div className="grid gap-6 md:grid-cols-2">
        <List heading={H} title="Challenges" items={project.challenges} />
        <List heading={H} title="Solutions" items={project.solutions} />
      </div>

      {project.technologies?.length > 0 && (
        <section className="space-y-2.5">
          <H className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Stack</H>
          <div className="flex flex-wrap gap-1.5">
            {project.technologies.map((t) => (
              <span key={t} className="rounded-md bg-muted/60 px-2 py-1 text-xs font-medium text-muted-foreground">{t}</span>
            ))}
          </div>
        </section>
      )}

      {(project.liveUrl || project.githubUrl || project.demoUrl || project.caseStudyUrl) && (
        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-5">
          {project.liveUrl && (
            <Button asChild>
              <a href={project.liveUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" /> Visit live site</a>
            </Button>
          )}
          {project.demoUrl && (
            <Button variant="outline" asChild>
              <a href={project.demoUrl} target="_blank" rel="noopener noreferrer"><PlayCircle className="mr-2 h-4 w-4" /> Demo</a>
            </Button>
          )}
          {project.githubUrl && (
            <Button variant="outline" asChild>
              <a href={project.githubUrl} target="_blank" rel="noopener noreferrer"><Github className="mr-2 h-4 w-4" /> Source code</a>
            </Button>
          )}
          {project.caseStudyUrl && project.caseStudyUrl !== project.liveUrl && (
            <Button variant="ghost" asChild>
              <a href={project.caseStudyUrl} target="_blank" rel="noopener noreferrer"><BookOpen className="mr-2 h-4 w-4" /> Related site</a>
            </Button>
          )}
        </div>
      )}
    </>
  );
}

export function ProjectDetails({ project, onClose }: { project: Project | null; onClose: () => void }) {
  // Opened from code, not a Radix Trigger, so Radix has nowhere to return
  // focus on close: remember the button that opened it and go back there.
  const opener = useRef<HTMLElement | null>(null);
  const isOpen = project !== null;
  useEffect(() => {
    if (isOpen) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return;
    }
    const el = opener.current;
    opener.current = null;
    if (el?.isConnected) requestAnimationFrame(() => el.focus({ preventScroll: true }));
  }, [isOpen]);

  return (
    <Dialog open={project !== null} onOpenChange={(open) => !open && onClose()}>
      {project && (
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto p-0">
          <div className="flex items-center gap-4 border-b border-border/60 bg-gradient-to-br from-primary/10 via-card to-card p-6 pr-12">
            {project.logo && (
              <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-xl bg-white p-2 shadow-soft">
                <img src={project.logo} alt="" width={80} height={40} className="h-full w-full object-contain" />
              </div>
            )}
            <DialogHeader className="space-y-2 text-left">
              <DialogTitle className="text-xl leading-snug md:text-2xl">{project.title}</DialogTitle>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{project.category}</Badge>
                {project.status && STATUS_LABELS[project.status] && (
                  <Badge variant="outline" className="text-muted-foreground">{STATUS_LABELS[project.status]}</Badge>
                )}
              </div>
            </DialogHeader>
          </div>

          <div className="space-y-6 p-6">
            {project.image && (
              <img src={project.image} alt={project.title} className="w-full rounded-xl border border-border/60 object-cover" loading="lazy" />
            )}

            <DialogDescription className="text-base leading-relaxed text-muted-foreground">
              {project.longDescription || project.description}
            </DialogDescription>

            <ProjectBody project={project} />
            <Link
              to={projectPath(project.title)}
              viewTransition
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" /> Open as a page (shareable link)
            </Link>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
