/**
 * The project page's route chunk, loaded once. App.tsx's lazy() and main.tsx
 * share this promise so a direct visit to /projects/<slug>/ can fetch the chunk
 * before React mounts (the static HTML stays painted meanwhile).
 */
let projectPageModule: Promise<typeof import("@/pages/ProjectPage")> | undefined;

export const preloadProjectPage = () => (projectPageModule ??= import("@/pages/ProjectPage"));
