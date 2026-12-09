import { useEffect, useRef } from "react";

/**
 * A slow field of nodes and connections for the sign-in screen. Nodes drift, nearby ones link,
 * and now and then a signal travels along a link. Stills itself when reduced motion is on.
 */
export function NodeField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const teal = [45, 212, 191];
    const LINK = 165;
    type N = { x: number; y: number; vx: number; vy: number; r: number; hub: boolean };
    type Pulse = { a: number; b: number; t: number; speed: number };
    let nodes: N[] = [];
    let pulses: Pulse[] = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();

    const seed = () => {
      const count = Math.round(Math.min(120, Math.max(36, (w * h) / 8500)));
      nodes = Array.from({ length: count }, () => {
        const hub = Math.random() < 0.12;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.12,
          vy: (Math.random() - 0.5) * 0.12,
          r: hub ? 2.4 : 1.3 + Math.random() * 0.7,
          hub,
        };
      });
      pulses = [];
    };
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const box = canvas.getBoundingClientRect();
      w = box.width;
      h = box.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const draw = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      ctx.clearRect(0, 0, w, h);
      if (!still) {
        for (const n of nodes) {
          n.x += n.vx * dt * 0.06;
          n.y += n.vy * dt * 0.06;
          if (n.x < -20) n.x = w + 20;
          if (n.x > w + 20) n.x = -20;
          if (n.y < -20) n.y = h + 20;
          if (n.y > h + 20) n.y = -20;
        }
      }
      // Links, fading with distance.
      const links: [number, number][] = [];
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]!;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]!;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d > LINK) continue;
          links.push([i, j]);
          const o = (1 - d / LINK) * (a.hub || b.hub ? 0.32 : 0.16);
          ctx.strokeStyle = `rgba(${teal.join(",")},${o})`;
          ctx.lineWidth = a.hub || b.hub ? 0.9 : 0.6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      // Signals travelling along links.
      if (!still && links.length && pulses.length < 7 && Math.random() < 0.025) {
        const [a, b] = links[Math.floor(Math.random() * links.length)]!;
        pulses.push({ a, b, t: 0, speed: 0.00035 + Math.random() * 0.0003 });
      }
      pulses = pulses.filter((p) => {
        p.t += p.speed * dt;
        const a = nodes[p.a]!;
        const b = nodes[p.b]!;
        if (p.t >= 1 || Math.hypot(a.x - b.x, a.y - b.y) > LINK) return false;
        const x = a.x + (b.x - a.x) * p.t;
        const y = a.y + (b.y - a.y) * p.t;
        const fade = Math.sin(Math.PI * p.t);
        const g = ctx.createRadialGradient(x, y, 0, x, y, 7);
        g.addColorStop(0, `rgba(${teal.join(",")},${0.7 * fade})`);
        g.addColorStop(1, `rgba(${teal.join(",")},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        return true;
      });
      // Nodes.
      for (const n of nodes) {
        if (n.hub) {
          ctx.fillStyle = `rgba(${teal.join(",")},0.12)`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = n.hub ? `rgba(${teal.join(",")},0.85)` : "rgba(226,232,240,0.45)";
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!still) raf = requestAnimationFrame(draw);
    };

    size();
    const ro = new ResizeObserver(() => {
      size();
      if (still) draw(performance.now());
    });
    ro.observe(canvas);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return <canvas ref={ref} aria-hidden className={className} />;
}
