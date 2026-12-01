import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Gauge,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { SAMPLE_WORKSPACES, workspaceOf, type Teammate, type WorkspaceId } from "@/lib/aria-data";
import { cn } from "@/lib/utils";

// Illustrative sample data for the Overview figure tiles. Not drawn from any real system.
type WsId = Exclude<WorkspaceId, "all">;
const DECISIONS_GROWTH = 1.062;
const DAILY_SHAPE = [0.13, 0.15, 0.14, 0.16, 0.15, 0.12, 0.15];
const DAYS = ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"];
const AGREEMENT_TARGET = 93;
const REVIEW_SHARE = 0.06;
const PREV_BLOCKS: Record<WsId, number> = { rcm: 1, telecom: 3 };
const TOP_REASON: Record<WsId, string> = {
  rcm: "a rule requires a human checkpoint",
  telecom: "low confidence on billing history",
};
const DISAGREEMENT: Record<WsId, string> = {
  rcm: "prior-auth code lists (PA-12)",
  telecom: "retention offer limits (TEL-07)",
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
    agent: "clara",
    guardrail: "PHI in outbound message",
    severity: "Medium",
    when: "Today 09:47",
  },
  {
    agent: "tm-sales",
    guardrail: "Discount above policy limit",
    severity: "Medium",
    when: "Yesterday",
  },
  {
    agent: "tm-sales",
    guardrail: "Contract change without consent",
    severity: "Medium",
    when: "Sat",
  },
  { agent: "clara", guardrail: "PHI in outbound message", severity: "Low", when: "Thu" },
  {
    agent: "ari",
    guardrail: "Payer submission outside hours",
    severity: "Low",
    when: "Wed",
  },
];

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const short = (t: Teammate) => t.name.replace(" Teammate", "");

export function KpiTiles({ team, workspace }: { team: Teammate[]; workspace: WorkspaceId }) {
  const live = team.filter((t) => t.sample.decisions > 0);
  const total = live.reduce((s, t) => s + t.sample.decisions, 0);
  const escCount = live.reduce((s, t) => s + (t.sample.decisions * t.sample.escalated) / 100, 0);
  const escPct = total ? (escCount / total) * 100 : 0;
  const agreement = total
    ? live.reduce((s, t) => s + t.sample.agreement * t.sample.decisions, 0) / total
    : 0;
  const blocks = team.reduce((s, t) => s + t.sample.blocks, 0);
  const scopes = (workspace === "all" ? ["rcm", "telecom"] : [workspace]) as WsId[];
  const single = workspace !== "all";
  const prevBlocks = scopes.reduce((s, w) => s + PREV_BLOCKS[w], 0);
  const blockDelta = blocks - prevBlocks;

  const daily = DAILY_SHAPE.map((f) => f * total);
  const split = single
    ? [...live]
        .sort((a, b) => b.sample.decisions - a.sample.decisions)
        .map((t) => ({ label: short(t), value: t.sample.decisions }))
    : SAMPLE_WORKSPACES.filter((w) => w.id !== "all").map((w) => ({
        label: w.name,
        value: live
          .filter((t) => workspaceOf(t.id)?.id === w.id)
          .reduce((s, t) => s + t.sample.decisions, 0),
      }));
  const topEsc = [...live].sort((a, b) => b.sample.escalated - a.sample.escalated).slice(0, 3);
  const agreeRows = single
    ? [...live]
        .sort((a, b) => a.sample.agreement - b.sample.agreement)
        .map((t) => ({ label: short(t), value: t.sample.agreement }))
    : SAMPLE_WORKSPACES.filter((w) => w.id !== "all").map((w) => {
        const ts = live.filter((t) => workspaceOf(t.id)?.id === w.id);
        const d = ts.reduce((s, t) => s + t.sample.decisions, 0);
        return {
          label: w.name,
          value: d ? ts.reduce((s, t) => s + t.sample.agreement * t.sample.decisions, 0) / d : 0,
        };
      });
  const lowest = [...live].sort((a, b) => a.sample.agreement - b.sample.agreement)[0];
  const events = BLOCK_EVENTS.filter((e) => team.some((t) => t.id === e.agent));
  const sev = (["High", "Medium", "Low"] as const)
    .map((s) => ({ s, n: events.filter((e) => e.severity === s).length }))
    .filter((x) => x.n > 0);
  const topGuardrail = mostCommon(events.map((e) => e.guardrail));
  const latest = events[0];
  const agentName = (id: string) => short(team.find((t) => t.id === id)!);

  return (
    <div className="grid content-start grid-cols-2 gap-3">
      <MetricTile
        to="/agents"
        search={{ sort: "decisions" }}
        linkLabel="Agents by volume"
        icon={<Sparkles className="h-4 w-4" />}
        tint="bg-accent text-primary"
        label="Decisions, 7 days"
        value={fmt(total)}
        delta="6.2%"
        up
        good
      >
        <Headline value="↗ 6.2%" tone="teal">
          vs previous 7 days ({fmt(total / DECISIONS_GROWTH)})
        </Headline>
        <DayBars values={daily} labels={DAYS} />
        <SplitBar parts={split} />
      </MetricTile>

      <MetricTile
        to="/agents"
        search={{ sort: "escalated" }}
        linkLabel="Agents by escalation rate"
        icon={<Users className="h-4 w-4" />}
        tint="bg-warning-soft text-warning"
        label="Escalated"
        value={`${escPct.toFixed(1)}%`}
        delta="0.9 pt"
        good
      >
        <Headline value={fmt(escCount)} tone="default">
          of {fmt(total)} decisions went to a person · ↘ 0.9 pt, improving
        </Headline>
        <RateBars
          rows={topEsc.map((t) => ({ label: short(t), value: t.sample.escalated }))}
          max={20}
          marker={escPct}
          markerLabel={`avg ${escPct.toFixed(1)}%`}
          tone="warning"
        />
        <Note>Top reason: {scopes.length === 1 ? TOP_REASON[scopes[0]!] : TOP_REASON.rcm}</Note>
      </MetricTile>

      <MetricTile
        to="/control-centre/approvals"
        search={{ kind: "Learned procedure" }}
        linkLabel="Proposed fixes in Approvals"
        icon={<Gauge className="h-4 w-4" />}
        tint="bg-teal-soft text-teal"
        label="Expert agreement"
        value={`${agreement.toFixed(1)}%`}
        delta="0.4 pt"
        up
        good
      >
        <Headline value={fmt(total * REVIEW_SHARE)} tone="default">
          expert reviews · target {AGREEMENT_TARGET}%
        </Headline>
        <RateBars
          rows={agreeRows.slice(0, 3)}
          min={88}
          max={100}
          marker={AGREEMENT_TARGET}
          markerLabel={`target ${AGREEMENT_TARGET}%`}
          tone="teal"
          warnBelow={AGREEMENT_TARGET}
        />
        {lowest && (
          <Note>
            Most disagreement: {DISAGREEMENT[(workspaceOf(lowest.id)?.id ?? "rcm") as WsId]}
          </Note>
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
        delta={String(Math.abs(blockDelta))}
        up={blockDelta >= 0}
      >
        <Headline value="0" tone="teal">
          blocked actions reached a customer or payer
        </Headline>
        {sev.length > 0 ? <SeverityBar parts={sev} /> : <Note>No blocks in the last 7 days.</Note>}
        {topGuardrail && latest && (
          <Note>
            Most common: {topGuardrail}. Latest {latest.when.toLowerCase()} ·{" "}
            {agentName(latest.agent)}
          </Note>
        )}
      </MetricTile>
    </div>
  );
}

function mostCommon(items: string[]) {
  const m = new Map<string, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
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
  children: ReactNode;
}) {
  const link = { to: to as "/", search: search as never, params: params as never };
  return (
    <HoverCard openDelay={150} closeDelay={100}>
      <HoverCardTrigger asChild>
        <Link
          {...link}
          aria-label={`${label}: ${value}. ${linkLabel}`}
          className="card-shadow block rounded-xl border bg-card p-4 outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/70"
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
          <div className="mt-3 text-[22px] font-semibold leading-none tabular-nums sm:mt-4 sm:text-[26px]">{value}</div>
          <div className="mt-1.5 text-sm text-muted-foreground">{label}</div>
        </Link>
      </HoverCardTrigger>
      <HoverCardContent
        side="left"
        align="start"
        collisionPadding={16}
        className="w-72 rounded-xl p-0 shadow-xl"
      >
        <div className="space-y-3.5 p-4">{children}</div>
        <Link
          {...link}
          className="flex items-center justify-between border-t px-4 py-2 text-[13px] font-medium text-primary hover:bg-muted"
        >
          {linkLabel}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </HoverCardContent>
    </HoverCard>
  );
}

function Headline({
  value,
  tone,
  children,
}: {
  value: string;
  tone: "teal" | "default";
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline gap-2">
      <span
        className={cn(
          "text-xl font-semibold leading-none tabular-nums",
          tone === "teal" && "text-teal",
        )}
      >
        {value}
      </span>
      <span className="text-[13px] leading-snug text-muted-foreground">{children}</span>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-[12.5px] leading-snug text-muted-foreground">{children}</p>;
}

function DayBars({ values, labels }: { values: number[]; labels: string[] }) {
  const max = Math.max(...values);
  const peak = values.indexOf(max);
  return (
    <div>
      <div className="flex h-16 items-end gap-1.5">
        {values.map((v, i) => (
          <div key={labels[i]} className="relative flex flex-1 flex-col items-center justify-end">
            {i === peak && (
              <span className="absolute -top-4 text-[10px] font-semibold tabular-nums text-primary">
                {fmt(v)}
              </span>
            )}
            <div
              className={cn("w-full rounded-t-md", i === peak ? "bg-primary" : "bg-primary/25")}
              style={{ height: `${Math.max(12, (v / max) * 56)}px` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">
        {labels.map((l) => (
          <span key={l} className="flex-1 text-center text-[10px] text-muted-foreground">
            {l[0]}
          </span>
        ))}
      </div>
    </div>
  );
}

const SPLIT_COLOURS = ["bg-primary", "bg-violet", "bg-blue", "bg-warning", "bg-teal"];

function SplitBar({ parts }: { parts: { label: string; value: number }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const shown = parts.slice(0, 3);
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        {parts.map((p, i) => (
          <div
            key={p.label}
            className={SPLIT_COLOURS[i % SPLIT_COLOURS.length]}
            style={{ width: `${(p.value / total) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {shown.map((p, i) => (
          <span key={p.label} className="inline-flex items-center gap-1.5 text-xs">
            <span className={cn("h-2 w-2 rounded-full", SPLIT_COLOURS[i % SPLIT_COLOURS.length])} />
            {p.label}
            <span className="tabular-nums text-muted-foreground">
              {Math.round((p.value / total) * 100)}%
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

function RateBars({
  rows,
  min = 0,
  max,
  marker,
  markerLabel,
  tone,
  warnBelow,
}: {
  rows: { label: string; value: number }[];
  min?: number;
  max: number;
  marker: number;
  markerLabel: string;
  tone: "warning" | "teal";
  warnBelow?: number;
}) {
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100))}%`;
  return (
    <div className="space-y-2">
      {rows.map((r) => {
        const low = warnBelow !== undefined && r.value < warnBelow;
        return (
          <div key={r.label}>
            <div className="mb-1 flex justify-between text-xs">
              <span>{r.label}</span>
              <span className={cn("tabular-nums font-medium", low && "text-warning")}>
                {r.value.toFixed(r.value % 1 ? 1 : 0)}%
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-muted">
              <div
                className={cn(
                  "h-2 rounded-full",
                  low || tone === "warning" ? "bg-warning" : "bg-teal",
                )}
                style={{ width: pos(r.value) }}
              />
              <span
                className="absolute -top-1 h-4 w-0.5 rounded bg-foreground/60"
                style={{ left: pos(marker) }}
              />
            </div>
          </div>
        );
      })}
      <div className="text-right text-[10px] text-muted-foreground">▏{markerLabel}</div>
    </div>
  );
}

function SeverityBar({ parts }: { parts: { s: "High" | "Medium" | "Low"; n: number }[] }) {
  const total = parts.reduce((s, p) => s + p.n, 0);
  const tone = { High: "bg-destructive", Medium: "bg-attention", Low: "bg-faint" };
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {parts.map((p) => (
          <div key={p.s} className={tone[p.s]} style={{ width: `${(p.n / total) * 100}%` }} />
        ))}
      </div>
      <div className="mt-2 flex gap-3">
        {parts.map((p) => (
          <span key={p.s} className="inline-flex items-center gap-1.5 text-xs">
            <span className={cn("h-2 w-2 rounded-full", tone[p.s])} />
            {p.n} {p.s.toLowerCase()}
          </span>
        ))}
      </div>
    </div>
  );
}
