import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  Bell,
  Building2,
  Database,
  Info,
  Lock,
  Monitor,
  Moon,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tip } from "@/components/aria/tip";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { ROLES } from "@/lib/aria-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/settings")({
  head: () => seo("Settings", "Your preferences and platform settings."),
  component: SettingsPage,
});

type Tab = "profile" | "notifications" | "display" | "workspace" | "security" | "data" | "about";
const TABS: { group: string; items: { id: Tab; label: string; icon: typeof User; desc: string }[] }[] = [
  {
    group: "You",
    items: [
      { id: "profile", label: "Profile", icon: User, desc: "Who you are, time zone, where Aria opens" },
      { id: "notifications", label: "Notifications", icon: Bell, desc: "What reaches you, and where" },
      { id: "display", label: "Display", icon: Monitor, desc: "Theme, density, accessibility" },
    ],
  },
  {
    group: "Platform",
    items: [
      { id: "workspace", label: "Workspace defaults", icon: SlidersHorizontal, desc: "Holds, fallbacks, hours, canary" },
      { id: "security", label: "Security & sign-in", icon: ShieldCheck, desc: "Sessions, networks, exports" },
      { id: "data", label: "Data & retention", icon: Database, desc: "How long data is kept, what is redacted" },
    ],
  },
  { group: "", items: [{ id: "about", label: "About Aria", icon: Info, desc: "Versions, support, documents" }] },
];

/* ---------- Platform settings: one value per workspace ---------- */
type WsKey = "rcm" | "telecom";
type PSetting = {
  id: string;
  tab: "workspace" | "security" | "data";
  group: string;
  label: string;
  help: string;
  options?: string[];
  value: Record<WsKey, string>;
  /** Fixed by Kairos for every client; shown but not editable. */
  locked?: string;
  risk: "Low" | "Medium" | "High";
};
const ONOFF = ["On", "Off"];
const PLATFORM: PSetting[] = [
  // Workspace defaults
  { id: "hold", tab: "workspace", group: "Held actions", label: "A held action escalates after", help: "If nobody decides in time, it goes to the fallback queue.", options: ["1 h", "2 h", "4 h", "8 h"], value: { rcm: "4 h", telecom: "2 h" }, risk: "Medium" },
  { id: "fallback", tab: "workspace", group: "Held actions", label: "Fallback queue", help: "Who picks up held actions nobody decided.", options: ["Billing desk", "Eligibility team", "Retail supervisor", "Care team lead"], value: { rcm: "Billing desk", telecom: "Retail supervisor" }, risk: "Low" },
  { id: "two", tab: "workspace", group: "Held actions", label: "High-tier actions need two approvers", help: "Applies to every High policy in the workspace.", options: ONOFF, value: { rcm: "On", telecom: "Off" }, risk: "High" },
  { id: "hours", tab: "workspace", group: "Business hours", label: "Staffed hours", help: "Outside them, held actions wait or go to the on-call person.", options: ["Mon–Fri 07:00–19:00", "Mon–Sat 07:00–19:00", "Every day 08:00–22:00", "24/7"], value: { rcm: "Mon–Fri 07:00–19:00", telecom: "Every day 08:00–22:00" }, risk: "Low" },
  { id: "tz", tab: "workspace", group: "Business hours", label: "Workspace time zone", help: "Used for hours, maintenance windows and reports.", options: ["Pacific (Los Angeles)", "Eastern (New York)", "Central (Chicago)"], value: { rcm: "Pacific (Los Angeles)", telecom: "Eastern (New York)" }, risk: "Low" },
  { id: "start", tab: "workspace", group: "New agents and releases", label: "New agents start at", help: "Every new agent proves itself before it acts.", value: { rcm: "Shadow", telecom: "Shadow" }, locked: "Always Shadow", risk: "High" },
  { id: "maxauto", tab: "workspace", group: "New agents and releases", label: "Highest autonomy without Compliance sign-off", help: "Above this, a Compliance Officer must also approve.", options: ["Copilot", "Bounded Autopilot", "Teammate"], value: { rcm: "Copilot", telecom: "Bounded Autopilot" }, risk: "High" },
  { id: "canary", tab: "workspace", group: "New agents and releases", label: "First canary slice", help: "Share of real work a new version tries first.", options: ["1%", "5%", "10%"], value: { rcm: "5%", telecom: "5%" }, risk: "Medium" },
  { id: "soak", tab: "workspace", group: "New agents and releases", label: "Minimum time before raising a canary", help: "All checks must stay within limits for this long.", options: ["24 h", "48 h", "72 h"], value: { rcm: "48 h", telecom: "24 h" }, risk: "Medium" },
  // Security
  { id: "mfa", tab: "security", group: "Sign-in", label: "Multi-factor sign-in", help: "Enforced through each client's company login.", value: { rcm: "On", telecom: "On" }, locked: "Always required", risk: "High" },
  { id: "idle", tab: "security", group: "Sign-in", label: "Sign out after inactivity", help: "People sign in again with their company login.", options: ["15 min", "30 min", "1 h"], value: { rcm: "15 min", telecom: "30 min" }, risk: "Medium" },
  { id: "maxsess", tab: "security", group: "Sign-in", label: "Longest session", help: "Even while active.", options: ["8 h", "12 h", "24 h"], value: { rcm: "12 h", telecom: "12 h" }, risk: "Low" },
  { id: "ip", tab: "security", group: "Networks", label: "Only allow company networks", help: "Sign-in from other networks is refused and logged.", options: ONOFF, value: { rcm: "On", telecom: "Off" }, risk: "Medium" },
  { id: "support", tab: "security", group: "Kairos support access", label: "Longest support grant", help: "Each grant names one workspace and a reason.", options: ["4 h", "8 h", "24 h"], value: { rcm: "8 h", telecom: "8 h" }, risk: "Medium" },
  { id: "supportok", tab: "security", group: "Kairos support access", label: "Support grants need the client admin", help: "The client's admin approves as well as Kairos.", options: ONOFF, value: { rcm: "On", telecom: "Off" }, risk: "Medium" },
  { id: "export", tab: "security", group: "Exports", label: "Evidence exports need a reason", help: "The reason is written to the Audit Ledger.", options: ONOFF, value: { rcm: "On", telecom: "On" }, risk: "Low" },
  { id: "wm", tab: "security", group: "Exports", label: "Watermark exports with the person's name", help: "On CSV, JSON and PDF downloads.", options: ONOFF, value: { rcm: "On", telecom: "Off" }, risk: "Low" },
  // Data
  { id: "ledger", tab: "data", group: "Retention", label: "Audit Ledger", help: "Entries are signed and chained; none can be removed early.", value: { rcm: "7 years", telecom: "7 years" }, locked: "7 years, the platform minimum", risk: "High" },
  { id: "conv", tab: "data", group: "Retention", label: "Conversation transcripts", help: "Then deleted; the decision record stays in the ledger.", options: ["30 days", "90 days", "1 year", "2 years"], value: { rcm: "1 year", telecom: "90 days" }, risk: "Medium" },
  { id: "voice", tab: "data", group: "Retention", label: "Voice recordings", help: "Transcripts are kept separately.", options: ["Not stored", "7 days", "30 days"], value: { rcm: "Not stored", telecom: "30 days" }, risk: "Medium" },
  { id: "drafts", tab: "data", group: "Retention", label: "Working memory between steps", help: "What an agent holds while a case is open.", options: ["Until the case closes", "24 h after", "7 days after"], value: { rcm: "Until the case closes", telecom: "24 h after" }, risk: "Low" },
  { id: "ssn", tab: "data", group: "Redaction in logs and traces", label: "Social Security numbers", help: "Replaced before anything is written.", value: { rcm: "On", telecom: "On" }, locked: "Always redacted", risk: "High" },
  { id: "card", tab: "data", group: "Redaction in logs and traces", label: "Card and bank numbers", help: "Last four digits are kept.", value: { rcm: "On", telecom: "On" }, locked: "Always redacted", risk: "High" },
  { id: "dob", tab: "data", group: "Redaction in logs and traces", label: "Dates of birth", help: "Year is kept for age checks.", options: ONOFF, value: { rcm: "On", telecom: "Off" }, risk: "Medium" },
  { id: "phone", tab: "data", group: "Redaction in logs and traces", label: "Phone numbers and addresses", help: "Kept in the system of record, not in traces.", options: ONOFF, value: { rcm: "On", telecom: "Off" }, risk: "Medium" },
  { id: "train", tab: "data", group: "Models", label: "Client data used to train models", help: "Model calls stay in the client's region.", value: { rcm: "Never", telecom: "Never" }, locked: "Never", risk: "High" },
];
const WS_NAME: Record<WsKey, string> = { rcm: "Healtheon", telecom: "Octel" };

/* ---------- Notifications ---------- */
const CHANNELS = ["In app", "Email", "Teams", "Phone"] as const;
type Ch = (typeof CHANNELS)[number];
const EVENTS: { id: string; label: string; help: string; on: Ch[]; locked?: Ch[] }[] = [
  { id: "mine", label: "An approval is waiting for me", help: "Rule, policy, autonomy and release changes assigned to you", on: ["In app", "Email", "Teams"] },
  { id: "decided", label: "My request was decided", help: "Approved, rejected or changes requested", on: ["In app", "Email"] },
  { id: "crit", label: "Critical incident", help: "Any workspace you can see", on: ["In app", "Email", "Teams", "Phone"], locked: ["In app", "Phone"] },
  { id: "inc", label: "Other incidents", help: "High and medium severity", on: ["In app", "Teams"] },
  { id: "canary", label: "Canary outside its limits", help: "Before it rolls back on its own", on: ["In app", "Teams"] },
  { id: "stop", label: "An agent is paused or stopped", help: "By a person or the kill switch", on: ["In app", "Email", "Teams"] },
  { id: "cred", label: "Credentials expiring", help: "30 days and 7 days before", on: ["In app", "Email"] },
  { id: "review", label: "Access review due", help: "Quarterly", on: ["Email"] },
  { id: "digest", label: "Weekly summary", help: "Decisions, escalations and outcomes, Monday 08:00", on: ["Email"] },
];

function SettingsPage() {
  const { role, theme, toggleTheme, submitRequest } = useApp();
  const [tab, setTab] = useState<Tab>("profile");
  const me = ROLES[role];
  const isAdmin = role === "superadmin";
  const [ws, setWs] = useState<WsKey>("rcm");
  // Platform edits waiting to be sent to Approvals.
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [values, setValues] = useState(() => Object.fromEntries(PLATFORM.map((p) => [p.id, { ...p.value }])) as Record<string, Record<WsKey, string>>);
  const [pending, setPending] = useState<string[]>([]);
  const changes = Object.entries(draft)
    .map(([k, v]) => {
      const [id, w] = k.split(":") as [string, WsKey];
      const p = PLATFORM.find((x) => x.id === id)!;
      return { k, p, w, from: values[id]![w], to: v };
    })
    .filter((c) => c.from !== c.to);

  const sendForApproval = () => {
    if (!changes.length) return;
    const risk = changes.some((c) => c.p.risk === "High") ? "High" : changes.some((c) => c.p.risk === "Medium") ? "Medium" : "Low";
    const byWs = changes[0]!.w;
    const id = submitRequest({
      kind: "Platform setting",
      title: changes.length === 1 ? `${changes[0]!.p.label}: ${changes[0]!.to}` : `${changes.length} platform settings`,
      subject: `Settings · ${WS_NAME[byWs]}`,
      workspace: byWs,
      author: me.person,
      assignee: risk === "High" ? "Linda Tran" : "Carlos Reyes",
      submitted: "Just now",
      status: "Awaiting review",
      risk,
      basis: "Changed in Settings by a Super Admin.",
      impact: changes.map((c) => `${WS_NAME[c.w]}: ${c.p.label} from ${c.from} to ${c.to}`).join(". "),
      diff: changes.flatMap((c) => [
        { t: "-" as const, s: `${c.w}.${c.p.id}: ${c.from}` },
        { t: "+" as const, s: `${c.w}.${c.p.id}: ${c.to}` },
      ]),
    });
    setPending((p) => [...p, ...changes.map((c) => c.k)]);
    setDraft({});
    toast.success(`Sent to Approvals as ${id}`, { description: "Settings change when the request is approved." });
  };

  return (
    <div className="pb-24">
      <PageHeader
        eyebrow="Settings"
        title="Settings"
        desc="Your own preferences save as you go. Platform settings apply to a whole workspace, so changes go through Approvals like any other change."
        actions={<SampleTag />}
      />
      <div className="grid gap-6 px-8 pt-4 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-4 lg:self-start">
          {TABS.map((g, gi) => (
            <div key={gi} className={cn(gi > 0 && "mt-4")}>
              {g.group && <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g.group}</div>}
              {g.items.map((it) => {
                const Icon = it.icon;
                const n = changes.filter((c) => c.p.tab === it.id).length;
                return (
                  <button
                    key={it.id}
                    onClick={() => setTab(it.id)}
                    aria-current={tab === it.id ? "page" : undefined}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm",
                      tab === it.id ? "bg-primary/10 font-medium text-primary" : "text-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{it.label}</span>
                    {n > 0 && <span className="rounded-full bg-amber-500 px-1.5 text-[11px] font-semibold text-white">{n}</span>}
                    {g.group === "Platform" && !isAdmin && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="min-w-0 space-y-5">
          {tab === "profile" && <Profile />}
          {tab === "notifications" && <Notifications isAdmin={isAdmin} />}
          {tab === "display" && <Display theme={theme} toggleTheme={toggleTheme} />}
          {(tab === "workspace" || tab === "security" || tab === "data") && (
            <PlatformTab
              tab={tab}
              ws={ws}
              setWs={setWs}
              isAdmin={isAdmin}
              values={values}
              draft={draft}
              pending={pending}
              onChange={(k, v) => setDraft((d) => ({ ...d, [k]: v }))}
            />
          )}
          {tab === "about" && <About />}
        </div>
      </div>

      {changes.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 md:left-[72px] border-t bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-6 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">
                {changes.length} platform {changes.length === 1 ? "change" : "changes"} not sent
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {changes.map((c) => `${WS_NAME[c.w]} · ${c.p.label}: ${c.from} → ${c.to}`).join(" · ")}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setDraft({})}>
              <X className="mr-1.5 h-4 w-4" /> Discard
            </Button>
            <Button size="sm" onClick={sendForApproval}>
              <Send className="mr-1.5 h-4 w-4" /> Send to Approvals
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ title, sub, right, children }: { title: string; sub?: string | undefined; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-3">
        <div>
          <h3 className="text-[15px] font-semibold">{title}</h3>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function Row({ label, help, children }: { label: string; help?: string | undefined; children: ReactNode }) {
  return (
    <div className="grid items-center gap-2 border-t px-5 py-3 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_260px]">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {help && <div className="text-xs text-muted-foreground">{help}</div>}
      </div>
      <div className="sm:justify-self-end">{children}</div>
    </div>
  );
}

const selectCls = "h-9 w-full rounded-md border bg-background px-2.5 text-sm sm:w-[240px]";
const saved = (what: string) => toast.success(`${what} saved`);

function Profile() {
  const { role, setWorkspace } = useApp();
  const me = ROLES[role];
  const [tz, setTz] = useState("Pacific (Los Angeles)");
  const [fmt, setFmt] = useState("Dec 7, 2026 · 14:30");
  const [startAt, setStartAt] = useState("Control Center · Overview");
  const [defWs, setDefWs] = useState("Healtheon");
  return (
    <>
      <Card title="Profile" sub="From your company login. Change these with your own IT team.">
        <div className="flex flex-wrap items-center gap-4 px-5 py-4">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-base font-semibold text-primary-foreground">{me.initials}</span>
          <div className="min-w-0 flex-1">
            <div className="text-base font-semibold">{me.person}</div>
            <div className="text-sm text-muted-foreground">
              {me.label} · {role === "superadmin" || role === "builder" ? "Kairos" : "Halden Health System"}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" /> Company login + MFA
            </span>
            <Link to={"/control-centre/users" as "/"} className="rounded-full border px-2.5 py-1 font-medium text-primary hover:bg-muted">
              Your access in Users & Access →
            </Link>
          </div>
        </div>
      </Card>
      <Card title="Time and language" sub="How dates and times appear to you. Workspace hours use the workspace's own time zone.">
        <Row label="Your time zone">
          <select className={selectCls} value={tz} onChange={(e) => { setTz(e.target.value); saved("Time zone"); }}>
            {["Pacific (Los Angeles)", "Mountain (Denver)", "Central (Chicago)", "Eastern (New York)", "UTC", "India (Kolkata)"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </Row>
        <Row label="Date and time format">
          <select className={selectCls} value={fmt} onChange={(e) => { setFmt(e.target.value); saved("Format"); }}>
            {["Dec 7, 2026 · 14:30", "Dec 7, 2026 · 2:30 PM", "2026-12-07 14:30"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </Row>
        <Row label="Language" help="More languages come with client demand.">
          <span className="text-sm">English (US)</span>
        </Row>
      </Card>
      <Card title="Where Aria opens">
        <Row label="Start page">
          <select className={selectCls} value={startAt} onChange={(e) => { setStartAt(e.target.value); saved("Start page"); }}>
            {["Control Center · Overview", "Control Center · Approvals", "Agent Space · Active agents"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </Row>
        <Row label="Workspace" help="You can still switch in the top bar.">
          <select
            className={selectCls}
            value={defWs}
            onChange={(e) => {
              setDefWs(e.target.value);
              setWorkspace(e.target.value === "Octel" ? "telecom" : e.target.value === "All workspaces" ? "all" : "rcm");
              saved("Workspace");
            }}
          >
            {["Healtheon", "Octel", "All workspaces"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </Row>
      </Card>
    </>
  );
}

function Notifications({ isAdmin }: { isAdmin: boolean }) {
  const [on, setOn] = useState(() => Object.fromEntries(EVENTS.map((e) => [e.id, new Set<Ch>(e.on)])) as Record<string, Set<Ch>>);
  const [quiet, setQuiet] = useState(true);
  const flip = (id: string, ch: Ch) =>
    setOn((s) => {
      const n = new Set(s[id]);
      n.has(ch) ? n.delete(ch) : n.add(ch);
      return { ...s, [id]: n };
    });
  return (
    <>
      <Card title="What reaches you" sub="Locked boxes are always on for your role.">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="px-5 py-2 text-left font-medium">Event</th>
                {CHANNELS.map((c) => <th key={c} className="w-20 px-2 py-2 text-center font-medium">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {EVENTS.filter((e) => isAdmin || e.id !== "review").map((e) => (
                <tr key={e.id} className="border-b last:border-b-0">
                  <td className="px-5 py-2.5">
                    <div className="font-medium">{e.label}</div>
                    <div className="text-xs text-muted-foreground">{e.help}</div>
                  </td>
                  {CHANNELS.map((c) => {
                    const locked = isAdmin && e.locked?.includes(c);
                    return (
                      <td key={c} className="px-2 text-center">
                        <Tip label={locked ? "Always on for Super Admin" : `${e.label} · ${c}`}>
                          <input
                            type="checkbox"
                            aria-label={`${e.label} by ${c}`}
                            checked={on[e.id]!.has(c) || !!locked}
                            disabled={!!locked}
                            onChange={() => flip(e.id, c)}
                            className="h-4 w-4 accent-[var(--primary)] disabled:opacity-60"
                          />
                        </Tip>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-xs text-muted-foreground">
          <span>Teams goes to your direct messages. Phone uses the number on your company profile.</span>
          <Button size="sm" variant="outline" onClick={() => toast.success("Test sent to every channel you have on")}>Send a test</Button>
        </div>
      </Card>
      <Card title="Quiet hours" sub="Nothing but critical incidents between these times.">
        <Row label="Quiet hours" help="22:00–07:00 in your time zone">
          <Switch checked={quiet} onCheckedChange={(v) => { setQuiet(v); saved("Quiet hours"); }} />
        </Row>
        <Row label="Critical incidents still come through" help="They always do; a person must acknowledge within 15 minutes.">
          <span className="inline-flex items-center gap-1 text-sm text-muted-foreground"><Lock className="h-3.5 w-3.5" /> Always</span>
        </Row>
      </Card>
    </>
  );
}

function Display({ theme, toggleTheme }: { theme: string; toggleTheme: () => void }) {
  const [density, setDensity] = useState("Comfortable");
  const [motion, setMotion] = useState(false);
  const [safe, setSafe] = useState(false);
  const [tags, setTags] = useState(true);
  return (
    <Card title="Display" sub="Only on this browser.">
      <Row label="Theme">
        <div className="inline-flex rounded-lg border p-0.5">
          {(["light", "dark"] as const).map((t) => (
            <button
              key={t}
              onClick={() => theme !== t && toggleTheme()}
              className={cn("inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm", theme === t ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {t === "light" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {t === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
      </Row>
      <Row label="Density" help="Compact fits more rows on tables.">
        <div className="inline-flex rounded-lg border p-0.5">
          {["Comfortable", "Compact"].map((d) => (
            <button key={d} onClick={() => setDensity(d)} className={cn("rounded-md px-3 py-1.5 text-sm", density === d ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {d}
            </button>
          ))}
        </div>
      </Row>
      <Row label="Reduce motion" help="Stops the live pulse and chart animations.">
        <Switch checked={motion} onCheckedChange={setMotion} />
      </Row>
      <Row label="Color-blind safe tiers" help="Adds patterns to Low, Medium, High and Never.">
        <Switch checked={safe} onCheckedChange={setSafe} />
      </Row>
      <Row label="Show sample data tags" help="Hide them when presenting.">
        <Switch checked={tags} onCheckedChange={setTags} />
      </Row>
    </Card>
  );
}

function PlatformTab({
  tab,
  ws,
  setWs,
  isAdmin,
  values,
  draft,
  pending,
  onChange,
}: {
  tab: "workspace" | "security" | "data";
  ws: WsKey;
  setWs: (w: WsKey) => void;
  isAdmin: boolean;
  values: Record<string, Record<WsKey, string>>;
  draft: Record<string, string>;
  pending: string[];
  onChange: (k: string, v: string) => void;
}) {
  const items = PLATFORM.filter((p) => p.tab === tab);
  const groups = [...new Set(items.map((p) => p.group))];
  const title = { workspace: "Workspace defaults", security: "Security & sign-in", data: "Data & retention" }[tab];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">
            {isAdmin ? "Each workspace has its own values. Changes go to Approvals and apply once approved." : "Read-only for your role. A Super Admin changes these through Approvals."}
          </p>
        </div>
        <div className="inline-flex rounded-lg border bg-card p-0.5">
          {(["rcm", "telecom"] as const).map((w) => (
            <button key={w} onClick={() => setWs(w)} className={cn("inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm", ws === w ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              <Building2 className="h-4 w-4" /> {WS_NAME[w]}
            </button>
          ))}
        </div>
      </div>
      {tab === "security" && (
        <Card title="Company logins" sub="Each client signs in through its own identity provider. Nobody has a password in Aria.">
          {[
            ["Kairos", "Google Workspace", "3 people"],
            ["Halden Health System", "Okta", "21 people"],
            ["Velora Mobile", "Microsoft Entra ID", "15 people"],
          ].map(([org, idp, n]) => (
            <Row key={org} label={org!} help={n}>
              <span className="inline-flex items-center gap-1.5 text-sm"><ShieldCheck className="h-4 w-4 text-emerald-600" /> {idp}</span>
            </Row>
          ))}
        </Card>
      )}
      {groups.map((g) => (
        <Card key={g} title={g}>
          {items
            .filter((p) => p.group === g)
            .map((p) => {
              const k = `${p.id}:${ws}`;
              const cur = values[p.id]![ws];
              const v = draft[k] ?? cur;
              const changed = v !== cur;
              const waiting = pending.includes(k);
              return (
                <Row key={p.id} label={p.label} help={p.help}>
                  <div className="flex items-center gap-2">
                    {waiting && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">In Approvals</span>}
                    {p.locked ? (
                      <Tip label="Set by Kairos for every client">
                        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><Lock className="h-3.5 w-3.5" /> {p.locked}</span>
                      </Tip>
                    ) : (
                      <select
                        disabled={!isAdmin}
                        className={cn(selectCls, changed && "border-amber-500 ring-2 ring-amber-500/20", !isAdmin && "opacity-70")}
                        value={v}
                        onChange={(e) => onChange(k, e.target.value)}
                        aria-label={`${p.label}, ${WS_NAME[ws]}`}
                      >
                        {p.options!.map((o) => <option key={o}>{o}</option>)}
                      </select>
                    )}
                  </div>
                </Row>
              );
            })}
        </Card>
      ))}
      {tab === "data" && (
        <p className="text-xs text-muted-foreground">
          Where each client's data lives is set at onboarding in <Link to={"/control-centre/organisation" as "/"} className="text-primary hover:underline">Organization & Workspaces</Link>; backups are on <Link to={"/control-centre/deployment" as "/"} className="text-primary hover:underline">Infrastructure</Link>.
        </p>
      )}
    </>
  );
}

function About() {
  return (
    <>
      <Card title="About Aria" sub="What this environment is running.">
        {[
          ["Environment", "Sandbox · sample data"],
          ["Aria Synapse", "Bundle 2026.12 RC"],
          ["Healtheon", "rcm-us-2026.12.1"],
          ["Octel", "telco-2026.12.0"],
          ["Interface build", "Dec 7, 2026"],
        ].map(([k, v]) => (
          <Row key={k} label={k!}>
            <span className="font-mono text-sm">{v}</span>
          </Row>
        ))}
      </Card>
      <Card title="Support and documents">
        <Row label="Kairos support" help="Response within 1 hour for critical incidents, around the clock.">
          <span className="text-sm text-primary">support@kairos.example</span>
        </Row>
        <Row label="Security and data handling summary" help="For client security reviews.">
          <Button size="sm" variant="outline" onClick={() => toast.success("Summary downloaded (sample)")}>Download PDF</Button>
        </Row>
        <Row label="What changed in this release">
          <Link to={"/control-centre/releases" as "/"} className="text-sm text-primary hover:underline">Releases →</Link>
        </Row>
      </Card>
    </>
  );
}
