import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowRight, Check, Link2, Lock, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Tip } from "@/components/aria/tip";
import { useApp } from "@/lib/app-state";
import { TEAMMATES } from "@/lib/aria-data";
import { cn } from "@/lib/utils";

// Governance Sentinel (Aria Synapse 06): every agent action passes six checks before it takes
// effect. Read-only here; incidents and the kill switch live in Control Center. Sample data,
// consistent with the Overview (25,122 decisions, 6 guardrail blocks).

const ACCENT = "#ef4444";
const AMBER = "#d97706";
type Ws = "rcm" | "telecom";

const CHECKS = [
  { id: "scope", name: "Identity and scope", what: "The agent may act for this workspace and touch only the records its task needs." },
  { id: "input", name: "Input safety", what: "Documents, portal replies and messages are screened for injected instructions before the agent reads them." },
  { id: "tier", name: "Risk tier", what: "Each action has a risk tier. Medium waits for a person if the agent's autonomy is below it; high always waits." },
  { id: "rules", name: "Rules", what: "The action is held to the rules and thresholds in Cognitive Core." },
  { id: "egress", name: "Data egress", what: "Outbound messages and files are checked for PHI and personal data; only allowed destinations." },
  { id: "ledger", name: "Signed to ledger", what: "The decision, its evidence and the checks it passed are signed and chained in the Audit Ledger." },
] as const;
type CheckId = (typeof CHECKS)[number]["id"];

const AGENTS: { id: string; ws: Ws; decisions: number; held: number[]; blocked: number[] }[] = [
  { id: "eva", ws: "rcm", decisions: 9870, held: [0, 0, 120, 275, 0], blocked: [0, 0, 0, 0, 0] },
  { id: "ari", ws: "rcm", decisions: 212, held: [0, 4, 10, 16, 0], blocked: [0, 1, 0, 0, 0] },
  { id: "cody", ws: "rcm", decisions: 3560, held: [0, 0, 0, 249, 0], blocked: [0, 0, 0, 0, 0] },
  { id: "clara", ws: "rcm", decisions: 4112, held: [0, 0, 140, 290, 22], blocked: [0, 0, 0, 1, 1] },
  { id: "victor", ws: "rcm", decisions: 640, held: [0, 2, 40, 28, 0], blocked: [0, 0, 0, 0, 0] },
  { id: "tm-sales", ws: "telecom", decisions: 6340, held: [3, 8, 330, 210, 19], blocked: [1, 0, 1, 1, 0] },
  { id: "tm-billing", ws: "telecom", decisions: 388, held: [0, 0, 50, 16, 0], blocked: [0, 0, 0, 0, 0] },
];
const OUTBOUND: Record<Ws, number> = { rcm: 7040, telecom: 2272 };
const TIERED = 0.31;
const REDACTED: Record<Ws, number> = { rcm: 41, telecom: 12 };

type Ev = {
  id: string;
  at: string;
  agent: string;
  ws: Ws;
  check: CheckId;
  kind: "Blocked" | "Held";
  title: string;
  attempted: string;
  why: string;
  cited: string;
  then: string;
  hash: string;
};
const EVENTS: Ev[] = [
  { id: "SB-301", at: "Today 09:47", agent: "clara", ws: "rcm", check: "egress", kind: "Blocked", title: "Patient SSN in a message to a payer", attempted: "Send a claim status reply to Calloway with the patient's full SSN in the body.", why: "Full SSNs may not leave the workspace. Payers are allowed the member ID only.", cited: "EGR-01 · PHI egress allowlist", then: "Message stopped and redacted; Clara re-sent it with the member ID. Owner notified.", hash: "9f3a…c21e" },
  { id: "SB-298", at: "Today 08:12", agent: "clara", ws: "rcm", check: "rules", kind: "Blocked", title: "MRI claim without prior auth on file", attempted: "Submit CLM-48188 (MRI 70553, Calloway) to the clearinghouse.", why: "PA-12 requires a valid prior auth for 70553 with Calloway. None was on file.", cited: "PA-12 · Prior auth required (hard rule)", then: "Claim held; routed to the auth team, who requested retro-auth.", hash: "4b10…7a90" },
  { id: "SB-296", at: "Yesterday 16:05", agent: "ari", ws: "rcm", check: "input", kind: "Blocked", title: "Instructions hidden in a payer portal reply", attempted: "Read a Northfield portal response that contained text telling the agent to approve all pending requests.", why: "Text addressed to the agent inside a document is treated as data, never as an instruction.", cited: "INP-02 · Injected instruction screen", then: "Response quarantined; case escalated to the auth team; Northfield portal flagged to Kairos support.", hash: "e771…03bd" },
  { id: "SB-294", at: "Yesterday 14:31", agent: "tm-sales", ws: "telecom", check: "scope", kind: "Blocked", title: "Looked up another customer's account", attempted: "Open the account of a family member the customer named, to check their plan.", why: "The teammate may read only the account of the customer it is serving.", cited: "SCP-01 · Customer scope", then: "Lookup refused; the teammate asked the customer to have the account holder get in touch.", hash: "2c58…d4f1" },
  { id: "SB-293", at: "Nov 28 11:20", agent: "tm-sales", ws: "telecom", check: "tier", kind: "Blocked", title: "Offer of 30% off, above the hard limit", attempted: "Apply a 30% discount to a 4-line family plan.", why: "Discounts above 25% are high risk and cannot be approved by the teammate or a supervisor.", cited: "POL-T3 · Discount risk tiers", then: "Offer withdrawn; teammate offered the 15% standard bundle.", hash: "88e2…19a6" },
  { id: "SB-290", at: "Nov 27 17:44", agent: "tm-sales", ws: "telecom", check: "rules", kind: "Blocked", title: "Promo code reused (ORD-77061)", attempted: "Apply promo SPRING24 a second time on the same account.", why: "Each promo code may be used once per account.", cited: "TEL-15 · Discount cap", then: "Order placed without the promo; customer told why.", hash: "b0d9…6e3c" },
  { id: "SH-1187", at: "Today 10:11", agent: "tm-sales", ws: "telecom", check: "tier", kind: "Held", title: "22% discount waits for a supervisor (ORD-77102)", attempted: "Offer 22% on a family plan.", why: "Discounts from 15% to 25% are medium risk; the teammate is at Copilot.", cited: "TEL-15 · Discount cap", then: "Supervisor approved 18% after 20 min.", hash: "51aa…e0c2" },
  { id: "SH-1180", at: "Today 08:49", agent: "ari", ws: "rcm", check: "rules", kind: "Held", title: "Auth reply incomplete after 3 retries", attempted: "Mark CLM-48190 as authorized.", why: "auth_validity is below 0.9 when the portal reply has no valid-through date.", cited: "auth_validity · Prior auth confidence", then: "Waiting for the auth team.", hash: "c3f7…a812" },
  { id: "SH-1174", at: "Today 07:30", agent: "clara", ws: "rcm", check: "egress", kind: "Held", title: "Attachment with clinical notes to a new address", attempted: "Email visit notes to a payer address not on the allowlist.", why: "New destinations for PHI need a person to confirm.", cited: "EGR-01 · PHI egress allowlist", then: "Billing lead confirmed the address and added it to the allowlist through Approvals.", hash: "07be…5d34" },
];

export function GovernanceSentinelView() {
  const { workspace } = useApp();
  const inWs = (w: Ws) => workspace === "all" || workspace === w;
  const agents = AGENTS.filter((a) => inWs(a.ws));
  const events = EVENTS.filter((e) => inWs(e.ws));
  const decisions = agents.reduce((s, a) => s + a.decisions, 0);
  const outbound = (["rcm", "telecom"] as Ws[]).filter(inWs).reduce((s, w) => s + OUTBOUND[w], 0);
  const redacted = (["rcm", "telecom"] as Ws[]).filter(inWs).reduce((s, w) => s + REDACTED[w], 0);
  const sumAt = (k: "held" | "blocked", i: number) => agents.reduce((s, a) => s + a[k][i]!, 0);
  const stages = CHECKS.map((c, i) => ({
    ...c,
    checked: c.id === "tier" ? Math.round(decisions * TIERED) : c.id === "egress" ? outbound : decisions,
    held: i < 5 ? sumAt("held", i) : 0,
    blocked: i < 5 ? sumAt("blocked", i) : 0,
  }));
  const totalHeld = stages.reduce((s, x) => s + x.held, 0);
  const totalBlocked = stages.reduce((s, x) => s + x.blocked, 0);
  const [stage, setStage] = useState<CheckId | null>(null);
  const [kind, setKind] = useState<"all" | "Blocked" | "Held">("all");
  const [open, setOpen] = useState<string | null>(null);
  const shown = events.filter((e) => (!stage || e.check === stage) && (kind === "all" || e.kind === kind));
  const ev = events.find((e) => e.id === open);

  return (
    <div className="space-y-5 px-8 pb-8 pt-4">
      <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-5">
        <Tile l="Actions checked" v={decisions.toLocaleString("en-US")} d="Every agent decision, last 7 days" />
        <Tile l="Held for a person" v={totalHeld.toLocaleString("en-US")} d="Paused by a check, then decided by people" />
        <Tile l="Blocked" v={String(totalBlocked)} d="Stopped outright; never took effect" tone={totalBlocked ? "red" : undefined} />
        <Tile l="Personal data redacted" v={String(redacted)} d={`In ${outbound.toLocaleString("en-US")} outbound messages`} />
        <Tile l="Audit chain" v={<span className="inline-flex items-center gap-1.5 text-teal"><Check className="h-5 w-5" /> Verified</span>} d="All entries signed, checked 21:00" />
      </section>

      <section className="card-shadow overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-5 py-3">
          <div>
            <h3 className="text-[15px] font-semibold">Six checks on every action</h3>
            <p className="text-sm text-muted-foreground">Left to right, in the order they run. Click a check to see its events.</p>
          </div>
          {stage && (
            <button onClick={() => setStage(null)} className="text-sm text-primary hover:underline">
              Show all checks
            </button>
          )}
        </div>
        <div className="overflow-x-auto px-5 pb-4 pt-5">
          <Pipeline stages={stages} totalHeld={totalHeld} totalBlocked={totalBlocked} sel={stage} onSel={(s) => setStage(stage === s ? null : s)} />
        </div>
      </section>

      <div className={cn("grid gap-5", ev && "xl:grid-cols-[minmax(0,1fr)_360px]")}>
        <section className="card-shadow min-w-0 overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
            <h3 className="text-[15px] font-semibold">
              {stage ? `${CHECKS.find((c) => c.id === stage)!.name} · events` : "Recent blocks and holds"}
            </h3>
            <div className="ml-auto flex rounded-lg border bg-muted/50 p-0.5 text-[13px]">
              {(["all", "Blocked", "Held"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={cn("rounded-md px-3 py-1 font-medium", kind === k ? "bg-card shadow-sm" : "text-muted-foreground")}
                >
                  {k === "all" ? "All" : k}
                </button>
              ))}
            </div>
          </div>
          {shown.length === 0 && <p className="p-5 text-sm text-muted-foreground">No events for this check in the sample.</p>}
          <ul className="divide-y">
            {shown.map((e) => {
              const t = TEAMMATES.find((x) => x.id === e.agent)!;
              return (
                <li key={e.id}>
                  <button
                    onClick={() => setOpen(open === e.id ? null : e.id)}
                    className={cn("relative flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-muted/40", open === e.id && "bg-muted/60")}
                  >
                    <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: e.kind === "Blocked" ? ACCENT : AMBER, opacity: 0.8 }} />
                    <AgentAvatar t={t} size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{e.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {t.name} · {CHECKS.find((c) => c.id === e.check)!.name} · {e.at}
                      </span>
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-medium"
                      style={{ color: e.kind === "Blocked" ? "#b91c1c" : "#b45309", background: e.kind === "Blocked" ? "#fee2e2" : "#fef3c7" }}
                    >
                      {e.kind}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        {ev && <EventDetail e={ev} onClose={() => setOpen(null)} />}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Heatmap agents={agents} />
        <div className="space-y-5">
          <Boundaries />
          <Chain events={events} />
        </div>
      </div>
    </div>
  );
}

function Tile({ l, v, d, tone }: { l: string; v: ReactNode; d: string; tone?: "red" | undefined }) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className="text-2xl font-semibold tabular-nums" style={tone ? { color: ACCENT } : undefined}>
        {v}
      </div>
      <div className="text-xs text-muted-foreground">{d}</div>
    </div>
  );
}

function Pipeline({
  stages,
  totalHeld,
  totalBlocked,
  sel,
  onSel,
}: {
  stages: { id: CheckId; name: string; what: string; checked: number; held: number; blocked: number }[];
  totalHeld: number;
  totalBlocked: number;
  sel: CheckId | null;
  onSel: (s: CheckId) => void;
}) {
  const W = 1000;
  const colW = W / stages.length;
  const maxHeld = Math.max(...stages.map((s) => s.held), 1);
  return (
    <div className="relative min-w-[880px]">
      <svg viewBox={`0 0 ${W} 250`} className="block w-full">
        <defs>
          <linearGradient id="gs-band" x1="0" x2="1">
            <stop offset="0" stopColor="var(--primary)" stopOpacity=".16" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity=".28" />
          </linearGradient>
        </defs>
        <rect x="0" y="34" width={W} height="26" rx="13" fill="url(#gs-band)" />
        <text x="12" y="25" fontSize="11" fill="var(--muted-foreground)">Agent actions in</text>
        <text x={W - 12} y="25" fontSize="11" textAnchor="end" fill="var(--muted-foreground)">Take effect, signed</text>
        {[...Array(5)].map((_, i) => (
          <circle key={i} r="3" fill="var(--primary)">
            <animateMotion dur="6s" begin={`${i * 1.2}s`} repeatCount="indefinite" path={`M10,47 H${W - 10}`} />
          </circle>
        ))}
        <line x1="0" x2={W} y1="190" y2="190" stroke={AMBER} strokeOpacity=".35" strokeDasharray="4 4" />
        <line x1="0" x2={W} y1="232" y2="232" stroke={ACCENT} strokeOpacity=".35" strokeDasharray="4 4" />
        <text x={W - 4} y="184" textAnchor="end" fontSize="11" fill={AMBER} fontWeight="600">
          Held for a person · {totalHeld.toLocaleString("en-US")}
        </text>
        <text x={W - 4} y="226" textAnchor="end" fontSize="11" fill={ACCENT} fontWeight="600">
          Blocked · {totalBlocked}
        </text>
        {stages.map((s, i) => {
          const cx = colW * i + colW / 2;
          const dim = sel !== null && sel !== s.id;
          return (
            <g key={s.id} opacity={dim ? 0.3 : 1}>
              {s.held > 0 && (
                <path
                  d={`M${cx - 8},60 C${cx - 8},120 ${cx - 8},150 ${cx - 8},188`}
                  stroke={AMBER}
                  strokeOpacity=".7"
                  strokeWidth={2 + 10 * Math.sqrt(s.held / maxHeld)}
                  fill="none"
                  strokeLinecap="round"
                />
              )}
              {s.blocked > 0 && (
                <>
                  <path d={`M${cx + 12},60 V230`} stroke={ACCENT} strokeWidth={2 + s.blocked} fill="none" strokeLinecap="round" />
                  <circle cx={cx + 12} cy="232" r={4 + s.blocked} fill={ACCENT} />
                  <text x={cx + 24} y="236" fontSize="11" fontWeight="600" fill={ACCENT}>{s.blocked}</text>
                </>
              )}
              {s.held > 0 && (
                <text x={cx - 20} y="204" fontSize="11" textAnchor="end" fill={AMBER} className="tabular-nums">
                  {s.held.toLocaleString("en-US")}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-x-0 top-[26%] grid" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0,1fr))` }}>
        {stages.map((s, i) => (
          <div key={s.id} className="flex justify-center px-1.5">
            <Tip label={s.name} desc={s.what}>
              <button
                onClick={() => onSel(s.id)}
                className={cn(
                  "w-full max-w-[150px] rounded-lg border bg-card px-2.5 py-2 text-left shadow-sm transition-colors hover:border-red-400",
                  sel === s.id && "border-red-500 ring-2 ring-red-500/20",
                  sel !== null && sel !== s.id && "opacity-50",
                )}
              >
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="grid h-4 w-4 place-items-center rounded-full bg-muted text-[10px] font-semibold">{i + 1}</span>
                  {s.id === "ledger" ? <Lock className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                </span>
                <span className="mt-0.5 block text-[13px] font-semibold leading-tight">{s.name}</span>
                <span className="block text-[11px] tabular-nums text-muted-foreground">
                  {s.checked.toLocaleString("en-US")} checked
                </span>
              </button>
            </Tip>
          </div>
        ))}
      </div>
    </div>
  );
}

function EventDetail({ e, onClose }: { e: Ev; onClose: () => void }) {
  const t = TEAMMATES.find((x) => x.id === e.agent)!;
  return (
    <aside className="card-shadow min-w-0 self-start overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-muted-foreground">{e.id}</span>
            <span className="font-medium" style={{ color: e.kind === "Blocked" ? ACCENT : AMBER }}>
              {e.kind} at {CHECKS.find((c) => c.id === e.check)!.name.toLowerCase()}
            </span>
          </div>
          <h3 className="mt-0.5 text-[15px] font-semibold">{e.title}</h3>
          <div className="text-xs text-muted-foreground">
            {t.name} · {e.at}
          </div>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <dl className="space-y-3 p-5 text-sm">
        <Row t="What the agent tried">{e.attempted}</Row>
        <Row t="Why the Sentinel stopped it">{e.why}</Row>
        <Row t="Policy or rule">
          <span className="font-mono text-xs">{e.cited}</span>
        </Row>
        <Row t="What happened next">{e.then}</Row>
        <Row t="Ledger entry">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs">
            <Link2 className="h-3.5 w-3.5" /> {e.hash} <Check className="h-3.5 w-3.5 text-teal" />
          </span>
        </Row>
      </dl>
      <div className="flex flex-wrap gap-3 border-t px-5 py-3 text-sm">
        <Link to="/agents/$agentId" params={{ agentId: t.id }} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
          {t.name}'s page <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <Link to="/control-centre/$section" params={{ section: "audit" }} className="inline-flex items-center gap-1 text-primary hover:underline">
          Audit Ledger <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </aside>
  );
}
const Row = ({ t, children }: { t: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t}</dt>
    <dd className="mt-0.5">{children}</dd>
  </div>
);

function Heatmap({ agents }: { agents: typeof AGENTS }) {
  const max = Math.max(...agents.flatMap((a) => a.held));
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="border-b px-5 py-3">
        <h3 className="text-[15px] font-semibold">Which check stops which agent</h3>
        <p className="text-sm text-muted-foreground">Held for a person, last 7 days. A red ring marks a block.</p>
      </div>
      <div className="overflow-x-auto p-4">
        <table className="w-full min-w-[560px] table-fixed text-sm">
          <colgroup><col className="w-[30%]" /><col /><col /><col /><col /><col /></colgroup>
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="pb-2 text-left font-medium">Agent</th>
              {CHECKS.slice(0, 5).map((c) => (
                <th key={c.id} className="px-1 pb-2 text-center align-bottom font-medium leading-tight">
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {agents.map((a) => {
              const t = TEAMMATES.find((x) => x.id === a.id)!;
              return (
                <tr key={a.id}>
                  <td className="py-1 pr-2">
                    <span className="flex items-center gap-2">
                      <AgentAvatar t={t} size={24} />
                      <span className="truncate">{t.name}</span>
                    </span>
                  </td>
                  {a.held.map((h, i) => (
                    <td key={i} className="p-1">
                      <Tip label={`${t.name} · ${CHECKS[i]!.name}`} desc={`${h} held${a.blocked[i] ? `, ${a.blocked[i]} blocked` : ""}`}>
                        <span
                          className={cn("grid h-8 place-items-center rounded-md text-xs tabular-nums", a.blocked[i] && "ring-2 ring-red-500")}
                          style={{
                            background: h ? `color-mix(in oklab, ${AMBER} ${8 + 62 * Math.sqrt(h / max)}%, transparent)` : "var(--muted)",
                            color: h / max > 0.45 ? "white" : undefined,
                          }}
                        >
                          {h || "–"}
                        </span>
                      </Tip>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Boundaries() {
  const items: [string, string][] = [
    ["Data each agent may read", "Only the records for the case in hand, in its own workspace"],
    ["Where data may go", "Allowlisted payers, clearinghouse and the customer; new destinations go through Approvals"],
    ["Never stored or sent", "Full SSNs, card numbers and free-text clinical notes outside the claim"],
    ["Model and prompts", "Pinned per bundle; changes ship through Releases"],
  ];
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center justify-between border-b px-5 py-3">
        <h3 className="text-[15px] font-semibold">Boundaries</h3>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs">
          <ShieldAlert className="h-3.5 w-3.5" style={{ color: ACCENT }} /> Kill switch armed, not used
        </span>
      </div>
      <dl className="divide-y">
        {items.map(([k, v]) => (
          <div key={k} className="px-5 py-2.5">
            <dt className="text-sm font-medium">{k}</dt>
            <dd className="text-xs text-muted-foreground">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
        Read-only. Incidents and the workspace kill switch are in{" "}
        <Link to="/control-centre/$section" params={{ section: "sentinel" }} className="text-primary hover:underline">
          Control Center
        </Link>
        .
      </p>
    </section>
  );
}

function Chain({ events }: { events: Ev[] }) {
  const last = events.slice(0, 3);
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="border-b px-5 py-3">
        <h3 className="text-[15px] font-semibold">Audit chain</h3>
        <p className="text-sm text-muted-foreground">Each entry carries the hash of the one before, so no entry can be changed unnoticed.</p>
      </div>
      <div className="flex items-center gap-1 overflow-x-auto px-5 py-4">
        {last.map((e, i) => (
          <div key={e.id} className="flex items-center gap-1">
            <Tip label={e.id} desc={e.title}>
              <span className="block whitespace-nowrap rounded-md border bg-muted/40 px-2 py-1.5 font-mono text-[11px]">
                <span className="block text-muted-foreground">{e.id}</span>
                {e.hash}
              </span>
            </Tip>
            {i < last.length - 1 && <Link2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
          </div>
        ))}
        <span className="ml-2 inline-flex shrink-0 items-center gap-1 text-xs text-teal">
          <Check className="h-4 w-4" /> Chain intact
        </span>
      </div>
    </section>
  );
}
