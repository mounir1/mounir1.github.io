/**
 * Head of the /projects/ index, shared by the static page (scripts/seo) and
 * the SPA route so both agree. Relative imports only: the build loads this
 * from vite.config.ts, where the "@/" alias does not exist yet.
 */
import { metaDescription, pageTitle } from "./page-meta";

export const PROJECTS_INDEX_PATH = "/projects/";

export const PROJECTS_INDEX_HEADING = "Projects";

export const PROJECTS_INDEX_INTRO =
  "Production systems for hospitality, retail and enterprise clients, plus the open-source and side projects behind them. Search by name or technology, or filter by category.";

export const PROJECTS_INDEX_META = {
  title: pageTitle("Projects: Hotel ERP, Magento & React"),
  description: metaDescription(
    "Every project by Mounir Abderrahmani: hotel ERP and PMS front-ends, Magento 2 e-commerce, enterprise integrations and open-source tools.",
  ),
  path: PROJECTS_INDEX_PATH,
};
