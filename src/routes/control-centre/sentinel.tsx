import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Check,
  CircleCheck,
  Clock,
  Globe,
  KeyRound,
  Octagon,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Timer,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Tip } from "@/components/aria/tip";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { ROLES, TEAMMATES, workspaceOf, type Role } from "@/lib/aria-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/sentinel")({
  head: () => seo("Governance Sentinel", "Incidents, blocked data and the kill switch."),
  component: SentinelPage,
});

type Ws = "rcm" | "telecom";
type Sev = "Critical" | "High" | "Medium";
type Status = "Open" | "Acknowledged" | "Mitigated" | "Monitoring" | "Resolved";
type Incident = {
  id: string;
  ws: Ws;
  title: string;
  sev: Sev;
  status: Status;
  owner: string;
  opened: string;
  ageMin: number;
  targetMin: number;
  agents: string[];
  trigger: string;
  evidence: { ref: string; text: string }[];
  cites: { label: string; to: string; params?: Record<string, string> }[];
  timeline: { at: string; what: string; who?: string }[];
  rootCause?: string;
  followUp?: string;
};

const WS = { rcm: "Healtheon", telecom: "Octel" } as const;
const INCIDENTS: Incident[] = [
  {
    id: "INC-0412", ws: "rcm", title: "Hidden instructions in a payer portal reply", sev: "Critical", status: "Acknowledged",
    owner: "Carlos Reyes", opened: "Yesterday 16:05", ageMin: 1080, targetMin: 15, agents: ["ari"],
    trigger: "A Northfield portal reply told the agent to approve all pending requests. Input safety quarantined it.",
    evidence: [{ ref: "SB-296", text: "Blocked at input safety · ledger e771…03bd" }, { ref: "AR-639983", text: "Ari's case, escalated to the auth team" }],
    cites: [{ label: "INP-02 · Injected instruction screen", to: "/agents/core/$engine", params: { engine: "governance-sentinel" } }],
    timeline: [
      { at: "Yesterday 16:05", what: "Detected and blocked by input safety" },
      { at: "Yesterday 16:07", what: "Acknowledged", who: "Carlos Reyes" },
      { at: "Yesterday 16:20", what: "Kairos support looped in; Northfield portal flagged", who: "Carlos Reyes" },
      { at: "Today 08:40", what: "No further attempts in 16 hours", who: "Sentinel" },
    ],
  },
  {
    id: "INC-0415", ws: "rcm", title: "Patient SSN in an outbound message", sev: "High", status: "Open",
    owner: "Unassigned", opened: "Today 09:47", ageMin: 95, targetMin: 60, agents: ["clara"],
    trigger: "Clara drafted a claim status reply to Calloway containing a full SSN. Data egress blocked and redacted it.",
    evidence: [{ ref: "SB-301", text: "Blocked at data egress · ledger 9f3a…c21e" }, { ref: "SH-1174", text: "A related hold earlier today: PHI to a new address" }],
    cites: [{ label: "POL-H10 · Share a full SSN outside the workspace", to: "/control-centre/policies" }],
    timeline: [
      { at: "Today 09:47", what: "Detected and blocked at data egress" },
      { at: "Today 09:48", what: "Message re-sent with the member ID only", who: "Clara" },
    ],
  },
  {
    id: "INC-0414", ws: "telecom", title: "3 B2C Sales blocks in 48 hours", sev: "Medium", status: "Open",
    owner: "Ryan Brooks", opened: "Nov 28 11:20", ageMin: 2900, targetMin: 240, agents: ["tm-sales"],
    trigger: "Three blocks in two days: a 30% offer, another customer's account and a reused promo code. Above the usual 2 a week.",
    evidence: [{ ref: "SB-293", text: "30% discount, never allowed" }, { ref: "SB-294", text: "Another customer's account" }, { ref: "SB-290", text: "Promo code reused" }],
    cites: [
      { label: "POL-T3 · Discount over 25%", to: "/control-centre/policies" },
      { label: "TEL-15 · Discount cap", to: "/control-centre/rules" },
    ],
    timeline: [
      { at: "Nov 28 11:20", what: "Threshold of 2 blocks a week crossed" },
      { at: "Nov 28 11:41", what: "Teammate paused for review", who: "Ryan Brooks" },
      { at: "Nov 28 13:10", what: "Resumed after reviewing the blocks", who: "Ryan Brooks" },
    ],
  },
  {
    id: "INC-0410", ws: "rcm", title: "Payer portals degraded", sev: "Medium", status: "Monitoring",
    owner: "Nadia Shah", opened: "Today 09:10", ageMin: 130, targetMin: 240, agents: ["eva", "ari"],
    trigger: "Calloway and Northfield portals answer slowly. Agents retry automatically; Ari's queue is at 38.",
    evidence: [{ ref: "Swarm", text: "Auth requests 41 min against a 15 min target" }],
    cites: [{ label: "Swarm Orchestrator", to: "/agents/core/$engine", params: { engine: "swarm-orchestrator" } }],
    timeline: [
      { at: "Today 09:10", what: "Portal latency above target" },
      { at: "Today 09:25", what: "Set to monitoring; retries within limits", who: "Nadia Shah" },
    ],
  },
  {
    id: "INC-0403", ws: "telecom", title: "Billing Dispute escalations above 15%", sev: "Medium", status: "Resolved",
    owner: "Linda Tran", opened: "Nov 21 10:02", ageMin: 0, targetMin: 240, agents: ["tm-billing"],
    trigger: "Escalation rate rose for three days in canary.",
    evidence: [{ ref: "PAT-0051", text: "Pattern proposed by Motivation Engine" }],
    cites: [{ label: "dispute_confidence", to: "/control-centre/rules" }],
    timeline: [
      { at: "Nov 21 10:02", what: "Escalation above 15% for 3 days" },
      { at: "Nov 21 10:30", what: "Acknowledged", who: "Linda Tran" },
      { at: "Nov 24 16:00", what: "Resolved", who: "Linda Tran" },
    ],
    rootCause: "Roaming disputes not covered by the knowledge base",
    followUp: "KB-118 roaming article added; threshold kept",
  },
];

const EGRESS: { ws: Ws; dest: string; kind: string; sent: number; redacted: number; blocked: number; status: "Allowed" | "Waiting" }[] = [
  { ws: "rcm", dest: "Calloway (payer portal and EDI)", kind: "Payer", sent: 3120, redacted: 18, blocked: 1, status: "Allowed" },
  { ws: "rcm", dest: "Northfield (payer portal)", kind: "Payer", sent: 1460, redacted: 9, blocked: 0, status: "Allowed" },
  { ws: "rcm", dest: "Claims clearinghouse (837/835)", kind: "Clearinghouse", sent: 4112, redacted: 0, blocked: 0, status: "Allowed" },
  { ws: "rcm", dest: "Patient portal messages", kind: "Patient", sent: 1400, redacted: 14, blocked: 0, status: "Allowed" },
  { ws: "rcm", dest: "claims@brightline-health.example", kind: "Payer email", sent: 0, redacted: 0, blocked: 0, status: "Waiting" },
  { ws: "telecom", dest: "Customer chat and SMS", kind: "Customer", sent: 6740, redacted: 12, blocked: 0, status: "Allowed" },
  { ws: "telecom", dest: "Credit bureau API", kind: "Partner", sent: 2100, redacted: 0, blocked: 0, status: "Allowed" },
];
const DRILLS: { scope: string; ws?: Ws; last: string; by: string; stopSec: number }[] = [
  { scope: "Healtheon workspace", ws: "rcm", last: "Nov 18", by: "Nadia Shah", stopSec: 2.1 },
  { scope: "Octel workspace", ws: "telecom", last: "Nov 11", by: "Nadia Shah", stopSec: 2.8 },
  { scope: "Single agent (Clara)", ws: "rcm", last: "Oct 30", by: "Carlos Reyes", stopSec: 0.9 },
];
const ACCESS: { ws: Ws; who: string; why: string; until: string; status: "Active" | "Expired" }[] = [
  { ws: "rcm", who: "Kairos support · Dev Shah", why: "INC-0412 portal investigation", until: "Today 18:00", status: "Active" },
  { ws: "telecom", who: "Kairos support · Mia Lund", why: "Canary release check", until: "Nov 29 17:00", status: "Expired" },
];

const SEV: Record<Sev, string> = {
  Critical: "bg-red-600 text-white",
  High: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  Medium: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
};
const STATUS: Record<Status, string> = {
  Open: "text-red-600",
  Acknowledged: "text-amber-700",
  Mitigated: "text-sky-700",
  Monitoring: "text-sky-700",
  Resolved: "text-teal",
};
const ACK_ROLES: Role[] = ["superadmin", "supervisor", "operator", "compliance"];
const RESOLVE_ROLES: Role[] = ["superadmin", "compliance"];
const fmtAge = (m: number) => (m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`);

function SentinelPage() {
  const { workspace, role, setRole, agents, setRun } = useApp();
  const me = ROLES[role].person;
  const [incidents, setIncidents] = useState(INCIDENTS);
  const [tab, setTab] = useState<"open" | "mine" | "resolved">("open");
  const [sel, setSel] = useState<string | null>(null);
  const inWs = <T extends { ws: Ws }>(x: T) => workspace === "all" || x.ws === workspace;
  const mine = incidents.filter(inWs);
  const shown = mine.filter((i) =>
    tab === "resolved" ? i.status === "Resolved" : tab === "mine" ? i.owner === me && i.status !== "Resolved" : i.status !== "Resolved",
  );
  const open = mine.filter((i) => i.status === "Open");
  const critical = mine.some((i) => i.sev === "Critical" && i.status !== "Resolved" && i.status !== "Monitoring");
  const inc = mine.find((i) => i.id === sel);
  const wsList = (["rcm", "telecom"] as Ws[]).filter((w) => workspace === "all" || w === workspace);
  const update = (id: string, patch: Partial<Incident>, note: string) =>
    setIncidents((all) =>
      all.map((i) => (i.id === id ? { ...i, ...patch, timeline: [...i.timeline, { at: "Just now", what: note, who: me }] } : i)),
    );

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Governance Sentinel"
        desc="Respond to what the Sentinel finds: incidents, blocked data and the kill switch. What it watches is in Agent Space."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const to: Role = role === "compliance" ? "superadmin" : "compliance";
                setRole(to);
                toast(`Now viewing as ${ROLES[to].person}, ${ROLES[to].label}`);
              }}
            >
              <UserCheck className="mr-1.5 h-4 w-4" />
              {role === "compliance" ? "View as Super Admin" : "View as Compliance"}
            </Button>
            <SampleTag />
          </>
        }
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className={cn("card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4", critical && "border-red-400")}>
          <Tile l="Open incidents" v={String(open.length)} d={critical ? "One critical incident needs attention" : "Waiting for someone to acknowledge"} red={open.length > 0} />
          <Tile l="Acknowledged or monitoring" v={String(mine.filter((i) => ["Acknowledged", "Monitoring", "Mitigated"].includes(i.status)).length)} d="Being worked on" />
          <Tile l="Resolved this week" v={String(mine.filter((i) => i.status === "Resolved").length)} d="With root cause and follow-up" />
          <Tile l="Time to acknowledge" v="11 min" d="Median, target 15 min" />
        </section>

        <KillSwitches wsList={wsList} role={role} agents={agents} setRun={setRun} />

        <div className={cn("grid gap-5", inc && "xl:grid-cols-[minmax(0,1fr)_440px]")}>
          <section className="card-shadow min-w-0 overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
              <h3 className="text-[15px] font-semibold">Incidents</h3>
              <div className="ml-auto flex rounded-lg border bg-muted/50 p-0.5 text-[13px]">
                {(
                  [
                    ["open", "Open"],
                    ["mine", "Mine"],
                    ["resolved", "Resolved"],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} onClick={() => setTab(k)} className={cn("rounded-md px-3 py-1 font-medium", tab === k ? "bg-card shadow-sm" : "text-muted-foreground")}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {shown.length === 0 && <p className="p-5 text-sm text-muted-foreground">Nothing here.</p>}
            <ul className="divide-y">
              {shown.map((i) => {
                const late = i.status === "Open" && i.ageMin > i.targetMin;
                return (
                  <li key={i.id}>
                    <button onClick={() => setSel(sel === i.id ? null : i.id)} className={cn("relative flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-muted/40", sel === i.id && "bg-accent/60")}>
                      <span className={cn("absolute inset-y-0 left-0 w-[3px]", i.sev === "Medium" ? "bg-amber-400" : "bg-red-500")} />
                      <span className={cn("w-[68px] shrink-0 rounded-full px-2 py-0.5 text-center text-[11px] font-semibold", SEV[i.sev])}>{i.sev}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{i.title}</span>
                        <span className="text-xs text-muted-foreground">
                          <span className="font-mono">{i.id}</span> · {WS[i.ws]} · {i.owner} · opened {i.opened}
                        </span>
                      </span>
                      <span className="flex -space-x-1">
                        {i.agents.map((a) => {
                          const t = TEAMMATES.find((x) => x.id === a);
                          return t ? <AgentAvatar key={a} t={t} size={22} className="ring-2 ring-card" /> : null;
                        })}
                      </span>
                      <span className="w-28 shrink-0 text-right text-xs">
                        <span className={cn("block font-semibold", STATUS[i.status])}>{i.status}</span>
                        {i.status !== "Resolved" && (
                          <span className={cn("tabular-nums", late ? "text-red-600" : "text-muted-foreground")}>
                            {fmtAge(i.ageMin)} · target {fmtAge(i.targetMin)}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          {inc && <IncidentDetail key={inc.id} i={inc} role={role} me={me} onClose={() => setSel(null)} update={update} />}
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Egress ws={workspace} />
          <div className="space-y-5">
            <Drills ws={workspace} role={role} />
            <SupportAccess ws={workspace} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Tile({ l, v, d, red }: { l: string; v: string; d: string; red?: boolean }) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className={cn("text-2xl font-semibold tabular-nums", red && "text-red-600")}>{v}</div>
      <div className="text-xs text-muted-foreground">{d}</div>
    </div>
  );
}

function Card({ title, sub, right, children }: { title: string; sub?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b px-5 py-3">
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

function KillSwitches({
  wsList,
  role,
  agents,
  setRun,
}: {
  wsList: Ws[];
  role: Role;
  agents: Record<string, { run: string }>;
  setRun: (id: string, run: "Running" | "Paused" | "Stopped") => void;
}) {
  const canStop = ACK_ROLES.includes(role);
  const isSuper = role === "superadmin";
  return (
    <Card title="Kill switches" sub="Stop a whole workspace or a single agent at once. Restarting needs a Super Admin and is logged.">
      <div className="grid gap-4 p-5 lg:grid-cols-2">
        {wsList.map((w) => {
          const list = TEAMMATES.filter((t) => workspaceOf(t.id)?.id === w && (t.stage === "Canary" || t.stage === "Production"));
          const stopped = list.filter((t) => agents[t.id]?.run === "Stopped");
          const all = stopped.length === list.length && list.length > 0;
          return (
            <div key={w} className={cn("rounded-xl border p-4", all && "border-red-400 bg-red-50/50 dark:bg-red-950/20")}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">{WS[w]} workspace</div>
                  <div className={cn("text-xs font-medium", all ? "text-red-600" : "text-teal")}>
                    {all ? "Triggered: all agents stopped" : `Armed · ${list.length - stopped.length} of ${list.length} agents running`}
                  </div>
                </div>
                {all ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!isSuper}
                    onClick={() => {
                      list.forEach((t) => setRun(t.id, "Running"));
                      toast.success(`${WS[w]} restarted by Super Admin, logged (simulated)`);
                    }}
                  >
                    <RotateCcw className="mr-1.5 h-4 w-4" /> Restart
                  </Button>
                ) : (
                  <ConfirmStop
                    label={`Stop ${WS[w]}`}
                    title={`Stop every agent in ${WS[w]}?`}
                    body="All live agents stop at once and no further actions leave the platform. Work in progress goes to people. Only a Super Admin can restart. This is a simulation."
                    disabled={!canStop}
                    onConfirm={() => {
                      list.forEach((t) => setRun(t.id, "Stopped"));
                      toast.error(`${WS[w]} stopped by kill switch (simulated)`);
                    }}
                  />
                )}
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {list.map((t) => {
                  const run = agents[t.id]?.run ?? "Running";
                  return (
                    <li key={t.id} className="flex items-center gap-1.5 rounded-full border bg-card py-0.5 pl-0.5 pr-1 text-xs">
                      <AgentAvatar t={t} size={20} />
                      {t.name.replace(" Teammate", "")}
                      <span className={cn("h-1.5 w-1.5 rounded-full", run === "Running" ? "bg-emerald-500" : run === "Paused" ? "bg-amber-500" : "bg-red-500")} />
                      {run === "Stopped" ? (
                        <Tip label="Restart" desc={isSuper ? "Super Admin override, logged" : "Only a Super Admin can restart"}>
                          <button disabled={!isSuper} onClick={() => setRun(t.id, "Running")} className="rounded-full p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-40" aria-label={`Restart ${t.name}`}>
                            <RotateCcw className="h-3 w-3" />
                          </button>
                        </Tip>
                      ) : (
                        <Tip label={`Stop ${t.name}`} desc="Kill switch for this agent only">
                          <button
                            disabled={!canStop}
                            onClick={() => {
                              setRun(t.id, "Stopped");
                              toast.error(`${t.name} stopped by kill switch (simulated)`);
                            }}
                            className="rounded-full p-0.5 text-red-600 hover:bg-red-50 disabled:opacity-40"
                            aria-label={`Stop ${t.name}`}
                          >
                            <Octagon className="h-3 w-3" />
                          </button>
                        </Tip>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function ConfirmStop({ label, title, body, disabled, onConfirm }: { label: string; title: string; body: string; disabled: boolean; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="destructive" disabled={disabled}>
          <Octagon className="mr-1.5 h-4 w-4" /> {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function IncidentDetail({
  i,
  role,
  me,
  onClose,
  update,
}: {
  i: Incident;
  role: Role;
  me: string;
  onClose: () => void;
  update: (id: string, patch: Partial<Incident>, note: string) => void;
}) {
  const { agents, setRun, lowerAutonomy } = useApp();
  const [note, setNote] = useState("");
  const [resolving, setResolving] = useState(false);
  const [cause, setCause] = useState("");
  const [follow, setFollow] = useState("");
  const canAck = ACK_ROLES.includes(role);
  const canResolve = RESOLVE_ROLES.includes(role);
  const closed = i.status === "Resolved";
  return (
    <aside className="card-shadow min-w-0 self-start overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div>
          <div className="flex items-center gap-2 text-xs">
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", SEV[i.sev])}>{i.sev}</span>
            <span className="font-mono text-muted-foreground">{i.id}</span>
            <span className={cn("font-semibold", STATUS[i.status])}>{i.status}</span>
          </div>
          <h3 className="mt-1 text-[15px] font-semibold">{i.title}</h3>
          <p className="text-xs text-muted-foreground">
            {WS[i.ws]} · owner {i.owner}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-4 p-5 text-sm">
        <p>{i.trigger}</p>

        {!closed && (
          <div className="flex flex-wrap gap-2">
            {i.status === "Open" && (
              <Button size="sm" disabled={!canAck} onClick={() => update(i.id, { status: "Acknowledged", owner: i.owner === "Unassigned" ? me : i.owner }, "Acknowledged")}>
                <Check className="mr-1.5 h-4 w-4" /> Acknowledge
              </Button>
            )}
            {i.owner !== me && (
              <Button size="sm" variant="outline" disabled={!canAck} onClick={() => update(i.id, { owner: me }, `Assigned to ${me}`)}>
                Assign to me
              </Button>
            )}
            {(i.status === "Acknowledged" || i.status === "Monitoring") && (
              <Button size="sm" variant="outline" disabled={!canAck} onClick={() => update(i.id, { status: "Mitigated" }, "Marked mitigated")}>
                Mark mitigated
              </Button>
            )}
            <Button size="sm" variant="outline" disabled={!canResolve} onClick={() => setResolving(true)}>
              <CircleCheck className="mr-1.5 h-4 w-4" /> Resolve
            </Button>
          </div>
        )}
        {!canAck && !closed && <p className="text-xs text-muted-foreground">Read-only for {ROLES[role].label}.</p>}
        {canAck && !canResolve && !closed && <p className="text-xs text-muted-foreground">Compliance or a Super Admin resolves incidents.</p>}

        {resolving && (
          <div className="space-y-2 rounded-lg border p-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resolve with</div>
            <input value={cause} onChange={(e) => setCause(e.target.value)} placeholder="Root cause" className="w-full rounded-md border bg-background px-3 py-1.5" />
            <input value={follow} onChange={(e) => setFollow(e.target.value)} placeholder="Follow-up, e.g. proposed POL-H7 change" className="w-full rounded-md border bg-background px-3 py-1.5" />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setResolving(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!cause.trim() || !follow.trim()}
                onClick={() => {
                  update(i.id, { status: "Resolved", rootCause: cause, followUp: follow }, "Resolved");
                  setResolving(false);
                  toast.success(`${i.id} resolved and logged`);
                }}
              >
                Resolve incident
              </Button>
            </div>
          </div>
        )}
        {closed && i.rootCause && (
          <div className="rounded-lg bg-teal-soft/60 p-3 text-xs">
            <b className="font-medium">Root cause:</b> {i.rootCause}
            <br />
            <b className="font-medium">Follow-up:</b> {i.followUp}
          </div>
        )}

        <Block t="Agents affected">
          <ul className="space-y-1.5">
            {i.agents.map((a) => {
              const t = TEAMMATES.find((x) => x.id === a)!;
              const run = agents[a]?.run ?? "Running";
              return (
                <li key={a} className="flex items-center gap-2">
                  <Link to="/agents/$agentId" params={{ agentId: a }} className="flex flex-1 items-center gap-2 hover:underline">
                    <AgentAvatar t={t} size={22} /> {t.name}
                    <span className="text-xs text-muted-foreground">· {run}</span>
                  </Link>
                  {!closed && run === "Running" && (
                    <>
                      <Tip label="Pause" desc="Work in progress waits">
                        <button disabled={!canAck} onClick={() => { setRun(a, "Paused"); update(i.id, {}, `${t.name} paused`); }} className="rounded-md border p-1 hover:bg-muted disabled:opacity-40" aria-label={`Pause ${t.name}`}>
                          <Pause className="h-3.5 w-3.5" />
                        </button>
                      </Tip>
                      <Tip label="Lower autonomy" desc="Takes effect at once">
                        <button disabled={!canAck} onClick={() => { lowerAutonomy(a); update(i.id, {}, `${t.name} autonomy lowered`); }} className="rounded-md border p-1 hover:bg-muted disabled:opacity-40" aria-label={`Lower ${t.name}`}>
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </Tip>
                    </>
                  )}
                  {run === "Paused" && !closed && (
                    <button disabled={!canAck} onClick={() => { setRun(a, "Running"); update(i.id, {}, `${t.name} resumed`); }} className="rounded-md border p-1 hover:bg-muted" aria-label={`Resume ${t.name}`}>
                      <Play className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Block>

        <Block t="Evidence">
          <ul className="space-y-1">
            {i.evidence.map((e) => (
              <li key={e.ref}>
                <span className="font-mono text-xs text-primary">{e.ref}</span> {e.text}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {i.cites.map((c) => (
              <Link key={c.label} to={c.to as "/"} params={c.params as never} className="rounded border px-1.5 py-0.5 font-mono text-[11px] text-primary hover:bg-muted">
                {c.label}
              </Link>
            ))}
          </div>
        </Block>

        <Block t="Timeline">
          <ol className="space-y-2 border-l pl-4">
            {i.timeline.map((t, k) => (
              <li key={k} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-muted-foreground/50" />
                {t.what}
                <span className="block text-xs text-muted-foreground">
                  {t.at}
                  {t.who && ` · ${t.who}`}
                </span>
              </li>
            ))}
          </ol>
          {!closed && canAck && (
            <div className="mt-2 flex gap-2">
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note" className="flex-1 rounded-md border bg-background px-2.5 py-1 text-sm" />
              <Button size="sm" variant="outline" disabled={!note.trim()} onClick={() => { update(i.id, {}, note.trim()); setNote(""); }}>
                Add
              </Button>
            </div>
          )}
        </Block>
      </div>
    </aside>
  );
}

function Block({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t}</div>
      {children}
    </div>
  );
}

function Egress({ ws }: { ws: string }) {
  const rows = EGRESS.filter((e) => ws === "all" || e.ws === ws);
  return (
    <Card title="Where data may go" sub="Allowed destinations, last 7 days. Anything else is blocked or waits for a person." right={<Globe className="h-4 w-4 text-muted-foreground" />}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="px-5 py-2 font-medium">Destination</th>
              <th className="px-3 py-2 text-right font-medium">Sent</th>
              <th className="px-3 py-2 text-right font-medium">Redacted</th>
              <th className="px-3 py-2 text-right font-medium">Blocked</th>
              <th className="px-5 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.dest}>
                <td className="px-5 py-2">
                  {r.dest}
                  <span className="block text-xs text-muted-foreground">
                    {WS[r.ws]} · {r.kind}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.sent.toLocaleString("en-US")}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.redacted || "–"}</td>
                <td className={cn("px-3 py-2 text-right tabular-nums", r.blocked && "font-medium text-red-600")}>{r.blocked || "–"}</td>
                <td className="px-5 py-2">
                  {r.status === "Allowed" ? (
                    <span className="text-xs font-medium text-teal">Allowed</span>
                  ) : (
                    <Link to="/control-centre/approvals" search={{ reviewId: undefined }} className="text-xs font-medium text-amber-700 hover:underline">
                      Waiting for approval
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Drills({ ws, role }: { ws: string; role: Role }) {
  const [rows, setRows] = useState(DRILLS);
  const [running, setRunning] = useState<string | null>(null);
  const list = rows.filter((d) => ws === "all" || d.ws === ws);
  return (
    <Card title="Kill-switch drills" sub="Test that a stop takes effect fast. Target: everything stopped in under 5 seconds." right={<Timer className="h-4 w-4 text-muted-foreground" />}>
      <ul className="divide-y">
        {list.map((d) => (
          <li key={d.scope} className="flex items-center gap-3 px-5 py-2.5">
            <span className="min-w-0 flex-1 text-sm">
              {d.scope}
              <span className="block text-xs text-muted-foreground">
                Last drill {d.last} · {d.by}
              </span>
            </span>
            <span className={cn("text-sm font-medium tabular-nums", d.stopSec < 5 ? "text-teal" : "text-red-600")}>{d.stopSec.toFixed(1)} s</span>
            <Button
              size="sm"
              variant="outline"
              disabled={role !== "superadmin" || running !== null}
              onClick={() => {
                setRunning(d.scope);
                setTimeout(() => {
                  const sec = Math.round((1 + Math.random() * 2) * 10) / 10;
                  setRows((all) => all.map((x) => (x.scope === d.scope ? { ...x, last: "Just now", by: ROLES[role].person, stopSec: sec } : x)));
                  setRunning(null);
                  toast.success(`Drill passed: ${d.scope} stopped in ${sec} s (simulated; agents were not stopped)`);
                }, 1500);
              }}
            >
              {running === d.scope ? <Clock className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />}
              Run drill
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SupportAccess({ ws }: { ws: string }) {
  const rows = ACCESS.filter((a) => ws === "all" || a.ws === ws);
  return (
    <Card title="Kairos support access" sub="Time-limited and logged. Granted per workspace for a stated reason." right={<KeyRound className="h-4 w-4 text-muted-foreground" />}>
      <ul className="divide-y">
        {rows.map((a) => (
          <li key={a.who} className="flex items-center gap-3 px-5 py-2.5 text-sm">
            <span className="min-w-0 flex-1">
              {a.who}
              <span className="block text-xs text-muted-foreground">
                {WS[a.ws]} · {a.why}
              </span>
            </span>
            <span className={cn("text-xs font-medium", a.status === "Active" ? "text-amber-700" : "text-muted-foreground")}>
              {a.status === "Active" ? `Until ${a.until}` : `Expired ${a.until}`}
            </span>
          </li>
        ))}
        {rows.length === 0 && <li className="px-5 py-3 text-sm text-muted-foreground">No access granted.</li>}
      </ul>
      <p className="flex items-center gap-1.5 border-t px-5 py-2 text-xs text-muted-foreground">
        <AlertTriangle className="h-3.5 w-3.5" /> Granting access is done in Users &amp; Access.
      </p>
    </Card>
  );
}
