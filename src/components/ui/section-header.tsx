import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/ui/reveal";

interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  accent?: string;
  description?: ReactNode;
  className?: string;
  children?: ReactNode;
}

/**
 * One heading style for every public section. The gradient sits on the accent
 * word only, and `pb-1` keeps background-clip:text from cropping descenders
 * (it clipped the g and j of "Upcoming Projects").
 */
export function SectionHeader({ eyebrow, title, accent, description, className, children }: SectionHeaderProps) {
  return (
    <Reveal as="header" className={cn("mx-auto max-w-3xl text-center", className)}>
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
      <h2 className="text-3xl font-bold leading-[1.15] tracking-tight text-foreground md:text-5xl">
        {title}
        {accent && (
          <>
            {" "}
            <span className="bg-gradient-primary bg-clip-text pb-1 text-transparent">{accent}</span>
          </>
        )}
      </h2>
      {description && (
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
          {description}
        </p>
      )}
      {children}
    </Reveal>
  );
}
