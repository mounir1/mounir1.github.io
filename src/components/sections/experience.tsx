import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionHeader } from "@/components/ui/section-header";
import { Reveal } from "@/components/ui/reveal";
import { Calendar, MapPin } from "lucide-react";
import { useExperience, type Experience as ExperienceEntry } from "@/hooks/useExperience";

/**
 * "2021-03" → "Mar 2021". ISO date-only strings parse as UTC midnight, so
 * they are formatted in UTC too: in the visitor's zone, anywhere west of
 * Greenwich, "2021-03" was the evening of 28 Feb and showed as "Feb 2021".
 * An unreadable date is left out rather than shown as "Invalid Date".
 */
const formatMonth = (value?: string) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const dateOnly = /^\d{4}-\d{2}(-\d{2})?$/.test(value.trim());
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", ...(dateOnly ? { timeZone: "UTC" } : {}) });
};

function CompanyMark({ experience }: { experience: ExperienceEntry }) {
  if (experience.companyLogo) {
    return (
      <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-white p-2 shadow-soft">
        <img
          src={experience.companyLogo}
          alt={`${experience.company} logo`}
          width={64}
          height={40}
          className="h-full w-full object-contain"
          loading="lazy"
          decoding="async"
        />
      </div>
    );
  }
  return (
    <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-lg font-bold text-primary">
      {experience.company.charAt(0)}
    </div>
  );
}

function ExperienceSkeleton() {
  return (
    <div className="flex gap-5 rounded-2xl border border-border/50 bg-card/40 p-6">
      <Skeleton className="h-14 w-20 rounded-xl" />
      <div className="flex-1 space-y-4">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

export const Experience = () => {
  const { experiences, loading } = useExperience();

  return (
    <section id="experience" className="px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <SectionHeader
          className="mb-16"
          eyebrow="Career"
          title="Professional"
          accent="Experience"
          description="Ten years shipping hotel ERP, e-commerce and integration platforms — most of them still running in production today."
        />

        {loading && (
          <div className="space-y-6">
            {[...Array(3)].map((_, i) => (
              <ExperienceSkeleton key={i} />
            ))}
          </div>
        )}

        {!loading && experiences.length === 0 && (
          <p className="py-16 text-center text-muted-foreground">No experience entries yet.</p>
        )}

        {!loading && experiences.length > 0 && (
          <ol className="space-y-6">
            {experiences.map((experience) => (
              <Reveal as="li" key={experience.id}>
                <div className="group relative rounded-2xl border border-border/50 bg-card/40 p-6 transition-colors duration-300 hover:border-primary/30 md:p-8">
                  <div className="flex flex-col gap-5 md:flex-row md:gap-8">
                    <div>
                      <CompanyMark experience={experience} />
                    </div>

                    <div className="min-w-0 flex-1 space-y-5">
                      <div className="space-y-2">
                        <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                          <h3 className="text-xl font-semibold leading-snug text-foreground md:text-2xl">
                            {experience.title}
                          </h3>
                          <div className="flex shrink-0 flex-wrap gap-2">
                            {experience.current && (
                              <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10">
                                Current
                              </Badge>
                            )}
                            {experience.type && (
                              <Badge variant="outline" className="capitalize text-muted-foreground">
                                {experience.type}
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                          {experience.companyUrl ? (
                            <a
                              href={experience.companyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-foreground transition-colors hover:text-primary"
                            >
                              {experience.company}
                            </a>
                          ) : (
                            <span className="font-semibold text-foreground">{experience.company}</span>
                          )}
                          {experience.location && (
                            <span className="flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {experience.location}
                            </span>
                          )}
                          <span className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatMonth(experience.startDate)} —{" "}
                            {experience.current ? "Present" : formatMonth(experience.endDate)}
                          </span>
                        </div>
                      </div>

                      <p className="leading-relaxed text-muted-foreground">{experience.description}</p>

                      {experience.achievements && experience.achievements.length > 0 && (
                        <ul className="grid gap-x-8 gap-y-2.5 md:grid-cols-2">
                          {experience.achievements.map((achievement, i) => (
                            <li key={i} className="flex items-start gap-3 text-sm leading-relaxed text-foreground/80">
                              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                              <span>{achievement}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {experience.technologies && experience.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 border-t border-border/50 pt-5">
                          {experience.technologies.map((tech) => (
                            <span
                              key={tech}
                              className="rounded-md bg-muted/50 px-2 py-1 text-xs font-medium text-muted-foreground"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
};
