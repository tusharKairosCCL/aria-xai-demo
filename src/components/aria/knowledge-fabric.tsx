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
  BadgeCheck,
  ChevronRight,
  Clock,
  DollarSign,
  Hash,
  Layers,
  Tag,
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
const WS_NAME = { rcm: "Healtheon", telecom: "Octel" } as const;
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

type Cat = "req" | "dead" | "cov" | "out" | "chg";
const CATS: Record<Cat, { label: string; color: string }> = {
  req: { label: "Requirements", color: "#0f766e" },
  dead: { label: "Deadlines", color: "#d97706" },
  cov: { label: "Coverage and offers", color: "#475569" },
  out: { label: "Outcomes", color: "#7c3aed" },
  chg: { label: "Changes", color: "#ea580c" },
};
function catOf(r: Entity["relations"][number]): Cat {
  if (r.prov.pending) return "chg";
  if (/window|within|deadline/i.test(r.rel) || /days$/.test(r.to)) return "dead";
  if (/offers|priced|can add|includes/i.test(r.rel)) return "cov";
  if (/denial|outcome/i.test(r.rel)) return "out";
  return "req";
}
function iconOf(to: string) {
  if (/days$/.test(to)) return Clock;
  if (/plans$/.test(to)) return Layers;
  if (/^\$/.test(to)) return DollarSign;
  if (/NPI/.test(to)) return BadgeCheck;
  if (/^(CPT|CO-|M\d)|\d{2} or/.test(to)) return Hash;
  return Tag;
}
const PLAN_NAMES = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const fam = ["PPO", "HMO", "EPO", "Medicare Advantage", "Medicaid managed care", "High-deductible"][i % 6];
    const tier = ["Bronze", "Silver", "Gold", "Platinum"][Math.floor(i / 6) % 4];
    return `Calloway ${fam} ${tier} ${Math.floor(i / 24) + 1}`;
  });
const short = (src: string) => src.replace(/^Calloway |^Velora /, "").replace(/ \(835\)$/, "");
const VW = 1000;
const VH = 460;

function GraphExplorer({ entities }: { entities: Entity[] }) {
  const [trail, setTrail] = useState<string[]>([entities[0]!.id]);
  const eid = trail.at(-1)!;
  const e = entities.find((x) => x.id === eid) ?? entities[0]!;
  const [ri, setRi] = useState(0);
  const [hidden, setHidden] = useState<Cat[]>([]);
  const [planList, setPlanList] = useState(false);
  const [pq, setPq] = useState("");
  const rel = e.relations[Math.min(ri, e.relations.length - 1)]!;
  const go = (id: string, push: boolean) => {
    setTrail(push ? [...trail, id] : [id]);
    setRi(0);
    setPlanList(false);
  };

  // Lay out by category: each category gets its own sector around the entity.
  const present = (Object.keys(CATS) as Cat[]).filter((c) => e.relations.some((r) => catOf(r) === c));
  const shown = present.filter((c) => !hidden.includes(c));
  const sector = (2 * Math.PI) / Math.max(shown.length, 1);
  const cx = VW / 2;
  const cy = VH / 2;
  const nodes = e.relations
    .map((r, i) => ({ r, i, c: catOf(r) }))
    .filter((n) => shown.includes(n.c))
    .map((n) => {
      const si = shown.indexOf(n.c);
      const same = e.relations.filter((x) => catOf(x) === n.c);
      const k = same.indexOf(n.r);
      const start = -Math.PI / 2 + si * sector;
      const ang = start + (sector * (k + 1)) / (same.length + 1);
      const rad = same.length > 3 && k % 2 === 1 ? 0.7 : 1;
      return { ...n, ang, x: cx + Math.cos(ang) * 380 * rad, y: cy + Math.sin(ang) * 175 * rad };
    });

  return (
    <Panel title="Knowledge graph" action={<SampleTag />} contentClassName="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[...new Set(entities.map((x) => x.type))].map((type) => {
            const list = entities.filter((x) => x.type === type);
            const sel = list.find((x) => x.id === e.id);
            return (
              <label
                key={type}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-2.5 py-1 text-[13px]",
                  sel ? "border-primary bg-accent" : "bg-card",
                )}
              >
                <span className="text-xs text-muted-foreground">{type}</span>
                <select
                  value={sel?.id ?? ""}
                  onChange={(ev) => ev.target.value && go(ev.target.value, false)}
                  className={cn("bg-transparent font-medium outline-none", sel ? "text-primary" : "text-foreground")}
                  aria-label={type}
                >
                  {!sel && <option value="">Choose…</option>}
                  {list.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name.replace(" · ", " · ")}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {present.map((c) => {
            const off = hidden.includes(c);
            return (
              <button
                key={c}
                onClick={() => setHidden(off ? hidden.filter((h) => h !== c) : [...hidden, c])}
                aria-pressed={!off}
                className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs", off && "opacity-40")}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: CATS[c].color }} /> {CATS[c].label}
              </button>
            );
          })}
        </div>
      </div>
      {trail.length > 1 && (
        <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="Explored">
          {trail.map((id, i) => {
            const x = entities.find((y) => y.id === id)!;
            const last = i === trail.length - 1;
            return (
              <span key={id + i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                {last ? (
                  <span className="font-medium">{x.name.split(" · ")[0]}</span>
                ) : (
                  <button onClick={() => { setTrail(trail.slice(0, i + 1)); setRi(0); }} className="text-primary hover:underline">
                    {x.name.split(" · ")[0]}
                  </button>
                )}
              </span>
            );
          })}
        </nav>
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_290px]">
        <div className="relative w-full overflow-hidden rounded-lg border bg-muted/20" style={{ height: VH }}>
          <svg viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
            {nodes.map((n) => {
              const on = n.i === ri;
              const col = CATS[n.c].color;
              return (
                <g key={n.i} opacity={on ? 1 : 0.85}>
                  <line vectorEffect="non-scaling-stroke" x1={cx} y1={cy} x2={n.x} y2={n.y} stroke={col} strokeOpacity={on ? 0.9 : 0.4} strokeWidth={on ? 3 : 1.6} strokeDasharray={n.r.prov.pending ? "6 5" : undefined}>
                    {n.r.prov.pending && <animate attributeName="stroke-dashoffset" from="22" to="0" dur="1.2s" repeatCount="indefinite" />}
                  </line>
                </g>
              );
            })}
          </svg>
          {nodes.map((n) => (
            <span
              key={`l${n.i}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border bg-card px-2 py-0.5 text-[10.5px]"
              style={{ left: `${(((cx + n.x) / 2) / VW) * 100}%`, top: `${(((cy + n.y) / 2) / VH) * 100}%`, color: CATS[n.c].color, borderColor: `color-mix(in oklab, ${CATS[n.c].color} 35%, transparent)` }}
            >
              {n.r.rel}
            </span>
          ))}
          <div className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xl bg-primary px-4 py-2.5 text-center text-primary-foreground shadow-lg" style={{ left: "50%", top: "50%" }}>
            <div className="text-[10px] uppercase tracking-wider opacity-80">{e.type}</div>
            <div className="whitespace-nowrap text-sm font-semibold">{e.name.split(" · ")[0]}</div>
            {e.name.includes(" · ") && <div className="mx-auto max-w-[150px] text-[11px] leading-tight opacity-80">{e.name.split(" · ")[1]}</div>}
          </div>
          {nodes.map((n) => {
            const on = n.i === ri;
            const col = CATS[n.c].color;
            const I = iconOf(n.r.to);
            const first = n.r.to.split(",")[0]!.trim();
            const pivot = entities.find((x) => x.name.split(" · ")[0] === first)?.id;
            const canPivot = pivot && pivot !== e.id && entities.some((x) => x.id === pivot);
            const isPlans = /plans$/.test(n.r.to);
            return (
              <div
                key={n.i}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${Math.min(86, Math.max(14, (n.x / VW) * 100))}%`, top: `${Math.min(88, Math.max(12, (n.y / VH) * 100))}%` }}
              >
                <button
                  onClick={() => {
                    setRi(n.i);
                    setPlanList(false);
                  }}
                  className={cn(
                    "relative block min-w-[132px] max-w-[190px] rounded-lg border-2 bg-card px-2.5 py-1.5 text-left shadow-sm transition-shadow",
                    on && "shadow-md ring-4",
                    n.r.prov.pending && "animate-pulse border-dashed",
                  )}
                  style={{ borderColor: on || n.r.prov.pending ? col : `color-mix(in oklab, ${col} 35%, var(--border))`, ["--tw-ring-color" as string]: `color-mix(in oklab, ${col} 22%, transparent)` }}
                >
                  <span className="flex items-center gap-1.5 text-[13.5px] font-semibold leading-tight">
                    <I className="h-3.5 w-3.5 shrink-0" style={{ color: col }} />
                    {n.r.to}
                    {n.r.prov.confidence < 1 && (
                      <Tip label="Confidence" desc={`${Math.round(n.r.prov.confidence * 100)}%: learned or inferred, not stated outright`}>
                        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" aria-hidden>
                          <circle cx="10" cy="10" r="8" fill="none" stroke="var(--muted)" strokeWidth="3" />
                          <circle cx="10" cy="10" r="8" fill="none" stroke={col} strokeWidth="3" strokeDasharray={`${n.r.prov.confidence * 50.3} 50.3`} transform="rotate(-90 10 10)" />
                        </svg>
                      </Tip>
                    )}
                  </span>
                  {n.r.prov.pending ? (
                    <span className="mt-0.5 block text-[10.5px] font-medium" style={{ color: col }}>
                      From {n.r.prov.validFrom} · {n.r.prov.pending} in review
                    </span>
                  ) : (
                    <span className="mt-0.5 flex items-center gap-1 text-[10.5px] text-muted-foreground">
                      <FileText className="h-3 w-3" /> {short(n.r.prov.source)} · {n.r.prov.ingested}
                    </span>
                  )}
                  <span className="absolute -right-2 -top-2.5 flex -space-x-1.5">
                    {n.r.prov.agents.slice(0, 3).map((a) => {
                      const t = agentById(a);
                      return t ? <AgentAvatar key={a} t={t} size={20} className="ring-2 ring-card" /> : null;
                    })}
                  </span>
                </button>
                {(canPivot || isPlans) && (
                  <button
                    onClick={() => (isPlans ? (setRi(n.i), setPlanList(true)) : go(pivot!, true))}
                    className="mx-auto mt-1 flex items-center gap-0.5 rounded-full bg-card px-2 py-0.5 text-[10.5px] font-medium text-primary shadow-sm hover:underline"
                  >
                    {isPlans ? "See the list" : "Explore"} <ChevronRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {planList ? (
          <aside className="flex max-h-[460px] flex-col rounded-lg border bg-card p-4" aria-label="Health plans">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{rel.to}</div>
              <button onClick={() => setPlanList(false)} className="text-xs text-primary hover:underline">Back to provenance</button>
            </div>
            <input value={pq} onChange={(ev) => setPq(ev.target.value)} placeholder="Search plans" className="mt-2 rounded-md border bg-background px-2.5 py-1.5 text-sm" />
            <ul className="mt-2 flex-1 divide-y overflow-y-auto text-sm">
              {PLAN_NAMES(214).filter((p) => p.toLowerCase().includes(pq.toLowerCase())).map((p) => (
                <li key={p} className="py-1.5">{p}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">From {rel.prov.source} · {rel.prov.ingested}</p>
          </aside>
        ) : (
        <aside className="rounded-lg border bg-card p-4" aria-label="Provenance">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: CATS[catOf(rel)].color }}>
            {CATS[catOf(rel)].label} · provenance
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
              Takes effect {rel.prov.validFrom} if approved. Not used yet: {rel.prov.pending} is in review →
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
                  <span className="block h-1.5 rounded-full bg-teal" style={{ width: `${rel.prov.confidence * 100}%` }} />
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
                      <Link key={r} to="/agents/core/$engine" params={{ engine: "cognitive-core" }} className="rounded bg-accent px-1.5 font-mono text-xs text-primary hover:underline">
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
        )}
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
