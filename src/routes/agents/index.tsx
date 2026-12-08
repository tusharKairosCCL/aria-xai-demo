import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, Panel, Pill, SampleTag, StageBadge } from "@/components/aria/ui";
import { Tip } from "@/components/aria/tip";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import {
  APPROVALS,
  AUTONOMY,
  SAMPLE_WORKSPACES,
  TEAMMATES,
  workspaceOf,
  type Approval,
  type Autonomy,
  type Teammate,
} from "@/lib/aria-data";
import { agentHealth, TARGETS, trends, type Health } from "@/lib/agent-health";
import { useApp } from "@/lib/app-state";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

type SortKey = "decisions" | "escalated" | "blocks";
const SORTS: SortKey[] = ["decisions", "escalated", "blocks"];

export const Route = createFileRoute("/agents/")({
  validateSearch: (search: Record<string, unknown>): { sort?: SortKey | undefined } => ({
    sort: SORTS.includes(search["sort"] as SortKey) ? (search["sort"] as SortKey) : undefined,
  }),
  head: () => seo("Active agents", "Every agent running, with its stage, health and autonomy."),
  component: ActiveAgents,
});

const LIVE: Teammate["stage"][] = ["Canary", "Production"];
type Filter = "all" | "attention" | "Production" | "Canary" | "paused";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "attention", label: "Needs attention" },
  { id: "Production", label: "Production" },
  { id: "Canary", label: "Canary" },
  { id: "paused", label: "Paused or stopped" },
];
const COLS =
  "grid-cols-[minmax(220px,1.6fr)_128px_118px_minmax(130px,1fr)_minmax(130px,1fr)_84px_60px]";

function ActiveAgents() {
  const { workspace, agents, requests, decisions } = useApp();
  const { sort } = Route.useSearch();
  const [filter, setFilter] = useState<Filter>("all");
  const inScope = TEAMMATES.filter(
    (t) => workspace === "all" || workspaceOf(t.id)?.id === workspace,
  );
  const runOf = (t: Teammate) => agents[t.id]?.run ?? "Running";
  const healthOf = (t: Teammate) => agentHealth(t, runOf(t));
  const live = inScope
    .filter((t) => LIVE.includes(t.stage))
    .sort((a, b) => (sort ? b.sample[sort] - a.sample[sort] : 0));
  const pipeline = inScope.filter((t) => !LIVE.includes(t.stage));
  const attention = live.filter((t) => healthOf(t).health !== "Healthy");
  const paused = live.filter((t) => runOf(t) !== "Running");
  const shown = live.filter((t) =>
    filter === "all"
      ? true
      : filter === "attention"
        ? healthOf(t).health !== "Healthy"
        : filter === "paused"
          ? runOf(t) !== "Running"
          : t.stage === filter,
  );
  const counts: Record<Filter, number> = {
    all: live.length,
    attention: attention.length,
    Production: live.filter((t) => t.stage === "Production").length,
    Canary: live.filter((t) => t.stage === "Canary").length,
    paused: paused.length,
  };
  const pendingRaise = (t: Teammate) =>
    [...requests, ...APPROVALS].find(
      (a) =>
        a.kind === "Autonomy change" &&
        a.subject === t.name &&
        (decisions[a.id] ?? a.status) === "Awaiting review",
    );
  const groups =
    workspace === "all"
      ? SAMPLE_WORKSPACES.filter((w) => w.id !== "all").map((w) => ({
          w,
          rows: shown.filter((t) => workspaceOf(t.id)?.id === w.id),
        }))
      : [{ w: SAMPLE_WORKSPACES.find((x) => x.id === workspace)!, rows: shown }];

  const sortHead = (key: SortKey, label: string) => (
    <Link
      to="/agents"
      search={{ sort: sort === key ? undefined : key }}
      className={cn("justify-self-end hover:text-foreground", sort === key && "text-foreground")}
      aria-sort={sort === key ? "descending" : undefined}
    >
      {label}
      {sort === key && " ↓"}
    </Link>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Agent Space"
        title="Active agents"
        desc="Every agent working on real cases. Kairos engineers build agents outside this UI; here you watch them and step in."
        actions={<SampleTag>Sample data</SampleTag>}
      />
      <div className="space-y-6 px-8 pb-8 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[15px]">
            <b>{inScope.length}</b> agents · <b>{live.length}</b> live ·{" "}
            <b className={cn(attention.length && "text-warning")}>{attention.length}</b> need a look
            · <b>{pipeline.length}</b> in the pipeline
          </p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter agents">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] transition-colors",
                  filter === f.id
                    ? "border-primary bg-accent font-medium text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
                <span className="tabular-nums opacity-70">{counts[f.id]}</span>
              </button>
            ))}
          </div>
        </div>

        <Panel title={`Live · ${live.length}`} contentClassName="p-0">
          <div className="overflow-x-auto">
            <div className="min-w-[900px]">
              <div
                className={cn(
                  "grid items-end gap-4 border-b px-5 py-2.5 text-xs text-muted-foreground",
                  COLS,
                )}
              >
                <span className="col-span-3" />
                <span className="col-start-4 col-end-8 -mb-1 border-b border-border/80 pb-1 pl-4 text-[11px] font-semibold uppercase tracking-wider">
                  Last 7 days · value and daily trend
                </span>
                <span>Agent</span>
                <span>Health</span>
                <span>Autonomy</span>
                {sortHead("decisions", "Decisions")}
                {sortHead("escalated", "Escalated")}
                <span className="justify-self-end">Agreement</span>
                {sortHead("blocks", "Blocks")}
              </div>
              {shown.length === 0 && (
                <p className="px-5 py-6 text-sm text-muted-foreground">
                  No live agents match this filter.
                </p>
              )}
              {groups.map(({ w, rows }) =>
                rows.length === 0 ? null : (
                  <div key={w.id}>
                    {workspace === "all" && (
                      <div className="flex items-baseline gap-2 border-b bg-muted/40 px-5 py-2 text-[13px]">
                        <span className="font-semibold">{w.org}</span>
                        <span className="text-muted-foreground">
                          {w.name} · {rows.length} shown
                        </span>
                      </div>
                    )}
                    {rows.map((t) => (
                      <AgentRow
                        key={t.id}
                        t={t}
                        autonomy={agents[t.id]?.autonomy ?? t.autonomy}
                        health={healthOf(t)}
                        raise={pendingRaise(t)}
                      />
                    ))}
                  </div>
                ),
              )}
            </div>
          </div>
          <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
            Targets: escalation {TARGETS.escalated}% or less · expert agreement {TARGETS.agreement}%
            or more · {TARGETS.blocks} or fewer guardrail blocks a week. Illustrative.
          </p>
        </Panel>

        {pipeline.length > 0 && (
          <Panel title={`Not live yet · ${pipeline.length}`}>
            <ul className="divide-y text-sm">
              {pipeline.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                  <Link
                    to="/agents/$agentId"
                    params={{ agentId: t.id }}
                    className="flex items-center gap-3 hover:underline"
                  >
                    <AgentAvatar t={t} size={30} />
                    <span>
                      {t.name}
                      {t.role && (
                        <span className="ml-2 text-xs text-muted-foreground">{t.role}</span>
                      )}
                    </span>
                  </Link>
                  <span className="flex items-center gap-2">
                    <Pill>{workspaceOf(t.id)?.name}</Pill>
                    <StageBadge stage={t.stage} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Promoted through{" "}
              <Link to="/control-centre/releases" className="text-primary hover:underline">
                Releases
              </Link>
              .
            </p>
          </Panel>
        )}
      </div>
    </div>
  );
}

const HEALTH_TONE: Record<Health, string> = {
  Healthy: "bg-teal-soft text-teal",
  Watch: "bg-warning-soft text-warning",
  "Needs attention": "bg-danger-soft text-destructive",
  Paused: "bg-warning-soft text-warning",
  Stopped: "bg-danger-soft text-destructive",
};
const STAGE_DOT: Record<string, string> = { Production: "bg-teal", Canary: "bg-primary" };

function AgentRow({
  t,
  autonomy,
  health,
  raise,
}: {
  t: Teammate;
  autonomy: Autonomy;
  health: { health: Health; reasons: string[] };
  raise: Approval | undefined;
}) {
  const tr = trends(t);
  const level = AUTONOMY.indexOf(autonomy);
  const escBad = t.sample.escalated > TARGETS.escalated;
  const agreeBad = t.sample.agreement < TARGETS.agreement;
  const blocksBad = t.sample.blocks > TARGETS.blocks;
  return (
    <Link
      to="/agents/$agentId"
      params={{ agentId: t.id }}
      className={cn(
        "grid items-center gap-4 border-b px-5 py-3 outline-none transition-colors last:border-b-0 hover:bg-muted/50 focus-visible:bg-muted/50",
        COLS,
      )}
    >
      <span className="flex min-w-0 items-center gap-3" title={t.outcome}>
        <AgentAvatar t={t} size={40} />
        <span className="min-w-0">
          <span className="block truncate font-medium leading-tight">{t.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {t.role ?? t.outcome}
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <span className={cn("h-1.5 w-1.5 rounded-full", STAGE_DOT[t.stage] ?? "bg-muted")} />
            {t.stage} · <span className="font-mono">v{t.version}</span>
          </span>
        </span>
      </span>
      <Tip label={health.health} desc={health.reasons.join(" · ") || "All figures within target"}>
        <span
          className={cn(
            "inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
            HEALTH_TONE[health.health],
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {health.health}
        </span>
      </Tip>
      <Tip
        label={autonomy}
        desc={
          raise
            ? `Raise to ${AUTONOMY[level + 1]} mode awaiting approval (${raise.id})`
            : `Level ${level + 1} of ${AUTONOMY.length}`
        }
      >
        <span className="block">
          <span className="flex gap-0.5">
            {AUTONOMY.map((a, i) => (
              <span
                key={a}
                className={cn(
                  "h-2 flex-1 rounded-sm",
                  i <= level
                    ? "bg-primary"
                    : raise && i === level + 1
                      ? "border border-dashed border-warning bg-warning-soft"
                      : "bg-muted",
                )}
              />
            ))}
          </span>
          <span className="mt-1 block truncate text-xs">
            {autonomy}
            {raise && <span className="text-warning"> ↑ pending</span>}
          </span>
        </span>
      </Tip>
      <Metric value={t.sample.decisions.toLocaleString("en-US")} series={tr.decisions} />
      <Metric value={`${t.sample.escalated}%`} series={tr.escalated} bad={escBad} />
      <span
        className={cn(
          "justify-self-end text-sm tabular-nums",
          agreeBad && "font-medium text-warning",
        )}
      >
        {t.sample.agreement.toFixed(1)}%
      </span>
      <span
        className={cn(
          "justify-self-end text-sm tabular-nums",
          blocksBad && "font-medium text-warning",
        )}
      >
        {t.sample.blocks}
      </span>
    </Link>
  );
}

function Metric({ value, series, bad }: { value: string; series: number[]; bad?: boolean }) {
  const W = 64;
  const H = 22;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const pts = series
    .map(
      (v, i) =>
        `${(i * W) / (series.length - 1)},${H - 2 - ((v - min) * (H - 4)) / (max - min || 1)}`,
    )
    .join(" ");
  const last = pts.split(" ").at(-1)!.split(",").map(Number) as [number, number];
  return (
    <span className="flex items-center justify-end gap-2 rounded-md bg-muted/40 py-1 pl-2 pr-2.5">
      <svg viewBox={`-2 -2 ${W + 4} ${H + 4}`} className="h-[22px] w-14 shrink-0 overflow-visible" aria-hidden>
        <polyline
          points={pts}
          fill="none"
          stroke={bad ? "var(--warning)" : "var(--primary)"}
          strokeOpacity=".55"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <circle cx={last[0]} cy={last[1]} r="2.6" fill={bad ? "var(--warning)" : "var(--primary)"} />
      </svg>
      <span
        className={cn("min-w-11 text-right text-sm tabular-nums", bad && "font-medium text-warning")}
      >
        {value}
      </span>
    </span>
  );
}
