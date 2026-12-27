import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarClock, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useProjects, type Project } from "@/hooks/useProjects";
import { STATUS_LABELS } from "@/lib/project-display";
import { projectPath } from "@/lib/project-slug";
import {
  ALL_CATEGORIES,
  PROJECT_SORTS,
  categoryCounts,
  categoryFilters,
  filterProjects,
  isProjectSort,
  sortProjects,
  type ProjectSort,
} from "@/lib/project-filters";
import { PROJECTS_INDEX_HEADING, PROJECTS_INDEX_INTRO, PROJECTS_INDEX_META } from "@/lib/projects-index-meta";
import { setPageMeta } from "@/lib/page-meta";
import { markAppPainted } from "@/lib/app-painted";

/** Only states worth a note on a card; live/completed is the default. */
const CARD_STATUSES = new Set(["in-development", "in-progress", "maintenance", "archived"]);

const pill = (active: boolean, pad = "px-4") =>
  `relative shrink-0 whitespace-nowrap rounded-full border ${pad} py-1.5 text-sm font-medium transition-colors ${
    active
      ? "border-primary bg-primary text-primary-foreground"
      : "border-border/50 bg-card/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
  }`;

function ProjectCard({ project }: { project: Project }) {
  const year = project.startDate ? project.startDate.slice(0, 4) : "";
  return (
    <article className="spotlight group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/50 bg-card/50 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-large">
      <div className="relative h-40 overflow-hidden bg-gradient-to-br from-primary/15 via-card to-card">
        {project.image ? (
          <img src={project.image} alt="" width={480} height={160} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center p-6">
            {project.logo ? (
              <div className="flex h-20 w-full max-w-[13rem] items-center justify-center rounded-2xl bg-white p-4 shadow-medium">
                <img src={project.logo} alt="" width={180} height={48} loading="lazy" decoding="async" className="h-full w-full object-contain" />
              </div>
            ) : (
              <div className="text-4xl" aria-hidden="true">{project.icon || "🚀"}</div>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline" className="text-xs">{project.category}</Badge>
          {project.featured && <Badge variant="outline" className="border-primary/40 text-xs text-primary">Featured</Badge>}
          {project.status && CARD_STATUSES.has(project.status) && (
            <Badge variant="outline" className="text-xs text-muted-foreground">{STATUS_LABELS[project.status]}</Badge>
          )}
          {year && <span className="ml-auto tabular-nums text-muted-foreground">{year}</span>}
        </div>
        <h2 className="text-lg font-semibold leading-snug">
          {/* The link covers the whole card (after:inset-0), so the card is one target. */}
          <Link
            to={projectPath(project.title)}
            viewTransition
            className="after:absolute after:inset-0 after:content-[''] group-hover:text-primary"
          >
            {project.title}
          </Link>
        </h2>
        <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{project.description}</p>
        {project.technologies.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-1.5 pt-1" aria-label="Technologies">
            {project.technologies.slice(0, 4).map((t) => (
              <li key={t} className="rounded-full border border-border/60 px-2 py-0.5 text-xs text-muted-foreground">{t}</li>
            ))}
            {project.technologies.length > 4 && (
              <li className="rounded-full border border-border/60 px-2 py-0.5 text-xs text-muted-foreground">
                +{project.technologies.length - 4}
              </li>
            )}
          </ul>
        )}
      </div>
    </article>
  );
}

export default function ProjectsIndex() {
  const { projects, loading } = useProjects();
  const [params, setParams] = useSearchParams();
  // The box keeps its own state: URL updates run as transitions, and an input
  // fed from them can drop keystrokes typed while one is pending.
  const [search, setSearch] = useState(() => params.get("q") ?? "");
  const categories = useMemo(() => categoryFilters(projects), [projects]);
  const counts = useMemo(() => categoryCounts(projects), [projects]);
  const requested = params.get("category") ?? ALL_CATEGORIES;
  // A shared link may name a category that no longer has projects: show all.
  const category = categories.includes(requested) ? requested : ALL_CATEGORIES;
  const sortParam = params.get("sort");
  const sort: ProjectSort = isProjectSort(sortParam) ? sortParam : "featured";

  // Filters live in the query string, so a filtered view can be shared and survives a refresh.
  const update = (key: string, value: string, fallback: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value && value !== fallback) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  const setQuery = (q: string) => {
    setSearch(q);
    update("q", q, "");
  };
  const clearFilters = () => {
    setSearch("");
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("q");
        next.delete("category");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };

  const shown = useMemo(() => sortProjects(filterProjects(projects, category, search), sort), [projects, category, search, sort]);
  const hasFilters = search.trim() !== "" || category !== ALL_CATEGORIES;
  const showSkeleton = loading && projects.length === 0;

  useEffect(() => {
    setPageMeta(PROJECTS_INDEX_META);
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => markAppPainted(), []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
          <Link to="/" className="whitespace-nowrap font-semibold tracking-tight hover:text-primary">
            Mounir<span className="hidden sm:inline"> Abderrahmani</span>
          </Link>
          <nav className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/" viewTransition>
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Home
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

      <main className="mx-auto max-w-6xl px-6 py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li><Link to="/" className="hover:text-primary">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li className="text-foreground" aria-current="page">Projects</li>
          </ol>
        </nav>

        <div className="mb-8 max-w-3xl space-y-3">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{PROJECTS_INDEX_HEADING}</h1>
          <p className="text-base leading-relaxed text-muted-foreground md:text-lg">{PROJECTS_INDEX_INTRO}</p>
        </div>

        <div className="mb-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                placeholder="Search projects, technologies…"
                aria-label="Search projects"
                value={search}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-xl border border-border bg-card/50 py-2.5 pl-10 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm" role="group" aria-label="Sort projects">
              <span className="text-muted-foreground" aria-hidden="true">Sort</span>
              {PROJECT_SORTS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={sort === s.value}
                  onClick={() => update("sort", s.value, "featured")}
                  className={pill(sort === s.value, "px-3")}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
            role="group"
            aria-label="Filter by category"
          >
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={category === cat}
                onClick={() => update("category", cat, ALL_CATEGORIES)}
                className={pill(category === cat)}
              >
                {cat}
                {cat !== ALL_CATEGORIES && counts.get(cat) ? (
                  <span className="ml-1.5 text-xs tabular-nums">
                    <span className="sr-only">, </span>
                    {counts.get(cat)}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span role="status">
              {showSkeleton
                ? "Loading projects…"
                : `Showing ${shown.length} of ${projects.length} project${projects.length === 1 ? "" : "s"}`}
            </span>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="min-h-6 text-primary hover:underline">
                Clear filters
              </button>
            )}
          </p>
        </div>

        {showSkeleton ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <p className="text-lg font-medium text-foreground">No projects found</p>
            <p className="mt-1 text-sm">Try another search or category.</p>
            <Button variant="outline" className="mt-4" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => (
              <li key={p.id}>
                <ProjectCard project={p} />
              </li>
            ))}
          </ul>
        )}

        <aside className="mt-14 flex flex-col items-start justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold">Need something similar?</p>
            <p className="text-sm text-muted-foreground">Pick a time for a 15–60 minute call. Video or phone.</p>
          </div>
          <Button asChild>
            <Link to="/#book">
              <CalendarClock className="mr-2 h-4 w-4" aria-hidden="true" /> Book a call
            </Link>
          </Button>
        </aside>
      </main>
    </div>
  );
}
