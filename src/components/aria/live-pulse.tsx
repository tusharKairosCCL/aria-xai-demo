import { Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { ENGINES } from "@/lib/aria-data";

/**
 * Animated, illustrative view of decisions flowing through the six Aria Core subsystems.
 * Sample animation only: it is not driven by live data.
 */
const NODES = [
  { x: 0.13, y: 0.5 },
  { x: 0.33, y: 0.24 },
  { x: 0.33, y: 0.76 },
  { x: 0.53, y: 0.5 },
  { x: 0.73, y: 0.24 },
  { x: 0.73, y: 0.76 },
];
// Order a decision travels in: Interface → Cognitive → Knowledge → Swarm → Motivation → Sentinel.
const PATH_SLUGS = [
  "anthropomorphic-interface",
  "cognitive-core",
  "knowledge-fabric",
  "swarm-orchestrator",
  "motivation-engine",
  "governance-sentinel",
] as const;
const EDGES: [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 3],
  [3, 4],
  [3, 5],
  [4, 5],
];
const OUT = { x: 0.93, y: 0.42 };
const ESC = { x: 0.93, y: 0.86 };

type Dot = { route: { x: number; y: number }[]; t: number; speed: number; esc: boolean };

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function LivePulse({ height = 280 }: { height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

    const dots: Dot[] = [];
    const spawn = () => {
      const a = Math.random() < 0.5 ? 1 : 2;
      const b = Math.random() < 0.5 ? 4 : 5;
      const esc = Math.random() < 0.09;
      const route = [NODES[0]!, NODES[a]!, NODES[3]!, NODES[b]!];
      route.push(esc ? ESC : OUT);
      dots.push({ route, t: 0, speed: 0.0035 + Math.random() * 0.003, esc });
    };

    const draw = () => {
      const bg = cssVar("--pulse-bg");
      const line = cssVar("--pulse-line");
      const dotC = cssVar("--pulse-dot");
      const ink = cssVar("--pulse-ink");
      const escC = cssVar("--pulse-esc");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line;
      ctx.lineWidth = 1.5;
      for (const [i, j] of EDGES) {
        ctx.beginPath();
        ctx.moveTo(NODES[i]!.x * w, NODES[i]!.y * h);
        ctx.lineTo(NODES[j]!.x * w, NODES[j]!.y * h);
        ctx.stroke();
      }
      for (const end of [OUT, ESC]) {
        for (const k of [4, 5]) {
          ctx.beginPath();
          ctx.moveTo(NODES[k]!.x * w, NODES[k]!.y * h);
          ctx.lineTo(end.x * w, end.y * h);
          ctx.stroke();
        }
      }
      if (!reduce && Math.random() < 0.22) spawn();
      for (let i = dots.length - 1; i >= 0; i--) {
        const d = dots[i]!;
        d.t += d.speed;
        const seg = Math.floor(d.t);
        if (seg >= d.route.length - 1) {
          dots.splice(i, 1);
          continue;
        }
        const f = d.t - seg;
        const a = d.route[seg]!;
        const b = d.route[seg + 1]!;
        const x = (a.x + (b.x - a.x) * f) * w;
        const y = (a.y + (b.y - a.y) * f) * h;
        ctx.beginPath();
        ctx.fillStyle = d.esc ? escC : dotC;
        ctx.globalAlpha = 0.9;
        ctx.arc(x, y, d.esc ? 3 : 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.font = "500 11px 'IBM Plex Sans', sans-serif";
      ctx.fillStyle = ink;
      ctx.textAlign = "right";
      ctx.fillText("Resolved", w - 10, OUT.y * h - 10);
      ctx.fillStyle = escC;
      ctx.fillText("Escalated to a person", w - 10, Math.min(ESC.y * h + 18, h - 8));
      raf = requestAnimationFrame(draw);
    };
    if (reduce) for (let i = 0; i < 40; i++) spawn();
    draw();
    if (reduce) cancelAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-xl" style={{ height }}>
      <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />
      {PATH_SLUGS.map((slug, i) => {
        const e = ENGINES.find((x) => x.slug === slug)!;
        const n = NODES[i]!;
        return (
          <Link
            key={slug}
            to="/agents/core/$engine"
            params={{ engine: slug }}
            className="absolute max-w-[118px] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-white/10 bg-[#0f2034]/90 px-2.5 py-1.5 text-center text-[11px] font-medium leading-tight text-[#dfe7f1] shadow-lg backdrop-blur transition-colors hover:border-[#7dd3e3]/60"
            style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%` }}
          >
            <span className="block font-mono text-[10px] text-[#7dd3e3]">
              0{ENGINES.indexOf(e) + 1}
            </span>
            {e.name}
          </Link>
        );
      })}
    </div>
  );
}
