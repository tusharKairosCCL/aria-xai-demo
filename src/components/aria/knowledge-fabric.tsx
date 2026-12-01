import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Database,
  FileText,
  Lock,
  Plug,
  ShieldCheck,
} from "lucide-react";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Panel, Pill, SampleTag } from "@/components/aria/ui";
import { Tip } from "@/components/aria/tip";
import { useApp } from "@/lib/app-state";
import { SAMPLE_WORKSPACES, TEAMMATES } from "@/lib/aria-data";
import {
  ENTITIES,
  ENTITY_TYPES,
  LEARNED_FACTS,
  MEMORY,
  NEVER_STORED,
  SOURCE_CHANGES,
  SOURCES,
  type Entity,
  type SourceHealth,
} from "@/lib/knowledge-data";
import { cn } from "@/lib/utils";

const agentById = (id: string) => TEAMMATES.find((t) => t.id === id);
const WS_NAME = { rcm: "Healthcare RCM", telecom: "Telecom" } as const;
const HEALTH_TONE: Record<SourceHealth, "teal" | "warn" | "danger" | "violet"> = {
  Healthy: "teal",
  Stale: "warn",
  Degraded: "danger",
  Sandbox: "violet",
};
const KIND_ICON = { "Document feed": FileText, "Data feed": Database, "MCP connector": Plug };

function Agents({ ids, size = 20 }: { ids: string[]; size?: number }) {
  return (
    <span className="flex -space-x-1">
      {ids.map((a) => {
        const t = agentById(a);
        return t ? (
          <Tip key={a} side="top" label={t.name.replace(" Teammate", "")} desc={t.role}>
            <span>
              <AgentAvatar t={t} size={size} className="ring-2 ring-card" />
            </span>
          </Tip>
        ) : null;
      })}
    </span>
  );
}

export function KnowledgeFabricView() {
  const { workspace } = useApp();
  const inWs = <T extends { workspace: "rcm" | "telecom" }>(x: T) =>
    workspace === "all" || x.workspace === workspace;
  const sources = SOURCES.filter(inWs);
  const types = ENTITY_TYPES.filter(inWs);
  const entities = ENTITIES.filter(inWs);
  const changes = SOURCE_CHANGES.filter(inWs);
  const facts = LEARNED_FACTS.filter(inWs);
  const healthy = sources.filter((s) => s.health === "Healthy").length;
  const degraded = sources.filter((s) => s.health === "Degraded").length;
  const entityTotal = types.reduce((s, t) => s + t.n, 0);

  return (
    <div className="space-y-6 px-8 pb-8 pt-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Fig
          label="Sources"
          value={`${healthy} of ${sources.length} healthy`}
          sub={degraded ? `${degraded} degraded · see below` : "All within freshness targets"}
          warn={degraded > 0}
        />
        <Tip
          side="bottom"
          label="Entities by type"
          desc={types.map((t) => `${t.type} ${t.n.toLocaleString("en-US")}`).join(" · ")}
        >
          <div>
            <Fig
              label="Entities"
              value={entityTotal.toLocaleString("en-US")}
              sub={`${types.length} types · hover for the split`}
            />
          </div>
        </Tip>
        <Tip
          side="bottom"
          label="No answer without provenance"
          desc="Every fact an agent uses carries its source, where in the source, when it was ingested and from when it is valid. Facts without one are not loaded."
        >
          <div className="card-shadow rounded-xl border border-teal/40 bg-teal-soft/60 p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-teal">
              <ShieldCheck className="h-3.5 w-3.5" /> Facts with provenance
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-teal">100%</div>
            <div className="mt-1 text-xs text-muted-foreground">Enforced at load, not sampled</div>
          </div>
        </Tip>
        <Fig
          label="Learned facts pending"
          value={String(facts.length)}
          sub={`${facts.filter((f) => f.approval).length} in Approvals · none used until approved`}
        />
      </div>

      {entities.length > 0 && <GraphExplorer entities={entities} />}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel
          title="Sources"
          action={
            <span className="text-xs text-muted-foreground">
              Read-only · connections are managed in{" "}
              <Link
                to={"/control-centre/integrations" as "/"}
                className="text-primary hover:underline"
              >
                Control Center › Integrations &amp; MCP
              </Link>
            </span>
          }
        >
          <div className="space-y-5">
            {(["rcm", "telecom"] as const)
              .filter((w) => workspace === "all" || w === workspace)
              .map((w) => (
                <div key={w}>
                  {workspace === "all" && (
                    <div className="mb-2 text-xs font-semibold text-muted-foreground">
                      {SAMPLE_WORKSPACES.find((x) => x.id === w)?.org} · {WS_NAME[w]}
                    </div>
                  )}
                  <div className="grid gap-3 md:grid-cols-2">
                    {sources
                      .filter((s) => s.workspace === w)
                      .map((s) => {
                        const Icon = KIND_ICON[s.kind];
                        return (
                          <div
                            key={s.name}
                            className={cn(
                              "rounded-lg border p-3",
                              s.health === "Degraded" && "border-destructive/40 bg-danger-soft/40",
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                                  <Icon className="h-4 w-4" />
                                </span>
                                <div className="min-w-0 leading-tight">
                                  <div className="truncate text-sm font-medium">{s.name}</div>
                                  <div className="text-[11px] text-muted-foreground">{s.kind}</div>
                                </div>
                              </div>
                              <Pill tone={HEALTH_TONE[s.health]}>{s.health}</Pill>
                            </div>
                            <div className="mt-3">
                              <div className="flex justify-between text-[11px] text-muted-foreground">
                                <span>Synced {s.lastSync}</span>
                                <span>target {s.target}</span>
                              </div>
                              <div className="mt-1 h-1.5 rounded-full bg-muted">
                                <div
                                  className={cn(
                                    "h-1.5 rounded-full",
                                    s.freshUsed >= 100
                                      ? "bg-destructive"
                                      : s.freshUsed > 70
                                        ? "bg-warning"
                                        : "bg-teal",
                                  )}
                                  style={{ width: `${Math.min(100, s.freshUsed)}%` }}
                                />
                              </div>
                            </div>
                            {s.note && (
                              <p
                                className={cn(
                                  "mt-2 flex gap-1.5 text-xs",
                                  s.health === "Degraded"
                                    ? "text-destructive"
                                    : "text-muted-foreground",
                                )}
                              >
                                {s.health === "Degraded" && (
                                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                )}
                                {s.note}
                              </p>
                            )}
                            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                              <span className="truncate">{s.records}</span>
                              <Agents ids={s.agents} size={20} />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              ))}
          </div>
        </Panel>

        <Panel title="Changes detected in sources" action={<SampleTag />} contentClassName="p-2">
          <ul>
            {changes.map((c) => (
              <li key={c.when + c.what} className="flex gap-3 rounded-lg px-3 py-3">
                <span
                  className={cn(
                    "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                    c.tone === "rule" && "bg-warning",
                    c.tone === "fact" && "bg-violet",
                    c.tone === "warn" && "bg-destructive",
                    c.tone === "info" && "bg-primary",
                  )}
                />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate font-medium">{c.source}</span>
                    <span className="shrink-0">{c.when}</span>
                  </div>
                  <p className="mt-0.5">{c.what}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                    <ArrowRight className="h-3 w-3" />
                    {c.effect}
                    {c.link?.approval && (
                      <Link
                        to="/control-centre/approvals"
                        search={{ reviewId: c.link.approval }}
                        className="font-medium text-primary hover:underline"
                      >
                        {c.link.label}
                      </Link>
                    )}
                    {c.link?.to && (
                      <Link
                        to="/agents/core/$engine"
                        params={{ engine: c.link.to }}
                        className="font-medium text-primary hover:underline"
                      >
                        {c.link.label}
                      </Link>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="Memory and privacy" action={<SampleTag />}>
        <div className="grid gap-4 lg:grid-cols-3">
          {MEMORY.map((m) => (
            <div key={m.name} className="rounded-lg border p-4">
              <div className="flex items-center gap-2 font-medium">
                <BookOpen className="h-4 w-4 text-primary" />
                {m.name}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{m.holds}</p>
              <dl className="mt-3 space-y-2 text-sm">
                <Row k="Kept for" v={m.retention} />
                <Row k="Personal data" v={m.masking} />
                <Row k="Who can read it" v={m.readers} />
              </dl>
            </div>
          ))}
        </div>
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="rounded-lg border border-dashed p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Lock className="h-4 w-4 text-destructive" /> Never stored
            </div>
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              {NEVER_STORED.map((n) => (
                <li key={n} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                  {n}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium">Learned facts waiting</span>
              <span className="text-xs text-muted-foreground">
                Facts, not procedures: how experts act is learned by the{" "}
                <Link
                  to="/agents/core/$engine"
                  params={{ engine: "motivation-engine" }}
                  className="text-primary hover:underline"
                >
                  Motivation Engine
                </Link>
              </span>
            </div>
            <ul className="divide-y rounded-lg border">
              {facts.map((f) => (
                <li key={f.id} className="flex items-start gap-3 p-3">
                  <span className="font-mono text-xs text-violet">{f.id}</span>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-medium">{f.fact}</p>
                    <p className="text-xs text-muted-foreground">{f.evidence}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    {f.approval ? (
                      <Link
                        to="/control-centre/approvals"
                        search={{ reviewId: f.approval }}
                        className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning hover:underline"
                      >
                        {f.approval} · In Approvals
                      </Link>
                    ) : (
                      <Pill>{f.status}</Pill>
                    )}
                    <Agents ids={f.agents} size={18} />
                  </div>
                </li>
              ))}
              {facts.length === 0 && (
                <li className="p-3 text-sm text-muted-foreground">Nothing waiting.</li>
              )}
            </ul>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Fig({
  label,
  value,
  sub,
  warn,
}: {
  label: string;
  value: string;
  sub: string;
  warn?: boolean;
}) {
  return (
    <div className="card-shadow h-full rounded-xl border bg-card p-4">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      <div className={cn("mt-1 text-xs text-muted-foreground", warn && "text-destructive")}>
        {sub}
      </div>
    </div>
  );
}

const G_H = 380;

function GraphExplorer({ entities }: { entities: Entity[] }) {
  const [eid, setEid] = useState(entities[0]!.id);
  const e = entities.find((x) => x.id === eid) ?? entities[0]!;
  const [ri, setRi] = useState(0);
  const rel = e.relations[Math.min(ri, e.relations.length - 1)]!;
  const n = e.relations.length;
  const pts = e.relations.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n + Math.PI / n;
    return { x: 500 + Math.cos(a) * 360, y: G_H / 2 + Math.sin(a) * 140 };
  });
  return (
    <Panel title="Knowledge graph" action={<SampleTag />} contentClassName="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Entity">
          {entities.map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={x.id === e.id}
              onClick={() => {
                setEid(x.id);
                setRi(0);
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-[13px] transition-colors",
                x.id === e.id
                  ? "border-primary bg-accent font-medium text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="text-[11px] opacity-70">{x.type}</span> {x.name.split(" · ")[0]}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          Select a relationship to see where it came from
        </span>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div
          className="relative overflow-x-auto rounded-lg border bg-muted/20"
          style={{ height: G_H }}
        >
          <div className="relative h-full min-w-[640px]">
            <svg
              viewBox={`0 0 1000 ${G_H}`}
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
              aria-hidden
            >
              {pts.map((p, i) => (
                <line
                  key={i}
                  x1={500}
                  y1={G_H / 2}
                  x2={p.x}
                  y2={p.y}
                  stroke={i === ri ? "var(--primary)" : "var(--border)"}
                  strokeWidth={i === ri ? 3 : 1.5}
                  strokeDasharray={e.relations[i]!.prov.pending ? "6 5" : undefined}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xl bg-primary px-4 py-2.5 text-center text-primary-foreground shadow-lg"
              style={{ left: "50%", top: G_H / 2 }}
            >
              <div className="text-[10px] uppercase tracking-wider opacity-80">{e.type}</div>
              <div className="whitespace-nowrap text-sm font-semibold">{e.name}</div>
            </div>
            {e.relations.map((r, i) => {
              const p = pts[i]!;
              const on = i === ri;
              return (
                <div key={r.rel + r.to}>
                  <button
                    onClick={() => setRi(i)}
                    className={cn(
                      "absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border bg-card px-3 py-1.5 text-center text-[13px] font-medium leading-tight shadow-sm transition-colors",
                      on && "border-primary ring-2 ring-primary/30",
                      r.prov.pending && "border-dashed border-warning",
                    )}
                    style={{ left: `${p.x / 10}%`, top: p.y }}
                  >
                    <span
                      className={cn(
                        "block text-[10.5px] font-normal",
                        on ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {r.rel}
                    </span>
                    {r.to}
                    {r.prov.pending && (
                      <span className="ml-1.5 text-[10px] font-semibold text-warning">PENDING</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="rounded-lg border bg-card p-4" aria-label="Provenance">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Provenance
          </div>
          <p className="mt-1.5 text-[15px] leading-snug">
            <b className="font-semibold">{e.name.split(" · ")[0]}</b> {rel.rel}{" "}
            <b className="font-semibold">{rel.to}</b>
          </p>
          {rel.prov.pending && (
            <Link
              to="/control-centre/approvals"
              search={{ reviewId: rel.prov.pending }}
              className="mt-2 block rounded-md bg-warning-soft px-2.5 py-1.5 text-xs text-warning hover:underline"
            >
              Not used yet: the rule change is waiting in {rel.prov.pending} →
            </Link>
          )}
          <dl className="mt-3 space-y-2.5 text-sm">
            <Prov k="Source" v={rel.prov.source} />
            <Prov k="Where in the source" v={rel.prov.where} />
            <div className="grid grid-cols-2 gap-2">
              <Prov k="Ingested" v={rel.prov.ingested} />
              <Prov k="Valid from" v={rel.prov.validFrom} />
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Confidence</dt>
              <dd className="mt-1 flex items-center gap-2">
                <span className="h-1.5 flex-1 rounded-full bg-muted">
                  <span
                    className="block h-1.5 rounded-full bg-teal"
                    style={{ width: `${rel.prov.confidence * 100}%` }}
                  />
                </span>
                <span className="text-xs tabular-nums">{rel.prov.confidence.toFixed(2)}</span>
              </dd>
            </div>
            <Prov
              k="Cited by rules"
              v={
                rel.prov.rules.length ? (
                  <span className="flex flex-wrap gap-1.5">
                    {rel.prov.rules.map((r) => (
                      <Link
                        key={r}
                        to="/agents/core/$engine"
                        params={{ engine: "cognitive-core" }}
                        className="rounded bg-accent px-1.5 font-mono text-xs text-primary hover:underline"
                      >
                        {r}
                      </Link>
                    ))}
                  </span>
                ) : (
                  <span className="text-muted-foreground">None</span>
                )
              }
            />
            <Prov k="Used by" v={<Agents ids={rel.prov.agents} size={22} />} />
          </dl>
        </aside>
      </div>
    </Panel>
  );
}

function Prov({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="mt-0.5">{v}</dd>
    </div>
  );
}
