import { Suspense, lazy, useEffect } from "react";
import { markAppPainted } from "@/lib/app-painted";
import { startSpotlight } from "@/lib/spotlight";
import { HOME_META, setPageMeta } from "@/lib/page-meta";
import { DeferredSection, revealAllWhenIdle, scrollToHashWhenReady } from "@/components/ui/deferred-section";
// ── Above-fold: loaded eagerly (critical render path) ─────────────────────────
import { Navigation } from "@/components/ui/navigation";
import { Hero } from "@/components/sections/hero";
import { Signature } from "@/components/ui/signature";
import { ArrowUpRight, CalendarClock, Github, Linkedin, Mail, MapPin } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { useLinks, DEFAULT_LINKS } from "@/hooks/useLinks";

// ── Below-fold: lazy-loaded into separate async chunks ────────────────────────
const Experience   = lazy(() => import("@/components/sections/experience").then(m => ({ default: m.Experience })));
const Skills       = lazy(() => import("@/components/sections/skills").then(m => ({ default: m.Skills })));
const Projects     = lazy(() => import("@/components/sections/projects").then(m => ({ default: m.Projects })));
const Upcoming     = lazy(() => import("@/components/sections/upcoming").then(m => ({ default: m.Upcoming })));
const Testimonials = lazy(() => import("@/components/sections/testimonials").then(m => ({ default: m.Testimonials })));
const Contact      = lazy(() => import("@/components/sections/contact").then(m => ({ default: m.Contact })));
const Blog         = lazy(() => import("@/components/sections/blog").then(m => ({ default: m.Blog })));

// ─── Section Error Boundary (lightweight inline version) ─────────────────────
import React from "react";

class SectionErrorBoundary extends React.Component<
  { name: string; children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { name: string; children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[${this.props.name}] section error:`, error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="py-12 text-center text-muted-foreground text-sm">
          <p className="opacity-50">Section temporarily unavailable.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── Lightweight section skeleton shown while lazy chunks load ────────────────
function SectionSkeleton({ id }: { id?: string }) {
  return (
    <section id={id} className="py-20 px-6">
      <div className="max-w-6xl mx-auto space-y-8 animate-pulse">
        <div className="text-center space-y-3">
          <div className="h-8 w-48 bg-muted/50 rounded-lg mx-auto" />
          <div className="h-4 w-72 bg-muted/30 rounded mx-auto" />
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-muted/20 rounded-xl border border-border/30" />
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Footer link columns ─────────────────────────────────────────────────────
type FooterLink = { key: string; href: string; label: string; title?: string; newTab: boolean };
type FooterGroup = { category: string; links: FooterLink[] };

function LinkColumns({ groups }: { groups: FooterGroup[] }) {
  if (groups.length === 0) return null;
  return (
    <nav aria-label="Featured work" className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3">
      {groups.map(({ category, links }) => (
        <div key={category} className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-foreground/70">{category}</h3>
          <ul className="space-y-2.5">
            {links.map((link) => (
              <li key={link.key}>
                <a
                  href={link.href}
                  target={link.newTab ? "_blank" : "_self"}
                  rel="noopener noreferrer"
                  title={link.title}
                  className="group inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary"
                >
                  {link.label}
                  {link.newTab && (
                    <ArrowUpRight className="h-3 w-3 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-70" aria-hidden="true" />
                  )}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// Firestore links, grouped by category, strongest categories first.
function FooterLinks() {
  const { links } = useLinks();

  const grouped = links.reduce<Record<string, typeof links>>((acc, link) => {
    if (!link.active) return acc;
    (acc[link.category] ??= []).push(link);
    return acc;
  }, {});

  const groups = Object.entries(grouped)
    .filter(([, items]) => items.length > 0)
    .sort((a, b) => Math.max(...b[1].map((l) => l.priority)) - Math.max(...a[1].map((l) => l.priority)))
    .slice(0, 3)
    .map(([category, items]) => ({
      category,
      links: [...items]
        .sort((x, y) => y.priority - x.priority)
        .map((l) => ({ key: l.id, href: l.url, label: l.label, title: l.description, newTab: l.openInNewTab })),
    }));

  return <LinkColumns groups={groups} />;
}

// Static fallback derived from DEFAULT_LINKS (single source of truth — see
// useLinks.ts) so the footer can never drift from the verified link list.
const STATIC_FOOTER_GROUPS: FooterGroup[] = Object.entries(
  DEFAULT_LINKS.filter((l) => l.active).reduce<Record<string, FooterLink[]>>((acc, l) => {
    (acc[l.category] ??= []).push({ key: l.url, href: l.url, label: l.label, newTab: true });
    return acc;
  }, {}),
).map(([category, links]) => ({ category, links }));

// Who, where, and the three ways to reach out, beside the link columns.
function FooterAbout() {
  const { settings } = useSettings();
  const { personalInfo, social } = settings;
  const channels = [
    personalInfo.email && { href: `mailto:${personalInfo.email}`, label: "Email", Icon: Mail, external: false },
    social.linkedin && { href: social.linkedin, label: "LinkedIn", Icon: Linkedin, external: true },
    social.github && { href: social.github, label: "GitHub", Icon: Github, external: true },
  ].filter(Boolean) as { href: string; label: string; Icon: typeof Mail; external: boolean }[];
  return (
    <div className="space-y-5">
      <div>
        <p className="text-lg font-semibold text-foreground">{personalInfo.name}</p>
        <p className="text-sm text-muted-foreground">{personalInfo.title}</p>
      </div>
      {personalInfo.location && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          {personalInfo.location}
        </p>
      )}
      {channels.length > 0 && (
        <ul className="flex gap-2" aria-label="Contact and profiles">
          {channels.map(({ href, label, Icon, external }) => (
            <li key={label}>
              <a
                href={href}
                aria-label={label}
                title={label}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="grid h-10 w-10 place-items-center rounded-lg border border-border/60 text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transform-none"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
      <a
        href="#book"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        <CalendarClock className="h-4 w-4" aria-hidden="true" />
        Book a 30-minute call
      </a>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
const Index = () => {
  const { settings } = useSettings();
  const { links } = useLinks();

  const hasFirebaseLinks = links.filter((l) => l.active).length > 0;

  // Below-fold sections mount as they near the viewport; the rest once idle.
  useEffect(() => setPageMeta(HOME_META), []);
  useEffect(() => markAppPainted(), []);
  useEffect(() => revealAllWhenIdle(), []);
  useEffect(() => scrollToHashWhenReady(), []);
  useEffect(() => startSpotlight(), []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to content
      </a>
      <Navigation />

      {settings.features.maintenanceMode && (
        <div role="status" className="fixed inset-x-0 bottom-4 z-50 mx-auto w-[calc(100%-2rem)] max-w-xl rounded-xl border border-orange-500/30 bg-background/95 px-4 py-3 text-center text-sm text-foreground shadow-large backdrop-blur">
          🛠️ {settings.features.maintenanceMessage?.trim() || "The site is being updated. Some content may change shortly."}
        </div>
      )}

      <main id="main" tabIndex={-1} className="outline-none">
        {/* ── Above fold: Hero loads eagerly ───────────────────────────────── */}
        <SectionErrorBoundary name="Hero">
          <Hero />
        </SectionErrorBoundary>

        {/* ── Below fold: each section is a separate lazy async chunk ─────── */}
        <SectionErrorBoundary name="Experience">
          <DeferredSection id="experience">
            <Suspense fallback={<SectionSkeleton id="experience" />}>
              <Experience />
            </Suspense>
          </DeferredSection>
        </SectionErrorBoundary>

        <SectionErrorBoundary name="Skills">
          <DeferredSection id="skills">
            <Suspense fallback={<SectionSkeleton id="skills" />}>
              <Skills />
            </Suspense>
          </DeferredSection>
        </SectionErrorBoundary>

        <SectionErrorBoundary name="Projects">
          <DeferredSection id="projects">
            <Suspense fallback={<SectionSkeleton id="projects" />}>
              <Projects />
            </Suspense>
          </DeferredSection>
        </SectionErrorBoundary>

        <SectionErrorBoundary name="Upcoming">
          <DeferredSection id="upcoming">
            <Suspense fallback={<SectionSkeleton id="upcoming" />}>
              <Upcoming />
            </Suspense>
          </DeferredSection>
        </SectionErrorBoundary>

        {/* No DeferredSection/skeleton: the section renders nothing until a
            post is published, and a 70vh placeholder would collapse. */}
        {settings.features.showBlog && (
          <SectionErrorBoundary name="Blog">
            <Suspense fallback={null}>
              <Blog />
            </Suspense>
          </SectionErrorBoundary>
        )}

        {settings.features.showTestimonials && (
          <SectionErrorBoundary name="Testimonials">
            <DeferredSection id="testimonials">
              <Suspense fallback={<SectionSkeleton id="testimonials" />}>
                <Testimonials />
              </Suspense>
            </DeferredSection>
          </SectionErrorBoundary>
        )}

        {settings.features.showContactForm && (
          <SectionErrorBoundary name="Contact">
            <DeferredSection id="contact">
              <Suspense fallback={<SectionSkeleton id="contact" />}>
                <Contact />
              </Suspense>
            </DeferredSection>
          </SectionErrorBoundary>
        )}
      </main>

      {/* ── Footer ── */}
      <footer
        id={settings.features.showContactForm ? undefined : "contact"}
        className="px-6 pt-20 pb-10 bg-card/30 border-t border-border/50"
      >
        <div className="max-w-6xl mx-auto space-y-14">

          {/* Main contact section — shown only when contact form is disabled */}
          {!settings.features.showContactForm && (
            <div className="text-center space-y-6">
              <div className="space-y-4">
                <h2 className="text-4xl md:text-5xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                  Let's Build Something Great Together
                </h2>
                <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
                  Ready to transform your ideas into reality? I specialize in creating scalable,
                  high-performance solutions that drive business growth and user engagement.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-6 justify-center items-center pt-4">
                <a
                  href={`mailto:${settings.personalInfo.email}`}
                  className="group inline-flex items-center gap-3 px-10 py-4 bg-primary text-primary-foreground rounded-2xl hover:bg-primary/90 transition-all duration-300 font-semibold shadow-glow hover:shadow-large hover:scale-105 text-lg"
                >
                  <svg className="w-5 h-5 group-hover:scale-110 transition-transform" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                    <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                  </svg>
                  Get In Touch
                </a>

                <div className="flex flex-wrap gap-8 justify-center">
                  {settings.social.linkedin && (
                    <a href={settings.social.linkedin} target="_blank" rel="noopener noreferrer"
                      className="group flex items-center gap-2 text-muted-foreground hover:text-primary transition-all duration-300 hover:scale-105">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.338 16.338H13.67V12.16c0-.995-.017-2.277-1.387-2.277-1.39 0-1.601 1.086-1.601 2.207v4.248H8.014v-8.59h2.559v1.174h.037c.356-.675 1.227-1.387 2.526-1.387 2.703 0 3.203 1.778 3.203 4.092v4.711zM5.005 6.575a1.548 1.548 0 11-.003-3.096 1.548 1.548 0 01.003 3.096zm-1.337 9.763H6.34v-8.59H3.667v8.59zM17.668 1H2.328C1.595 1 1 1.581 1 2.298v15.403C1 18.418 1.595 19 2.328 19h15.34c.734 0 1.332-.582 1.332-1.299V2.298C19 1.581 18.402 1 17.668 1z" clipRule="evenodd" />
                      </svg>
                      LinkedIn
                    </a>
                  )}
                  {settings.social.github && (
                    <a href={settings.social.github} target="_blank" rel="noopener noreferrer"
                      className="group flex items-center gap-2 text-muted-foreground hover:text-primary transition-all duration-300 hover:scale-105">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 0C4.477 0 0 4.484 0 10.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.942.359.31.678.921.678 1.856 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0020 10.017C20 4.484 15.522 0 10 0z" clipRule="evenodd" />
                      </svg>
                      GitHub
                    </a>
                  )}
                  {settings.personalInfo.phone && (
                    <a href={`tel:${settings.personalInfo.phone.replace(/\s/g, "")}`}
                      className="group flex items-center gap-2 text-muted-foreground hover:text-primary transition-all duration-300 hover:scale-105">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                      </svg>
                      {settings.personalInfo.phone}
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]">
            <FooterAbout />
            {hasFirebaseLinks ? <FooterLinks /> : <LinkColumns groups={STATIC_FOOTER_GROUPS} />}
          </div>

          <div className="flex flex-col items-center gap-4 border-t border-border/50 pt-8 md:flex-row md:justify-between">
            <div className="flex items-center gap-4">
              <Signature size="md" className="text-primary" />
              <p className="text-sm text-muted-foreground">
                &copy; {new Date().getFullYear()} {settings.personalInfo.name}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Built with React, TypeScript &amp; Tailwind CSS
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
