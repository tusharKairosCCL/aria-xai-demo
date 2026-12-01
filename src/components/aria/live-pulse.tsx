import { Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { ENGINES, type EngineSlug } from "@/lib/aria-data";

/**
 * Simulated view of decisions flowing through Aria Synapse, left to right.
 * Volumes and outcome mix come from the sample figures passed in; nothing here is live data.
 */

type Pt = { x: number; y: number };
type Seg = { a: Pt; c?: Pt; b: Pt; node?: NodeKey };
type NodeKey = "in" | "iface" | "core" | "fabric" | "swarm" | "sentinel" | "motivation";
type Outcome = "ok" | "esc" | "block";

const N: Record<NodeKey, Pt> = {
  in: { x: 0.03, y: 0.44 },
  iface: { x: 0.15, y: 0.44 },
  core: { x: 0.32, y: 0.44 },
  fabric: { x: 0.32, y: 0.12 },
  swarm: { x: 0.49, y: 0.44 },
  sentinel: { x: 0.66, y: 0.44 },
  motivation: { x: 0.49, y: 0.8 },
};
const EXIT: Record<Outcome, Pt> = {
  ok: { x: 0.86, y: 0.18 },
  block: { x: 0.86, y: 0.44 },
  esc: { x: 0.86, y: 0.7 },
};
const SLUG: Partial<Record<NodeKey, EngineSlug>> = {
  iface: "anthropomorphic-interface",
  core: "cognitive-core",
  fabric: "knowledge-fabric",
  swarm: "swarm-orchestrator",
  sentinel: "governance-sentinel",
  motivation: "motivation-engine",
};
const SUB: Partial<Record<NodeKey, string>> = {
  iface: "Intake",
  core: "Reasoning",
  fabric: "Lookup",
  swarm: "Execution",
  sentinel: "Gate",
  motivation: "Learning loop",
};
const exitCtrl = (o: Outcome): Pt => ({ x: 0.77, y: EXIT[o].y });
const LOOP: Seg[] = [
  // Escalated decisions are settled by a person; Motivation Engine learns from those expert decisions.
  { a: EXIT.esc, c: { x: 0.74, y: 0.86 }, b: N.motivation },
  { a: N.motivation, c: { x: 0.36, y: 0.84 }, b: N.core, node: "core" },
];

function route(outcome: Outcome, lookup: boolean): Seg[] {
  const r: Seg[] = [
    { a: N.in, b: N.iface, node: "iface" },
    { a: N.iface, b: N.core, node: "core" },
  ];
  if (lookup) {
    r.push({ a: N.core, c: { x: 0.27, y: 0.24 }, b: N.fabric, node: "fabric" });
    r.push({ a: N.fabric, c: { x: 0.37, y: 0.24 }, b: N.core, node: "core" });
  }
  r.push({ a: N.core, b: N.swarm, node: "swarm" }, { a: N.swarm, b: N.sentinel, node: "sentinel" });
  r.push({ a: N.sentinel, c: exitCtrl(outcome), b: EXIT[outcome] });
  return r;
}

function at(s: Seg, t: number): Pt {
  if (!s.c) return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t };
  const u = 1 - t;
  return {
    x: u * u * s.a.x + 2 * u * t * s.c.x + t * t * s.b.x,
    y: u * u * s.a.y + 2 * u * t * s.c.y + t * t * s.b.y,
  };
}

type Dot = { segs: Seg[]; t: number; speed: number; kind: Outcome | "learn" };

const cssVar = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

export function LivePulse({
  perHour,
  escalationRate,
  blockRate,
  height = 250,
}: {
  /** Sample decisions per hour in scope; also the starting counter total. */
  perHour: number;
  /** Share of decisions escalated to a person, 0–1. */
  escalationRate: number;
  /** Share of decisions blocked by a guardrail, 0–1 (boosted slightly so blocks are visible). */
  blockRate: number;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const counters = useRef<Record<Outcome, HTMLSpanElement | null>>({
    ok: null,
    esc: null,
    block: null,
  });
  const base: Record<Outcome, number> = {
    esc: Math.round(perHour * escalationRate),
    block: Math.round(perHour * blockRate),
    ok: 0,
  };
  base.ok = Math.max(0, perHour - base.esc - base.block);
  const summary = `Simulated from sample volumes. In the last hour about ${perHour} decisions: ${base.ok} resolved, ${base.esc} escalated to a person, ${base.block} blocked by a guardrail.`;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const counts = { ...base };
    for (const o of ["ok", "esc", "block"] as Outcome[]) {
      const el = counters.current[o];
      if (el) el.textContent = counts[o].toLocaleString("en-US");
    }
    let raf = 0;
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const glow: Partial<Record<NodeKey, number>> = {};
    const flash: { at: number }[] = [];
    const dots: Dot[] = [];
    const visibleBlock = Math.max(blockRate, 0.006);
    const spawn = () => {
      const r = Math.random();
      const kind: Outcome =
        r < visibleBlock ? "block" : r < visibleBlock + escalationRate ? "esc" : "ok";
      dots.push({
        segs: route(kind, Math.random() < 0.55),
        t: 0,
        speed: 0.016 + Math.random() * 0.008,
        kind,
      });
    };
    const spawnLearn = () => dots.push({ segs: LOOP, t: 0, speed: 0.009, kind: "learn" });

    const P = (p: Pt) => [p.x * w, p.y * h] as const;
    const path = (s: Seg) => {
      ctx.beginPath();
      ctx.moveTo(...P(s.a));
      if (s.c) ctx.quadraticCurveTo(...P(s.c), ...P(s.b));
      else ctx.lineTo(...P(s.b));
      ctx.stroke();
    };

    const draw = (now: number) => {
      const c = {
        bg: cssVar("--pulse-bg"),
        line: cssVar("--pulse-line"),
        dot: cssVar("--pulse-dot"),
        ok: cssVar("--pulse-ok"),
        esc: cssVar("--pulse-esc"),
        block: cssVar("--pulse-block"),
        learn: cssVar("--pulse-learn"),
      };
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, w, h);

      // Paths
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = c.line;
      ctx.setLineDash([]);
      for (const s of route("ok", true).slice(0, 6)) path(s);
      for (const o of ["ok", "esc", "block"] as Outcome[]) {
        ctx.strokeStyle = o === "ok" ? c.line : o === "esc" ? `${c.esc}55` : `${c.block}55`;
        path({ a: N.sentinel, c: exitCtrl(o), b: EXIT[o] });
      }
      ctx.strokeStyle = `${c.learn}66`;
      ctx.setLineDash([4, 5]);
      for (const s of LOOP) path(s);
      ctx.setLineDash([]);

      // Node glows
      for (const [k, t0] of Object.entries(glow) as [NodeKey, number][]) {
        const age = (now - t0) / 450;
        if (age > 1) continue;
        const [x, y] = P(N[k]);
        const g = ctx.createRadialGradient(x, y, 0, x, y, 34);
        g.addColorStop(0, `rgba(125,211,227,${0.28 * (1 - age)})`);
        g.addColorStop(1, "rgba(125,211,227,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - 36, y - 36, 72, 72);
      }
      for (let i = flash.length - 1; i >= 0; i--) {
        const age = (now - flash[i]!.at) / 600;
        if (age > 1) {
          flash.splice(i, 1);
          continue;
        }
        const [x, y] = P(N.sentinel);
        ctx.strokeStyle = c.block;
        ctx.globalAlpha = 1 - age;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 12 + age * 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1.5;
      }

      // Nodes: small rings that brighten as a dot passes
      for (const k of Object.keys(SLUG) as NodeKey[]) {
        const [x, y] = P(N[k]);
        const t0 = glow[k];
        const lit = t0 ? Math.max(0, 1 - (now - t0) / 450) : 0;
        const r = k === "sentinel" ? 9 : k === "motivation" ? 6 : 7;
        ctx.fillStyle = c.bg;
        ctx.beginPath();
        ctx.arc(x, y, r + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = k === "sentinel" ? 2.5 : 2;
        ctx.strokeStyle = k === "motivation" ? c.learn : c.dot;
        ctx.globalAlpha = 0.55 + 0.45 * lit;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = k === "motivation" ? c.learn : c.dot;
        ctx.globalAlpha = 0.25 + 0.75 * lit;
        ctx.beginPath();
        ctx.arc(x, y, r - 3.5, 0, Math.PI * 2);
        ctx.fill();
        if (k === "sentinel") {
          // Gate marks either side of the Sentinel node
          ctx.globalAlpha = 0.6;
          ctx.fillRect(x - 1, y - r - 9, 2, 5);
          ctx.fillRect(x - 1, y + r + 4, 2, 5);
        }
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = 1.5;

      // Dots
      if (!reduce) {
        if (Math.random() < 0.2) spawn();
      }
      for (let i = dots.length - 1; i >= 0; i--) {
        const d = dots[i]!;
        const before = Math.floor(d.t);
        d.t += d.speed * (d.segs[Math.floor(d.t)]?.c ? 1.4 : 1);
        const idx = Math.floor(d.t);
        if (idx !== before) {
          const passed = d.segs[before]?.node;
          if (passed) glow[passed] = now;
          if (d.kind === "block" && d.segs[before]?.node === "sentinel") flash.push({ at: now });
        }
        if (idx >= d.segs.length) {
          if (d.kind !== "learn") {
            counts[d.kind] += 1;
            if (d.kind === "esc" && Math.random() < 0.6) spawnLearn();
            const el = counters.current[d.kind];
            if (el) el.textContent = counts[d.kind].toLocaleString("en-US");
          }
          dots.splice(i, 1);
          continue;
        }
        const seg = d.segs[idx]!;
        // Color shows the outcome once the dot leaves the Sentinel gate.
        const leaving = d.kind !== "learn" && idx === d.segs.length - 1;
        const col =
          d.kind === "learn"
            ? c.learn
            : !leaving
              ? c.dot
              : d.kind === "ok"
                ? c.ok
                : d.kind === "esc"
                  ? c.esc
                  : c.block;
        const [x, y] = P(at(seg, d.t - idx));
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, d.kind === "ok" ? 2.2 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perHour, escalationRate, blockRate]);

  const nodeKeys = Object.keys(SLUG) as NodeKey[];
  return (
    <div
      className="relative overflow-hidden rounded-xl"
      style={{ height, background: "var(--pulse-bg)" }}
      role="img"
      aria-label={summary}
    >
      <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />
      <span
        className="absolute -translate-x-1/2 -translate-y-1/2 text-center text-[11px] leading-tight text-[var(--pulse-ink)]/70"
        style={{ left: `${N.in.x * 100 + 1}%`, top: `${N.in.y * 100 - 11}%` }}
        aria-hidden
      >
        Requests
      </span>
      {nodeKeys.map((k) => {
        const e = ENGINES.find((x) => x.slug === SLUG[k])!;
        const num = String(ENGINES.indexOf(e) + 1).padStart(2, "0");
        const above = k === "fabric";
        return (
          <Link
            key={k}
            to="/agents/core/$engine"
            params={{ engine: e.slug }}
            title={`${e.name} · ${SUB[k]} · ${e.short}`}
            className="group absolute flex flex-col items-center outline-none"
            style={{
              left: `${N[k].x * 100}%`,
              top: `${N[k].y * 100}%`,
              transform: `translate(-50%, ${above ? "calc(-100% + 14px)" : "-14px"})`,
            }}
          >
            {above && <NodeLabel num={num} name={e.name} />}
            <span className="h-7 w-7 rounded-full ring-[#7dd3e3]/0 transition group-hover:ring-2 group-hover:ring-[#7dd3e3]/50 group-focus-visible:ring-2 group-focus-visible:ring-[#7dd3e3]" />
            {!above && <NodeLabel num={num} name={e.name} />}
          </Link>
        );
      })}
      <span
        className="absolute -translate-x-full text-right text-[10px] leading-tight text-[var(--pulse-learn)]"
        style={{ left: "35%", top: "68%" }}
        aria-hidden
      >
        proposes procedures
        <br />→ Approvals
      </span>
      <span
        className="absolute -translate-x-1/2 text-[10px] text-[var(--pulse-learn)]"
        style={{ left: "70%", top: "88%" }}
        aria-hidden
      >
        learns from expert decisions
      </span>
      {(["ok", "esc", "block"] as Outcome[]).map((o) => (
        <div
          key={o}
          className="absolute flex -translate-y-1/2 items-center gap-2"
          style={{ left: `${EXIT[o].x * 100}%`, top: `${EXIT[o].y * 100}%` }}
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{
              background: `var(--pulse-${o === "ok" ? "ok" : o === "esc" ? "esc" : "block"})`,
            }}
          />
          <span className="leading-tight">
            <span
              ref={(el) => {
                counters.current[o] = el;
              }}
              className="block font-mono text-[15px] font-semibold tabular-nums text-[#eef3f9]"
            >
              {base[o].toLocaleString("en-US")}
            </span>
            <span className="block text-[10.5px] text-[#9fb0c4]">
              {o === "ok" ? "Resolved" : o === "esc" ? "Escalated" : "Blocked"}
            </span>
          </span>
        </div>
      ))}
      <div className="absolute bottom-2 left-3 flex gap-3 text-[10.5px] text-[#9fb0c4]" aria-hidden>
        <Legend c="--pulse-dot">In progress</Legend>
        <Legend c="--pulse-ok">Resolved</Legend>
        <Legend c="--pulse-esc">Escalated</Legend>
        <Legend c="--pulse-block">Blocked</Legend>
        <Legend c="--pulse-learn">Learning</Legend>
      </div>
    </div>
  );
}

function Legend({ c, children }: { c: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: `var(${c})` }} />
      {children}
    </span>
  );
}

function NodeLabel({ num, name }: { num: string; name: string }) {
  return (
    <span className="mt-0.5 mb-0.5 whitespace-nowrap text-center text-[11px] leading-tight text-[#9fb0c4] transition-colors group-hover:text-[#eef3f9]">
      <span className="mr-1 font-mono text-[10px] text-[#7dd3e3]/80">{num}</span>
      {name}
    </span>
  );
}
