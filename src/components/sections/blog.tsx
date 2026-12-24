import { Link } from "react-router-dom";
import { ArrowUpRight, Clock } from "lucide-react";
import { SectionHeader } from "@/components/ui/section-header";
import { Reveal } from "@/components/ui/reveal";
import { usePosts } from "@/hooks/usePosts";
import { formatPostDate, postPath, readingMinutes } from "@/lib/blog";

/**
 * Latest writing on the home page. Renders nothing until there is at least
 * one published post, so switching the section on with no posts never shows
 * an empty block to visitors.
 */
export function Blog() {
  const { posts } = usePosts();
  if (posts.length === 0) return null;
  const shown = posts.slice(0, 3);

  return (
    <section id="blog" className="px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <SectionHeader
          className="mb-12"
          eyebrow="Writing"
          title="Notes from the"
          accent="field"
          description="Lessons from shipping ERP front-ends, e-commerce and integrations: what worked, what broke, and why."
        />
        <div className="grid gap-6 md:grid-cols-3">
          {shown.map((post, i) => (
            <Reveal key={post.id} delay={i * 80}>
              <Link
                to={postPath(post.slug)}
                viewTransition
                className="spotlight group flex h-full flex-col rounded-2xl border border-border/60 bg-card/60 p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-large focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <time dateTime={new Date(post.publishedAt || post.createdAt).toISOString()}>{formatPostDate(post.publishedAt || post.createdAt)}</time>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{readingMinutes(post.content)} min read</span>
                </div>
                <h3 className="text-lg font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">{post.title}</h3>
                <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
                {post.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 3).map((t) => (
                      <span key={t} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{t}</span>
                    ))}
                  </div>
                )}
                <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary">
                  Read the post
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Blog;
