import { Badge } from "@/components/ui/badge";
import { FEATURED_LIMIT } from "@/lib/project-display";
import { track } from "@/lib/track";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionHeader } from "@/components/ui/section-header";
import { Reveal } from "@/components/ui/reveal";
import { ExternalLink, Github, Search, Filter, X, ArrowUpRight } from "lucide-react";
import { useProjects, PROJECT_CATEGORIES, type Project } from "@/hooks/useProjects";
import { ProjectDetails } from "@/components/sections/project-details";
import { useState, useMemo } from "react";

/**
 * Filter chips are derived from the live project data plus the canonical
 * category vocabulary — so any category set in the admin panel (Hospitality
 * Solutions, ERP Solutions, …) becomes filterable without a code change.
 */
function useCategoryFilters(projects: { category: string }[]): string[] {
  return useMemo(() => {
    const known = new Set<string>(PROJECT_CATEGORIES);
    projects.forEach((p) => {
      if (p.category) known.add(p.category);
    });
    const used = [...known]
      .filter((c) => projects.some((p) => p.category === c))
      .sort((a, b) => a.localeCompare(b));
    return ["All", ...used];
  }, [projects]);
}

/** Only unusual states get a badge on cards; live/completed is the default. */
const STATUS_LABELS: Record<string, string> = {
  "in-development": "In development",
  "in-progress": "In progress",
  maintenance: "Maintenance",
  archived: "Archived",
};

function ProjectSkeleton() {
  return (
    <Card className="border-0 shadow-medium bg-card/50 overflow-hidden">
      <Skeleton className="w-full h-48" />
      <CardHeader className="pb-3">
        <Skeleton className="h-6 w-3/4 mb-2" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <Skeleton className="h-8 w-full rounded-lg" />
      </CardContent>
    </Card>
  );
}

export const Projects = () => {
  const { projects, featured, others, loading } = useProjects();
  // Seed data renders at once; skeletons only when there is truly nothing yet.
  const showSkeleton = loading && projects.length === 0;
  const CATEGORIES = useCategoryFilters(projects);
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of projects) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return counts;
  }, [projects]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [showAll, setShowAll] = useState(false);
  const [openProject, setOpenProject] = useState<Project | null>(null);
  const openDetails = (p: Project) => {
    track("project_details", { project: p.title });
    setOpenProject(p);
  };

  // Reset showAll when filter/search changes — adjust state during render
  // (React's recommended pattern) instead of a setState-only effect.
  const [prevFilter, setPrevFilter] = useState({ activeCategory, search });
  if (prevFilter.activeCategory !== activeCategory || prevFilter.search !== search) {
    setPrevFilter({ activeCategory, search });
    setShowAll(false);
  }

  // Filtered lists
  const filteredFeatured = useMemo(() => {
    return featured.filter((p) => {
      const matchCat = activeCategory === "All" || p.category === activeCategory;
      const matchSearch =
        !search ||
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.description.toLowerCase().includes(search.toLowerCase()) ||
        (p.technologies || []).some((t) =>
          t.toLowerCase().includes(search.toLowerCase())
        );
      return matchCat && matchSearch;
    });
  }, [featured, activeCategory, search]);

  const filteredOthers = useMemo(() => {
    return others.filter((p) => {
      const matchCat = activeCategory === "All" || p.category === activeCategory;
      const matchSearch =
        !search ||
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.description.toLowerCase().includes(search.toLowerCase()) ||
        (p.technologies || []).some((t) =>
          t.toLowerCase().includes(search.toLowerCase())
        );
      return matchCat && matchSearch;
    });
  }, [others, activeCategory, search]);

  const hasFilters = search !== "" || activeCategory !== "All";
  const shownFeatured = hasFilters ? filteredFeatured : filteredFeatured.slice(0, FEATURED_LIMIT);
  const restOthers = hasFilters ? filteredOthers : [...filteredFeatured.slice(FEATURED_LIMIT), ...filteredOthers];
  const visibleOthers = showAll ? restOthers : restOthers.slice(0, 4);
  const totalVisible = filteredFeatured.length + filteredOthers.length;

  return (
    <section
      id="projects"
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest?.("a[href^='http']") as HTMLAnchorElement | null;
        if (a) track("project_link", { link_url: a.href, link_domain: a.hostname });
      }}
      className="py-24 px-6 bg-gradient-to-b from-background via-card/20 to-background">
      <div className="max-w-6xl mx-auto">
        <SectionHeader
          className="mb-12"
          eyebrow="Portfolio"
          title="Selected"
          accent="Projects"
          description="Production systems for hospitality, retail and enterprise clients, plus the open-source and side projects behind them."
        />

        {/* Search + Filter Bar */}
        <div className="mb-10 space-y-4">
          {/* Search */}
          <div className="relative max-w-md mx-auto">
            <Search className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search projects, technologies…"
              aria-label="Search projects"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-10 py-3 rounded-xl border border-border bg-card/50 backdrop-blur-sm text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus:border-primary/50 transition-all"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Category Pills */}
          {/* Phones: one swipeable row (11 wrapped pills pushed the first
              project below the fold); sm and up: wrapped and centred. */}
          <div
            className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 [mask-image:linear-gradient(to_right,transparent,#000_1.5rem,#000_calc(100%-1.5rem),transparent)] sm:[mask-image:none]"
            role="group"
            aria-label="Filter by category"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={activeCategory === cat}
                onClick={() => setActiveCategory(cat)}
                className={`relative shrink-0 whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-medium border transition-all duration-200 ${
                  activeCategory === cat
                    ? "bg-primary text-primary-foreground border-primary shadow-glow"
                    : "bg-card/50 text-muted-foreground border-border/50 hover:border-primary/40 hover:text-foreground"
                }`}
              >
                {cat}
                {cat !== "All" && categoryCounts.get(cat) ? (
                  <span className="ml-1.5 text-xs tabular-nums">
                    <span className="sr-only">, </span>
                    {categoryCounts.get(cat)}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {/* Active filter indicator */}
          {hasFilters && (
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              <span role="status">
                Showing {totalVisible} project{totalVisible !== 1 ? "s" : ""}
              </span>
              <button
                onClick={() => { setSearch(""); setActiveCategory("All"); }}
                className="text-primary hover:underline ml-1"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>

        {/* Loading State */}
        {showSkeleton && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
            {[...Array(6)].map((_, i) => <ProjectSkeleton key={i} />)}
          </div>
        )}

        {/* No results */}
        {!showSkeleton && totalVisible === 0 && (
          <div className="text-center py-20 text-muted-foreground">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-lg font-medium">No projects found</p>
            <p className="text-sm mt-1">Try adjusting your search or filters</p>
            <Button variant="outline" className="mt-4" onClick={() => { setSearch(""); setActiveCategory("All"); }}>
              Clear filters
            </Button>
          </div>
        )}

        {/* Featured Projects */}
        {!showSkeleton && shownFeatured.length > 0 && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
            {shownFeatured.map((project, index) => (
              <Reveal key={project.id} delay={(index % 3) * 90} className="h-full">
              <Card
                className="spotlight group flex h-full flex-col overflow-hidden border border-border/50 bg-card/50 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-large"
              >
                {/* Image */}
                <div className="relative overflow-hidden">
                  {project.image ? (
                    <img
                      src={project.image}
                      alt={project.title}
                      className="w-full h-48 object-cover transition-transform duration-500 group-hover:scale-110"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-48 bg-gradient-to-br from-primary/15 via-card to-card flex items-center justify-center p-8">
                      {project.logo ? (
                        <div className="flex h-24 w-full max-w-[15rem] items-center justify-center rounded-2xl bg-white p-5 shadow-medium transition-transform duration-500 group-hover:scale-105">
                          <img
                            src={project.logo}
                            alt={`${project.title} logo`}
                            width={200}
                            height={56}
                            className="h-full w-full object-contain"
                            loading="lazy"
                            decoding="async"
                          />
                        </div>
                      ) : (
                        <div className="text-5xl">{project.icon || "🚀"}</div>
                      )}
                    </div>
                  )}

                  {project.logo && project.image && (
                    <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm rounded-lg p-2 shadow-medium hover:scale-110 transition-transform duration-300">
                      <img
                        src={project.logo}
                        alt={`${project.title} logo`}
                        className="h-6 w-auto max-w-[80px] object-contain"
                      />
                    </div>
                  )}

                  {project.status && STATUS_LABELS[project.status] && (
                    <Badge variant="outline" className="absolute top-4 right-4 bg-background/90 text-xs backdrop-blur-sm">
                      {STATUS_LABELS[project.status]}
                    </Badge>
                  )}
                </div>

                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-xl leading-tight">
                      <button
                        type="button"
                        onClick={() => openDetails(project)}
                        className="text-left transition-colors duration-300 hover:text-primary group-hover:text-primary focus-visible:outline-none focus-visible:underline"
                      >
                        {project.title}
                      </button>
                    </CardTitle>
                  </div>
                  <Badge variant="outline" className="w-fit text-xs">
                    {project.category}
                  </Badge>
                  <CardDescription className="text-muted-foreground leading-relaxed mt-1 line-clamp-4" title={project.description}>
                    {project.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-4">
                  {project.technologies && project.technologies.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {project.technologies.slice(0, 4).map((tech) => (
                        <Badge key={tech} variant="outline" className="text-xs hover:bg-primary/10 transition-colors">
                          {tech}
                        </Badge>
                      ))}
                      {project.technologies.length > 4 && (
                        <Badge variant="outline" className="text-xs">
                          +{project.technologies.length - 4}
                        </Badge>
                      )}
                    </div>
                  )}

                  {project.achievements && project.achievements.length > 0 && (
                    <div className="py-3 border-t border-border/50">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-primary mb-1.5">Highlight</div>
                      <div className="text-sm text-foreground/85 leading-snug">
                        {project.achievements[0]}
                      </div>
                    </div>
                  )}

                  <div className="mt-auto flex gap-3 pt-1">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => openDetails(project)}>
                      Details
                      <ArrowUpRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                    </Button>
                    {project.liveUrl && (
                      <Button size="sm" className="flex-1 shadow-glow hover:shadow-large transition-all duration-300" asChild>
                        <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="w-4 h-4 mr-2" />
                          Live site
                        </a>
                      </Button>
                    )}
                    {project.demoUrl && !project.liveUrl && (
                      <Button size="sm" className="flex-1 shadow-glow" asChild>
                        <a href={project.demoUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="w-4 h-4 mr-2" />
                          Demo
                        </a>
                      </Button>
                    )}
                    {project.githubUrl && (
                      <Button size="sm" variant="outline" className="hover:bg-primary/10 transition-colors" asChild>
                        <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" aria-label={`${project.title} source code on GitHub`}>
                          <Github className="w-4 h-4" aria-hidden="true" />
                        </a>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
              </Reveal>
            ))}
          </div>
        )}

        {/* Other Projects */}
        {!showSkeleton && restOthers.length > 0 && (
          <div className="space-y-8">
            <div className="text-center">
              <h3 className="text-2xl font-semibold tracking-tight">More Projects</h3>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {visibleOthers.map((project) => (
                <Card
                  key={project.id}
                  className="group overflow-hidden border border-border/50 bg-card/30 shadow-soft transition-colors duration-300 hover:border-primary/30"
                >
                  <div className="flex">
                    <div className="w-28 h-28 flex-shrink-0">
                      {project.image ? (
                        <img
                          src={project.image}
                          alt={project.title}
                          className="w-full h-full object-cover rounded-l-lg transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 rounded-l-lg flex items-center justify-center p-3">
                          {project.logo ? (
                            <div className="flex h-full w-full items-center justify-center rounded-lg bg-white/90 p-2">
                              <img
                                src={project.logo}
                                alt={`${project.title} logo`}
                                width={64}
                                height={48}
                                className="h-full w-full object-contain"
                                loading="lazy"
                                decoding="async"
                              />
                            </div>
                          ) : (
                            <div className="text-2xl">{project.icon || "🚀"}</div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 p-5">
                      <div className="flex items-start justify-between mb-1 gap-2">
                        <CardTitle className="text-base leading-tight">
                          <button
                            type="button"
                            onClick={() => openDetails(project)}
                            className="text-left transition-colors hover:text-primary group-hover:text-primary focus-visible:outline-none focus-visible:underline"
                          >
                            {project.title}
                          </button>
                        </CardTitle>
                        {project.logo && project.image && (
                          <img
                            src={project.logo}
                            alt=""
                            className="h-5 w-auto max-w-[55px] object-contain opacity-70 shrink-0"
                          />
                        )}
                      </div>
                      <Badge variant="outline" className="text-xs mb-2">
                        {project.category}
                      </Badge>
                      <CardDescription className="text-xs text-muted-foreground mb-3 line-clamp-2">
                        {project.description}
                      </CardDescription>
                      {project.technologies && project.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {project.technologies.slice(0, 3).map((tech) => (
                            <Badge key={tech} variant="outline" className="text-xs">
                              {tech}
                            </Badge>
                          ))}
                          {project.technologies.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{project.technologies.length - 3}
                            </Badge>
                          )}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" className="text-xs h-7 px-2" onClick={() => openDetails(project)}>
                          Details
                        </Button>
                        {project.liveUrl && (
                          <Button size="sm" variant="outline" className="text-xs h-7 px-2" asChild>
                            <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-3 h-3 mr-1" />
                              View
                            </a>
                          </Button>
                        )}
                        {project.githubUrl && (
                          <Button size="sm" variant="outline" className="text-xs h-7 px-2" asChild>
                            <a href={project.githubUrl} target="_blank" rel="noopener noreferrer">
                              <Github className="w-3 h-3 mr-1" />
                              Code
                            </a>
                          </Button>
                        )}
                        {project.demoUrl && (
                          <Button size="sm" variant="outline" className="text-xs h-7 px-2" asChild>
                            <a href={project.demoUrl} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-3 h-3 mr-1" />
                              Demo
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Show more / less */}
            {restOthers.length > 4 && (
              <div className="text-center">
                <Button
                  variant="outline"
                  onClick={() => setShowAll((v) => !v)}
                  className="hover:bg-primary/10 transition-colors"
                >
                  {showAll
                    ? "Show Less"
                    : `Show ${restOthers.length - 4} More Projects`}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
      <ProjectDetails project={openProject} onClose={() => setOpenProject(null)} />
    </section>
  );
};
