import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { CommandPaletteButton, CommandPaletteHost } from "@/components/command-palette/command-palette-host";
import { cn } from "@/lib/utils";

export interface SubpageHeaderProps {
  /** Where the back link goes and what it says, e.g. `{ to: "/#projects", label: "All projects" }`. Omit for none. */
  back?: { to: string; label: string };
  /** Width of the inner row; match the page's content column. */
  containerClassName?: string;
  /** Rendered at the bottom edge of the header, e.g. a reading-progress bar. */
  children?: ReactNode;
}

/**
 * The sticky top bar of every page that is not the home page: name (home),
 * back link, quick search (Ctrl/⌘+K), theme and Book a call. One row at every
 * width: on phones the name and the Book a call label give way first.
 */
export function SubpageHeader({ back, containerClassName = "max-w-4xl", children }: SubpageHeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className={cn("mx-auto flex h-16 items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6", containerClassName)}>
          <Link
            to="/"
            aria-label="Mounir Abderrahmani, home"
            className="group flex min-w-0 shrink-0 items-center gap-2.5 rounded-lg font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Logo size="sm" className="text-primary" />
            <span className="hidden whitespace-nowrap transition-colors group-hover:text-primary sm:inline">
              Mounir<span className="hidden md:inline"> Abderrahmani</span>
            </span>
          </Link>
          <nav aria-label="Page" className="flex min-w-0 items-center gap-1 sm:gap-2">
            {back && (
              <Button variant="ghost" size="sm" asChild className="px-2 sm:px-3">
                <Link to={back.to} viewTransition>
                  <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  <span className="whitespace-nowrap">{back.label}</span>
                </Link>
              </Button>
            )}
            {/* Icon-only below lg; the full button with its shortcut hint from lg up. */}
            <span className="lg:hidden">
              <CommandPaletteButton compact />
            </span>
            <CommandPaletteButton />
            <ThemeToggle />
            <Button size="sm" asChild className="w-9 px-0 sm:w-auto sm:px-3">
              <Link to="/#book" aria-label="Book a call">
                <CalendarClock className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
                <span className="hidden whitespace-nowrap sm:inline">Book a call</span>
              </Link>
            </Button>
          </nav>
        </div>
        {children}
      </header>
      <CommandPaletteHost />
    </>
  );
}
