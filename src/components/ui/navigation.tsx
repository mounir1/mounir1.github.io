import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ArrowUp, Menu, X } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Logo } from "@/components/ui/logo";
import { useSettings } from "@/hooks/useSettings";
import { revealAllSections } from "@/components/ui/deferred-section";
import { scrollBehavior } from "@/lib/scroll";
import { CommandPaletteButton, CommandPaletteHost } from "@/components/command-palette/command-palette-host";

// ─── Section IDs tracked for active highlighting ──────────────────────────────
// In page order. "blog" and "testimonials" exist only when those sections render.
const SECTION_IDS = ["home", "experience", "skills", "projects", "upcoming", "blog", "testimonials", "contact"];

const NAV_ITEMS = [
  { label: "Home",       href: "#home"       },
  { label: "Experience", href: "#experience" },
  { label: "Skills",     href: "#skills"     },
  { label: "Projects",   href: "#projects"   },
  { label: "Upcoming",   href: "#upcoming"   },
  { label: "Writing",    href: "#blog"       },
  { label: "Contact",    href: "#contact"    },
];

export const Navigation = () => {
  const { settings } = useSettings();
  const firstName = settings.personalInfo.name.split(" ")[0] ?? "Mounir";
  const navSubtitle = settings.personalInfo.title.split(" ").slice(0, 3).join(" ") || "Full-Stack Developer";

  const [isOpen,   setIsOpen]   = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState("home");
  const [hasBlog,  setHasBlog]  = useState(false);
  const [showTop,  setShowTop]  = useState(false);
  // Written directly (transform only) so scrolling never re-renders for it.
  const progressRef = useRef<HTMLDivElement>(null);

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  // ── Scroll shadow + active section ───────────────────────────────────────
  // One passive, rAF-throttled scroll handler. Sections are looked up on every
  // pass because DeferredSection swaps its placeholder for the real section
  // (a new element with the same id); an IntersectionObserver bound at mount
  // kept watching the detached placeholders and froze the highlight on Home.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 20);
      setShowTop(window.scrollY > window.innerHeight * 1.5);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      const line = window.innerHeight * 0.35;
      let current = "home";
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      // At the very bottom the last section may be too short to reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = "contact";
      setActiveId(current);
      setHasBlog(!!document.getElementById("blog"));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const navItems = hasBlog ? NAV_ITEMS : NAV_ITEMS.filter((i) => i.href !== "#blog");

  const scrollToSection = (href: string) => {
    // Sections mount lazily (DeferredSection): render them all first so the
    // target does not move while the smooth scroll is in flight.
    revealAllSections();
    setIsOpen(false);
    // Optimistically set active — observer will confirm shortly
    setActiveId(href.slice(1));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        document.querySelector(href)?.scrollIntoView({ behavior: scrollBehavior() });
      }),
    );
  };

  return (
    <>
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-background/95 border-b border-border/60 shadow-soft md:backdrop-blur-xl"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto px-6 py-4 xl:px-0">
        <div className="flex items-center justify-between">

          {/* Logo */}
          <a
            href="#home"
            aria-label={`${firstName} — back to top`}
            className="flex items-center space-x-3 group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("#home");
            }}
          >
            <Logo size="md" className="text-primary" />
            <div className="hidden sm:block">
              <div className="font-bold text-lg text-foreground group-hover:text-primary transition-colors">
                {firstName}
              </div>
              <div className="text-xs text-muted-foreground -mt-1 md:hidden lg:block">{navSubtitle}</div>
            </div>
          </a>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => {
              const isActive = activeId === item.href.slice(1);
              return (
                <button
                  key={item.label}
                  onClick={() => scrollToSection(item.href)}
                  aria-current={isActive ? "location" : undefined}
                  className={`relative px-3 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 group ${
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                  }`}
                >
                  {item.label}
                  {/* Animated underline pill */}
                  <span
                    className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-[2px] rounded-full bg-primary transition-all duration-300 ${
                      isActive ? "w-4/5 opacity-100" : "w-0 opacity-0 group-hover:w-1/2 group-hover:opacity-50"
                    }`}
                  />
                </button>
              );
            })}

            <div className="ml-2 flex items-center gap-2">
              {/* Tablets (md→lg): icon-only search; the full button needs lg room. */}
              <span className="lg:hidden">
                <CommandPaletteButton compact />
              </span>
              <CommandPaletteButton />
              <ThemeToggle />
              <Button
                size="sm"
                className="shadow-glow hover:shadow-large transition-all duration-300 rounded-lg"
                onClick={() => scrollToSection("#contact")}
              >
                Let's Talk
              </Button>
            </div>
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center gap-2 md:hidden">
            <CommandPaletteButton compact />
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              className="w-9 h-9 p-0"
              onClick={() => setIsOpen(!isOpen)}
              aria-label={isOpen ? "Close menu" : "Open menu"}
              aria-expanded={isOpen}
              aria-controls="mobile-nav"
            >
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isOpen && (
          <div id="mobile-nav" className="md:hidden mt-4 pb-4 border-t border-border/50 animate-in slide-in-from-top-2 duration-200">
            <div className="flex flex-col space-y-1 pt-4">
              {navItems.map((item) => {
                const isActive = activeId === item.href.slice(1);
                return (
                  <button
                    key={item.label}
                    onClick={() => scrollToSection(item.href)}
                    aria-current={isActive ? "location" : undefined}
                    className={`text-left font-medium py-2.5 px-3 rounded-lg transition-all duration-200 flex items-center gap-2 ${
                      isActive
                        ? "text-primary bg-primary/5"
                        : "text-muted-foreground hover:text-primary hover:bg-muted/50"
                    }`}
                  >
                    {/* Active dot indicator */}
                    <span
                      className={`w-1.5 h-1.5 rounded-full flex-shrink-0 transition-all duration-200 ${
                        isActive ? "bg-primary scale-100" : "bg-transparent scale-0"
                      }`}
                    />
                    {item.label}
                  </button>
                );
              })}
              <Button
                size="sm"
                className="self-start mt-3 shadow-glow"
                onClick={() => scrollToSection("#contact")}
              >
                Let's Talk
              </Button>
            </div>
          </div>
        )}
      </div>
      {/* Reading progress */}
      <div
        ref={progressRef}
        aria-hidden="true"
        className={`absolute bottom-0 left-0 h-[2px] w-full origin-left bg-gradient-to-r from-primary to-accent transition-opacity duration-300 ${scrolled ? "opacity-100" : "opacity-0"}`}
        style={{ transform: "scaleX(0)" }}
      />
    </nav>
    <CommandPaletteHost />
    <button
      type="button"
      onClick={() => scrollToSection("#home")}
      aria-label="Back to top"
      tabIndex={showTop ? 0 : -1}
      aria-hidden={!showTop}
      className={`fixed bottom-5 right-5 z-40 grid h-11 w-11 place-items-center rounded-full border border-border/60 bg-card/90 text-foreground shadow-medium transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none ${
        showTop ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      <ArrowUp className="h-5 w-5" />
    </button>
    </>
  );
};
