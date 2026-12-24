/** The public projects grid shows at most this many featured projects; the rest move to "More Projects". */
export const FEATURED_LIMIT = 6;

/** Human labels for project status badges. */
export const STATUS_LABELS: Record<string, string> = {
  active: "Live",
  completed: "Completed",
  "in-development": "In development",
  "in-progress": "In progress",
  maintenance: "Maintenance",
  archived: "Archived",
};
