import { useMemo } from "react";
import { parseMarkdown, type Inline } from "@/lib/blog";

function Runs({ inline }: { inline: Inline[] }) {
  return (
    <>
      {inline.map((r, i) => {
        switch (r.kind) {
          case "bold":
            return <strong key={i} className="font-semibold text-foreground">{r.text}</strong>;
          case "italic":
            return <em key={i}>{r.text}</em>;
          case "code":
            return <code key={i} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em] text-foreground">{r.text}</code>;
          case "link": {
            const external = /^https?:\/\//.test(r.href);
            return (
              <a
                key={i}
                href={r.href}
                className="font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                {r.text}
              </a>
            );
          }
          default:
            return <span key={i}>{r.text}</span>;
        }
      })}
    </>
  );
}

/** Renders a post's Markdown subset as React elements (no innerHTML). */
export function PostContent({ content }: { content: string }) {
  const blocks = useMemo(() => parseMarkdown(content), [content]);
  return (
    <div className="space-y-5 text-base leading-relaxed text-muted-foreground md:text-lg">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "h2":
            return <h2 key={i} className="pt-4 text-2xl font-bold tracking-tight text-foreground"><Runs inline={b.inline} /></h2>;
          case "h3":
            return <h3 key={i} className="pt-2 text-xl font-semibold text-foreground"><Runs inline={b.inline} /></h3>;
          case "quote":
            return <blockquote key={i} className="border-l-4 border-primary/50 pl-4 italic"><Runs inline={b.inline} /></blockquote>;
          case "ul":
          case "ol": {
            const List = b.kind;
            return (
              <List key={i} className={`space-y-2 pl-6 ${b.kind === "ul" ? "list-disc" : "list-decimal"} marker:text-primary`}>
                {b.items.map((item, j) => <li key={j}><Runs inline={item} /></li>)}
              </List>
            );
          }
          case "code":
            return (
              <pre key={i} className="overflow-x-auto rounded-xl border border-border/60 bg-muted/60 p-4 text-sm leading-normal">
                <code className="font-mono text-foreground">{b.text}</code>
              </pre>
            );
          default:
            return <p key={i}><Runs inline={b.inline} /></p>;
        }
      })}
    </div>
  );
}
