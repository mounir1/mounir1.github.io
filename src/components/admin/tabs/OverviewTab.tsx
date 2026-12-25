import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BarChart3, Plus, Database, Upload, Link, Clock,
  ExternalLink, TrendingUp, Settings, Star, Eye, Mail,
  MessageSquare, Activity, AlertTriangle, CheckCircle2, CalendarClock,
} from "lucide-react";
import { EVENT_GROUP_LABELS, eventGroup, useAdminEvents, type AdminEventGroup } from "@/lib/admin-events";
import { useProjects } from "@/hooks/useProjects";
import { useContactMessages } from "@/hooks/useContactMessages";
import { useTestimonials } from "@/hooks/useTestimonials";
import { useMemo, useState } from "react";
import { useUpcoming } from "@/hooks/useUpcoming";
import { useLinks } from "@/hooks/useLinks";
import { usePosts } from "@/hooks/usePosts";
import { useSettings } from "@/hooks/useSettings";
import { checkContentHealth } from "@/lib/content-health";
import { ContentHealthCard } from "@/components/admin/ContentHealthCard";

interface OverviewTabProps {
  /** `itemId` asks the target tab to open that item for editing. */
  onNavigate: (tab: string, itemId?: string) => void;
}

export function OverviewTab({ onNavigate }: OverviewTabProps) {
  const { projects, loading: projectsLoading } = useProjects(true); // admin: include hidden projects in dashboard counts
  const { upcoming, loading: upcomingLoading } = useUpcoming();
  const { links, loading: linksLoading } = useLinks();
  const { posts, loading: postsLoading } = usePosts(true);
  const { settings, loading: settingsLoading } = useSettings();
  const healthLoading = projectsLoading || upcomingLoading || linksLoading || postsLoading || settingsLoading;
  const healthIssues = useMemo(
    () => (healthLoading ? [] : checkContentHealth({ projects, upcoming, links, posts, settings })),
    [healthLoading, projects, upcoming, links, posts, settings],
  );
  const { messages, unreadCount, pendingAppointments } = useContactMessages();
  const { testimonials, featured: featuredTestimonials } = useTestimonials(true);
  // Load more than is shown so a filter still has something to list.
  const { events, available: eventsAvailable } = useAdminEvents(40);
  const [eventFilter, setEventFilter] = useState<AdminEventGroup | "all">("all");
  const shownEvents = useMemo(
    () => events.filter((e) => eventFilter === "all" || eventGroup(e.type) === eventFilter).slice(0, 10),
    [events, eventFilter],
  );

  const stats = useMemo(() => ({
    total:         projects.length,
    featured:      projects.filter((p) => p.featured).length,
    active:        projects.filter((p) => !p.disabled).length,
    categories:    [...new Set(projects.map((p) => p.category))].length,
    testimonials:  testimonials.length,
    featuredTests: featuredTestimonials.length,
  }), [projects, testimonials, featuredTestimonials]);

  const statCards = [
    {
      label: "Total Projects",
      value: stats.total,
      icon: Database,
      color: "bg-primary/10 text-primary",
    },
    {
      label: "Featured",
      value: stats.featured,
      icon: Star,
      color: "bg-yellow-500/10 text-yellow-500",
    },
    {
      label: "Active",
      value: stats.active,
      icon: Eye,
      color: "bg-green-500/10 text-green-500",
    },
    {
      label: "Categories",
      value: stats.categories,
      icon: BarChart3,
      color: "bg-blue-500/10 text-blue-500",
    },
    {
      label: "Testimonials",
      value: stats.testimonials,
      sub: `${stats.featuredTests} featured`,
      icon: MessageSquare,
      color: "bg-purple-500/10 text-purple-500",
    },
    {
      label: "Messages",
      value: messages.length,
      icon: Mail,
      color: "bg-rose-500/10 text-rose-500",
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
  ];

  const attention = [
    ...(pendingAppointments > 0
      ? [{ label: `${pendingAppointments} call request${pendingAppointments > 1 ? "s" : ""} to answer`, detail: "Confirm, propose a new time or decline", tab: "messages", icon: CalendarClock }]
      : []),
    ...(unreadCount > 0
      ? [{ label: `${unreadCount} unread message${unreadCount > 1 ? "s" : ""}`, detail: "Open the inbox", tab: "messages", icon: Mail }]
      : []),
    ...(stats.featured > 6
      ? [{ label: `${stats.featured} projects are featured`, detail: "The public grid shows 6 — the rest drop to “More Projects”", tab: "projects", icon: Star }]
      : []),
    ...(projects.some((p) => !p.disabled && p.liveUrl?.includes("pim.technostationery.com"))
      ? [{ label: "Broken project link in live data", detail: "pim.technostationery.com returns 526 — run Data & Trash → Sync", tab: "upload", icon: ExternalLink }]
      : []),
  ];

  const quickActions = [
    { label: "Upload Portfolio Data", icon: Upload,      tab: "upload"       },
    { label: "Add New Project",        icon: Plus,        tab: "add-project"  },
    { label: "Manage Projects",        icon: Database,    tab: "projects"     },
    { label: "Manage Experience",      icon: TrendingUp,  tab: "experience"   },
    { label: "Manage Skills",          icon: BarChart3,   tab: "skills"       },
    { label: "Testimonials",           icon: MessageSquare,tab: "testimonials"},
    { label: "Manage Links",           icon: Link,        tab: "links"        },
    { label: "Upcoming Projects",      icon: Clock,       tab: "upcoming"     },
    { label: "Site Settings",          icon: Settings,    tab: "settings"     },
    ...(unreadCount > 0
      ? [{ label: `Messages (${unreadCount} unread)`, icon: Mail, tab: "messages" }]
      : []
    ),
  ];

  return (
    <div className="space-y-6">

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map(({ label, value, sub, icon: Icon, color, badge }) => (
          <Card key={label} className="border-0 shadow-medium">
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl shrink-0 ${color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <div className="text-2xl font-bold">{value}</div>
                    {badge !== undefined && (
                      <Badge className="bg-red-500 text-white text-[10px] h-4 px-1.5">
                        {badge}
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">{label}</div>
                  {sub && (
                    <div className="text-[10px] text-muted-foreground/70 truncate">{sub}</div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ContentHealthCard
        issues={healthIssues}
        loading={healthLoading}
        onOpen={(issue) => onNavigate(issue.target.tab, issue.target.itemId)}
      />

      <div className="grid lg:grid-cols-3 gap-6">

        {/* ── Needs attention ── */}
        <Card className="border border-border/60 shadow-soft">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4" />
              Needs attention
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {attention.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> All clear.
              </div>
            ) : (
              attention.map(({ label, detail, tab, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => onNavigate(tab)}
                  className="flex w-full items-start gap-3 rounded-lg border border-border/60 p-3 text-left transition-colors hover:border-primary/40"
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="block text-xs text-muted-foreground">{detail}</span>
                  </span>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* ── Activity ── */}
        <Card className="border border-border/60 shadow-soft">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4" />
              Recent activity
            </CardTitle>
            {eventsAvailable && events.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Filter activity">
                {(["all", ...Object.keys(EVENT_GROUP_LABELS)] as (AdminEventGroup | "all")[]).map((g) => (
                  <Button
                    key={g}
                    size="sm"
                    variant={eventFilter === g ? "default" : "outline"}
                    className="h-7 px-2.5 text-xs"
                    aria-pressed={eventFilter === g}
                    onClick={() => setEventFilter(g)}
                  >
                    {g === "all" ? "All" : EVENT_GROUP_LABELS[g]}
                  </Button>
                ))}
              </div>
            )}
          </CardHeader>
          <CardContent>
            {!eventsAvailable ? (
              <p className="text-sm text-muted-foreground">Deploy firestore.rules to start the activity log.</p>
            ) : events.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
            ) : shownEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing in this category among the latest {events.length} events.</p>
            ) : (
              <ol className="space-y-3">
                {shownEvents.map((e) => (
                  <li key={e.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block leading-snug">{e.summary}</span>
                      <span className="block text-xs text-muted-foreground">{new Date(e.at).toLocaleString("en-GB")}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        {/* ── Quick Actions ── */}
        <Card className="border-0 shadow-medium">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {quickActions.map(({ label, icon: Icon, tab }) => (
              <Button
                key={label}
                onClick={() => onNavigate(tab)}
                className="w-full justify-start h-9"
                variant="outline"
              >
                <Icon className="h-4 w-4 mr-2" />
                {label}
              </Button>
            ))}
            <Button
              onClick={() => window.open("/", "_blank")}
              className="w-full justify-start h-9"
              variant="outline"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              View Live Site
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
