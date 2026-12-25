import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarClock, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PostContent } from "@/components/blog/PostContent";
import { usePosts } from "@/hooks/usePosts";
import { formatPostDate, postPath, readingMinutes } from "@/lib/blog";
import { metaDescription, pageTitle, setPageMeta, SITE_URL } from "@/lib/page-meta";
import { markAppPainted } from "@/lib/app-painted";
import NotFound from "@/pages/NotFound";

/** Thin bar under the header that fills as the article is read. One rAF per scroll, transform only. */
function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <div ref={bar} aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-gradient-primary" />;
}

export default function BlogPost() {
  const { slug = "" } = useParams();
  const { posts, loading } = usePosts();
  const post = posts.find((p) => p.slug === slug);

  useEffect(() => markAppPainted(), []);
  useEffect(() => window.scrollTo(0, 0), [slug]);

  useEffect(() => {
    if (!post) return;
    setPageMeta({ title: pageTitle(post.title), description: metaDescription(post.excerpt || post.content), path: postPath(post.slug) });
    // Structured data for the article; replaced on navigation, removed on leave.
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.dataset.blogPost = "";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.excerpt,
      datePublished: new Date(post.publishedAt || post.createdAt).toISOString(),
      dateModified: new Date(post.updatedAt || post.createdAt).toISOString(),
      author: { "@type": "Person", name: "Mounir Abderrahmani", url: SITE_URL },
      mainEntityOfPage: `${SITE_URL}${postPath(post.slug)}`,
      keywords: post.tags.join(", "),
      ...(post.coverImage ? { image: post.coverImage } : {}),
    });
    document.head.appendChild(ld);
    return () => ld.remove();
  }, [post]);

  if (!post && !loading) return <NotFound />;

  const others = posts.filter((p) => p.slug !== slug).slice(0, 2);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-4 px-6">
          <Link to="/" className="whitespace-nowrap font-semibold tracking-tight hover:text-primary">Mounir<span className="hidden sm:inline"> Abderrahmani</span></Link>
          <nav className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/#blog" viewTransition><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> All posts</Link>
            </Button>
            <Button size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/#book"><CalendarClock className="mr-1.5 h-4 w-4" aria-hidden="true" /> Book a call</Link>
            </Button>
          </nav>
        </div>
        <ReadingProgress />
      </header>

      <main className="mx-auto max-w-3xl px-6 py-10 md:py-14">
        {!post ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-10 w-2/3 animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-full animate-pulse rounded bg-muted" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
          </div>
        ) : (
          <article className="space-y-8">
            <header className="space-y-4">
              <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
                <Link to="/" className="hover:text-primary">Home</Link> <span aria-hidden="true">/</span>{" "}
                <Link to="/#blog" className="hover:text-primary">Writing</Link>
              </nav>
              <h1 className="text-3xl font-bold leading-tight tracking-tight md:text-5xl">{post.title}</h1>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <time dateTime={new Date(post.publishedAt || post.createdAt).toISOString()}>{formatPostDate(post.publishedAt || post.createdAt)}</time>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{readingMinutes(post.content)} min read</span>
                {post.tags.map((t) => (
                  <span key={t} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{t}</span>
                ))}
              </div>
              {post.excerpt && <p className="text-lg leading-relaxed text-foreground/80 md:text-xl">{post.excerpt}</p>}
            </header>

            {post.coverImage && (
              <img src={post.coverImage} alt="" className="w-full rounded-2xl border border-border/60 object-cover" loading="lazy" />
            )}

            <PostContent content={post.content} />

            <footer className="mt-12 space-y-6 border-t border-border/60 pt-8">
              <div className="flex flex-col items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-foreground">Working on something similar? I'm happy to talk it through.</p>
                <Button asChild size="sm"><Link to="/#book"><CalendarClock className="mr-1.5 h-4 w-4" aria-hidden="true" /> Book a 30-minute call</Link></Button>
              </div>
              {others.length > 0 && (
                <nav aria-label="More posts" className="grid gap-4 sm:grid-cols-2">
                  {others.map((p) => (
                    <Link key={p.id} to={postPath(p.slug)} viewTransition className="rounded-xl border border-border/60 p-4 transition-colors hover:border-primary/40">
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">Read next</span>
                      <span className="mt-1 block font-semibold text-foreground">{p.title}</span>
                    </Link>
                  ))}
                </nav>
              )}
            </footer>
          </article>
        )}
      </main>
    </div>
  );
}
