import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarClock, ExternalLink, Github } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useProjects } from "@/hooks/useProjects";
import { ProjectBody } from "@/components/sections/project-details";
import { STATUS_LABELS } from "@/lib/project-display";
import { projectPath, projectSlug } from "@/lib/project-slug";
import NotFound from "@/pages/NotFound";
import { metaDescription, pageTitle, setPageMeta } from "@/lib/page-meta";
import { markAppPainted } from "@/lib/app-painted";

export default function ProjectPage() {
  const { slug = "" } = useParams();
  const { projects, loading } = useProjects();
  const ordered = [...projects].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  const index = ordered.findIndex((p) => projectSlug(p.title) === slug);
  const project = index >= 0 ? ordered[index] : undefined;
  const next = index >= 0 && ordered.length > 1 ? ordered[(index + 1) % ordered.length] : undefined;

  const metaTitle = project ? pageTitle(project.title) : "";
  const description = project ? metaDescription(project.description) : "";
  useEffect(() => {
    if (metaTitle) setPageMeta({ title: metaTitle, description, path: `/projects/${slug}/` });
  }, [metaTitle, description, slug]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);
  // Signal on mount even without a match: the skeleton is the first paint, and
  // Firestore (which may still hold a project the seed lacks) waits for it.
  useEffect(() => markAppPainted(), []);

  if (!project && !loading) return <NotFound />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-6">
          <Link to="/" className="whitespace-nowrap font-semibold tracking-tight hover:text-primary">
            Mounir<span className="hidden sm:inline"> Abderrahmani</span>
          </Link>
          <nav className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/#projects" viewTransition>
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> All projects
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/#book" aria-label="Book a call">
                <CalendarClock className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
                <span className="hidden sm:inline">Book a call</span>
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10 md:py-14">
        {!project ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-10 w-2/3 animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-full animate-pulse rounded bg-muted" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
          </div>
        ) : (
          <article className="space-y-8">
            <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
              <ol className="flex flex-wrap items-center gap-1.5">
                <li><Link to="/" className="hover:text-primary">Home</Link></li>
                <li aria-hidden="true">/</li>
                <li><Link to="/#projects" className="hover:text-primary">Projects</Link></li>
                <li aria-hidden="true">/</li>
                <li className="text-foreground" aria-current="page">{project.title.split(/\s+[—–]\s+/)[0]}</li>
              </ol>
            </nav>

            <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
              {project.logo && (
                <div className="flex h-16 w-28 shrink-0 items-center justify-center rounded-xl bg-white p-2.5 shadow-soft">
                  <img src={project.logo} alt="" width={92} height={44} className="h-full w-full object-contain" />
                </div>
              )}
              <div className="space-y-3">
                <h1 className="text-2xl font-bold leading-tight tracking-tight md:text-4xl">{project.title}</h1>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">{project.category}</Badge>
                  {project.status && STATUS_LABELS[project.status] && (
                    <Badge variant="outline" className="text-muted-foreground">{STATUS_LABELS[project.status]}</Badge>
                  )}
                </div>
                {/* The project's own links, above the fold (they were only at the very bottom). */}
                {(project.liveUrl || project.githubUrl) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {project.liveUrl && (
                      <Button size="sm" asChild>
                        <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="mr-1.5 h-4 w-4" aria-hidden="true" /> Visit live site
                        </a>
                      </Button>
                    )}
                    {project.githubUrl && (
                      <Button size="sm" variant="outline" asChild>
                        <a href={project.githubUrl} target="_blank" rel="noopener noreferrer">
                          <Github className="mr-1.5 h-4 w-4" aria-hidden="true" /> Source
                        </a>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </header>

            {project.image && (
              // Fixed ratio reserves the space before the image arrives (no layout shift);
              // covers come in several ratios, so they are fitted, not cropped.
              <div className="aspect-[40/21] w-full overflow-hidden rounded-2xl border border-border/60 bg-muted/30">
                <img src={project.image} alt={project.title} className="h-full w-full object-contain" {...{ fetchpriority: "high" }} />
              </div>
            )}

            <p className="text-base leading-relaxed text-muted-foreground md:text-lg">{project.longDescription || project.description}</p>

            <div className="space-y-6">
              <ProjectBody project={project} headingLevel={2} />
            </div>

            <aside className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-semibold">Need something similar?</h2>
                <p className="text-sm text-muted-foreground">Pick a time for a 15–60 minute call. Video or phone.</p>
              </div>
              <Button asChild>
                <Link to="/#book">
                  <CalendarClock className="mr-2 h-4 w-4" aria-hidden="true" /> Book a call
                </Link>
              </Button>
            </aside>

            {next && next.id !== project.id && (
              <Link
                to={projectPath(next.title)}
                viewTransition
                className="group flex items-center justify-between gap-4 rounded-2xl border border-border/60 p-5 transition-colors hover:border-primary/40"
              >
                <span>
                  <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">Next project</span>
                  <span className="mt-1 block font-medium group-hover:text-primary">{next.title}</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            )}
          </article>
        )}
      </main>
    </div>
  );
}
