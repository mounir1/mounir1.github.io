/**
 * Route chunks for the static project pages, loaded once. App.tsx's lazy()
 * and main.tsx share these promises so a direct visit to /projects/<slug>/ or
 * /projects/ can fetch the chunk before React mounts (the static HTML stays
 * painted meanwhile).
 */
let projectPageModule: Promise<typeof import("@/pages/ProjectPage")> | undefined;
let projectsIndexModule: Promise<typeof import("@/pages/ProjectsIndex")> | undefined;

export const preloadProjectPage = () => (projectPageModule ??= import("@/pages/ProjectPage"));
export const preloadProjectsIndex = () => (projectsIndexModule ??= import("@/pages/ProjectsIndex"));
