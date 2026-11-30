import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Database,
  Pause,
  Play,
  Route as RouteIcon,
  Search,
  User,
  X,
} from "lucide-react";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Tip } from "@/components/aria/tip";
import { useApp } from "@/lib/app-state";
import { TEAMMATES } from "@/lib/aria-data";
import { RULES } from "@/lib/rules-data";
import {
  EDGES,
  LOAD,
  NODES,
  NOW_HOUR,
  PORTAL,
  TRACES,
  type SwarmEdge,
  type SwarmNode,
  type SwarmWs,
} from "@/lib/swarm-data";
import { cn } from "@/lib/utils";

// Swarm Orchestrator: a graph-first, read-only view of how work moves between agents,
// people and systems. Sample data only.

const VB_W = 1000;
const VB_H = 430;
const ACCENT = "#10b981";
const COL = { teal: "var(--primary)", amber: "#d97706", red: "#dc2626", grey: "#94a3b8", trace: ACCENT };
type Mode = "flow" | "speed" | "exceptions";
type Sel = { kind: "node" | "edge"; id: string } | null;

const fmtDur = (s: number) =>
  s < 60
    ? `${Math.round(s)} s`
    : s < 3600
      ? `${Math.round(s / 60)} min`
      : s < 86400
        ? `${(s / 3600).toFixed(1)} h`
        : `${(s / 86400).toFixed(1)} d`;
const fmtN = (n: number) => n.toLocaleString("en-US");
const hourLabel = (i: number) => (i === 23 ? "Now" : `${String((NOW_HOUR - 23 + i + 24) % 24).padStart(2, "0")}:00`);
const latency = (e: SwarmEdge, h: number) => (e.portal ? (e.t * PORTAL[h]!) / PORTAL[23]! : e.t);

export function SwarmOrchestratorView() {
  const { workspace } = useApp();
  const [pick, setPick] = useState<SwarmWs>("rcm");
  const ws: SwarmWs = workspace === "all" ? pick : workspace;
  const [mode, setMode] = useState<Mode>("flow");
  const [sel, setSel] = useState<Sel>(null);
  const [hour, setHour] = useState(23);
  const [traceId, setTraceId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const nodes = NODES[ws];
  const edges = EDGES[ws];
  const trace = TRACES.find((t) => t.id === traceId && t.ws === ws) ?? null;

  useEffect(() => {
    setSel(null);
    setTraceId(null);
  }, [ws]);
  useEffect(() => {
    if (!playing || !trace) return;
    if (step >= trace.steps.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((s) => s + 1), 900);
    return () => clearTimeout(t);
  }, [playing, step, trace]);

  const startTrace = (id: string) => {
    setTraceId(id);
    setStep(0);
    setPlaying(true);
    setSel(null);
  };

  return (
    <div className="space-y-5 px-8 pb-8 pt-4">
      <Summary ws={ws} hour={hour} setHour={setHour} />
      <div className={cn("grid gap-5", sel && "xl:grid-cols-[minmax(0,1fr)_340px]")}>
        <section className="card-shadow min-w-0 overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
            {workspace === "all" && (
              <Segmented
                value={pick}
                onChange={(v) => setPick(v as SwarmWs)}
                items={[
                  ["rcm", "Healthcare RCM"],
                  ["telecom", "Telecom"],
                ]}
              />
            )}
            <Segmented
              value={mode}
              onChange={(v) => setMode(v as Mode)}
              items={[
                ["flow", "Flow"],
                ["speed", "Speed"],
                ["exceptions", "Exceptions"],
              ]}
              tips={{
                flow: "Line width is cases handed over in the last 7 days",
                speed: "Median handoff time at the selected hour; amber when over target",
                exceptions: "Only escalations, blocks and retries",
              }}
            />
            <TraceSearch ws={ws} onPick={startTrace} />
          </div>
          {!sel && !trace && <HotSpots ws={ws} setSel={setSel} />}
          <div className="overflow-x-auto">
            <Graph
              nodes={nodes}
              edges={edges}
              mode={mode}
              hour={hour}
              sel={sel}
              setSel={setSel}
              trace={trace}
              step={step}
            />
          </div>
          <Legend mode={mode} />
        </section>
        {sel && (
        <aside className="card-shadow min-w-0 self-start overflow-hidden rounded-xl border bg-card">
          <Detail
            ws={ws}
            sel={sel}
            setSel={setSel}
            nodes={nodes}
            edges={edges}
            hour={hour}
          />
        </aside>
        )}
      </div>
      {trace && (
        <TraceTimeline
          trace={trace}
          step={step}
          setStep={(s) => {
            setPlaying(false);
            setStep(s);
          }}
          playing={playing}
          setPlaying={(p) => {
            if (p && step >= trace.steps.length - 1) setStep(0);
            setPlaying(p);
          }}
          onClose={() => {
            setTraceId(null);
            setPlaying(false);
          }}
          nodes={nodes}
        />
      )}
    </div>
  );
}

function Segmented({
  value,
  onChange,
  items,
  tips,
}: {
  value: string;
  onChange: (v: string) => void;
  items: [string, string][];
  tips?: Record<string, string>;
}) {
  return (
    <div className="flex rounded-lg border bg-muted/50 p-0.5 text-[13px]">
      {items.map(([k, l]) => {
        const b = (
          <button
            key={k}
            onClick={() => onChange(k)}
            aria-pressed={value === k}
            className={cn(
              "rounded-md px-3 py-1 font-medium transition-colors",
              value === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {l}
          </button>
        );
        return tips?.[k] ? (
          <Tip key={k} label={l} desc={tips[k]} side="bottom">
            {b}
          </Tip>
        ) : (
          b
        );
      })}
    </div>
  );
}

function TraceSearch({ ws, onPick }: { ws: SwarmWs; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const list = TRACES.filter(
    (t) => t.ws === ws && (q === "" || `${t.id} ${t.title}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <div className="relative ml-auto w-full max-w-[300px]">
      <label className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-sm">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={ws === "rcm" ? "Trace a claim, e.g. CLM-48213" : "Trace an order, e.g. ORD-77102"}
          className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </label>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-[340px] overflow-hidden rounded-lg border bg-popover shadow-lg">
          {list.length === 0 && <p className="p-3 text-sm text-muted-foreground">No sample case matches.</p>}
          {list.map((t) => (
            <button
              key={t.id}
              onMouseDown={() => {
                onPick(t.id);
                setQ(t.id);
                setOpen(false);
              }}
              className="block w-full border-b px-3 py-2 text-left last:border-b-0 hover:bg-muted"
            >
              <span className="font-mono text-xs text-primary">{t.id}</span>
              <span className="block text-sm">{t.title}</span>
              <span className="text-xs text-muted-foreground">
                {t.steps.length} steps · {t.total}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type Geo = { d: string; lx: number; ly: number };
function geometry(a: SwarmNode, b: SwarmNode, curve = 0, at = 0.5): Geo {
  const ra = a.kind === "agent" ? 32 : 26;
  const rb = (b.kind === "agent" ? 32 : 26) + 6;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / len) * curve;
  const cy = my + (dx / len) * curve;
  const unit = (fx: number, fy: number, tx: number, ty: number) => {
    const l = Math.hypot(tx - fx, ty - fy) || 1;
    return [(tx - fx) / l, (ty - fy) / l] as const;
  };
  const [ux, uy] = unit(a.x, a.y, cx, cy);
  const [vx, vy] = unit(b.x, b.y, cx, cy);
  // Labels sit under each node, so leave more room when a line leaves or arrives from below.
  const sa = ra + (uy > 0.45 ? 26 : 0);
  const sb = rb + (vy > 0.45 ? 26 : 0);
  const sx = a.x + ux * sa;
  const sy = a.y + uy * sa;
  const ex = b.x + vx * sb;
  const ey = b.y + vy * sb;
  return {
    d: `M${sx.toFixed(1)},${sy.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`,
    lx: (1 - at) ** 2 * sx + 2 * at * (1 - at) * cx + at ** 2 * ex,
    ly: (1 - at) ** 2 * sy + 2 * at * (1 - at) * cy + at ** 2 * ey,
  };
}

function edgeLook(e: SwarmEdge, mode: Mode, hour: number, maxV: number, toHuman: boolean) {
  if (e.notLive) return { color: COL.grey, width: 1.5, dash: "5 5", label: "not live", faint: false };
  const width = 1.6 + 7 * Math.sqrt(e.v / maxV);
  if (mode === "flow")
    return { color: toHuman ? COL.amber : COL.teal, width, dash: undefined, label: fmtN(e.v), faint: false };
  if (mode === "speed") {
    const l = latency(e, hour);
    const color = l > e.sla * 3 ? COL.red : l > e.sla ? COL.amber : COL.teal;
    return { color, width: 3, dash: undefined, label: fmtDur(l), faint: false };
  }
  const issue = e.esc > 0 || e.block > 0 || (e.retries ?? 0) > 0;
  const parts = [
    e.esc ? `${fmtN(e.esc)} escalated` : "",
    e.block ? `${e.block} blocked` : "",
    e.retries ? `${fmtN(e.retries)} retries` : "",
  ].filter(Boolean);
  return {
    color: e.block ? COL.red : issue ? COL.amber : COL.grey,
    width: issue ? 1.6 + 6 * Math.sqrt((e.esc + e.block + (e.retries ?? 0)) / 600) : 1.2,
    dash: undefined,
    label: parts.join(" · "),
    faint: !issue,
  };
}

function Graph({
  nodes,
  edges,
  mode,
  hour,
  sel,
  setSel,
  trace,
  step,
}: {
  nodes: SwarmNode[];
  edges: SwarmEdge[];
  mode: Mode;
  hour: number;
  sel: Sel;
  setSel: (s: Sel) => void;
  trace: (typeof TRACES)[number] | null;
  step: number;
}) {
  const byId = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const maxV = Math.max(...edges.filter((e) => !e.notLive).map((e) => e.v));
  const traceEdges = new Set(trace?.steps.slice(0, step + 1).flatMap((s) => (s.edge ? [s.edge] : [])) ?? []);
  const curEdge = trace?.steps[step]?.edge;
  const curNode = trace?.steps[step]?.node;
  const visited = new Set(trace?.steps.slice(0, step + 1).map((s) => s.node) ?? []);
  const selEdge = sel?.kind === "edge" ? sel.id : null;
  const selNode = sel?.kind === "node" ? sel.id : null;
  const touches = (e: SwarmEdge) => selNode !== null && (e.from === selNode || e.to === selNode);

  return (
    <div
      className="relative mx-auto min-w-[780px] select-none"
      style={{ aspectRatio: `${VB_W} / ${VB_H}` }}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) setSel(null);
      }}
    >
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="absolute inset-0 h-full w-full"
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) setSel(null);
        }}
      >
        <defs>
          {Object.entries(COL).map(([k, c]) => (
            <marker key={k} id={`ar-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={c} />
            </marker>
          ))}
        </defs>
        {edges.map((e) => {
          const a = byId[e.from];
          const b = byId[e.to];
          if (!a || !b) return null;
          const g = geometry(a, b, e.curve ?? 0, e.labelAt);
          const look = edgeLook(e, mode, hour, maxV, b.kind === "human");
          const inTrace = traceEdges.has(e.id);
          const dim = trace ? !inTrace : (selNode !== null && !touches(e)) || (selEdge !== null && selEdge !== e.id);
          const color = inTrace ? COL.trace : look.color;
          const markerKey = inTrace
            ? "trace"
            : (Object.entries(COL).find(([, c]) => c === look.color)?.[0] ?? "grey");
          const dots = !trace && !e.notLive && !look.faint ? (e.v > 2000 ? 3 : e.v > 300 ? 2 : 1) : 0;
          const dur = mode === "speed" ? Math.min(9, 1.6 + Math.log10(latency(e, hour) + 1) * 1.4) : 3.2;
          return (
            <g
              key={e.id}
              className="cursor-pointer"
              opacity={dim ? 0.14 : look.faint ? 0.45 : 1}
              onClick={() => setSel({ kind: "edge", id: e.id })}
            >
              <path d={g.d} fill="none" stroke="transparent" strokeWidth={16} />
              <path
                d={g.d}
                fill="none"
                stroke={color}
                strokeOpacity={selEdge === e.id || curEdge === e.id ? 1 : 0.72}
                strokeWidth={inTrace ? (curEdge === e.id ? 5 : 3.5) : selEdge === e.id ? look.width + 1.5 : look.width}
                strokeDasharray={look.dash}
                strokeLinecap="round"
                markerEnd={`url(#ar-${markerKey})`}
              />
              {Array.from({ length: dots }, (_, i) => (
                <circle key={i} r="2.6" fill={color}>
                  <animateMotion dur={`${dur}s`} begin={`${(i * dur) / dots}s`} repeatCount="indefinite" path={g.d} />
                </circle>
              ))}
              {look.label && !(trace && !inTrace) && (
                <g transform={`translate(${g.lx},${g.ly})`}>
                  <rect
                    x={-(look.label.length * 3.3 + 7)}
                    y={-9}
                    width={look.label.length * 6.6 + 14}
                    height={18}
                    rx={9}
                    fill="var(--card)"
                    stroke={color}
                    strokeOpacity={0.35}
                  />
                  <text textAnchor="middle" y={4} fontSize={11} fill="var(--foreground)" className="tabular-nums">
                    {look.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      {nodes.map((n) => (
        <NodeView
          key={n.id}
          n={n}
          selected={selNode === n.id}
          dim={trace ? !visited.has(n.id) : selEdge !== null ? !edges.some((e) => e.id === selEdge && (e.from === n.id || e.to === n.id)) : false}
          current={curNode === n.id}
          onClick={() => setSel({ kind: "node", id: n.id })}
        />
      ))}
    </div>
  );
}

function NodeView({
  n,
  selected,
  dim,
  current,
  onClick,
}: {
  n: SwarmNode;
  selected: boolean;
  dim: boolean;
  current: boolean;
  onClick: () => void;
}) {
  const t = n.agent ? TEAMMATES.find((x) => x.id === n.agent) : undefined;
  const ring = selected ? "ring-2 ring-offset-2 ring-offset-card" : current ? "ring-4 ring-offset-2 ring-offset-card animate-pulse" : "";
  return (
    <button
      onClick={onClick}
      className={cn(
        "absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 transition-opacity",
        dim && "opacity-30",
      )}
      style={{ left: `${(n.x / VB_W) * 100}%`, top: `${(n.y / VB_H) * 100}%` }}
      aria-label={`${n.label}, ${n.sub}`}
    >
      <span className="relative">
        {n.kind === "agent" && t ? (
          <span
            className={cn(
              "grid h-[56px] w-[56px] place-items-center rounded-full border-2 bg-card shadow-sm",
              n.notLive ? "border-dashed border-muted-foreground/50 opacity-60" : "border-border",
              ring,
            )}
            style={{ ["--tw-ring-color" as string]: ACCENT }}
          >
            <AgentAvatar t={t} size={42} />
          </span>
        ) : n.kind === "human" ? (
          <span
            className={cn("grid h-11 w-11 rotate-45 place-items-center rounded-md border-2 border-amber-500/60 bg-amber-50 shadow-sm dark:bg-amber-950/40", ring)}
            style={{ ["--tw-ring-color" as string]: ACCENT }}
          >
            <User className="h-5 w-5 -rotate-45 text-amber-700 dark:text-amber-400" />
          </span>
        ) : (
          <span
            className={cn(
              "grid h-11 w-11 place-items-center rounded-lg border-2 bg-muted shadow-sm",
              n.degraded ? "border-amber-500 bg-amber-50 dark:bg-amber-950/40" : "border-border",
              ring,
            )}
            style={{ ["--tw-ring-color" as string]: ACCENT }}
          >
            <Database className={cn("h-5 w-5", n.degraded ? "text-amber-600" : "text-muted-foreground")} />
          </span>
        )}
        {(n.queue ?? 0) > 0 && (
          <span
            className={cn(
              "absolute -right-2 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10.5px] font-semibold tabular-nums text-white",
              (n.queue ?? 0) >= 30 ? "bg-amber-600" : "bg-slate-500",
            )}
          >
            {n.queue}
          </span>
        )}
      </span>
      <span className="whitespace-nowrap text-center leading-tight">
        <span className="block text-[12.5px] font-semibold">{n.label}</span>
        <span className={cn("block text-[11px]", n.degraded ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
          {n.notLive ? "Not live" : n.sub}
        </span>
      </span>
    </button>
  );
}

function Legend({ mode }: { mode: Mode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t px-4 py-2.5 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="h-4 w-4 rounded-full border-2 bg-card" /> Agent
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rotate-45 rounded-sm border-2 border-amber-500/60 bg-amber-50" /> People
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3.5 w-3.5 rounded border-2 bg-muted" /> System
      </span>
      <span className="flex items-center gap-1.5">
        <span className="grid h-4 min-w-4 place-items-center rounded-full bg-slate-500 px-1 text-[9px] font-semibold text-white">9</span> Waiting now
      </span>
      {mode === "flow" && (
        <>
          <Swatch c={COL.teal} t="Handled by agents" />
          <Swatch c={COL.amber} t="Escalated to people" />
        </>
      )}
      {mode === "speed" && (
        <>
          <Swatch c={COL.teal} t="Within target" />
          <Swatch c={COL.amber} t="Over target" />
          <Swatch c={COL.red} t="Over 3× target" />
        </>
      )}
      {mode === "exceptions" && (
        <>
          <Swatch c={COL.amber} t="Escalations and retries" />
          <Swatch c={COL.red} t="Blocks" />
        </>
      )}
      <span className="flex items-center gap-1.5">
        <svg width="22" height="6">
          <path d="M1 3H21" stroke={COL.grey} strokeWidth="1.5" strokeDasharray="4 3" />
        </svg>
        Not live yet
      </span>
      <span className="ml-auto">Click any agent or line for detail</span>
    </div>
  );
}
const Swatch = ({ c, t }: { c: string; t: string }) => (
  <span className="flex items-center gap-1.5">
    <span className="h-1 w-5 rounded-full" style={{ background: c }} /> {t}
  </span>
);

function Summary({ ws, hour, setHour }: { ws: SwarmWs; hour: number; setHour: (h: number) => void }) {
  const rcm = ws === "rcm";
  const stuck = LOAD.map((l, i) => Math.round((rcm ? 9 : 3) * l * (rcm ? PORTAL[i]! : 1)) + (rcm ? 3 : 1));
  const inFlight = Math.round((rcm ? 1240 : 380) * LOAD[hour]!);
  const e2e = rcm ? 52 * (1 + 0.06 * (PORTAL[hour]! - 1)) : 0.55 * (0.8 + 0.2 * LOAD[hour]!);
  const maxStuck = Math.max(...stuck);
  const tiles: [string, string, string][] = [
    ["In flight", fmtN(inFlight), rcm ? "Visits and claims moving through" : "Orders and disputes open"],
    ["Start to finish", fmtDur(e2e * 3600), rcm ? "Median, booked visit to claim submitted" : "Median, first contact to closed"],
    ["Handoffs per case", rcm ? "4.6" : "2.3", "Between agents, people and systems"],
    ["Stuck", fmtN(stuck[hour]!), "Waiting longer than target"],
  ];
  return (
    <section className="card-shadow rounded-xl border bg-card">
      <div className="grid grid-cols-2 divide-x border-b md:grid-cols-4">
        {tiles.map(([l, v, d], i) => (
          <div key={l} className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">{l}</div>
            <div className={cn("text-2xl font-semibold tabular-nums", i === 3 && stuck[hour]! > 20 && "text-amber-600")}>{v}</div>
            <div className="text-xs text-muted-foreground">{d}</div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 px-5 py-3">
        <div className="w-[150px] text-xs">
          <div className="font-semibold">Replay the last 24 hours</div>
          <div className="text-muted-foreground">
            {hourLabel(hour)}
            {hour !== 23 && (
              <button className="ml-2 text-primary hover:underline" onClick={() => setHour(23)}>
                Back to now
              </button>
            )}
          </div>
        </div>
        <div className="min-w-[320px] flex-1">
          <div className="flex h-9 items-end gap-[3px]" aria-hidden>
            {stuck.map((s, i) => (
              <button
                key={i}
                tabIndex={-1}
                onClick={() => setHour(i)}
                className={cn(
                  "flex-1 rounded-t-sm transition-colors",
                  i === hour ? "bg-emerald-500" : s > 20 ? "bg-amber-400/70 hover:bg-amber-500" : "bg-muted-foreground/25 hover:bg-muted-foreground/45",
                )}
                style={{ height: `${Math.max(10, (s / maxStuck) * 100)}%` }}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={23}
            value={hour}
            onChange={(e) => setHour(Number(e.target.value))}
            aria-label="Hour to replay"
            className="mt-1 w-full accent-emerald-600"
          />
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>{hourLabel(0)}</span>
            <span>{hourLabel(12)}</span>
            <span>Now</span>
          </div>
        </div>
        <p className="max-w-[230px] text-xs text-muted-foreground">
          {ws === "rcm"
            ? "Bars show stuck cases by hour. The payer portal slowdown built from 09:00 and peaked at 11:00."
            : "Bars show stuck cases by hour. Telecom load follows store hours."}
        </p>
      </div>
    </section>
  );
}

function Detail({
  ws,
  sel,
  setSel,
  nodes,
  edges,
  hour,
}: {
  ws: SwarmWs;
  sel: Sel;
  setSel: (s: Sel) => void;
  nodes: SwarmNode[];
  edges: SwarmEdge[];
  hour: number;
}) {
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  if (!sel) return null;
  const close = (
    <button onClick={() => setSel(null)} className="rounded-md p-1 text-muted-foreground hover:bg-muted" aria-label="Close">
      <X className="h-4 w-4" />
    </button>
  );
  if (sel.kind === "edge") {
    const e = edges.find((x) => x.id === sel.id);
    if (!e) return null;
    const l = latency(e, hour);
    const ok = Math.max(0, e.v - e.esc - e.block);
    return (
      <div>
        <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
          <div>
            <div className="text-xs text-muted-foreground">Handoff</div>
            <h3 className="text-[15px] font-semibold">{e.label}</h3>
            <div className="mt-1 flex items-center gap-1.5 text-sm">
              <NodeLink id={e.from} name={name(e.from)} setSel={setSel} /> <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />{" "}
              <NodeLink id={e.to} name={name(e.to)} setSel={setSel} />
            </div>
          </div>
          {close}
        </div>
        {e.notLive ? (
          <p className="p-5 text-sm text-muted-foreground">
            Not live yet. About {fmtN(e.v)} a week are handled by people today.
          </p>
        ) : (
          <div className="space-y-4 p-5">
            <div className="grid grid-cols-2 gap-3">
              <Mini l="Last 7 days" v={fmtN(e.v)} />
              <Mini
                l={`Median at ${hourLabel(hour).toLowerCase()}`}
                v={fmtDur(l)}
                sub={`Target ${fmtDur(e.sla)}`}
                warn={l > e.sla}
              />
            </div>
            {(e.esc > 0 || e.block > 0) && (
              <div>
                <div className="mb-1 flex h-2 overflow-hidden rounded-full bg-muted">
                  <span style={{ width: `${(ok / e.v) * 100}%`, background: COL.teal }} />
                  <span style={{ width: `${(e.esc / e.v) * 100}%`, background: COL.amber }} />
                  <span style={{ width: `${Math.max(1, (e.block / e.v) * 100)}%`, background: COL.red }} />
                </div>
                <div className="text-xs text-muted-foreground">
                  {e.esc > 0 && `${fmtN(e.esc)} to people`} {e.block > 0 && `· ${e.block} blocked`}
                </div>
              </div>
            )}
            {e.retries ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                {fmtN(e.retries)} automatic retries this week while payer portals are slow.
              </p>
            ) : null}
            <Block t="What is handed over">
              <div className="flex flex-wrap gap-1.5">
                {e.payload.map((p) => (
                  <span key={p} className="rounded-md bg-muted px-2 py-0.5 text-xs">
                    {p}
                  </span>
                ))}
              </div>
            </Block>
            {e.rules && <RulesList ids={e.rules} />}
            {e.examples && (
              <Block t="Recent cases">
                <ul className="space-y-1.5 text-sm">
                  {e.examples.map((x) => (
                    <li key={x.id + x.text}>
                      <span className="font-mono text-xs text-muted-foreground">{x.id}</span> {x.text}
                      <span className="block text-xs text-muted-foreground">{x.outcome}</span>
                    </li>
                  ))}
                </ul>
              </Block>
            )}
          </div>
        )}
      </div>
    );
  }
  const n = nodes.find((x) => x.id === sel.id);
  if (!n) return null;
  const t = n.agent ? TEAMMATES.find((x) => x.id === n.agent) : undefined;
  const ins = edges.filter((e) => e.to === n.id);
  const outs = edges.filter((e) => e.from === n.id);
  const rules = n.agent ? RULES.filter((r) => r.agents.includes(n.agent!)).map((r) => r.id) : [];
  return (
    <div>
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div className="flex items-center gap-3">
          {t ? (
            <AgentAvatar t={t} size={40} />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-muted">
              {n.kind === "human" ? <User className="h-5 w-5" /> : <Database className="h-5 w-5" />}
            </span>
          )}
          <div>
            <h3 className="text-[15px] font-semibold">{t?.name ?? n.label}</h3>
            <div className="text-xs text-muted-foreground">
              {t?.role ?? (n.kind === "human" ? "People" : "System")}
              {t && <> · {t.stage}</>}
            </div>
          </div>
        </div>
        {close}
      </div>
      <div className="space-y-4 p-5">
        {n.notLive && <p className="text-sm text-muted-foreground">{n.notLive}</p>}
        {n.degraded && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            {n.degraded}
          </p>
        )}
        {n.detail && <p className="text-sm text-muted-foreground">{n.detail}</p>}
        {(n.queue !== undefined || n.concurrency || t) && !n.notLive && (
          <div className="grid grid-cols-2 gap-3">
            {n.queue !== undefined && <Mini l="Waiting now" v={String(n.queue)} warn={n.queue >= 30} />}
            {t && <Mini l="Decisions, 7 days" v={fmtN(t.sample.decisions)} sub={`${t.sample.escalated}% escalated`} />}
            {n.concurrency && (
              <div className="col-span-2 text-xs text-muted-foreground">Works on {n.concurrency}</div>
            )}
          </div>
        )}
        {ins.length > 0 && <Flows t="Comes in from" list={ins} other={(e) => e.from} name={name} setSel={setSel} />}
        {outs.length > 0 && <Flows t="Goes out to" list={outs} other={(e) => e.to} name={name} setSel={setSel} />}
        {rules.length > 0 && <RulesList ids={rules} />}
        {t && (
          <Link
            to="/agents/$agentId"
            params={{ agentId: t.id }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Open {t.name}'s page <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

function HotSpots({ ws, setSel }: { ws: SwarmWs; setSel: (s: Sel) => void }) {
  const hot: [string, string, Sel][] =
    ws === "rcm"
      ? [
          ["Payer portals are slow", "Auth requests take 41 min against a 15 min target", { kind: "edge", id: "ari-portal" }],
          ["Ari has 38 waiting", "The queue behind the slow portals", { kind: "node", id: "ari" }],
          ["Denials loop back to Clara", "410 corrected and resubmitted this week", { kind: "edge", id: "victor-clara" }],
        ]
      : [
          ["3 blocks at B2C Sales", "Discount cap or reused promo codes", { kind: "edge", id: "sales-hc" }],
          ["Billing disputes escalate 17%", "Above the 12% target, in canary", { kind: "edge", id: "billtm-hc" }],
          ["Fault triage is not live", "NOC engineers triage alarms today", { kind: "node", id: "tm-fault" }],
        ];
  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-4 py-2.5">
      <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Where to look</span>
      {hot.map(([t, d, s]) => (
        <Tip key={t} label={t} desc={d}>
          <button
            onClick={() => setSel(s)}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-card px-3 py-1 text-[13px] hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            {t}
          </button>
        </Tip>
      ))}
      <span className="ml-auto text-xs text-muted-foreground">
        Read-only. Handoffs change through{" "}
        <Link to="/control-centre/rules" className="text-primary hover:underline">
          Rules
        </Link>
      </span>
    </div>
  );
}

function NodeLink({ id, name, setSel }: { id: string; name: string; setSel: (s: Sel) => void }) {
  return (
    <button onClick={() => setSel({ kind: "node", id })} className="font-medium hover:underline">
      {name}
    </button>
  );
}
function Mini({ l, v, sub, warn }: { l: string; v: string; sub?: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border p-2.5">
      <div className="text-[11px] text-muted-foreground">{l}</div>
      <div className={cn("text-lg font-semibold tabular-nums", warn && "text-amber-600")}>{v}</div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
function Block({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t}</div>
      {children}
    </div>
  );
}
function Flows({
  t,
  list,
  other,
  name,
  setSel,
}: {
  t: string;
  list: SwarmEdge[];
  other: (e: SwarmEdge) => string;
  name: (id: string) => string;
  setSel: (s: Sel) => void;
}) {
  return (
    <Block t={t}>
      <ul className="divide-y rounded-lg border">
        {list.map((e) => (
          <li key={e.id}>
            <button
              onClick={() => setSel({ kind: "edge", id: e.id })}
              className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm hover:bg-muted/50"
            >
              <span className="truncate">
                {name(other(e))} <span className="text-xs text-muted-foreground">· {e.label}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {e.notLive ? "not live" : fmtN(e.v)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Block>
  );
}
function RulesList({ ids }: { ids: string[] }) {
  return (
    <Block t="Rules that govern it">
      <div className="flex flex-wrap gap-1.5">
        {ids.map((id) => {
          const r = RULES.find((x) => x.id === id);
          return (
            <Tip key={id} label={id} desc={r?.name}>
              <Link
                to="/agents/core/$engine"
                params={{ engine: "cognitive-core" }}
                className="rounded-md border px-2 py-0.5 font-mono text-xs text-primary hover:bg-muted"
              >
                {id}
              </Link>
            </Tip>
          );
        })}
      </div>
    </Block>
  );
}

function TraceTimeline({
  trace,
  step,
  setStep,
  playing,
  setPlaying,
  onClose,
  nodes,
}: {
  trace: (typeof TRACES)[number];
  step: number;
  setStep: (s: number) => void;
  playing: boolean;
  setPlaying: (p: boolean) => void;
  onClose: () => void;
  nodes: SwarmNode[];
}) {
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
        <RouteIcon className="h-4 w-4" style={{ color: ACCENT }} />
        <div className="min-w-0 flex-1">
          <span className="font-mono text-sm text-primary">{trace.id}</span>{" "}
          <span className="text-sm font-medium">{trace.title}</span>
          <span className="ml-2 text-xs text-muted-foreground">
            {trace.steps.length} steps · {trace.total} start to finish
          </span>
        </div>
        <div className="flex items-center gap-1">
          <IconBtn label="Previous step" onClick={() => setStep(Math.max(0, step - 1))}>
            <ChevronLeft className="h-4 w-4" />
          </IconBtn>
          <IconBtn label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </IconBtn>
          <IconBtn label="Next step" onClick={() => setStep(Math.min(trace.steps.length - 1, step + 1))}>
            <ChevronRight className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="Close trace" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconBtn>
        </div>
      </div>
      <ol className="flex gap-0 overflow-x-auto px-5 py-4">
        {trace.steps.map((s, i) => (
          <li key={i} className="relative min-w-[150px] flex-1 pr-3">
            <button onClick={() => setStep(i)} className="block w-full text-left">
              <span className="flex items-center">
                <span
                  className={cn(
                    "z-10 h-3 w-3 shrink-0 rounded-full border-2",
                    i <= step ? "border-transparent" : "border-muted-foreground/40 bg-card",
                    i === step && "ring-4 ring-emerald-500/25",
                  )}
                  style={i <= step ? { background: s.tone === "esc" ? COL.amber : ACCENT } : undefined}
                />
                {i < trace.steps.length - 1 && (
                  <span className="h-0.5 flex-1" style={{ background: i < step ? ACCENT : "var(--border)" }} />
                )}
              </span>
              <span className={cn("mt-2 block text-[11px] tabular-nums text-muted-foreground", i === step && "text-foreground")}>
                {s.at}
              </span>
              <span className={cn("block text-sm font-medium", i > step && "text-muted-foreground")}>{name(s.node)}</span>
              <span className={cn("block text-xs", i > step ? "text-muted-foreground/70" : "text-muted-foreground")}>
                {s.what}
              </span>
              {s.rule && (
                <span className="mt-1 inline-block rounded bg-muted px-1.5 font-mono text-[10.5px] text-primary">{s.rule}</span>
              )}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tip label={label}>
      <button onClick={onClick} aria-label={label} className="rounded-md border p-1.5 hover:bg-muted">
        {children}
      </button>
    </Tip>
  );
}

