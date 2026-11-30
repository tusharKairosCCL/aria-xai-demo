import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bot } from "lucide-react";
import { Panel, SampleTag } from "@/components/aria/ui";
import { LivePulse } from "@/components/aria/live-pulse";
import { KpiTiles } from "@/components/aria/overview-metrics";
import { OutcomeChart } from "@/components/aria/outcome-chart";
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
type Change = {
  who: string;
  what: string;
  ws: "rcm" | "telecom" | "both";
  when: string;
  to: string;
  /** A platform subsystem rather than a person. */
  system?: boolean;
  tag?: "Override" | "Blocked" | "Paused";
};
const CHANGES: Change[] = [
  {
    who: "Ryan Brooks",
    what: "resumed B2C Sales after reviewing the block",
    ws: "telecom",
    when: "11:41",
    to: "/agents/tm-sales",
  },
  {
    who: "Ryan Brooks",
    what: "paused B2C Sales after a high-severity block",
    ws: "telecom",
    when: "11:24",
    to: "/agents/tm-sales",
    tag: "Paused",
  },
  {
    who: "Governance Sentinel",
    what: "blocked B2C Sales: discount above policy limit",
    ws: "telecom",
    when: "11:20",
    to: "/agents/core/governance-sentinel",
    system: true,
    tag: "Blocked",
  },
  {
    who: "Carlos Reyes",
    what: "requested a raise for Eligibility, Copilot to Bounded Autopilot (AP-2035)",
    ws: "rcm",
    when: "10:05",
    to: "/control-centre/approvals",
  },
  {
    who: "Governance Sentinel",
    what: "blocked Claims: PHI in an outbound message",
    ws: "rcm",
    when: "09:47",
    to: "/agents/core/governance-sentinel",
    system: true,
    tag: "Blocked",
  },
  {
    who: "Nadia Shah",
    what: "approved the TEL-07 retention offer cap",
    ws: "telecom",
    when: "09:42",
    to: "/control-centre/approvals",
    tag: "Override",
  },
  {
    who: "Linda Tran",
    what: "approved the issue_credit approval tier (AP-2031)",
    ws: "telecom",
    when: "09:15",
    to: "/control-centre/approvals",
  },
  {
    who: "Nadia Shah",
    what: "gave Jessica Moore 8 hours of support access to Velora Mobile",
    ws: "telecom",
    when: "08:30",
    to: "/control-centre/users",
  },
  {
    who: "Dr. Michael Grant",
    what: "opened PA-12, MRI codes for the Calloway prior-auth list (AP-2041)",
    ws: "rcm",
    when: "08:15",
    to: "/control-centre/approvals",
  },
  {
    who: "Jessica Moore",
    what: "submitted learned procedure PA-14 for review (AP-2038)",
    ws: "rcm",
    when: "07:58",
    to: "/control-centre/approvals",
  },
  {
    who: "Motivation Engine",
    what: "proposed PA-14 from 212 of 260 CO-197 denial cases",
    ws: "rcm",
    when: "07:30",
    to: "/agents/core/motivation-engine",
    system: true,
  },
  {
    who: "Carlos Reyes",
    what: "raised the Denial Prevention canary from 5% to 10%",
    ws: "rcm",
    when: "07:10",
    to: "/control-centre/releases",
  },
  {
    who: "Kairos Engineering",
    what: "staged Appeals Teammate 0.6.0",
    ws: "rcm",
    when: "06:45",
    to: "/control-centre/releases",
  },
  {
    who: "Aria",
    what: "nightly health check passed in both workspaces",
    ws: "both",
    when: "06:02",
    to: "/control-centre/deployment",
    system: true,
  },
  {
    who: "Knowledge Fabric",
    what: "synced 14 payer rule updates from Halden's payer feed",
    ws: "rcm",
    when: "00:30",
    to: "/agents/core/knowledge-fabric",
    system: true,
  },
];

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
  const [asOf, setAsOf] = useState("");
  useEffect(() => {
    const now = new Date();
    setAsOf(now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
    const h = now.getHours();
    setGreeting(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");
  }, []);

  const inScope = (id: string) => workspace === "all" || workspaceOf(id)?.id === workspace;
  const team = TEAMMATES.filter((t) => inScope(t.id));
  const liveTotal = team.reduce((s, t) => s + t.sample.decisions, 0);
  const liveEsc = team.reduce((s, t) => s + (t.sample.decisions * t.sample.escalated) / 100, 0);
  const liveBlocks = team.reduce((s, t) => s + t.sample.blocks, 0);
  const paused = team.filter((t) => agents[t.id]?.run !== "Running");
  const pending = [...requests, ...APPROVALS].filter(
    (a) =>
      (decisions[a.id] ?? a.status) === "Awaiting review" &&
      (workspace === "all" || a.workspace === workspace),
  );
  const canary = team.filter((t) => t.stage === "Canary");
  const changes = CHANGES.filter(
    (c) => workspace === "all" || c.ws === workspace || c.ws === "both",
  );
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
      {/* Header */}
      <section className="card-shadow flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card px-6 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-[22px] font-semibold tracking-tight">
              {greeting}, {person}
            </h1>
            <SampleTag />
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {workspace === "all"
              ? `All workspaces · ${team.length} agents`
              : `${workspaces[0]?.name} · ${workspaces[0]?.org} · ${team.length} agents`}
            {asOf && <> · as of {asOf}</>}
          </p>
        </div>
        <Link
          to="/control-centre/approvals"
          search={{ reviewId: undefined }}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
        >
          Review approvals
          {pending.length > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary-foreground/20 px-1.5 text-xs">
              {pending.length}
            </span>
          )}
        </Link>
      </section>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Panel
          tone="attention"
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
        <KpiTiles team={team} workspace={workspace} />
      </div>

      <Panel
        title="Live pulse"
        action={<SampleTag>Simulated from sample volumes</SampleTag>}
        contentClassName="p-3"
      >
        <LivePulse
          perHour={Math.round(liveTotal / 168)}
          escalationRate={liveTotal ? liveEsc / liveTotal : 0}
          blockRate={liveTotal ? liveBlocks / liveTotal : 0}
        />
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Panel title="Outcomes by week" action={<SampleTag />}>
          <OutcomeChart key={workspace} workspace={workspace} />
        </Panel>
        <Panel
          title="What changed today"
          action={<span className="text-xs text-muted-foreground">{changes.length} changes</span>}
          className="flex flex-col"
          contentClassName="relative min-h-[360px] flex-1 p-0"
        >
          <ul className="absolute inset-0 overflow-y-auto overscroll-contain px-2 py-2 [scrollbar-width:thin]">
            {changes.map((c) => (
              <li key={c.when + c.what}>
                <Link to={c.to as "/"} className="flex gap-3 rounded-lg px-3 py-2.5 hover:bg-muted">
                  <Avatar name={c.who} system={c.system} />
                  <div className="min-w-0 flex-1 text-sm leading-snug">
                    <span className="font-medium">{c.who}</span>{" "}
                    <span className="text-muted-foreground">{c.what}</span>
                    {c.tag && (
                      <span
                        className={cn(
                          "ml-1.5 inline-block rounded px-1.5 py-0.5 align-[1px] text-[10px] font-semibold uppercase",
                          c.tag === "Blocked"
                            ? "bg-danger-soft text-destructive"
                            : "bg-warning-soft text-warning",
                        )}
                      >
                        {c.tag}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {c.when}
                  </span>
                </Link>
              </li>
            ))}
            <li className="px-3 pb-2 pt-1">
              <Link
                to={"/control-centre/audit" as "/"}
                className="text-xs font-medium text-primary hover:underline"
              >
                See everything in the Audit Ledger →
              </Link>
            </li>
          </ul>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 rounded-b-xl bg-linear-to-t from-card to-transparent" />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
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
      </div>
    </div>
  );
}

function Avatar({ name, system }: { name: string; system?: boolean | undefined }) {
  return (
    <span
      title={name}
      className={cn(
        "grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-semibold",
        system ? "bg-violet-soft text-violet" : "bg-accent text-primary",
      )}
    >
      {system ? <Bot className="h-3.5 w-3.5" /> : initials(name)}
    </span>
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
