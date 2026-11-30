import { Link } from "@tanstack/react-router";
import { Fragment, useState } from "react";
import { ArrowRight, Lock, Sparkles, User } from "lucide-react";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { DiffLine } from "@/components/aria/cognitive-core";
import { Panel, Pill, SampleTag } from "@/components/aria/ui";
import { Tip } from "@/components/aria/tip";
import { useApp } from "@/lib/app-state";
import { SAMPLE_WORKSPACES, TEAMMATES } from "@/lib/aria-data";
import {
  PATTERN_STAGES,
  PATTERNS,
  PROCESSES,
  type Pattern,
  type PatternStatus,
  type Process,
} from "@/lib/motivation-data";
import { cn } from "@/lib/utils";

const agentById = (id: string) => TEAMMATES.find((t) => t.id === id);
const WS_NAME = { rcm: "Healthcare RCM", telecom: "Telecom" } as const;
const STATUS_TONE: Record<PatternStatus, "teal" | "warn" | "blue" | "muted"> = {
  "In force": "teal",
  "In Approvals": "warn",
  Proposed: "blue",
  "Held back": "muted",
};

export function MotivationEngineView() {
  const { workspace } = useApp();
  const inWs = <T extends { workspace: "rcm" | "telecom" }>(x: T) =>
    workspace === "all" || x.workspace === workspace;
  const processes = PROCESSES.filter(inWs);
  const patterns = PATTERNS.filter(inWs);
  const [procId, setProcId] = useState(processes[0]?.id);
  const proc = processes.find((p) => p.id === procId) ?? processes[0];
  const [patId, setPatId] = useState(patterns[0]?.id);
  const pat = patterns.find((p) => p.id === patId) ?? patterns[0];

  const live = TEAMMATES.filter(
    (t) =>
      t.sample.decisions > 0 &&
      (workspace === "all" ||
        SAMPLE_WORKSPACES.find((w) => w.id === workspace)?.teammateIds?.includes(t.id)),
  );
  const expertDecisions = Math.round(
    live.reduce((s, t) => s + (t.sample.decisions * t.sample.escalated) / 100, 0),
  );
  const cases = processes.reduce((s, p) => s + p.cases, 0);
  const proposed = patterns.filter((p) => p.status !== "Held back").length;
  const approvals = patterns.filter(
    (p) => p.status === "In Approvals" || p.status === "In force",
  ).length;
  const inForce = patterns.filter((p) => p.status === "In force").length;

  const openPattern = (id: string) => {
    setPatId(id);
    document.getElementById("learned-patterns")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="space-y-6 px-8 pb-8 pt-4">
      {/* Learning loop */}
      <section className="card-shadow rounded-xl border bg-card p-5" aria-label="Learning loop">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold">How the engine learns</h2>
          <span className="text-xs text-muted-foreground">
            From expert decisions to rules. Nothing is applied without a person's approval.
          </span>
        </div>
        <ol className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {[
            { n: expertDecisions, l: "Expert decisions", s: "on escalations · 7 days" },
            { n: cases, l: "Cases analysed", s: "process logs · 90 days" },
            { n: patterns.length, l: "Patterns found", s: "consistent expert behaviour" },
            { n: proposed, l: "Proposed", s: "evidence strong enough" },
            { n: approvals, l: "Approved by a person", s: "or waiting for one", lock: true },
            { n: inForce, l: "In force", s: "rules in Cognitive Core" },
          ].map((x, i) => (
            <li key={x.l} className="relative">
              <div
                className={cn(
                  "h-full rounded-lg border p-3",
                  x.lock ? "border-warning/50 bg-warning-soft/50" : "bg-muted/30",
                )}
              >
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {x.lock && <Lock className="h-3 w-3 text-warning" />}
                  {x.l}
                </div>
                <div className="mt-0.5 text-2xl font-semibold tabular-nums">
                  {x.n.toLocaleString("en-US")}
                </div>
                <div className="text-[11px] text-muted-foreground">{x.s}</div>
              </div>
              {i < 5 && (
                <ArrowRight className="absolute -right-2.5 top-1/2 z-10 hidden h-4 w-4 -translate-y-1/2 rounded-full bg-card text-muted-foreground xl:block" />
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* Process map */}
      {proc && (
        <Panel title="Discovered processes" action={<SampleTag />} contentClassName="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Process">
              {processes.map((p) => (
                <button
                  key={p.id}
                  role="tab"
                  aria-selected={p.id === proc.id}
                  onClick={() => setProcId(p.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[13px] transition-colors",
                    p.id === proc.id
                      ? "border-primary bg-accent font-medium text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {p.name}
                  {workspace === "all" && (
                    <span className="ml-1.5 text-[11px] opacity-70">{WS_NAME[p.workspace]}</span>
                  )}
                </button>
              ))}
            </div>
            <div className="flex gap-5 text-sm">
              <Mini v={proc.cases.toLocaleString("en-US")} l={`cases · ${proc.window}`} />
              <Mini v={`${proc.happyPct}%`} l="straight through" />
              <Mini
                v={`${proc.cycleDays.happy} d`}
                l={`cycle time · ${proc.cycleDays.overall} d overall`}
              />
            </div>
          </div>
          <ProcessMap p={proc} onPattern={openPattern} />
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-6 rounded-full bg-primary/50" /> Happy path
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-6 border-t-2 border-dashed border-warning" /> Deviation, share
              of cases and the time it adds
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-6 border-t-2 border-violet" /> Learned pattern
            </span>
          </div>
        </Panel>
      )}

      {/* Patterns */}
      <div
        id="learned-patterns"
        className="grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]"
      >
        <Panel title="Learned patterns" action={<SampleTag />} contentClassName="p-0">
          {(["rcm", "telecom"] as const)
            .filter((w) => workspace === "all" || w === workspace)
            .map((w) => (
              <div key={w}>
                {workspace === "all" && (
                  <div className="bg-muted/40 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
                    {SAMPLE_WORKSPACES.find((x) => x.id === w)?.org} · {WS_NAME[w]}
                  </div>
                )}
                {patterns
                  .filter((p) => p.workspace === w)
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setPatId(p.id)}
                      aria-current={pat?.id === p.id}
                      className={cn(
                        "relative block w-full border-b px-4 py-3 text-left outline-none transition-colors last:border-b-0 hover:bg-muted/50 focus-visible:bg-muted/60",
                        pat?.id === p.id && "bg-accent/70",
                      )}
                    >
                      {pat?.id === p.id && (
                        <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-primary" />
                      )}
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] text-violet">{p.id}</span>
                        <Pill tone={STATUS_TONE[p.status]}>{p.status}</Pill>
                      </span>
                      <span className="mt-0.5 block text-sm font-medium">{p.name}</span>
                      <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="tabular-nums">
                          {Math.round((p.evidence.seen / p.evidence.of) * 100)}% of {p.evidence.of}{" "}
                          cases
                        </span>
                        <span className="flex -space-x-1">
                          {p.agents.map((a) => {
                            const t = agentById(a);
                            return t ? (
                              <AgentAvatar key={a} t={t} size={18} className="ring-2 ring-card" />
                            ) : null;
                          })}
                        </span>
                      </span>
                    </button>
                  ))}
              </div>
            ))}
        </Panel>
        {pat ? <PatternDetail key={pat.id} p={pat} /> : <div />}
      </div>
    </div>
  );
}

function Mini({ v, l }: { v: string; l: string }) {
  return (
    <span className="leading-tight">
      <span className="block font-semibold tabular-nums">{v}</span>
      <span className="text-[11px] text-muted-foreground">{l}</span>
    </span>
  );
}

function Handler({ by }: { by: string }) {
  const t = by === "person" ? undefined : agentById(by);
  return (
    <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
      {t ? (
        <AgentAvatar t={t} size={16} className="rounded" />
      ) : (
        <span className="grid h-4 w-4 place-items-center rounded bg-muted">
          <User className="h-3 w-3" />
        </span>
      )}
      {t ? t.name.replace(" Teammate", "") : "Person"}
    </span>
  );
}

const MAP_H = 300;
const NODE_Y = 70;
const NODE_B = 102;
const LANES = [168, 220, 272];

function ProcessMap({ p, onPattern }: { p: Process; onPattern: (id: string) => void }) {
  const n = p.steps.length;
  const xs = p.steps.map((_, i) => 82 + (i * (1000 - 164)) / (n - 1));
  const step = xs[1]! - xs[0]!;
  const devs = p.deviations.map((d, i) => {
    const x1 = xs[d.from]!;
    const x2 = d.to === null ? x1 + step * 0.62 : xs[d.to]!;
    const lane = LANES[i % LANES.length]!;
    const path =
      d.to === null
        ? `M${x1},${NODE_B} C${x1},${lane} ${x1},${lane} ${x1 + 24},${lane} L${x2},${lane}`
        : `M${x1},${NODE_B} C${x1},${lane} ${x1},${lane} ${x1 + 24},${lane} L${x2 - 24},${lane} C${x2},${lane} ${x2},${lane} ${x2},${NODE_B + 6}`;
    return { d, x1, x2, lane, path };
  });
  return (
    <div
      className="relative overflow-x-auto rounded-lg border bg-muted/20"
      style={{ height: MAP_H }}
    >
      <div className="relative h-full min-w-[760px]">
        <svg
          viewBox={`0 0 1000 ${MAP_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-hidden
        >
          <line
            x1={xs[0]}
            x2={xs[n - 1]}
            y1={NODE_Y + 4}
            y2={NODE_Y + 4}
            stroke="var(--primary)"
            strokeOpacity="0.45"
            strokeWidth={4 + p.happyPct / 10}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {devs.map(({ d, path }, i) => (
            <path
              key={i}
              d={path}
              fill="none"
              stroke={d.pattern ? "var(--violet)" : "var(--warning)"}
              strokeWidth={1.5 + d.pct / 8}
              strokeDasharray={d.pattern ? undefined : "6 5"}
              strokeOpacity="0.85"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <span
          className="absolute -translate-x-1/2 rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-primary shadow-sm"
          style={{ left: `${((xs[0]! + xs[1]!) / 2 / 1000) * 100}%`, top: 12 }}
        >
          {p.happyPct}% go straight through
        </span>
        {p.steps.map((s, i) => (
          <div
            key={s.label}
            className="absolute flex w-[132px] -translate-x-1/2 flex-col items-center rounded-lg border bg-card px-2 py-1.5 text-center shadow-sm"
            style={{ left: `${(xs[i]! / 1000) * 100}%`, top: NODE_Y - 22 }}
          >
            <span className="text-[12.5px] font-medium leading-tight">{s.label}</span>
            <Handler by={s.by} />
          </div>
        ))}
        {devs.map(({ d, x1, x2, lane }, i) => {
          const mid = ((x1 + x2) / 2 / 1000) * 100;
          const body = (
            <>
              <span className="font-medium">{d.label}</span>
              <span className="tabular-nums"> · {d.pct}%</span>
              <span className="opacity-80"> · {d.delta}</span>
            </>
          );
          return d.pattern ? (
            <button
              key={i}
              onClick={() => onPattern(d.pattern!)}
              className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-violet/40 bg-violet-soft px-2.5 py-0.5 text-[11px] text-violet shadow-sm hover:border-violet"
              style={{ left: `${mid}%`, top: lane }}
            >
              <Sparkles className="mr-1 inline h-3 w-3" />
              {body} <span className="font-mono">· {d.pattern}</span>
            </button>
          ) : (
            <span
              key={i}
              className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-warning/30 bg-card px-2.5 py-0.5 text-[11px] text-warning shadow-sm"
              style={{ left: `${mid}%`, top: lane }}
            >
              {body}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function PatternDetail({ p }: { p: Pattern }) {
  const pct = Math.round((p.evidence.seen / p.evidence.of) * 100);
  const stage = p.status === "Held back" ? 0 : PATTERN_STAGES.indexOf(p.status as never);
  return (
    <div className="min-w-0 space-y-4">
      <section className="card-shadow overflow-hidden rounded-xl border bg-card">
        <div className="border-b px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-violet">{p.id}</span>
            <Pill tone={STATUS_TONE[p.status]}>{p.status}</Pill>
            <Pill>{WS_NAME[p.workspace]}</Pill>
            <span className="text-xs text-muted-foreground">Discovered {p.discovered}</span>
          </div>
          <h2 className="mt-1 text-xl font-semibold">{p.name}</h2>
          <p className="mt-2 border-l-2 border-violet/60 pl-3 text-[15px] leading-relaxed">
            {p.plain}
          </p>
        </div>

        {p.heldBack && (
          <div className="border-b bg-muted/50 px-5 py-2.5 text-sm">
            <b className="font-medium">Held back.</b>{" "}
            <span className="text-muted-foreground">{p.heldBack}</span>
          </div>
        )}

        <div className="grid gap-5 px-5 py-4 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Evidence
            </h3>
            <div className="flex items-end gap-3">
              <span className="text-3xl font-semibold tabular-nums">{pct}%</span>
              <span className="pb-1 text-sm text-muted-foreground">
                {p.evidence.seen} of {p.evidence.of} expert-handled cases
              </span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-muted">
              <div className="h-2 rounded-full bg-violet" style={{ width: `${pct}%` }} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Experts involved</dt>
                <dd className="font-medium">{p.evidence.experts}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Stable for</dt>
                <dd className="font-medium">{p.evidence.stableWeeks} weeks</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted-foreground">Expected impact</dt>
                <dd className="font-medium">{p.evidence.impact}</dd>
              </div>
            </dl>
          </div>
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              What experts weigh
              <Tip
                side="top"
                label="Inverse reinforcement learning"
                desc="Learned from the choices experts made, not from instructions: how much each factor drove their decision."
              >
                <span className="cursor-help rounded-full border px-1.5 text-[10px] normal-case tracking-normal">
                  ?
                </span>
              </Tip>
            </h3>
            <ul className="space-y-2.5">
              {p.factors.map((f) => (
                <li key={f.label}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span>{f.label}</span>
                    <span className="tabular-nums text-muted-foreground">{f.weight}%</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full bg-primary"
                      style={{ width: `${f.weight}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t px-5 py-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Where it is
          </h3>
          <ol className="flex flex-wrap items-center gap-y-2">
            {PATTERN_STAGES.map((s, i) => {
              const done = p.status !== "Held back" && i <= stage;
              const held = p.status === "Held back" && i === 1;
              return (
                <Fragment key={s}>
                  {i > 0 && (
                    <span className={cn("mx-2 h-px w-8", done ? "bg-primary" : "bg-border")} />
                  )}
                  <li
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                      held
                        ? "bg-muted text-muted-foreground line-through"
                        : done
                          ? i === stage
                            ? "bg-primary text-primary-foreground"
                            : "bg-accent text-primary"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {s === "In Approvals" && <Lock className="h-3 w-3" />}
                    {s}
                  </li>
                </Fragment>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="card-shadow overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
          <h3 className="text-[15px] font-semibold">What would change</h3>
          <span className="text-xs text-muted-foreground">
            {p.rule ? (
              <>
                Rule{" "}
                <Link
                  to="/agents/core/$engine"
                  params={{ engine: "cognitive-core" }}
                  className="font-mono text-primary hover:underline"
                >
                  {p.rule}
                </Link>{" "}
                in Cognitive Core
              </>
            ) : (
              "Draft only: not yet written up as a rule"
            )}
          </span>
        </div>
        <pre className="overflow-auto bg-[#0b1220] py-3 font-mono text-[13px] leading-[1.7] text-[#dfe7f1]">
          {p.diff.map((d, i) => (
            <DiffLine key={i} n={i + 1} t={d.t} s={d.s} />
          ))}
        </pre>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <span className="flex items-center gap-2 text-sm">
            <span className="text-xs text-muted-foreground">Affects</span>
            {p.agents.map((a) => {
              const t = agentById(a);
              return t ? (
                <Link
                  key={a}
                  to="/agents/$agentId"
                  params={{ agentId: a }}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 hover:bg-muted"
                >
                  <AgentAvatar t={t} size={18} className="rounded" />
                  <span className="text-xs">{t.name.replace(" Teammate", "")}</span>
                </Link>
              ) : null;
            })}
          </span>
          {p.status === "In Approvals" && p.approval && (
            <Link
              to="/control-centre/approvals"
              search={{ reviewId: p.approval }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Open {p.approval} in Approvals <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
