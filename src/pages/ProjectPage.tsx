import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarClock, ExternalLink, Github } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SubpageHeader } from "@/components/ui/subpage-header";
import { ShareRow } from "@/components/ui/share-row";
import { useProjects } from "@/hooks/useProjects";
import { ProjectBody } from "@/components/sections/project-details";
import { STATUS_LABELS } from "@/lib/project-display";
import { projectPath } from "@/lib/project-slug";
import { adjacentProjects, orderProjects, relatedProjects, sharedTechnologies } from "@/lib/project-nav";
import NotFound from "@/pages/NotFound";
import { metaDescription, pageTitle, setPageMeta, SITE_URL } from "@/lib/page-meta";
import { markAppPainted } from "@/lib/app-painted";

const shortTitle = (title: string) => title.split(/\s+[—–]\s+/)[0];

export default function ProjectPage() {
  const { slug = "" } = useParams();
  const { projects, loading } = useProjects();
  const ordered = orderProjects(projects);
  const { project, prev, next } = adjacentProjects(ordered, slug);
  const related = project ? relatedProjects(project, ordered) : [];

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
      <SubpageHeader back={{ to: "/#projects", label: "All projects" }} />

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
                <li className="text-foreground" aria-current="page">{shortTitle(project.title)}</li>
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

            <ShareRow url={`${SITE_URL}${projectPath(project.title)}`} title={project.title} />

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

            {related.length > 0 && (
              <section aria-labelledby="related-projects" className="space-y-4">
                <h2 id="related-projects" className="text-xl font-semibold tracking-tight">Related projects</h2>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {related.map((p) => {
                    const shared = sharedTechnologies(project, p).slice(0, 3);
                    return (
                      <li key={p.id}>
                        <Link
                          to={projectPath(p.title)}
                          viewTransition
                          className="group flex h-full flex-col gap-2 rounded-2xl border border-border/60 bg-card/40 p-5 transition-colors hover:border-primary/40"
                        >
                          <span className="text-xs uppercase tracking-[0.16em] text-muted-foreground">{p.category}</span>
                          <h3 className="font-semibold leading-snug group-hover:text-primary">{shortTitle(p.title)}</h3>
                          <span className="line-clamp-2 text-sm text-muted-foreground">{p.description}</span>
                          {shared.length > 0 && (
                            <span className="mt-auto flex flex-wrap gap-1.5 pt-1">
                              {shared.map((t) => (
                                <span key={t} className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{t}</span>
                              ))}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {(prev || next) && (
              <nav aria-label="Previous and next project" className="grid gap-4 sm:grid-cols-2">
                {prev && (
                  <Link
                    to={projectPath(prev.title)}
                    viewTransition
                    rel="prev"
                    className="group flex items-center gap-4 rounded-2xl border border-border/60 p-5 transition-colors hover:border-primary/40"
                  >
                    <ArrowLeft className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">Previous project</span>
                      <span className="mt-1 block font-medium group-hover:text-primary">{prev.title}</span>
                    </span>
                  </Link>
                )}
                {next && (
                  <Link
                    to={projectPath(next.title)}
                    viewTransition
                    rel="next"
                    className="group flex items-center justify-between gap-4 rounded-2xl border border-border/60 p-5 text-right transition-colors hover:border-primary/40 sm:col-start-2"
                  >
                    <span className="min-w-0">
                      <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">Next project</span>
                      <span className="mt-1 block font-medium group-hover:text-primary">{next.title}</span>
                    </span>
                    <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                  </Link>
                )}
              </nav>
            )}
          </article>
        )}
      </main>
    </div>
  );
}
