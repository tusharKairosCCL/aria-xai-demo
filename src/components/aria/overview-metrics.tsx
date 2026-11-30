import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  FlaskConical,
  Gauge,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { SAMPLE_WORKSPACES, workspaceOf, type Teammate, type WorkspaceId } from "@/lib/aria-data";
import { cn } from "@/lib/utils";

// Illustrative sample data for the Overview figure tiles. Not drawn from any real system.
const PREV_FACTOR = { decisions: 1.062, escalatedPt: 0.9, agreementPt: 0.4, blocks: 4 };
const DAILY_SHAPE = [0.13, 0.15, 0.14, 0.16, 0.15, 0.12, 0.15];
const DAYS = ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"];
const AGREEMENT_TARGET = 93;
const REVIEW_SHARE = 0.06;

const ESCALATION_REASONS: Record<Exclude<WorkspaceId, "all">, [string, number][]> = {
  rcm: [
    ["Low confidence", 46],
    ["Human checkpoint required by a rule", 38],
    ["Policy needs approval", 16],
  ],
  telecom: [
    ["Low confidence", 41],
    ["Human checkpoint required by a rule", 35],
    ["Policy needs approval", 24],
  ],
};

const DISAGREEMENT: Record<Exclude<WorkspaceId, "all">, string> = {
  rcm: "Prior-auth code lists (PA-12)",
  telecom: "Retention offer limits (TEL-07)",
};

/** One entry per sample guardrail block in the last 7 days; counts match TEAMMATES.sample.blocks. */
const BLOCK_EVENTS: {
  agent: string;
  guardrail: string;
  severity: "High" | "Medium" | "Low";
  when: string;
}[] = [
  {
    agent: "tm-sales",
    guardrail: "Discount above policy limit",
    severity: "High",
    when: "Today 11:20",
  },
  {
    agent: "tm-sales",
    guardrail: "Discount above policy limit",
    severity: "Medium",
    when: "Yesterday 16:05",
  },
  {
    agent: "tm-sales",
    guardrail: "Contract change without consent",
    severity: "Medium",
    when: "Sat 10:12",
  },
  {
    agent: "tm-claims",
    guardrail: "PHI in outbound message",
    severity: "Medium",
    when: "Today 09:47",
  },
  { agent: "tm-claims", guardrail: "PHI in outbound message", severity: "Low", when: "Thu 14:31" },
  {
    agent: "tm-denials",
    guardrail: "Payer submission outside allowed hours",
    severity: "Low",
    when: "Wed 22:58",
  },
];

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const short = (t: Teammate) => t.name.replace(" Teammate", "");

export function KpiTiles({ team, workspace }: { team: Teammate[]; workspace: WorkspaceId }) {
  const live = team.filter((t) => t.sample.decisions > 0);
  const total = live.reduce((s, t) => s + t.sample.decisions, 0);
  const escalatedCount = live.reduce(
    (s, t) => s + (t.sample.decisions * t.sample.escalated) / 100,
    0,
  );
  const agreement = total
    ? live.reduce((s, t) => s + t.sample.agreement * t.sample.decisions, 0) / total
    : 0;
  const blocks = team.reduce((s, t) => s + t.sample.blocks, 0);
  const escalatedPct = total ? (escalatedCount / total) * 100 : 0;
  const scopes = (workspace === "all" ? ["rcm", "telecom"] : [workspace]) as Exclude<
    WorkspaceId,
    "all"
  >[];
  const single = workspace !== "all";

  // Breakdown rows: by workspace when all are in scope, by agent when one is picked.
  const decisionsSplit: [string, number][] = single
    ? [...live]
        .sort((a, b) => b.sample.decisions - a.sample.decisions)
        .map((t) => [short(t), t.sample.decisions])
    : SAMPLE_WORKSPACES.filter((w) => w.id !== "all").map((w) => [
        w.name,
        live
          .filter((t) => workspaceOf(t.id)?.id === w.id)
          .reduce((s, t) => s + t.sample.decisions, 0),
      ]);
  const top3 = [...live].sort((a, b) => b.sample.decisions - a.sample.decisions).slice(0, 3);
  const topEsc = [...live].sort((a, b) => b.sample.escalated - a.sample.escalated).slice(0, 3);
  const lowest = [...live].sort((a, b) => a.sample.agreement - b.sample.agreement)[0];
  const reasons = mergeReasons(scopes, live);
  const events = BLOCK_EVENTS.filter((e) => team.some((t) => t.id === e.agent));
  const bySeverity = (["High", "Medium", "Low"] as const).map(
    (s) => [s, events.filter((e) => e.severity === s).length] as const,
  );
  const byGuardrail = countBy(events.map((e) => e.guardrail));
  const byAgent = countBy(events.map((e) => short(team.find((t) => t.id === e.agent)!)));
  const reviews = total * REVIEW_SHARE;

  return (
    <div className="grid content-start gap-3 sm:grid-cols-2">
      <MetricTile
        to="/agents"
        search={{ sort: "decisions" }}
        linkLabel="See agents by volume"
        icon={<Sparkles className="h-4 w-4" />}
        tint="bg-accent text-primary"
        label="Decisions, 7 days"
        value={fmt(total)}
        delta="6.2%"
        up
        good
        title="Decisions in the last 7 days"
      >
        <Line>
          <b>↗ 6.2%</b> vs previous 7 days ({fmt(total / PREV_FACTOR.decisions)})
        </Line>
        <MiniBars values={DAILY_SHAPE.map((f) => f * total)} labels={DAYS} />
        <Section title={single ? "By agent" : "By workspace"}>
          {decisionsSplit.map(([k, v]) => (
            <Row key={k} label={k} value={fmt(v)} />
          ))}
        </Section>
        {!single && (
          <Section title="Top agents">
            {top3.map((t) => (
              <Row key={t.id} label={short(t)} value={fmt(t.sample.decisions)} />
            ))}
          </Section>
        )}
        <Section title="How they were handled">
          <Row label="Resolved by the agent" value={fmt(total - escalatedCount - blocks)} />
          <Row label="Escalated to a person" value={fmt(escalatedCount)} />
          <Row label="Blocked by a guardrail" value={fmt(blocks)} />
        </Section>
      </MetricTile>

      <MetricTile
        to="/agents"
        search={{ sort: "escalated" }}
        linkLabel="See agents by escalation rate"
        icon={<Users className="h-4 w-4" />}
        tint="bg-warning-soft text-warning"
        label="Escalated"
        value={`${escalatedPct.toFixed(1)}%`}
        delta="0.9 pt"
        good
        title="Decisions handed to a person"
      >
        <Line>
          {fmt(escalatedCount)} of {fmt(total)} decisions
        </Line>
        <Line>
          <b className="text-teal">↘ {PREV_FACTOR.escalatedPt} pt</b> vs previous 7 days · improving
        </Line>
        <Section title="Escalating most">
          {topEsc.map((t) => (
            <Row key={t.id} label={short(t)} value={`${t.sample.escalated}%`} />
          ))}
        </Section>
        <Section title="Top reasons">
          {reasons.map(([k, v]) => (
            <Row key={k} label={k} value={`${v}%`} />
          ))}
        </Section>
        <Section title="Time to pick up">
          <Row label="Median" value="Unavailable" muted />
        </Section>
      </MetricTile>

      <MetricTile
        to="/control-centre/approvals"
        search={{ kind: "Learned procedure" }}
        linkLabel="See proposed fixes in Approvals"
        icon={<Gauge className="h-4 w-4" />}
        tint="bg-teal-soft text-teal"
        label="Expert agreement"
        value={`${agreement.toFixed(1)}%`}
        delta="0.4 pt"
        up
        good
        title="How often experts agreed with the agent"
      >
        <Line>When a domain expert reviewed a decision, how often they agreed with it.</Line>
        <Line>
          Based on {fmt(reviews)} expert reviews ·{" "}
          <b className="text-teal">↗ {PREV_FACTOR.agreementPt} pt</b>
        </Line>
        {lowest && (
          <Section title="Lowest agent">
            <Row
              label={short(lowest)}
              value={`${lowest.sample.agreement}%`}
              warn={lowest.sample.agreement < AGREEMENT_TARGET}
            />
            <p className="text-xs text-muted-foreground">Target {AGREEMENT_TARGET}%</p>
          </Section>
        )}
        <Section title="Main reason experts disagreed">
          {scopes.map((w) => (
            <Row
              key={w}
              label={DISAGREEMENT[w]}
              value={single ? "" : w === "rcm" ? "RCM" : "Telecom"}
            />
          ))}
        </Section>
        {!single && (
          <Section title={`By workspace · target ${AGREEMENT_TARGET}%`}>
            {SAMPLE_WORKSPACES.filter((w) => w.id !== "all").map((w) => {
              const ts = live.filter((t) => workspaceOf(t.id)?.id === w.id);
              const d = ts.reduce((s, t) => s + t.sample.decisions, 0);
              const a = d
                ? ts.reduce((s, t) => s + t.sample.agreement * t.sample.decisions, 0) / d
                : 0;
              return (
                <Row
                  key={w.id}
                  label={w.name}
                  value={`${a.toFixed(1)}%`}
                  warn={a < AGREEMENT_TARGET}
                />
              );
            })}
          </Section>
        )}
      </MetricTile>

      <MetricTile
        to="/agents/core/$engine"
        params={{ engine: "governance-sentinel" }}
        linkLabel="Open Governance Sentinel"
        icon={<ShieldAlert className="h-4 w-4" />}
        tint="bg-violet-soft text-violet"
        label="Guardrail blocks"
        value={String(blocks)}
        delta="2"
        up
        title="Actions stopped by a guardrail"
      >
        <Line>
          {PREV_FACTOR.blocks} in the previous 7 days. Blocks are guardrails working: no blocked
          action reached a customer or payer.
        </Line>
        <Section title="By severity">
          <div className="flex gap-1.5">
            {bySeverity.map(([s, n]) => (
              <span
                key={s}
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  s === "High" && "bg-danger-soft text-destructive",
                  s === "Medium" && "bg-warning-soft text-warning",
                  s === "Low" && "bg-muted text-muted-foreground",
                )}
              >
                {n} {s.toLowerCase()}
              </span>
            ))}
          </div>
        </Section>
        <Section title="By guardrail">
          {byGuardrail.map(([k, v]) => (
            <Row key={k} label={k} value={String(v)} />
          ))}
        </Section>
        <Section title="By agent">
          {byAgent.map(([k, v]) => (
            <Row key={k} label={k} value={String(v)} />
          ))}
        </Section>
        {events[0] && (
          <Section title="Latest">
            <p className="text-xs">
              {events[0].when} · {short(team.find((t) => t.id === events[0]!.agent)!)} ·{" "}
              {events[0].guardrail}
            </p>
          </Section>
        )}
      </MetricTile>
    </div>
  );
}

function mergeReasons(scopes: Exclude<WorkspaceId, "all">[], live: Teammate[]): [string, number][] {
  const weight = (w: string) =>
    live
      .filter((t) => workspaceOf(t.id)?.id === w)
      .reduce((s, t) => s + (t.sample.decisions * t.sample.escalated) / 100, 0);
  const totalW = scopes.reduce((s, w) => s + weight(w), 0) || 1;
  const labels = ESCALATION_REASONS.rcm.map(([k]) => k);
  return labels.map((k, i) => [
    k,
    Math.round(scopes.reduce((s, w) => s + ESCALATION_REASONS[w][i]![1] * weight(w), 0) / totalW),
  ]);
}

function countBy(items: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function MetricTile({
  to,
  search,
  params,
  linkLabel,
  icon,
  tint,
  label,
  value,
  delta,
  up,
  good,
  title,
  children,
}: {
  to: string;
  search?: Record<string, string>;
  params?: Record<string, string>;
  linkLabel: string;
  icon: ReactNode;
  tint: string;
  label: string;
  value: string;
  delta: string;
  up?: boolean;
  good?: boolean;
  title: string;
  children: ReactNode;
}) {
  const link = { to: to as "/", search: search as never, params: params as never };
  return (
    <HoverCard openDelay={150} closeDelay={120}>
      <HoverCardTrigger asChild>
        <Link
          {...link}
          aria-label={`${label}: ${value}. ${linkLabel}`}
          className="card-shadow group block rounded-xl border bg-card p-4 outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/70"
        >
          <div className="flex items-center justify-between">
            <span className={cn("grid h-9 w-9 place-items-center rounded-lg", tint)}>{icon}</span>
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium",
                good ? "bg-teal-soft text-teal" : "bg-warning-soft text-warning",
              )}
            >
              {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {delta}
            </span>
          </div>
          <div className="mt-4 text-[26px] font-semibold leading-none tabular-nums">{value}</div>
          <div className="mt-1.5 text-sm text-muted-foreground">{label}</div>
        </Link>
      </HoverCardTrigger>
      <HoverCardContent
        side="bottom"
        align="end"
        collisionPadding={16}
        className="w-80 rounded-xl p-0"
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="text-sm font-semibold">{title}</span>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            <FlaskConical className="h-3 w-3" /> Sample
          </span>
        </div>
        <div className="space-y-3 px-4 py-3 text-sm">{children}</div>
        <Link
          {...link}
          className="flex items-center justify-between border-t px-4 py-2.5 text-sm font-medium text-primary hover:bg-muted"
        >
          {linkLabel}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </HoverCardContent>
    </HoverCard>
  );
}

function Line({ children }: { children: ReactNode }) {
  return (
    <p className="text-[13px] text-muted-foreground [&_b]:font-semibold [&_b]:text-foreground">
      {children}
    </p>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function Row({
  label,
  value,
  warn,
  muted,
}: {
  label: string;
  value: string;
  warn?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[13px]">
      <span className="truncate">{label}</span>
      <span
        className={cn(
          "shrink-0 tabular-nums",
          warn && "font-medium text-warning",
          muted && "text-muted-foreground",
        )}
      >
        {value}
      </span>
    </div>
  );
}

function MiniBars({ values, labels }: { values: number[]; labels: string[] }) {
  const max = Math.max(...values);
  const peak = values.indexOf(max);
  return (
    <div className="flex h-14 items-end gap-1.5">
      {values.map((v, i) => (
        <div key={labels[i]} className="flex flex-1 flex-col items-center gap-1">
          <div
            className={cn("w-full rounded-sm", i === peak ? "bg-primary" : "bg-primary/30")}
            style={{ height: `${(v / max) * 36}px` }}
            title={`${labels[i]} · ${fmt(v)}`}
          />
          <span className="text-[10px] text-muted-foreground">{labels[i]![0]}</span>
        </div>
      ))}
    </div>
  );
}
