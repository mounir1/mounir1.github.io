import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  Code2,
  Copy,
  Download,
  Newspaper,
  FolderOpen,
  Github,
  Home,
  Linkedin,
  Mail,
  MessageSquareQuote,
  Moon,
  Rocket,
  Search,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";
import { useProjects } from "@/hooks/useProjects";
import { usePosts } from "@/hooks/usePosts";
import { useSettings } from "@/hooks/useSettings";
import { toast } from "@/hooks/use-toast";
import { projectPath } from "@/lib/project-slug";
import { postPath } from "@/lib/blog";
import { requestBookCall } from "@/lib/book-call";
import { scrollToSectionWhenReady } from "@/lib/section-scroll";
import { searchItems, type SearchItem } from "@/lib/command-search";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Gets focus back when the palette closes (the button or the element the shortcut was pressed in). */
  returnFocusTo: RefObject<HTMLElement | null>;
}

type Group = "Sections" | "Projects" | "Writing" | "Actions";

interface Command extends SearchItem {
  group: Group;
  subtitle?: string;
  icon: LucideIcon;
  run: () => void;
  /** Scrolling and routing wait until the dialog is gone (its scroll lock is released). */
  afterClose?: boolean;
}

const GROUP_LIMIT = 12;
const DEFAULT_PROJECTS = 6;

export function CommandPalette({ open, onOpenChange, returnFocusTo }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { resolvedTheme, setTheme } = useTheme();
  const { settings } = useSettings();
  const { projects } = useProjects();
  const { posts } = usePosts(false, settings.features.showBlog);

  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const pending = useRef<(() => void) | null>(null);
  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (i: number) => `${baseId}-opt-${i}`;

  const commands = useMemo<Command[]>(() => {
    const onHome = pathname === "/";
    const section = (id: string, title: string, icon: LucideIcon, keywords: string[] = []): Command => ({
      id: `section:${id}`,
      group: "Sections",
      title,
      icon,
      keywords,
      afterClose: true,
      run: () => (onHome ? scrollToSectionWhenReady(id) : navigate(`/#${id}`)),
    });
    const { personalInfo, social, features } = settings;

    const list: Command[] = [
      section("home", "Home", Home, ["top", "intro", "about", "hero"]),
      section("experience", "Experience", Briefcase, ["work", "career", "jobs", "history", "companies"]),
      section("skills", "Skills", Code2, ["stack", "technologies", "tools", "languages"]),
      section("projects", "Projects", FolderOpen, ["portfolio", "work", "case studies"]),
      section("upcoming", "Roadmap & upcoming", Rocket, ["next", "plans", "building", "upcoming"]),
    ];
    if (features.showBlog && posts.length > 0) list.push(section("blog", "Writing", Newspaper, ["blog", "posts", "articles", "notes"]));
    if (features.showTestimonials) list.push(section("testimonials", "Testimonials", MessageSquareQuote, ["reviews", "references", "recommendations"]));
    list.push(section("contact", "Contact", Mail, ["message", "hire", "email", "talk", "reach"]));
    list.push({
      id: "section:book",
      group: "Sections",
      title: "Book a call",
      subtitle: "30-minute intro call",
      icon: CalendarClock,
      keywords: ["meeting", "schedule", "calendar", "appointment", "interview", "chat"],
      afterClose: true,
      run: () => (onHome ? requestBookCall("command_palette") : navigate("/#book")),
    });

    for (const p of projects) {
      list.push({
        id: `project:${p.id}`,
        group: "Projects",
        title: p.title,
        subtitle: p.category,
        icon: FolderOpen,
        keywords: [p.category, ...(p.technologies ?? []), ...(p.tags ?? [])],
        afterClose: true,
        run: () => navigate(projectPath(p.title)),
      });
    }

    if (features.showBlog) {
      for (const post of posts) {
        list.push({
          id: `post:${post.id}`,
          group: "Writing",
          title: post.title,
          subtitle: post.excerpt,
          icon: Newspaper,
          keywords: post.tags,
          afterClose: true,
          run: () => navigate(postPath(post.slug)),
        });
      }
    }

    const resume = personalInfo.resumeUrl;
    if (resume) {
      list.push({
        id: "action:cv",
        group: "Actions",
        title: "Download CV",
        subtitle: "PDF, 2 pages",
        icon: Download,
        keywords: ["resume", "pdf", "curriculum"],
        run: () => {
          track("cv_download", { source: "command_palette" });
          const a = document.createElement("a");
          a.href = resume;
          a.download = resume.split("/").pop() ?? "";
          a.rel = "noopener";
          document.body.appendChild(a);
          a.click();
          a.remove();
        },
      });
    }
    if (personalInfo.email) {
      const email = personalInfo.email;
      list.push({
        id: "action:email",
        group: "Actions",
        title: "Copy email address",
        subtitle: email,
        icon: Copy,
        keywords: ["mail", "contact", "address"],
        run: () => {
          const copied = navigator.clipboard?.writeText(email);
          if (!copied) {
            window.location.assign(`mailto:${email}`);
            return;
          }
          copied.then(
            () => toast({ title: "Email copied", description: email }),
            () => {
              window.location.assign(`mailto:${email}`);
            },
          );
        },
      });
    }
    const external = (id: string, title: string, url: string | undefined, icon: LucideIcon, keywords: string[]) => {
      if (!url) return;
      list.push({
        id: `action:${id}`,
        group: "Actions",
        title,
        subtitle: url.replace(/^https?:\/\/(www\.)?/, ""),
        icon,
        keywords,
        run: () => void window.open(url, "_blank", "noopener,noreferrer"),
      });
    };
    external("linkedin", "Open LinkedIn", social.linkedin, Linkedin, ["profile", "social", "connect"]);
    external("github", "Open GitHub", social.github, Github, ["code", "repositories", "source", "social"]);

    const dark = resolvedTheme !== "light";
    list.push({
      id: "action:theme",
      group: "Actions",
      title: dark ? "Switch to light theme" : "Switch to dark theme",
      icon: dark ? Sun : Moon,
      keywords: ["theme", "dark", "light", "mode", "appearance", "toggle"],
      run: () => setTheme(dark ? "light" : "dark"),
    });
    return list;
  }, [navigate, pathname, posts, projects, resolvedTheme, setTheme, settings]);

  // Visible results, grouped. With no query: every section and action, the
  // first projects and posts. With one: best match first, and groups ordered by
  // their best match, so "react" leads with projects and "cv" with actions.
  const groups = useMemo(() => {
    const ranked = query.trim()
      ? searchItems(commands, query)
      : commands.filter((c, i, all) => {
          if (c.group !== "Projects" && c.group !== "Writing") return true;
          const before = all.slice(0, i).filter((x) => x.group === c.group).length;
          return before < (c.group === "Projects" ? DEFAULT_PROJECTS : 3);
        });
    const byGroup = new Map<Group, Command[]>();
    for (const c of ranked) {
      const bucket = byGroup.get(c.group) ?? [];
      if (bucket.length < GROUP_LIMIT) bucket.push(c);
      byGroup.set(c.group, bucket);
    }
    let start = 0;
    return [...byGroup.entries()].map(([group, items]) => {
      const entry = { group, items, start };
      start += items.length;
      return entry;
    });
  }, [commands, query]);

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const activeIndex = Math.min(active, Math.max(flat.length - 1, 0));

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${baseId}-opt-${activeIndex}`)?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, open, baseId]);

  const select = (cmd: Command | undefined) => {
    if (!cmd) return;
    track("command_palette", { action: cmd.id.split(":")[0] });
    if (cmd.afterClose) pending.current = cmd.run;
    else cmd.run();
    onOpenChange(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const last = flat.length - 1;
    const move = (to: number) => {
      e.preventDefault();
      if (last >= 0) setActive(to);
    };
    switch (e.key) {
      case "ArrowDown":
        return move(activeIndex >= last ? 0 : activeIndex + 1);
      case "ArrowUp":
        return move(activeIndex <= 0 ? last : activeIndex - 1);
      case "Home":
        return move(0);
      case "End":
        return move(Math.max(last, 0));
      case "Enter":
        e.preventDefault();
        return select(flat[activeIndex]);
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-background/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={`${baseId}-desc`}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            setQuery("");
            setActive(0);
            const target = returnFocusTo.current;
            if (target?.isConnected) target.focus({ preventScroll: true });
            const run = pending.current;
            pending.current = null;
            if (run) requestAnimationFrame(run);
          }}
          className="fixed left-1/2 top-3 z-[60] flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-border/70 bg-popover text-popover-foreground shadow-large duration-200 focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 motion-reduce:animate-none sm:top-[12vh] sm:max-h-[76vh]"
        >
          <DialogPrimitive.Title className="sr-only">Search the site</DialogPrimitive.Title>
          <p id={`${baseId}-desc`} className="sr-only">
            Type to filter sections, projects and actions. Use the arrow keys to move and Enter to open.
          </p>

          <div className="flex items-center gap-3 border-b border-border/60 px-4">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded={flat.length > 0}
              aria-controls={listId}
              aria-activedescendant={flat.length > 0 ? optionId(activeIndex) : undefined}
              aria-autocomplete="list"
              aria-label="Search sections, projects and actions"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              placeholder="Search projects, skills, sections…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              className="h-14 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/70"
            />
            <DialogPrimitive.Close
              className="grid h-8 shrink-0 place-items-center rounded-md border border-border/70 px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Close search"
            >
              <span className="hidden sm:inline">Esc</span>
              <X className="h-4 w-4 sm:hidden" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            <ul id={listId} role="listbox" aria-label="Results" hidden={flat.length === 0}>
              {groups.map(({ group, items, start }) => (
                <li key={group} role="presentation">
                  <ul role="group" aria-labelledby={`${baseId}-${group}`}>
                    <li
                      id={`${baseId}-${group}`}
                      role="presentation"
                      className="px-2.5 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground first:pt-1"
                    >
                      {group}
                    </li>
                    {items.map((cmd, n) => {
                      const i = start + n;
                      const isActive = i === activeIndex;
                      const Icon = cmd.icon;
                      return (
                        <li
                          key={cmd.id}
                          id={optionId(i)}
                          role="option"
                          aria-selected={isActive}
                          onMouseMove={() => !isActive && setActive(i)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => select(cmd)}
                          className={cn(
                            "group flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors motion-reduce:transition-none",
                            isActive ? "bg-primary/10 text-foreground" : "text-foreground/90",
                          )}
                        >
                          <span
                            className={cn(
                              "grid h-8 w-8 shrink-0 place-items-center rounded-md border transition-colors motion-reduce:transition-none",
                              isActive ? "border-primary/40 bg-primary/15 text-primary" : "border-border/60 bg-muted/40 text-muted-foreground",
                            )}
                            aria-hidden="true"
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{cmd.title}</span>
                            {cmd.subtitle && <span className="block truncate text-xs text-muted-foreground">{cmd.subtitle}</span>}
                          </span>
                          <ArrowRight
                            className={cn("h-4 w-4 shrink-0 text-primary transition-opacity", isActive ? "opacity-100" : "opacity-0")}
                            aria-hidden="true"
                          />
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
            {flat.length === 0 && (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-medium text-foreground">No matches for “{query.trim()}”</p>
                <p className="mt-1 text-xs text-muted-foreground">Try a technology such as React, or a section such as Skills.</p>
              </div>
            )}
          </div>

          <p role="status" className="sr-only">
            {query.trim() ? `${flat.length} result${flat.length === 1 ? "" : "s"}` : ""}
          </p>
          <div className="hidden items-center gap-4 border-t border-border/60 px-4 py-2.5 text-[11px] text-muted-foreground sm:flex" aria-hidden="true">
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border border-border/70 px-1 font-sans">↑</kbd>
              <kbd className="rounded border border-border/70 px-1 font-sans">↓</kbd>
              to move
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border border-border/70 px-1 font-sans">↵</kbd>
              to open
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border border-border/70 px-1 font-sans">esc</kbd>
              to close
            </span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
