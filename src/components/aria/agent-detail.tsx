import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  Database,
  FileInput,
  Link2,
  MessageCircle,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Tip } from "@/components/aria/tip";
import { Panel } from "@/components/aria/ui";
import { AUTONOMY, TEAMMATES, type Approval, type Autonomy, type Teammate } from "@/lib/aria-data";
import { AUTONOMY_EFFECT, SCORECARD_30D } from "@/lib/approval-evidence";
import { TARGETS, trends, type Health } from "@/lib/agent-health";
import type { AgentDecision, Profile, StepKind } from "@/lib/agent-detail-data";
import { SOURCES } from "@/lib/knowledge-data";
import { PATTERNS } from "@/lib/motivation-data";
import { RULES } from "@/lib/rules-data";
import { EDGES, NODES, type SwarmWs } from "@/lib/swarm-data";
import { cn } from "@/lib/utils";

const AMBER = "#d97706";
const RED = "#dc2626";

export function HealthPill({ health, reasons }: { health: Health; reasons: string[] }) {
  const tone =
    health === "Healthy"
      ? "bg-teal-soft text-teal"
      : health === "Watch"
        ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
        : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300";
  return (
    <Tip label={health} desc={reasons.length ? reasons.join(". ") : "All figures within target"}>
      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", tone)}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" /> {health}
      </span>
    </Tip>
  );
}

function Spark({ series, target, bad }: { series: number[]; target?: number; bad?: boolean }) {
  const W = 120;
  const H = 34;
  const all = target !== undefined ? [...series, target] : series;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const y = (v: number) => H - 3 - ((v - min) * (H - 6)) / (max - min || 1);
  const pts = series.map((v, i) => `${(i * W) / (series.length - 1)},${y(v)}`).join(" ");
  const c = bad ? AMBER : "var(--primary)";
  return (
    <svg viewBox={`-2 -2 ${W + 4} ${H + 4}`} className="h-9 w-[120px] overflow-visible" aria-hidden>
      {target !== undefined && <line x1="0" x2={W} y1={y(target)} y2={y(target)} stroke="var(--muted-foreground)" strokeOpacity=".5" strokeDasharray="3 3" />}
      <polyline points={pts} fill="none" stroke={c} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx={W} cy={y(series.at(-1)!)} r="2.8" fill={c} />
    </svg>
  );
}

export function AgentFigures({ agent, holds }: { agent: Teammate; holds: [string, number][] }) {
  const tr = trends(agent);
  const s = agent.sample;
  const escN = Math.round((s.decisions * s.escalated) / 100);
  const maxHold = Math.max(...holds.map((h) => h[1]), 1);
  const tile = (l: string, v: string, sub: string, viz: ReactNode, bad = false) => (
    <div className="card-shadow flex items-end justify-between gap-3 rounded-xl border bg-card p-4">
      <div>
        <div className="text-xs text-muted-foreground">{l}</div>
        <div className={cn("text-[26px] font-semibold leading-tight tabular-nums", bad && "text-amber-600")}>{v}</div>
        <div className="text-xs text-muted-foreground">{sub}</div>
      </div>
      {viz}
    </div>
  );
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="grid grid-cols-2 gap-3">
        {tile("Decisions, last 7 days", s.decisions.toLocaleString("en-US"), "By day", <Spark series={tr.decisions} />)}
        {tile("Escalated to a person", `${s.escalated}%`, `Target ${TARGETS.escalated}% or less`, <Spark series={tr.escalated} target={TARGETS.escalated} bad={s.escalated > TARGETS.escalated} />, s.escalated > TARGETS.escalated)}
        {tile("Expert agreement", `${s.agreement}%`, `Target ${TARGETS.agreement}% or more`, <Gauge v={s.agreement} t={TARGETS.agreement} />, s.agreement < TARGETS.agreement)}
        {tile("Guardrail blocks", String(s.blocks), `Usual ${TARGETS.blocks} or fewer a week`, <Dots n={s.blocks} />, s.blocks > TARGETS.blocks)}
      </div>
      <section className="card-shadow rounded-xl border bg-card p-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-[15px] font-semibold">Why it escalated</h3>
          <span className="text-xs tabular-nums text-muted-foreground">{escN.toLocaleString("en-US")} this week</span>
        </div>
        <p className="text-xs text-muted-foreground">By the Governance Sentinel check that held it</p>
        <ul className="mt-3 space-y-2.5">
          {holds.map(([l, n]) => (
            <li key={l}>
              <div className="flex justify-between text-sm">
                <span>{l}</span>
                <span className="tabular-nums text-muted-foreground">{n}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: `${(n / maxHold) * 100}%`, background: AMBER, opacity: 0.75 }} />
              </div>
            </li>
          ))}
          {holds.length === 0 && <li className="text-sm text-muted-foreground">No escalations this week.</li>}
        </ul>
      </section>
    </div>
  );
}
function Gauge({ v, t }: { v: number; t: number }) {
  const lo = 85;
  const pct = (x: number) => Math.max(0, Math.min(100, ((x - lo) / (100 - lo)) * 100));
  return (
    <div className="relative mb-2 h-2 w-[120px] rounded-full bg-muted">
      <div className="h-full rounded-full" style={{ width: `${pct(v)}%`, background: v >= t ? "var(--primary)" : AMBER }} />
      <span className="absolute -top-1 h-4 w-0.5 bg-foreground/60" style={{ left: `${pct(t)}%` }} />
    </div>
  );
}
function Dots({ n }: { n: number }) {
  return (
    <div className="mb-2 flex gap-1">
      {Array.from({ length: Math.max(n, TARGETS.blocks + 1) }, (_, i) => (
        <span key={i} className="h-3 w-3 rounded-full border" style={i < n ? { background: RED, borderColor: RED } : undefined} />
      ))}
    </div>
  );
}

const STEP: Record<StepKind, { icon: LucideIcon; label: string }> = {
  input: { icon: FileInput, label: "Input" },
  source: { icon: Database, label: "Source" },
  rule: { icon: Scale, label: "Rule" },
  check: { icon: ShieldCheck, label: "Sentinel" },
  person: { icon: UserRound, label: "Person" },
  outcome: { icon: Check, label: "Outcome" },
  ledger: { icon: Link2, label: "Audit" },
};

export function DecisionTrace({ agent, decisions }: { agent: Teammate; decisions: AgentDecision[] }) {
  const [filter, setFilter] = useState<"all" | AgentDecision["outcome"]>("all");
  const [q, setQ] = useState("");
  const list = decisions.filter((d) => {
    if (filter !== "all" && d.outcome !== filter) return false;
    if (!q) return true;
    const hay = `${d.id} ${d.subject} ${d.at} ${d.steps.map((st) => `${st.title} ${st.detail} ${st.ref ?? ""}`).join(" ")}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });
  const [sel, setSel] = useState(decisions[0]?.id);
  const d = list.find((x) => x.id === sel) ?? list[0];
  return (
    <Panel
      title="Decisions and why"
      action={
        <div className="flex rounded-lg border bg-muted/50 p-0.5 text-[13px]">
          {(["all", "Handled", "Escalated", "Blocked"] as const).map((k) => (
            <button key={k} onClick={() => setFilter(k)} className={cn("rounded-md px-2.5 py-0.5", filter === k ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>
              {k === "all" ? "All" : k}
            </button>
          ))}
        </div>
      }
      contentClassName="p-0"
    >
      {decisions.length === 0 ? (
        <p className="p-5 text-sm text-muted-foreground">
          Decision traces are written out for Eva in this demo.{" "}
          <Link to="/agents/$agentId" params={{ agentId: "eva" }} className="text-primary hover:underline">
            See Eva's decisions
          </Link>
          .
        </p>
      ) : (
        <div>
          <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2.5">
            <label className="flex w-full max-w-md items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by visit, payer, service, rule or decision ID"
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
              />
            </label>
            <span className="text-xs text-muted-foreground">
              {list.length} of {decisions.length} sample decisions · {agent.sample.decisions.toLocaleString("en-US")} in the last 7 days
            </span>
          </div>
          <ul className="grid max-h-[232px] divide-x overflow-y-auto border-b sm:grid-cols-2 xl:grid-cols-4 [&>li]:border-b">
            {list.map((x) => (
              <li key={x.id}>
                <button onClick={() => setSel(x.id)} className={cn("relative block h-full w-full px-4 py-2.5 text-left hover:bg-muted/40", d?.id === x.id && "bg-muted/60")}>
                  {d?.id === x.id && <span className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />}
                  <span className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-muted-foreground">{x.id}</span>
                    <OutcomePill o={x.outcome} />
                  </span>
                  <span className="mt-0.5 block text-sm leading-snug">{x.subject}</span>
                  <span className="text-xs text-muted-foreground">{x.at}</span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="p-4 text-sm text-muted-foreground">None in the sample.</li>}
          </ul>
          {d && (
            <div className="min-w-0 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-semibold">{d.subject}</h4>
                <span className="text-xs text-muted-foreground">
                  {agent.name}'s confidence {d.confidence.toFixed(2)}
                </span>
              </div>
              <ol className="mt-4 flex items-stretch overflow-x-auto pb-1">
                {d.steps.map((st, i) => {
                  const m = STEP[st.kind];
                  const I = m.icon;
                  const color = st.tone === "held" ? AMBER : st.tone === "blocked" ? RED : st.kind === "rule" || st.kind === "check" || st.kind === "outcome" ? "var(--primary)" : "var(--muted-foreground)";
                  return (
                    <li key={i} className="flex min-w-[124px] flex-1 items-stretch">
                      <div className="min-w-0 flex-1 rounded-lg border bg-card p-2.5" style={{ borderTop: `3px solid ${color}` }}>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color }}>
                          <I className="h-3.5 w-3.5" /> {m.label}
                        </div>
                        <div className="mt-1 text-sm font-medium leading-snug">{st.title}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{st.detail}</div>
                        {st.ref && <RefChip refId={st.ref} kind={st.kind} />}
                      </div>
                      {i < d.steps.length - 1 && <ArrowRight className="mx-0.5 h-4 w-4 shrink-0 self-center text-muted-foreground" />}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
function OutcomePill({ o }: { o: AgentDecision["outcome"] }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", o === "Handled" ? "bg-teal-soft text-teal" : o === "Escalated" ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" : "bg-red-100 text-red-700")}>{o}</span>
  );
}
function RefChip({ refId, kind }: { refId: string; kind: StepKind }) {
  const engine = kind === "rule" ? "cognitive-core" : kind === "source" ? "knowledge-fabric" : "governance-sentinel";
  return (
    <Link to="/agents/core/$engine" params={{ engine }} className="mt-1.5 inline-block max-w-full break-all rounded bg-muted px-1.5 font-mono text-[11px] text-primary hover:underline">
      {refId}
    </Link>
  );
}

export function AutonomyLadder({
  agent,
  current,
  pending,
  history,
}: {
  agent: Teammate;
  current: Autonomy;
  pending: Approval | undefined;
  history: Profile["autonomy"];
}) {
  const level = AUTONOMY.indexOf(current);
  const target = pending?.diff.find((d) => d.t === "+")?.s.replace("autonomy: ", "");
  const score = SCORECARD_30D[agent.id];
  return (
    <Panel title="Autonomy">
      <ol className="grid grid-cols-4 gap-1.5">
        {AUTONOMY.map((a, i) => {
          const isTarget = pending && a === target;
          return (
            <li key={a} className={cn("rounded-lg border p-2 text-center text-xs", i <= level ? "border-primary/40 bg-accent" : isTarget ? "border-dashed border-amber-500 bg-amber-50 dark:bg-amber-950/30" : "bg-muted/40 text-muted-foreground")}>
              <div className={cn("mx-auto mb-1 h-1.5 w-8 rounded-full", i <= level ? "bg-primary" : isTarget ? "bg-amber-400" : "bg-muted")} />
              <span className={cn(i === level && "font-semibold text-foreground")}>{a}</span>
              {i === level && <span className="block text-[10px] text-primary">Now</span>}
              {isTarget && <span className="block text-[10px] text-amber-700">Requested</span>}
            </li>
          );
        })}
      </ol>
      {pending && (
        <div className="mt-4 rounded-lg border border-amber-300/60 bg-amber-50/60 p-3 dark:bg-amber-950/20">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="font-medium">Raise to {target} waiting for {pending.assignee}</span>
            <Link to="/control-centre/approvals" search={{ reviewId: pending.id }} className="text-primary hover:underline">
              {pending.id} in Approvals
            </Link>
          </div>
          {score && (
            <ul className="mt-2 space-y-1">
              {score.map((sc) => (
                <li key={sc.label} className="flex items-center gap-2 text-xs">
                  <Check className={cn("h-3.5 w-3.5", sc.ok ? "text-teal" : "text-amber-600")} />
                  <span className="flex-1">{sc.label}</span>
                  <span className="tabular-nums">{sc.value}</span>
                  <span className="text-muted-foreground">target {sc.target}</span>
                </li>
              ))}
            </ul>
          )}
          {AUTONOMY_EFFECT[agent.id] && <p className="mt-2 text-xs text-muted-foreground">{AUTONOMY_EFFECT[agent.id]}</p>}
        </div>
      )}
      <h4 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">History</h4>
      <ol className="space-y-2 border-l pl-4">
        {history.map((h) => (
          <li key={h.date + h.change} className="relative text-sm">
            <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-muted-foreground/50" />
            {h.change}
            <span className="block text-xs text-muted-foreground">
              {h.date} · {h.by}
              {h.ref && <> · <span className="font-mono">{h.ref}</span></>}
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function WhereItSits({ agentId }: { agentId: string }) {
  const ws: SwarmWs | undefined = NODES.rcm.some((n) => n.id === agentId) ? "rcm" : NODES.telecom.some((n) => n.id === agentId) ? "telecom" : undefined;
  if (!ws) return null;
  const nodes = NODES[ws];
  const me = nodes.find((n) => n.id === agentId)!;
  const ins = EDGES[ws].filter((e) => e.to === agentId);
  const outs = EDGES[ws].filter((e) => e.from === agentId);
  const name = (id: string) => nodes.find((n) => n.id === id);
  const t = TEAMMATES.find((x) => x.id === agentId)!;
  const row = (e: (typeof ins)[number], other: string, side: "in" | "out") => {
    const n = name(other);
    const human = n?.kind === "human";
    return (
      <li key={e.id} className={cn("flex items-center gap-2", side === "in" && "text-right")}>
        {side === "out" && <span className={cn("h-0.5 w-6 shrink-0", human ? "bg-amber-400" : "bg-primary/60")} />}
        {side === "out" && <span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">{e.notLive ? "–" : e.v.toLocaleString("en-US")}</span>}
        <span className={cn("min-w-0 flex-1 rounded-lg border px-3 py-1.5", human && "border-amber-400/60 bg-amber-50/60 dark:bg-amber-950/20", e.notLive && "border-dashed opacity-60")}>
          <span className="block truncate text-sm font-medium">{n?.label ?? other}</span>
          <span className="block truncate text-xs text-muted-foreground">{e.label}</span>
        </span>
        {side === "in" && <span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">{e.notLive ? "–" : e.v.toLocaleString("en-US")}</span>}
        {side === "in" && <span className={cn("h-0.5 w-6 shrink-0", human ? "bg-amber-400" : "bg-primary/60")} />}
      </li>
    );
  };
  return (
    <Panel
      title="Where it sits in the swarm"
      action={
        <Link to="/agents/core/$engine" params={{ engine: "swarm-orchestrator" }} className="text-sm text-primary hover:underline">
          Open Swarm Orchestrator
        </Link>
      }
    >
      <div className="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_200px_minmax(0,1fr)]">
        <div>
          <div className="mb-2 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Comes in · 7 days</div>
          <ul className="space-y-2">{ins.map((e) => row(e, e.from, "in"))}</ul>
        </div>
        <div className="rounded-xl border-2 border-primary/40 bg-accent/40 p-4 text-center">
          <AgentAvatar t={t} size={44} className="mx-auto" />
          <div className="mt-1.5 font-semibold">{t.name}</div>
          {me.notLive ? (
            <div className="text-xs text-muted-foreground">{me.notLive}</div>
          ) : (
            <div className="mt-1 text-xs text-muted-foreground">
              {me.queue ?? 0} waiting now
              <br />
              {me.concurrency}
            </div>
          )}
        </div>
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Goes out · 7 days</div>
          <ul className="space-y-2">{outs.map((e) => row(e, e.to, "out"))}</ul>
        </div>
      </div>
    </Panel>
  );
}

export function FollowsAndKnows({ agentId, persona }: { agentId: string; persona: string | undefined }) {
  const rules = RULES.filter((r) => r.agents.includes(agentId));
  const sources = SOURCES.filter((s) => s.agents.includes(agentId));
  const patterns = PATTERNS.filter((p) => p.agents.includes(agentId));
  const block = (title: string, icon: LucideIcon, engine: string, items: ReactNode[], empty: string) => {
    const I = icon;
    return (
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <I className="h-3.5 w-3.5" /> {title}
          </span>
          <Link to="/agents/core/$engine" params={{ engine }} className="text-xs text-primary hover:underline">
            Open
          </Link>
        </div>
        {items.length ? <ul className="space-y-1">{items}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>}
      </div>
    );
  };
  return (
    <Panel title="What it follows and knows">
      <div className="grid gap-5 md:grid-cols-2">
        {block("Rules · Cognitive Core", Scale, "cognitive-core", rules.map((r) => (
          <li key={r.id} className="flex items-baseline gap-2 text-sm leading-snug">
            <span className="whitespace-nowrap font-mono text-xs text-primary">{r.id}</span> <span>{r.name}</span>
          </li>
        )), "No rules bind this agent.")}
        {block("Sources · Knowledge Fabric", BookOpen, "knowledge-fabric", sources.map((s) => (
          <li key={s.name} className="flex items-center gap-2 text-sm">
            <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", s.health === "Healthy" ? "bg-teal" : "bg-amber-500")} />
            <span className="truncate">{s.name}</span>
            <span className="ml-auto shrink-0 text-xs text-muted-foreground">{s.health}</span>
          </li>
        )), "No sources.")}
        {block("Learned patterns · Motivation Engine", Sparkles, "motivation-engine", patterns.map((p) => (
          <li key={p.id} className="flex items-baseline gap-2 text-sm">
            <span className="whitespace-nowrap font-mono text-xs text-primary">{p.id}</span> <span>{p.name}</span>
            <span className="ml-auto shrink-0 text-xs text-muted-foreground">{p.status}</span>
          </li>
        )), "None yet.")}
        {block("Speaks to customers as", MessageCircle, "anthropomorphic-interface", persona ? [<li key="p" className="text-sm">{persona}</li>] : [], "Not customer-facing.")}
      </div>
    </Panel>
  );
}

export function VersionPanel({ profile, agent }: { profile: Profile; agent: Teammate }) {
  return (
    <Panel title="Version and configuration">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Version</dt>
          <dd className="font-mono">v{agent.version}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Stage</dt>
          <dd>{agent.stage}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Bundle</dt>
          <dd className="font-mono text-xs">{profile.bundle}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Model</dt>
          <dd className="text-xs">{profile.model}</dd>
        </div>
      </dl>
      <h4 className="mb-2 mt-4 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Bot className="h-3.5 w-3.5" /> Changes
      </h4>
      <ol className="space-y-2">
        {profile.versions.map((v, i) => (
          <li key={v.v + v.date} className="flex gap-3 text-sm">
            <span className={cn("w-14 shrink-0 font-mono text-xs", i === 0 ? "text-primary" : "text-muted-foreground")}>v{v.v.replace(/^v/, "")}</span>
            <span className="min-w-0 flex-1">
              {v.what}
              <span className="block text-xs text-muted-foreground">{v.date}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 border-t pt-2.5 text-xs text-muted-foreground">
        Read-only. New versions ship through{" "}
        <Link to="/control-centre/releases" className="text-primary hover:underline">
          Releases
        </Link>
        .
      </p>
    </Panel>
  );
}
