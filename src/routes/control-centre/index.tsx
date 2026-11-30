import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Gauge,
  Rocket,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { Panel, SampleTag } from "@/components/aria/ui";
import { LivePulse } from "@/components/aria/live-pulse";
import { useApp } from "@/lib/app-state";
import {
  APPROVALS,
  AUTONOMY,
  ROLES,
  SAMPLE_WORKSPACES,
  TEAMMATES,
  workspaceOf,
} from "@/lib/aria-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/")({
  head: () => seo("Control Centre", "Govern, review and release Aria agents."),
  component: ControlOverview,
});

// All figures on this page are illustrative sample data.
const CHANGES = [
  {
    who: "Nadia Shah",
    what: "Approved TEL-07 retention offer cap (override)",
    ws: "telecom",
    when: "09:42",
    override: true,
  },
  {
    who: "Dr. Michael Grant",
    what: "Approved learned procedure PA-12 for prior auth",
    ws: "rcm",
    when: "08:15",
  },
  {
    who: "Jessica Moore",
    what: "Submitted rule change PA-14 for review",
    ws: "rcm",
    when: "07:58",
  },
  {
    who: "Ryan Brooks",
    what: "Paused Billing Dispute Teammate after 2 blocks",
    ws: "telecom",
    when: "07:31",
  },
  {
    who: "Carlos Reyes",
    what: "Promoted Denial Prevention to Canary (10%)",
    ws: "rcm",
    when: "Yesterday",
  },
] as const;

const CLEAN_CLAIMS = [88.1, 88.6, 89.4, 89.0, 90.2, 91.1, 90.7, 91.8, 92.4, 92.1, 93.0, 93.4];
const FIRST_CONTACT = [71.2, 72.0, 71.6, 73.1, 74.0, 73.8, 75.2, 75.9, 76.4, 77.1, 76.8, 78.0];
const WS_SPARK: Record<string, number[]> = {
  rcm: [12, 14, 13, 16, 15, 18, 19],
  telecom: [8, 9, 11, 10, 9, 8, 10],
};

function initials(name: string) {
  return name
    .replace("Dr. ", "")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
}

function ControlOverview() {
  const { role, workspace, agents, requests, decisions } = useApp();
  const [greeting, setGreeting] = useState("Welcome");
  useEffect(() => {
    const h = new Date().getHours();
    setGreeting(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");
  }, []);

  const inScope = (id: string) => workspace === "all" || workspaceOf(id)?.id === workspace;
  const team = TEAMMATES.filter((t) => inScope(t.id));
  const live = team.filter((t) => t.sample.decisions > 0);
  const decisionsTotal = live.reduce((s, t) => s + t.sample.decisions, 0);
  const weighted = (k: "escalated" | "agreement") =>
    decisionsTotal
      ? live.reduce((s, t) => s + t.sample[k] * t.sample.decisions, 0) / decisionsTotal
      : 0;
  const blocks = team.reduce((s, t) => s + t.sample.blocks, 0);
  const paused = team.filter((t) => agents[t.id]?.run !== "Running");
  const pending = [...requests, ...APPROVALS].filter(
    (a) =>
      (decisions[a.id] ?? a.status) === "Awaiting review" &&
      (workspace === "all" || a.workspace === workspace),
  );
  const canary = team.filter((t) => t.stage === "Canary");
  const person = ROLES[role].person.replace("Dr. ", "").split(" ")[0];

  const queue: {
    tone: "danger" | "warn" | "blue";
    title: string;
    detail: string;
    to: string;
    who: string;
  }[] = [
    ...paused.map((t) => ({
      tone: "danger" as const,
      title: `${t.name} is ${agents[t.id]?.run.toLowerCase()}`,
      detail: "Check the cause and resume or keep it paused",
      to: `/agents/${t.id}`,
      who: "Ryan Brooks",
    })),
    ...pending.map((a) => ({
      tone: (a.risk === "High" ? "danger" : a.risk === "Medium" ? "warn" : "blue") as
        "danger" | "warn" | "blue",
      title: `${a.id} · ${a.title}`,
      detail: `${a.kind} · waiting on ${a.assignee}`,
      to: "/control-centre/approvals",
      who: a.author,
    })),
    ...canary.map((t) => ({
      tone: "blue" as const,
      title: `${t.name} canary ready to review`,
      detail: `v${t.version} · readiness ${t.readiness}%`,
      to: "/control-centre/releases",
      who: "Carlos Reyes",
    })),
  ].slice(0, 6);

  const workspaces = SAMPLE_WORKSPACES.filter(
    (w) => w.id !== "all" && (workspace === "all" || w.id === workspace),
  );

  return (
    <div className="space-y-6 px-6 py-6 lg:px-8">
      {/* Greeting band */}
      <section className="card-shadow relative overflow-hidden rounded-2xl border bg-card px-6 py-6 lg:px-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                Control Centre · Overview
              </span>
              <SampleTag />
            </div>
            <h1 className="mt-2 text-[28px] font-semibold tracking-tight">
              {greeting}, {person}
            </h1>
            <p className="mt-1 text-[15px] text-muted-foreground">
              {team.length} agents across {workspaces.length} workspace
              {workspaces.length === 1 ? "" : "s"}. Here is what needs you today.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {paused.length > 0 ? (
                <Chip tone="danger" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
                  {paused.length} agent{paused.length === 1 ? "" : "s"} paused
                </Chip>
              ) : (
                <Chip tone="teal" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                  All agents running
                </Chip>
              )}
              <Chip tone="warn" icon={<ClipboardCheck className="h-3.5 w-3.5" />}>
                {pending.length} approval{pending.length === 1 ? "" : "s"} waiting
              </Chip>
              <Chip tone="blue" icon={<Rocket className="h-3.5 w-3.5" />}>
                {canary.length} canary ready to review
              </Chip>
              <Chip tone="violet" icon={<ShieldAlert className="h-3.5 w-3.5" />}>
                {blocks} guardrail blocks · 7 days
              </Chip>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/control-centre/approvals"
              search={{ reviewId: undefined }}
              className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
            >
              Review approvals
            </Link>
            <Link
              to="/agents"
              className="inline-flex h-10 items-center rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted"
            >
              Open Agent Space
            </Link>
          </div>
        </div>
      </section>

      {/* KPI tiles */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile
          icon={<Sparkles className="h-4 w-4" />}
          tint="bg-accent text-primary"
          label="Decisions · 7 days"
          value={decisionsTotal.toLocaleString("en-US")}
          delta="6.2%"
          up
          good
        />
        <Tile
          icon={<Users className="h-4 w-4" />}
          tint="bg-warning-soft text-warning"
          label="Escalated to a person"
          value={`${weighted("escalated").toFixed(1)}%`}
          delta="0.9 pt"
          good
        />
        <Tile
          icon={<Gauge className="h-4 w-4" />}
          tint="bg-teal-soft text-teal"
          label="Expert agreement"
          value={`${weighted("agreement").toFixed(1)}%`}
          delta="0.4 pt"
          up
          good
        />
        <Tile
          icon={<ShieldAlert className="h-4 w-4" />}
          tint="bg-violet-soft text-violet"
          label="Guardrail blocks"
          value={String(blocks)}
          delta="2"
          up
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title="Live pulse"
          action={<SampleTag>Illustrative animation</SampleTag>}
          contentClassName="p-3"
        >
          <LivePulse />
          <p className="px-2 pt-3 text-xs text-muted-foreground">
            Each dot is a decision moving through Aria Core. Amber dots are handed to a person.
            Select a subsystem to open it in Agent Space.
          </p>
        </Panel>
        <Panel
          title="Needs your attention"
          action={<span className="text-xs text-muted-foreground">{queue.length} items</span>}
          contentClassName="p-2"
        >
          <ul className="divide-y">
            {queue.map((q, i) => (
              <li key={q.title}>
                <Link
                  to={q.to as "/"}
                  className="flex items-start gap-3 rounded-lg px-3 py-3 hover:bg-muted"
                >
                  <span
                    className={cn(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      q.tone === "danger" && "bg-destructive",
                      q.tone === "warn" && "bg-warning",
                      q.tone === "blue" && "bg-primary",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{q.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{q.detail}</span>
                  </span>
                  <Avatar name={q.who} />
                  {i === 0 && (
                    <span className="hidden rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground sm:inline">
                      Open
                    </span>
                  )}
                </Link>
              </li>
            ))}
            {queue.length === 0 && (
              <li className="px-3 py-6 text-sm text-muted-foreground">Nothing waiting.</li>
            )}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title={workspace === "telecom" ? "First-contact resolution" : "Clean claims rate"}
          action={<SampleTag />}
        >
          <LineChart
            data={workspace === "telecom" ? FIRST_CONTACT : CLEAN_CLAIMS}
            target={workspace === "telecom" ? 77 : 92}
            releases={[3, 8]}
          />
        </Panel>
        <Panel title="What changed today" contentClassName="p-2">
          <ul>
            {CHANGES.filter((c) => workspace === "all" || c.ws === workspace).map((c) => (
              <li key={c.what} className="flex gap-3 px-3 py-2.5">
                <Avatar name={c.who} />
                <div className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{c.who}</span>{" "}
                  <span className="text-muted-foreground">{c.what}</span>
                  {"override" in c && (
                    <span className="ml-1.5 rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-warning">
                      Override
                    </span>
                  )}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{c.when}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.6fr]">
        <Panel title="Autonomy map" action={<SampleTag />}>
          <div className="space-y-2">
            {AUTONOMY.map((level) => {
              const at = team.filter((t) => (agents[t.id]?.autonomy ?? t.autonomy) === level);
              return (
                <div key={level} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 text-sm text-muted-foreground">{level}</span>
                  <div className="flex flex-1 flex-wrap gap-1.5">
                    {at.map((t) => (
                      <Link
                        key={t.id}
                        to="/agents/$agentId"
                        params={{ agentId: t.id }}
                        className="rounded-md border bg-muted/60 px-2 py-1 text-xs hover:border-primary hover:text-primary"
                      >
                        {t.name.replace(" Teammate", "")}
                      </Link>
                    ))}
                    {at.length === 0 && <span className="text-xs text-faint">None</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel title="Workspaces" contentClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-5 py-2.5 font-medium">Workspace</th>
                  <th className="px-3 py-2.5 font-medium">Bundle</th>
                  <th className="px-3 py-2.5 font-medium">Agents</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium">Decisions · 7 d</th>
                </tr>
              </thead>
              <tbody>
                {workspaces.map((w) => {
                  const ids = w.teammateIds ?? [];
                  const stopped = ids.filter((id) => agents[id]?.run !== "Running").length;
                  return (
                    <tr key={w.id} className="border-b last:border-0">
                      <td className="px-5 py-3">
                        <div className="font-medium">{w.name}</div>
                        <div className="text-xs text-muted-foreground">{w.org}</div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs">{w.bundle}</td>
                      <td className="px-3 py-3">{ids.length}</td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full",
                              stopped ? "bg-warning" : "bg-teal",
                            )}
                          />
                          {stopped ? `${stopped} paused` : "All running"}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <Spark data={WS_SPARK[w.id] ?? []} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Chip({
  tone,
  icon,
  children,
}: {
  tone: "danger" | "warn" | "blue" | "violet" | "teal";
  icon: ReactNode;
  children: ReactNode;
}) {
  const t = {
    danger: "bg-danger-soft text-destructive",
    warn: "bg-warning-soft text-warning",
    blue: "bg-blue-soft text-blue",
    violet: "bg-violet-soft text-violet",
    teal: "bg-teal-soft text-teal",
  }[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
        t,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

function Tile({
  icon,
  tint,
  label,
  value,
  delta,
  up,
  good,
}: {
  icon: ReactNode;
  tint: string;
  label: string;
  value: string;
  delta: string;
  up?: boolean;
  good?: boolean;
}) {
  return (
    <div className="card-shadow rounded-xl border bg-card p-5">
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
      <div className="mt-4 text-[28px] font-semibold leading-none tabular-nums">{value}</div>
      <div className="mt-1.5 text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      title={name}
      className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[10px] font-semibold text-primary"
    >
      {initials(name)}
    </span>
  );
}

function LineChart({
  data,
  target,
  releases,
}: {
  data: number[];
  target: number;
  releases: number[];
}) {
  const W = 600;
  const H = 200;
  const pad = 28;
  const min = Math.floor(Math.min(...data, target) - 1);
  const max = Math.ceil(Math.max(...data, target) + 1);
  const x = (i: number) => pad + (i * (W - pad * 2)) / (data.length - 1);
  const y = (v: number) => H - pad - ((v - min) * (H - pad * 2)) / (max - min);
  const d = data.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  const area = `${d} L${x(data.length - 1)},${H - pad} L${x(0)},${H - pad} Z`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-52 w-full"
      role="img"
      aria-label="Sample weekly trend"
    >
      <defs>
        <linearGradient id="cc-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[min, (min + max) / 2, max].map((v) => (
        <g key={v}>
          <line x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} stroke="var(--border)" />
          <text x={4} y={y(v) + 4} fontSize="10" fill="var(--muted-foreground)">
            {v.toFixed(0)}
          </text>
        </g>
      ))}
      <line
        x1={pad}
        x2={W - pad}
        y1={y(target)}
        y2={y(target)}
        stroke="var(--warning)"
        strokeDasharray="5 4"
      />
      <text x={W - pad} y={y(target) - 6} fontSize="10" textAnchor="end" fill="var(--warning)">
        Target {target}%
      </text>
      {releases.map((r) => (
        <g key={r}>
          <line
            x1={x(r)}
            x2={x(r)}
            y1={pad}
            y2={H - pad}
            stroke="var(--violet)"
            strokeOpacity="0.4"
          />
          <circle cx={x(r)} cy={pad} r="3.5" fill="var(--violet)" />
        </g>
      ))}
      <path d={area} fill="url(#cc-fill)" />
      <path d={d} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx={x(data.length - 1)} cy={y(data[data.length - 1]!)} r="4" fill="var(--primary)" />
      <text x={pad} y={H - 8} fontSize="10" fill="var(--muted-foreground)">
        12 weeks ago
      </text>
      <text x={W - pad} y={H - 8} fontSize="10" textAnchor="end" fill="var(--muted-foreground)">
        This week · ● release
      </text>
    </svg>
  );
}

function Spark({ data }: { data: number[] }) {
  if (!data.length) return <span className="text-xs text-faint">Unavailable</span>;
  const W = 90;
  const H = 24;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pts = data
    .map(
      (v, i) =>
        `${(i * W) / (data.length - 1)},${H - 2 - ((v - min) * (H - 4)) / (max - min || 1)}`,
    )
    .join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-6 w-24" aria-hidden>
      <polyline points={pts} fill="none" stroke="var(--primary)" strokeWidth="1.75" />
    </svg>
  );
}
