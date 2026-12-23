import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { confirmAction } from "@/components/admin/confirm-store";
import { logAdminEvent } from "@/lib/admin-events";
import { useSettings } from "@/hooks/useSettings";
import { useContactMessages, type ContactMessage, type MessageStatus } from "@/hooks/useContactMessages";
import {
  APPOINTMENT_STATUS_LABELS,
  MODE_LABELS,
  OWNER_TIMEZONE,
  appointmentEmail,
  buildIcs,
  formatInZone,
  googleCalendarUrl,
  mailtoUrl,
  type Appointment,
  type AppointmentStatus,
} from "@/lib/appointments";
import {
  Mail, MailOpen, Reply, Archive, Trash2, Search, CalendarClock, CalendarCheck, CalendarX, CalendarPlus,
  Clock, Building, Phone, Loader2, Inbox, Download, CheckCircle2, Link2, X,
  type LucideIcon,
} from "lucide-react";

function download(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const STATUS_CONFIG: Record<MessageStatus, { label: string; color: string; icon: LucideIcon }> = {
  unread:   { label: "Unread",   color: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",       icon: Mail },
  read:     { label: "Read",     color: "bg-muted/50 text-muted-foreground border-border",                          icon: MailOpen },
  replied:  { label: "Replied",  color: "bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/30",   icon: Reply },
  archived: { label: "Archived", color: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30", icon: Archive },
  spam:     { label: "Spam",     color: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",           icon: Trash2 },
};

const APPT_COLORS: Record<AppointmentStatus, string> = {
  requested:   "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  confirmed:   "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  declined:    "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
  rescheduled: "bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30",
  completed:   "bg-muted/50 text-muted-foreground border-border",
};

const TYPE_LABELS: Record<string, string> = {
  general: "General",
  project: "Project Inquiry",
  hire: "Hire Me",
  collaboration: "Collaboration",
  meeting: "Call Request",
  other: "Other",
};

type View = "all" | "calls" | "messages";

/** Requests saved before the appointment rules were deployed carry the slot in the text. */
const isLegacyCall = (m: ContactMessage) => !m.appointment && m.message.startsWith("[Call request]");
const isCall = (m: ContactMessage) => !!m.appointment || m.type === "meeting" || isLegacyCall(m);

function formatAge(ts: number) {
  const diffMs = Date.now() - ts;
  const diffH = diffMs / 3600000;
  if (diffH < 1) return `${Math.max(1, Math.round(diffMs / 60000))}m ago`;
  if (diffH < 24) return `${Math.round(diffH)}h ago`;
  if (diffH < 168) return `${Math.round(diffH / 24)}d ago`;
  return new Date(ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function MessageRow({ msg, onSelect, selected }: { msg: ContactMessage; onSelect: () => void; selected: boolean }) {
  const cfg = STATUS_CONFIG[msg.status] ?? STATUS_CONFIG.read;
  const Icon = msg.appointment ? CalendarClock : cfg.icon;
  const unread = msg.status === "unread";
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left p-4 rounded-xl border transition-colors duration-200 ${
        selected
          ? "bg-primary/5 border-primary/40"
          : unread
          ? "bg-card border-border hover:border-primary/30"
          : "bg-muted/20 border-border/60 hover:border-border"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg shrink-0 ${unread ? "bg-blue-500/10 text-blue-500" : "bg-muted/50 text-muted-foreground"}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className={`font-medium truncate ${unread ? "text-foreground" : "text-muted-foreground"}`}>{msg.name}</span>
            <span className="text-xs text-muted-foreground shrink-0">{formatAge(msg.createdAt)}</span>
          </div>
          <div className="text-sm font-medium truncate mb-1">{msg.subject}</div>
          {msg.appointment ? (
            <div className="text-xs text-foreground/80 truncate">
              {formatInZone(msg.appointment.start, OWNER_TIMEZONE)} · {msg.appointment.durationMinutes} min
            </div>
          ) : (
            <div className="text-xs text-muted-foreground truncate">{msg.message}</div>
          )}
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <Badge className={`text-xs ${cfg.color}`}>{cfg.label}</Badge>
            {isLegacyCall(msg) && <Badge className={`text-xs ${APPT_COLORS.requested}`}>Call request</Badge>}
            {msg.appointment ? (
              <Badge className={`text-xs ${APPT_COLORS[msg.appointment.status]}`}>
                {APPOINTMENT_STATUS_LABELS[msg.appointment.status]}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs">{TYPE_LABELS[msg.type] ?? msg.type}</Badge>
            )}
            {msg.company && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Building className="h-3 w-3" /> {msg.company}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

function AppointmentPanel({
  msg,
  ownerName,
  ownerEmail,
  onUpdate,
}: {
  msg: ContactMessage & { appointment: Appointment };
  ownerName: string;
  ownerEmail?: string;
  onUpdate: (patch: Partial<Appointment>) => Promise<void>;
}) {
  const a = msg.appointment;
  const [meetingUrl, setMeetingUrl] = useState(a.meetingUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const isPast = a.start + a.durationMinutes * 60000 < openedAt;
  const title = `Call with ${msg.name}${msg.company ? ` (${msg.company})` : ""}`;
  const details = `${MODE_LABELS[a.mode]} — ${msg.email}${msg.phone ? ` · ${msg.phone}` : ""}\n\n${msg.message}`;
  const current = { ...a, meetingUrl: meetingUrl.trim() || undefined };

  async function act(kind: "confirm" | "decline" | "reschedule") {
    setBusy(true);
    const status: AppointmentStatus = kind === "confirm" ? "confirmed" : kind === "decline" ? "declined" : "rescheduled";
    try {
      await onUpdate({ status, meetingUrl: current.meetingUrl });
      logAdminEvent(`appointment.${status}` as "appointment.confirmed", `${APPOINTMENT_STATUS_LABELS[status]}: call with ${msg.name} on ${formatInZone(a.start, OWNER_TIMEZONE)}`, "contact_messages", msg.id);
      const { subject, body } = appointmentEmail(kind, current, msg.name, ownerName);
      window.location.href = mailtoUrl(msg.email, subject, body);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-primary/25 bg-primary/[0.04] p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-semibold">
            <CalendarClock className="h-4 w-4 text-primary" />
            {formatInZone(a.start, OWNER_TIMEZONE)}
          </div>
          {a.timezone && a.timezone !== OWNER_TIMEZONE && (
            <div className="text-xs text-muted-foreground">
              Their time: {formatInZone(a.start, a.timezone)} ({a.timezone})
            </div>
          )}
          <div className="text-xs text-muted-foreground">
            {MODE_LABELS[a.mode]} · {a.durationMinutes} minutes
            {isPast && a.status !== "completed" && " · time has passed"}
          </div>
        </div>
        <Badge className={APPT_COLORS[a.status]}>{APPOINTMENT_STATUS_LABELS[a.status]}</Badge>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="appt-link" className="text-xs">Meeting link (Google Meet, Zoom, Teams…)</Label>
        <div className="flex gap-2">
          <Input
            id="appt-link"
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
            placeholder="https://meet.google.com/…"
            className="h-9"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={busy || meetingUrl.trim() === (a.meetingUrl ?? "")}
            onClick={async () => {
              setBusy(true);
              try { await onUpdate({ meetingUrl: meetingUrl.trim() || undefined }); } finally { setBusy(false); }
            }}
          >
            <Link2 className="h-4 w-4 mr-1" /> Save
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || a.status === "confirmed"} onClick={() => act("confirm")}>
          <CalendarCheck className="h-4 w-4 mr-1" /> Confirm &amp; email
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => act("reschedule")}>
          <Clock className="h-4 w-4 mr-1" /> Propose new time
        </Button>
        <Button size="sm" variant="outline" disabled={busy || a.status === "declined"} onClick={() => act("decline")}>
          <CalendarX className="h-4 w-4 mr-1" /> Decline
        </Button>
        {a.status === "confirmed" && (
          <Button size="sm" variant="outline" disabled={busy} onClick={async () => { await onUpdate({ status: "completed" }); logAdminEvent("appointment.completed", `Call with ${msg.name} marked done`, "contact_messages", msg.id); }}>
            <CheckCircle2 className="h-4 w-4 mr-1" /> Mark done
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-border/50 pt-3">
        <Button size="sm" variant="ghost" asChild>
          <a href={googleCalendarUrl(current, title, details)} target="_blank" rel="noopener noreferrer">
            <CalendarPlus className="h-4 w-4 mr-1" /> Google Calendar
          </a>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            download(
              buildIcs(current, { uid: msg.id, title, description: details, attendeeEmail: msg.email, organizerEmail: ownerEmail }),
              `call-${msg.name.replace(/\W+/g, "-").toLowerCase()}.ics`,
              "text/calendar",
            )
          }
        >
          <Download className="h-4 w-4 mr-1" /> .ics invite
        </Button>
      </div>
    </div>
  );
}

export function MessagesTab() {
  const { messages, loading, markRead, markReplied, markStatus, deleteMessage, updateAppointment, unreadCount, pendingAppointments } =
    useContactMessages();
  const { settings } = useSettings();
  const { toast } = useToast();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("all");
  const [filterStatus, setFilterStatus] = useState<MessageStatus | "all">("all");
  const [openedAt] = useState(() => Date.now());

  // Derive from the live snapshot so status changes show without a manual refresh.
  const selected = messages.find((m) => m.id === selectedId) ?? null;

  const upcoming = useMemo(
    () =>
      messages
        .filter((m) => m.appointment && ["requested", "confirmed"].includes(m.appointment.status) && m.appointment.start > openedAt - 3600_000 && m.status !== "spam")
        .sort((x, y) => x.appointment!.start - y.appointment!.start)
        .slice(0, 4),
    [messages, openedAt],
  );

  const filtered = messages.filter((m) => {
    const matchView = view === "all" || (view === "calls" ? isCall(m) : !isCall(m));
    const matchStatus = filterStatus === "all" || m.status === filterStatus;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.subject.toLowerCase().includes(q) ||
      m.message.toLowerCase().includes(q) ||
      (m.company ?? "").toLowerCase().includes(q);
    return matchView && matchStatus && matchSearch;
  });

  async function run(label: string, fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (err) {
      toast({ title: `Could not ${label}`, description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  }

  function handleSelect(msg: ContactMessage) {
    setSelectedId(msg.id);
    if (msg.status === "unread") void run("mark as read", () => markRead(msg.id));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const ownerName = settings.personalInfo.name;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold">Inbox</h2>
          {unreadCount > 0 && <Badge className="bg-blue-500 text-white hover:bg-blue-500">{unreadCount} unread</Badge>}
          {pendingAppointments > 0 && (
            <Badge className="bg-amber-500 text-white hover:bg-amber-500">{pendingAppointments} call request{pendingAppointments > 1 ? "s" : ""}</Badge>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => download(JSON.stringify(messages, null, 2), `messages-${new Date().toISOString().slice(0, 10)}.json`, "application/json")}
          disabled={!messages.length}
        >
          <Download className="h-4 w-4 mr-2" />Export JSON
        </Button>
      </div>

      {upcoming.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {upcoming.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelect(m)}
              className="text-left rounded-xl border border-border/60 bg-card p-3 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-primary">
                  {formatInZone(m.appointment!.start, OWNER_TIMEZONE)}
                </span>
              </div>
              <div className="mt-1 text-sm font-medium truncate">{m.name}</div>
              <div className="mt-2">
                <Badge className={`text-xs ${APPT_COLORS[m.appointment!.status]}`}>
                  {APPOINTMENT_STATUS_LABELS[m.appointment!.status]}
                </Badge>
              </div>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="inline-flex rounded-lg border border-border p-1 bg-muted/30">
          {(["all", "calls", "messages"] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-3 py-1.5 text-sm rounded-md capitalize transition-colors ${view === v ? "bg-background shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"}`}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, email, company, text…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as MessageStatus | "all")}>
          <SelectTrigger className="sm:w-40">
            <SelectValue placeholder="All" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any status</SelectItem>
            {Object.entries(STATUS_CONFIG).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground border rounded-xl bg-muted/10">
              <Inbox className="h-12 w-12 mb-3 opacity-30" />
              <p className="font-medium">Nothing here</p>
              <p className="text-sm">
                {search || filterStatus !== "all" || view !== "all" ? "Try adjusting your filters" : "Contact form submissions will appear here"}
              </p>
            </div>
          ) : (
            filtered.map((msg) => (
              <MessageRow key={msg.id} msg={msg} onSelect={() => handleSelect(msg)} selected={selectedId === msg.id} />
            ))
          )}
        </div>

        <div>
          {selected ? (
            <Card className="border border-border/60 shadow-medium lg:sticky lg:top-24">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-lg break-words">{selected.subject}</CardTitle>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <Badge className={STATUS_CONFIG[selected.status]?.color}>{STATUS_CONFIG[selected.status]?.label}</Badge>
                      <Badge variant="outline" className="text-xs">{TYPE_LABELS[selected.type] ?? selected.type}</Badge>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" aria-label="Close message" onClick={() => setSelectedId(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 p-3 bg-muted/30 rounded-lg text-sm">
                  <div>
                    <span className="text-muted-foreground text-xs">From</span>
                    <div className="font-medium">{selected.name}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground text-xs">Email</span>
                    <div className="font-medium break-all">
                      <a href={`mailto:${selected.email}`} className="text-primary hover:underline">{selected.email}</a>
                    </div>
                  </div>
                  {selected.company && (
                    <div>
                      <span className="text-muted-foreground text-xs">Company</span>
                      <div className="font-medium flex items-center gap-1"><Building className="h-3 w-3" /> {selected.company}</div>
                    </div>
                  )}
                  {selected.phone && (
                    <div>
                      <span className="text-muted-foreground text-xs">Phone</span>
                      <div className="font-medium flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        <a href={`tel:${selected.phone.replace(/\s/g, "")}`} className="text-primary hover:underline">{selected.phone}</a>
                      </div>
                    </div>
                  )}
                  {selected.budget && (
                    <div>
                      <span className="text-muted-foreground text-xs">Budget</span>
                      <div className="font-medium">{selected.budget}</div>
                    </div>
                  )}
                  <div>
                    <span className="text-muted-foreground text-xs">Received</span>
                    <div className="font-medium flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(selected.createdAt).toLocaleString("en-GB")}
                    </div>
                  </div>
                </div>

                {selected.appointment && (
                  <AppointmentPanel
                    key={selected.id}
                    msg={selected as ContactMessage & { appointment: Appointment }}
                    ownerName={ownerName}
                    ownerEmail={settings.personalInfo.email}
                    onUpdate={(patch) => run("update the appointment", () => updateAppointment(selected.id, selected.appointment!, patch))}
                  />
                )}

                <div className="p-4 bg-muted/20 rounded-lg">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{selected.message}</p>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button size="sm" className="flex-1" asChild>
                    <a href={mailtoUrl(selected.email, `Re: ${selected.subject}`, `Hi ${selected.name.split(" ")[0]},\n\n`)}>
                      <Reply className="h-4 w-4 mr-2" />
                      Reply via Email
                    </a>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => run("mark as replied", () => markReplied(selected.id))} disabled={selected.status === "replied"}>
                    <Reply className="h-4 w-4 mr-1" /> Mark Replied
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => run("archive", () => markStatus(selected.id, "archived"))} disabled={selected.status === "archived"}>
                    <Archive className="h-4 w-4 mr-1" /> Archive
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600 hover:text-red-700"
                    onClick={() => run("mark as spam", () => markStatus(selected.id, "spam"))}
                    disabled={selected.status === "spam"}
                  >
                    <Trash2 className="h-4 w-4 mr-1" /> Spam
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={async () => {
                      if (!(await confirmAction({ title: "Delete this message permanently?", description: `From ${selected.name} — this cannot be undone. Archive it instead to keep a record.`, confirmLabel: "Delete permanently", destructive: true }))) return;
                      await run("delete", () => deleteMessage(selected.id));
                      setSelectedId(null);
                    }}
                  >
                    <Trash2 className="h-4 w-4 mr-1" /> Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground border rounded-xl bg-muted/10 border-dashed">
              <Mail className="h-10 w-10 mb-3 opacity-30" />
              <p className="text-sm">Select a message to read it</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
