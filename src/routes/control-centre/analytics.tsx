import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Tip } from "@/components/aria/tip";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { TEAMMATES, workspaceOf } from "@/lib/aria-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/analytics")({
  head: () => seo("Platform Analytics", "Decisions, escalations and outcomes over time across workspaces."),
  component: AnalyticsPage,
});

type Ws = "rcm" | "telecom";
type Range = "4w" | "12w";
const WEEKS = ["Sep 8", "Sep 15", "Sep 22", "Sep 29", "Oct 6", "Oct 13", "Oct 20", "Oct 27", "Nov 3", "Nov 10", "Nov 17", "Nov 24"];
/** Weekly decisions by workspace, oldest first; the last week matches the Overview (25,122). */
const VOLUME: Record<Ws, number[]> = {
  rcm: [11200, 12100, 12900, 13600, 14400, 14900, 15600, 16200, 16900, 17500, 17900, 18394],
  telecom: [4300, 4600, 4900, 5200, 5400, 5700, 5900, 6100, 6300, 6450, 6600, 6728],
};
/** Share of decisions escalated to a person, %. */
const ESC: Record<Ws, number[]> = {
  rcm: [11.8, 11.2, 10.9, 10.1, 9.6, 9.1, 8.6, 8.1, 7.8, 7.3, 6.9, 6.6],
  telecom: [14.2, 13.6, 13.1, 12.4, 12.0, 11.5, 11.1, 10.6, 10.2, 9.8, 9.5, 9.2],
};
const AGREE: Record<Ws, number[]> = {
  rcm: [92.1, 92.5, 93.0, 93.2, 93.8, 94.1, 94.4, 94.9, 95.1, 95.3, 95.6, 95.8],
  telecom: [91.0, 91.4, 91.9, 92.3, 92.6, 92.8, 93.1, 93.4, 93.6, 93.8, 94.1, 94.3],
};
const RELEASES: { week: number; label: string }[] = [
  { week: 4, label: "Clara 1.0: PA-12 v2" },
  { week: 8, label: "B2C Sales 1.4.0 (after rollback)" },
  { week: 10, label: "Clara 1.1.0: PA-12 v3" },
  { week: 11, label: "Eva 2.3.0" },
];
/** Minutes of a person's time each handled decision saves, by agent (sample estimates). */
const MIN_SAVED: Record<string, number> = { eva: 6, ari: 25, cody: 9, clara: 8, victor: 20, "tm-sales": 7, "tm-billing": 12 };

const OUTCOMES: { ws: Ws; label: string; before: string; now: string; better: boolean; note: string; link?: string }[] = [
  { ws: "rcm", label: "Clean claims rate", before: "88.1%", now: "93.4%", better: true, note: "Target 92%. Claims accepted first time", link: "/control-centre" },
  { ws: "rcm", label: "Denial rate", before: "9.8%", now: "6.1%", better: true, note: "Most common now CO-197, being fixed by DEN-04" },
  { ws: "rcm", label: "Prior auth turnaround", before: "2.1 days", now: "41 min", better: true, note: "Slower today: payer portals degraded" },
  { ws: "rcm", label: "Days in accounts receivable", before: "48", now: "39", better: true, note: "From visit to payment" },
  { ws: "telecom", label: "First-contact resolution", before: "71.2%", now: "78.0%", better: true, note: "Target 77%" },
  { ws: "telecom", label: "Order conversion in chat", before: "18%", now: "24%", better: true, note: "B2C Sales" },
  { ws: "telecom", label: "Dispute resolution time", before: "3.4 days", now: "15 min", better: true, note: "17% still go to the billing desk" },
  { ws: "telecom", label: "Customer satisfaction", before: "4.0", now: "4.3", better: true, note: "After-conversation survey, out of 5" },
];

const n = (x: number) => x.toLocaleString("en-US");
const pct = (a: number, b: number) => ((a - b) / b) * 100;

function AnalyticsPage() {
  const { workspace } = useApp();
  const [range, setRange] = useState<Range>("12w");
  const [by, setBy] = useState<"workspace" | "outcome">("outcome");
  const wss: Ws[] = workspace === "all" ? ["rcm", "telecom"] : [workspace as Ws];
  const len = range === "4w" ? 4 : 12;
  const from = WEEKS.length - len;
  const weeks = WEEKS.slice(from);
  const vol = (i: number) => wss.reduce((s, w) => s + VOLUME[w][i]!, 0);
  const esc = (i: number) => wss.reduce((s, w) => s + (VOLUME[w][i]! * ESC[w][i]!) / 100, 0);
  const agree = (i: number) => wss.reduce((s, w) => s + VOLUME[w][i]! * AGREE[w][i]!, 0) / vol(i);
  const last = WEEKS.length - 1;
  const first = from;
  const total = weeks.reduce((s, _, k) => s + vol(from + k), 0);
  const agents = TEAMMATES.filter((t) => wss.includes(workspaceOf(t.id)?.id as Ws) && (t.stage === "Canary" || t.stage === "Production"));
  const hoursSaved = Math.round(agents.reduce((s, t) => s + (t.sample.decisions * (1 - t.sample.escalated / 100) * (MIN_SAVED[t.id] ?? 8)) / 60, 0));

  const exportCsv = () => {
    const rows = [["Week", "Decisions", "Escalated", "Expert agreement %"], ...weeks.map((w, k) => [w, String(vol(from + k)), String(Math.round(esc(from + k))), agree(from + k).toFixed(1)])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
    a.download = `aria-analytics-${range}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Analytics exported (sample data)");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Platform Analytics"
        desc="How agents are doing over time, and what it means for the business: volume, escalations, agreement with experts, and outcomes against the time before Aria."
        actions={
          <>
            <div className="flex rounded-lg border bg-muted/50 p-0.5 text-[13px]">
              {(
                [
                  ["4w", "4 weeks"],
                  ["12w", "12 weeks"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} onClick={() => setRange(k)} className={cn("rounded-md px-3 py-1 font-medium", range === k ? "bg-card shadow-sm" : "text-muted-foreground")}>
                  {l}
                </button>
              ))}
            </div>
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <Download className="mr-1.5 h-4 w-4" /> Export CSV
            </Button>
            <SampleTag />
          </>
        }
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4">
          <Kpi l={`Decisions, last ${len} weeks`} v={n(total)} delta={pct(vol(last), vol(first))} sub="weekly volume vs the first week" />
          <Kpi l="Handled without a person" v={`${(100 - (esc(last) / vol(last)) * 100).toFixed(1)}%`} delta={((esc(first) / vol(first)) - (esc(last) / vol(last))) * 100} unit=" pt" sub="this week" />
          <Kpi l="Expert agreement" v={`${agree(last).toFixed(1)}%`} delta={agree(last) - agree(first)} unit=" pt" sub="this week" />
          <Kpi l="People's time saved" v={`${n(hoursSaved)} h`} sub="last 7 days, estimated" />
        </section>

        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
            <div className="mr-auto">
              <h3 className="text-[15px] font-semibold">Decisions by week</h3>
              <p className="text-xs text-muted-foreground">Dashed lines are releases. Hover a bar for the week.</p>
            </div>
            <div className="flex rounded-lg border bg-muted/50 p-0.5 text-[13px]">
              {(
                [
                  ["outcome", "By outcome"],
                  ["workspace", "By workspace"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} onClick={() => setBy(k)} className={cn("rounded-md px-3 py-1 font-medium", by === k ? "bg-card shadow-sm" : "text-muted-foreground")}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <VolumeChart weeks={weeks} from={from} wss={wss} by={by} vol={vol} esc={esc} />
        </section>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card title="Escalated to a person" sub="Share of decisions, by workspace">
            <LineChart weeks={weeks} series={wss.map((w) => ({ name: w === "rcm" ? "Healtheon" : "Octel", color: w === "rcm" ? "#0d9488" : "#6366f1", values: ESC[w].slice(from) }))} unit="%" target={12} targetLabel="Target 12% or less" />
          </Card>
          <Card title="Agreement with experts" sub="Share of reviewed decisions experts would have made the same way">
            <LineChart weeks={weeks} series={wss.map((w) => ({ name: w === "rcm" ? "Healtheon" : "Octel", color: w === "rcm" ? "#0d9488" : "#6366f1", values: AGREE[w].slice(from) }))} unit="%" target={93} targetLabel="Target 93% or more" />
          </Card>
        </div>

        <Card title="Business outcomes" sub="Now against the 4 weeks before agents went live. Sample figures.">
          <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
            {OUTCOMES.filter((o) => wss.includes(o.ws)).map((o) => (
              <div key={o.label} className="bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{o.label}</span>
                  <span>{o.ws === "rcm" ? "Healtheon" : "Octel"}</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tabular-nums">{o.now}</span>
                  <span className="text-xs text-muted-foreground line-through">{o.before}</span>
                  {o.better && <ArrowUpRight className="h-4 w-4 text-teal" />}
                </div>
                <div className="text-xs text-muted-foreground">{o.note}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="By agent" sub="Last 7 days. Click an agent for its decisions.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="px-5 py-2 font-medium">Agent</th>
                  <th className="px-2 py-2 text-right font-medium">Decisions</th>
                  <th className="px-2 py-2 font-medium">Handled on its own</th>
                  <th className="px-2 py-2 text-right font-medium">Expert agreement</th>
                  <th className="px-2 py-2 text-right font-medium">Blocks</th>
                  <th className="px-5 py-2 text-right font-medium">Time saved</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {agents
                  .slice()
                  .sort((a, b) => b.sample.decisions - a.sample.decisions)
                  .map((t) => {
                    const handled = 100 - t.sample.escalated;
                    const saved = Math.round((t.sample.decisions * (handled / 100) * (MIN_SAVED[t.id] ?? 8)) / 60);
                    return (
                      <tr key={t.id} className="hover:bg-muted/40">
                        <td className="px-5 py-2">
                          <Link to="/agents/$agentId" params={{ agentId: t.id }} className="flex items-center gap-2 hover:underline">
                            <AgentAvatar t={t} size={24} />
                            <span>
                              <span className="block font-medium">{t.name.replace(" Teammate", "")}</span>
                              <span className="text-xs text-muted-foreground">
                                {t.stage} · {t.autonomy}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">{n(t.sample.decisions)}</td>
                        <td className="px-2 py-2">
                          <span className="flex items-center gap-2">
                            <span className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                              <span className={cn("block h-full rounded-full", t.sample.escalated > 12 ? "bg-amber-500" : "bg-primary")} style={{ width: `${handled}%` }} />
                            </span>
                            <span className="tabular-nums">{handled}%</span>
                          </span>
                        </td>
                        <td className={cn("px-2 py-2 text-right tabular-nums", t.sample.agreement < 93 && "text-amber-700")}>{t.sample.agreement}%</td>
                        <td className={cn("px-2 py-2 text-right tabular-nums", t.sample.blocks > 2 && "font-medium text-red-600")}>{t.sample.blocks}</td>
                        <td className="px-5 py-2 text-right tabular-nums">
                          <Tip label="How this is worked out" desc={`About ${MIN_SAVED[t.id] ?? 8} minutes of a person's time per decision handled without a person`}>
                            <span className="cursor-help">{n(saved)} h</span>
                          </Tip>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ l, v, delta, unit = "%", sub }: { l: string; v: string; delta?: number; unit?: string; sub: string }) {
  const up = (delta ?? 0) >= 0;
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold tabular-nums">{v}</span>
        {delta !== undefined && (
          <span className={cn("inline-flex items-center text-xs font-medium", up ? "text-teal" : "text-amber-700")}>
            {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {Math.abs(delta).toFixed(1)}
            {unit}
          </span>
        )}
      </div>
      <div className="text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

function Card({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="border-b px-5 py-3">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

function VolumeChart({
  weeks,
  from,
  wss,
  by,
  vol,
  esc,
}: {
  weeks: string[];
  from: number;
  wss: Ws[];
  by: "workspace" | "outcome";
  vol: (i: number) => number;
  esc: (i: number) => number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 900;
  const H = 220;
  const max = Math.max(...weeks.map((_, k) => vol(from + k))) * 1.1;
  const bw = W / weeks.length;
  const y = (v: number) => H - (v / max) * H;
  const segs = (i: number) =>
    by === "workspace"
      ? wss.map((w) => ({ label: w === "rcm" ? "Healtheon" : "Octel", v: VOLUME[w][i]!, color: w === "rcm" ? "#0d9488" : "#6366f1" }))
      : [
          { label: "Handled by agents", v: vol(i) - esc(i), color: "var(--primary)" },
          { label: "Escalated to a person", v: esc(i), color: "#f59e0b" },
        ];
  const legend = segs(from + weeks.length - 1);
  return (
    <div className="p-5">
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
        {legend.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
        {hover !== null && (
          <span className="ml-auto font-medium text-foreground">
            Week of {weeks[hover]}: {n(vol(from + hover))} decisions
            {segs(from + hover).map((s) => ` · ${s.label} ${n(Math.round(s.v))}`).join("")}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="h-[250px] w-full" preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="var(--border)" vectorEffect="non-scaling-stroke" />
        ))}
        {weeks.map((w, k) => {
          let acc = 0;
          return (
            <g key={w} onMouseEnter={() => setHover(k)} opacity={hover === null || hover === k ? 1 : 0.55}>
              <rect x={k * bw} y={0} width={bw} height={H} fill="transparent" />
              {segs(from + k).map((s) => {
                const top = y(acc + s.v);
                const h = y(acc) - top;
                acc += s.v;
                return <rect key={s.label} x={k * bw + bw * 0.18} y={top} width={bw * 0.64} height={h} fill={s.color} rx={2} />;
              })}
              <text x={k * bw + bw / 2} y={H + 16} textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">
                {w}
              </text>
            </g>
          );
        })}
        {RELEASES.filter((r) => r.week >= from).map((r, ri) => {
          const x = (r.week - from) * bw;
          return (
            <g key={r.label}>
              <line x1={x} x2={x} y1={0} y2={H} stroke="#8b5cf6" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
              <text x={x + 4} y={ri % 2 ? 26 : 12} fontSize="10" fill="#7c3aed">
                {r.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function LineChart({
  weeks,
  series,
  unit,
  target,
  targetLabel,
}: {
  weeks: string[];
  series: { name: string; color: string; values: number[] }[];
  unit: string;
  target: number;
  targetLabel: string;
}) {
  const W = 440;
  const H = 150;
  const all = [...series.flatMap((s) => s.values), target];
  const min = Math.floor(Math.min(...all) - 1);
  const max = Math.ceil(Math.max(...all) + 1);
  const x = (i: number) => (i * W) / Math.max(weeks.length - 1, 1);
  const y = (v: number) => H - ((v - min) / (max - min)) * H;
  return (
    <div className="p-5">
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <span className="h-0.5 w-4" style={{ background: s.color }} /> {s.name}{" "}
            <b className="font-medium text-foreground">
              {s.values.at(-1)}
              {unit}
            </b>
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-0 w-4 border-t border-dashed border-amber-600" /> {targetLabel}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="h-[170px] w-full" preserveAspectRatio="none">
        <line x1="0" x2={W} y1={y(target)} y2={y(target)} stroke="#d97706" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        {series.map((s) => (
          <polyline key={s.name} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        ))}
        <text x="0" y={H + 14} fontSize="10" fill="var(--muted-foreground)">
          {weeks[0]}
        </text>
        <text x={W} y={H + 14} fontSize="10" textAnchor="end" fill="var(--muted-foreground)">
          {weeks.at(-1)}
        </text>
      </svg>
    </div>
  );
}
