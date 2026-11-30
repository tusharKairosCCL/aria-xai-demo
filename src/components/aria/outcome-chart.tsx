import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";

// Illustrative sample series for the Overview outcome chart. Not drawn from any real system.
type Ws = "rcm" | "telecom";
type Series = {
  metric: string;
  unit: string;
  volumeLabel: string;
  target: number;
  values: number[];
  volumes: number[];
  reasonTitle: string;
  reasons: { label: string; share: number; agent: string; agentName: string }[];
  releases: Record<number, { title: string; agent: string }>;
};

const WEEK0 = new Date(Date.UTC(2026, 8, 14)); // w/c 14 Sep 2026; 12 weeks to w/c 30 Nov
const weekLabel = (i: number) =>
  new Date(WEEK0.getTime() + i * 7 * 864e5).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

const SERIES: Record<Ws, Series> = {
  rcm: {
    metric: "Clean claims rate",
    unit: "%",
    volumeLabel: "claims submitted",
    target: 92,
    values: [88.1, 88.6, 89.4, 89.0, 90.2, 91.1, 90.7, 91.8, 92.4, 92.1, 93.0, 93.4],
    volumes: [3720, 3810, 3790, 3880, 3905, 3960, 4010, 3985, 4040, 4075, 4090, 4112],
    reasonTitle: "Why claims were not clean",
    reasons: [
      {
        label: "Missing prior auth",
        share: 44,
        agent: "tm-denials",
        agentName: "Denial Prevention",
      },
      { label: "Invalid CPT or modifier", share: 33, agent: "tm-claims", agentName: "Claims" },
      {
        label: "Eligibility mismatch",
        share: 23,
        agent: "tm-eligibility",
        agentName: "Eligibility",
      },
    ],
    releases: {
      3: { title: "Claims Teammate 1.1.0 to Production", agent: "tm-claims" },
      8: { title: "Denial Prevention 0.9.0 to Canary", agent: "tm-denials" },
    },
  },
  telecom: {
    metric: "First-contact resolution",
    unit: "%",
    volumeLabel: "customer contacts",
    target: 77,
    values: [71.2, 72.0, 71.6, 73.1, 74.0, 73.8, 75.2, 75.9, 76.4, 77.1, 76.8, 78.0],
    volumes: [6210, 6180, 6330, 6290, 6405, 6380, 6460, 6520, 6590, 6610, 6650, 6728],
    reasonTitle: "Why contacts needed a follow-up",
    reasons: [
      {
        label: "Billing adjustment needed",
        share: 47,
        agent: "tm-billing",
        agentName: "Billing Dispute",
      },
      { label: "Plan change needs approval", share: 31, agent: "tm-sales", agentName: "B2C Sales" },
      {
        label: "Network fault follow-up",
        share: 22,
        agent: "tm-fault",
        agentName: "Network Fault Triage",
      },
    ],
    releases: {
      3: { title: "B2C Sales 1.4.0 to Production", agent: "tm-sales" },
      8: { title: "Billing Dispute 0.8.2 to Canary", agent: "tm-billing" },
    },
  },
};

/** Small, deterministic week-to-week drift in reason mix so drill-downs differ per week. */
function reasonsFor(s: Series, i: number) {
  const drift = [((i * 7) % 5) - 2, ((i * 3) % 5) - 2];
  const a = s.reasons[0]!.share + drift[0]!;
  const b = s.reasons[1]!.share + drift[1]!;
  return [
    { ...s.reasons[0]!, share: a },
    { ...s.reasons[1]!, share: b },
    { ...s.reasons[2]!, share: 100 - a - b },
  ];
}

export function OutcomeChart({ workspace }: { workspace: "all" | Ws }) {
  const [tab, setTab] = useState<Ws>(workspace === "telecom" ? "telecom" : "rcm");
  const ws: Ws = workspace === "all" ? tab : workspace;
  const s = SERIES[ws];
  const last = s.values.length - 1;
  const [hover, setHover] = useState<number | null>(null);
  const [picked, setPicked] = useState<{ ws: Ws; i: number }>({ ws, i: last });
  const sel = picked.ws === ws ? picked.i : last;

  const W = 640;
  const H = 210;
  const padL = 34;
  const padR = 16;
  const padT = 22;
  const padB = 26;
  const min = Math.floor(Math.min(...s.values, s.target) - 1);
  const max = Math.ceil(Math.max(...s.values, s.target) + 1);
  const x = (i: number) => padL + (i * (W - padL - padR)) / last;
  const y = (v: number) => H - padB - ((v - min) * (H - padT - padB)) / (max - min);
  const line = s.values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  const area = `${line} L${x(last)},${H - padB} L${x(0)},${H - padB} Z`;
  const step = (W - padL - padR) / last;
  const tip = hover ?? null;

  const v = s.values[sel]!;
  const prev = s.values[sel - 1];
  const vol = s.volumes[sel]!;
  const rel = s.releases[sel];
  const reasons = reasonsFor(s, sel);
  const missed = Math.round(vol * (1 - v / 100));

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">{s.metric}</span>
          {workspace === "all" && (
            <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-xs">
              {(["rcm", "telecom"] as Ws[]).map((k) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-medium transition-colors",
                    tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {k === "rcm" ? "Healthcare RCM" : "Telecom"}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="text-xs text-muted-foreground">Weekly · select a week to drill down</span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label={`${s.metric} by week, ${s.values[0]}% to ${s.values[last]}%, target ${s.target}%. Sample data.`}
          onMouseLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="oc-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[min, (min + max) / 2, max].map((t) => (
            <g key={t}>
              <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--border)" />
              <text
                x={padL - 6}
                y={y(t) + 3.5}
                fontSize="10"
                textAnchor="end"
                fill="var(--muted-foreground)"
              >
                {t.toFixed(0)}%
              </text>
            </g>
          ))}
          <line
            x1={padL}
            x2={W - padR}
            y1={y(s.target)}
            y2={y(s.target)}
            stroke="var(--warning)"
            strokeDasharray="5 4"
          />
          <text x={padL + 4} y={y(s.target) - 5} fontSize="10" fill="var(--warning)">
            Target {s.target}%
          </text>
          {Object.keys(s.releases).map((k) => {
            const i = Number(k);
            return (
              <line
                key={i}
                x1={x(i)}
                x2={x(i)}
                y1={padT - 6}
                y2={H - padB}
                stroke="var(--violet)"
                strokeOpacity="0.35"
                strokeDasharray="2 3"
              />
            );
          })}
          <line
            x1={x(sel)}
            x2={x(sel)}
            y1={padT - 6}
            y2={H - padB}
            stroke="var(--primary)"
            strokeOpacity="0.35"
          />
          <path d={area} fill="url(#oc-fill)" />
          <path
            d={line}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {s.values.map((val, i) => (
            <circle
              key={i}
              cx={x(i)}
              cy={y(val)}
              r={i === sel ? 5.5 : hover === i ? 4.5 : 3}
              fill={i === sel ? "var(--primary)" : "var(--card)"}
              stroke="var(--primary)"
              strokeWidth="2"
            />
          ))}
          {[0, 4, 8, last].map((i) => (
            <text
              key={i}
              x={x(i)}
              y={H - 8}
              fontSize="10"
              textAnchor="middle"
              fill="var(--muted-foreground)"
            >
              {weekLabel(i)}
            </text>
          ))}
          {/* Hit areas: one column per week */}
          {s.values.map((_, i) => (
            <rect
              key={i}
              x={x(i) - step / 2}
              y={0}
              width={step}
              height={H - padB}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHover(i)}
              onClick={() => setPicked({ ws, i })}
            >
              <title>{`w/c ${weekLabel(i)}: ${s.values[i]}%`}</title>
            </rect>
          ))}
        </svg>

        {/* Release markers sit above the plot so they can be clicked through */}
        {Object.entries(s.releases).map(([k, r]) => {
          const i = Number(k);
          return (
            <Link
              key={k}
              to="/control-centre/releases"
              title={`${r.title} · w/c ${weekLabel(i)}`}
              className="absolute grid h-5 w-5 -translate-x-1/2 place-items-center rounded-full bg-violet text-white shadow outline-none ring-2 ring-card hover:scale-110 focus-visible:ring-primary"
              style={{ left: `${(x(i) / W) * 100}%`, top: `${((padT - 8) / H) * 100}%` }}
            >
              <Rocket className="h-3 w-3" />
            </Link>
          );
        })}

        {tip !== null && (
          <div
            className="pointer-events-none absolute z-10 w-48 -translate-x-1/2 rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg"
            style={{
              left: `${Math.min(84, Math.max(16, (x(tip) / W) * 100))}%`,
              top: `${(y(s.values[tip]!) / H) * 100 + 6}%`,
            }}
          >
            <div className="text-muted-foreground">w/c {weekLabel(tip)}</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-base font-semibold tabular-nums">
                {s.values[tip]!.toFixed(1)}%
              </span>
              <span
                className={cn(
                  "font-medium",
                  s.values[tip]! >= s.target ? "text-teal" : "text-warning",
                )}
              >
                {s.values[tip]! >= s.target
                  ? "On target"
                  : `${(s.target - s.values[tip]!).toFixed(1)} pt below`}
              </span>
            </div>
            {tip > 0 && (
              <div className="text-muted-foreground">
                {delta(s.values[tip]! - s.values[tip - 1]!)} vs previous week
              </div>
            )}
            {s.releases[tip] && <div className="mt-1 text-violet">● {s.releases[tip]!.title}</div>}
          </div>
        )}
      </div>

      {/* Drill-down for the selected week */}
      <div className="mt-3 rounded-lg border bg-muted/30 p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-sm font-semibold">
            Week of {weekLabel(sel)}
            {sel === last && (
              <span className="ml-1.5 font-normal text-muted-foreground">· this week</span>
            )}
          </div>
          {rel && (
            <Link
              to="/control-centre/releases"
              className="text-xs font-medium text-violet hover:underline"
            >
              ● {rel.title}
            </Link>
          )}
        </div>
        <div className="mt-2 grid gap-4 sm:grid-cols-[auto_1fr]">
          <div className="flex gap-5 sm:flex-col sm:gap-1.5">
            <Fact value={`${v.toFixed(1)}%`} label={s.metric.toLowerCase()} />
            <Fact
              value={prev !== undefined ? delta(v - prev) : "—"}
              label="vs previous week"
              tone={prev === undefined ? undefined : v - prev >= 0 ? "good" : "bad"}
            />
            <Fact value={vol.toLocaleString("en-US")} label={s.volumeLabel} />
          </div>
          <div>
            <div className="mb-1.5 text-xs text-muted-foreground">
              {s.reasonTitle} · {missed.toLocaleString("en-US")} this week
            </div>
            <div className="space-y-1.5">
              {reasons.map((r) => (
                <Link
                  key={r.label}
                  to="/agents/$agentId"
                  params={{ agentId: r.agent }}
                  className="group block"
                  title={`Open ${r.agentName}`}
                >
                  <div className="flex justify-between text-xs">
                    <span>
                      {r.label}
                      <span className="ml-1.5 text-muted-foreground group-hover:text-primary">
                        · {r.agentName} <ArrowRight className="inline h-3 w-3" />
                      </span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">{r.share}%</span>
                  </div>
                  <div className="mt-0.5 h-1.5 rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full bg-primary/70 group-hover:bg-primary"
                      style={{ width: `${r.share}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const delta = (d: number) => `${d >= 0 ? "↗ +" : "↘ "}${Math.abs(d).toFixed(1)} pt`;

function Fact({
  value,
  label,
  tone,
}: {
  value: string;
  label: string;
  tone?: "good" | "bad" | undefined;
}) {
  return (
    <div className="leading-tight">
      <div
        className={cn(
          "text-lg font-semibold tabular-nums",
          tone === "good" && "text-teal",
          tone === "bad" && "text-warning",
        )}
      >
        {value}
      </div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
