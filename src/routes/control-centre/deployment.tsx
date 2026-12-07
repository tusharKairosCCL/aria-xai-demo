import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowRight, CalendarClock, Cpu, Database, HardDrive, Loader2, Lock, MapPin, Server, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/aria/tip";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/deployment")({
  head: () => seo("Infrastructure", "Environments, versions and platform health."),
  component: InfraPage,
});

const ENVS = [
  {
    name: "Sandbox",
    status: "Available",
    note: "Sample data only. Every new agent and change is tried here first.",
    bundles: { rcm: "rcm-us-2026.12.1", telecom: "telco-2026.12.0" },
    platform: "Aria Synapse 2026.12 RC",
    regions: ["US West (Oregon)"],
    here: true,
  },
  {
    name: "Staging",
    status: "Not in this demo",
    note: "A copy of production with masked data, for final checks before release.",
    bundles: { rcm: "rcm-us-2026.12.1", telecom: "telco-2026.12.0" },
    platform: "Aria Synapse 2026.11",
    regions: ["US West (Oregon)", "US East (Virginia)"],
    here: false,
  },
  {
    name: "Production",
    status: "Not in this demo",
    note: "Real work. Canary releases run here on a slice of traffic.",
    bundles: { rcm: "rcm-us-2026.11.4", telecom: "telco-2026.11.2" },
    platform: "Aria Synapse 2026.11",
    regions: ["US West (Oregon)", "US East (Virginia)"],
    here: false,
  },
] as const;

type Svc = { name: string; kind: "core" | "infra"; p95: number; target: number; load: number; status: "Healthy" | "Degraded"; color?: string; note?: string };
const SERVICES: Svc[] = [
  { name: "Cognitive Core", kind: "core", p95: 120, target: 300, load: 41, status: "Healthy", color: "#8b5cf6" },
  { name: "Motivation Engine", kind: "core", p95: 900, target: 5000, load: 22, status: "Healthy", color: "#f59e0b", note: "Batch learning runs nightly at 02:00" },
  { name: "Knowledge Fabric", kind: "core", p95: 180, target: 400, load: 48, status: "Healthy", color: "#0ea5e9" },
  { name: "Swarm Orchestrator", kind: "core", p95: 95, target: 250, load: 57, status: "Healthy", color: "#10b981" },
  { name: "Anthropomorphic Interface", kind: "core", p95: 640, target: 800, load: 63, status: "Healthy", color: "#ec4899", note: "Voice adds about 400 ms" },
  { name: "Governance Sentinel", kind: "core", p95: 45, target: 150, load: 38, status: "Healthy", color: "#ef4444" },
  { name: "Model gateway", kind: "infra", p95: 1400, target: 2500, load: 66, status: "Healthy" },
  { name: "Connector gateway", kind: "infra", p95: 2460, target: 900, load: 71, status: "Degraded", note: "Payer portals slow since 09:10 (INC-0410)" },
  { name: "Audit Ledger store", kind: "infra", p95: 30, target: 100, load: 29, status: "Healthy" },
  { name: "Event queue", kind: "infra", p95: 12, target: 50, load: 34, status: "Healthy" },
];

// Decisions per hour over the last 24 hours (index 23 is now); about 3,600 a day across workspaces.
const LOAD = [66, 54, 45, 39, 42, 60, 102, 156, 213, 252, 264, 273, 258, 240, 246, 237, 216, 192, 150, 123, 108, 93, 81, 72];
const CAPACITY = 600;
const NOW_H = 21;

const MODELS = [
  { use: "Reasoning and decisions", model: "Reasoning model R-7", pinned: "2026.11", fallback: "R-6 (previous)", tokens: "412 M" },
  { use: "Persona wording", model: "Language model L-4", pinned: "2026.11", fallback: "L-3", tokens: "96 M" },
  { use: "Voice", model: "Speech S-2 (licensed voices)", pinned: "2026.10", fallback: "Text only", tokens: "–" },
  { use: "Document reading", model: "Extraction model E-3", pinned: "2026.11", fallback: "Send to a person", tokens: "58 M" },
];

const ms = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${v} ms`);

function InfraPage() {
  const { role } = useApp();
  const [restoring, setRestoring] = useState(false);
  const [restoreAt, setRestoreAt] = useState("Nov 28");
  const isOp = role === "superadmin" || role === "operator";
  const nowLoad = LOAD[23]!;
  const degraded = SERVICES.filter((s) => s.status !== "Healthy");

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Infrastructure"
        desc="Where Aria runs: environments, the platform services behind every decision, the models it uses, and how it recovers. Kairos operates this; clients see it for assurance."
        actions={<SampleTag />}
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4">
          <Tile l="Uptime, last 30 days" v="99.97%" d="Target 99.9%" />
          <Tile l="Decisions per hour" v={String(nowLoad)} d={`Peak today ${Math.max(...LOAD)} · capacity ${CAPACITY}`} />
          <Tile l="Decision time, 95th percentile" v="1.9 s" d="Target 3 s, from request to signed entry" />
          <Tile l="Platform services" v={`${SERVICES.length - degraded.length} of ${SERVICES.length}`} d={degraded.length ? `${degraded[0]!.name} degraded` : "All healthy"} amber={degraded.length > 0} />
        </section>

        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-3">
            <h3 className="text-[15px] font-semibold">Environments</h3>
            <p className="text-xs text-muted-foreground">Every change moves left to right. You are in Sandbox; the others are shown for context.</p>
          </div>
          <div className="grid items-stretch gap-3 p-5 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
            {ENVS.map((e, i) => (
              <Env key={e.name} e={e} arrow={i < ENVS.length - 1} />
            ))}
          </div>
        </section>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <section className="card-shadow overflow-hidden rounded-xl border bg-card">
            <div className="border-b px-5 py-3">
              <h3 className="text-[15px] font-semibold">Platform services</h3>
              <p className="text-xs text-muted-foreground">Response time at the 95th percentile against target, and how busy each service is.</p>
            </div>
            <ul className="divide-y">
              {SERVICES.map((s) => (
                <li key={s.name} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_90px] items-center gap-3 px-5 py-2">
                  <span className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", s.status === "Healthy" ? "bg-emerald-500" : "bg-amber-500")} />
                    {s.kind === "core" ? (
                      <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: s.color }} />
                    ) : (
                      <Server className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{s.name}</span>
                      {s.note && <span className={cn("block truncate text-[11px]", s.status === "Healthy" ? "text-muted-foreground" : "text-amber-700")}>{s.note}</span>}
                    </span>
                  </span>
                  <Tip label="Busy" desc={`${s.load}% of capacity`}>
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <span className={cn("block h-full rounded-full", s.load > 80 ? "bg-red-500" : s.load > 65 ? "bg-amber-500" : "bg-primary/70")} style={{ width: `${s.load}%` }} />
                      </span>
                      <span className="w-8 text-right text-[11px] tabular-nums text-muted-foreground">{s.load}%</span>
                    </span>
                  </Tip>
                  <span className={cn("text-right text-xs tabular-nums", s.p95 > s.target ? "font-medium text-amber-700" : "")}>
                    {ms(s.p95)} <span className="text-muted-foreground">/ {ms(s.target)}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t px-5 py-2 text-xs text-muted-foreground">
              Colors match the Aria Synapse subsystems in Agent Space.{" "}
              <Link to="/control-centre/sentinel" className="text-primary hover:underline">
                Incidents →
              </Link>
            </p>
          </section>

          <div className="space-y-5">
            <Card title="Load today" sub="Decisions per hour, against capacity">
              <LoadChart />
            </Card>
            <Card title="Regions" sub="Each client is pinned to one; data never moves between them">
              <ul className="space-y-2 p-5 text-sm">
                {[
                  ["US West (Oregon)", "Halden Health System, Riverside Medical Group, Morrow Legal", "Primary"],
                  ["US East (Virginia)", "Velora Mobile, Northwind Telecom, Ashford & Vale", "Primary"],
                ].map(([r, who, t]) => (
                  <li key={r} className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      {r}
                      <span className="block text-xs text-muted-foreground">{who}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{t}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card title="Models" sub="Pinned per bundle. A new model ships like any other change: tried in canary, can be rolled back." right={<Sparkles className="h-4 w-4 text-muted-foreground" />}>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="px-5 py-2 font-medium">Used for</th>
                  <th className="px-2 py-2 font-medium">Model</th>
                  <th className="px-2 py-2 font-medium">If it fails</th>
                  <th className="px-5 py-2 text-right font-medium">Tokens, 7 days</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {MODELS.map((m) => (
                  <tr key={m.use}>
                    <td className="px-5 py-2">{m.use}</td>
                    <td className="px-2 py-2">
                      {m.model}
                      <span className="block font-mono text-[11px] text-muted-foreground">pinned {m.pinned}</span>
                    </td>
                    <td className="px-2 py-2 text-xs text-muted-foreground">{m.fallback}</td>
                    <td className="px-5 py-2 text-right tabular-nums">{m.tokens}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="flex items-center gap-1.5 border-t px-5 py-2 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> Client data is never used to train models, and model calls stay in the client's region.
            </p>
          </Card>

          <Card title="Backups and recovery" sub="Tested, not just taken" right={<HardDrive className="h-4 w-4 text-muted-foreground" />}>
            <ul className="divide-y text-sm">
              {[
                [Database, "Audit Ledger", "Continuous copy to a second region", "Within 1 min of every entry"],
                [Database, "Knowledge and rules", "Every hour, kept 35 days", "Last at 21:00"],
                [Cpu, "Agent and platform versions", "Every release kept for rollback", "Last 12 releases"],
              ].map(([I, t, how, last]) => {
                const Icon = I as typeof Database;
                return (
                  <li key={t as string} className="flex items-start gap-3 px-5 py-2.5">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      {t as string}
                      <span className="block text-xs text-muted-foreground">{how as string}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{last as string}</span>
                  </li>
                );
              })}
            </ul>
            <div className="grid grid-cols-3 gap-2 border-t px-5 py-3 text-center text-xs">
              <Fig l="Data loss at most" v="1 min" />
              <Fig l="Back up within" v="1 h" />
              <Fig l="Last restore test" v={restoreAt} />
            </div>
            <div className="flex items-center justify-between gap-2 border-t px-5 py-2.5">
              <span className="text-xs text-muted-foreground">Restores the Sandbox ledger into a scratch copy and checks every hash.</span>
              <Button
                size="sm"
                variant="outline"
                disabled={!isOp || restoring}
                onClick={() => {
                  setRestoring(true);
                  setTimeout(() => {
                    setRestoring(false);
                    setRestoreAt("Just now");
                    toast.success("Restore test passed: 25,760 entries, chain intact, 4 min 12 s (simulated)");
                  }, 1400);
                }}
              >
                {restoring ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-1.5 h-4 w-4" />} Run restore test
              </Button>
            </div>
          </Card>
        </div>

        <Card title="Planned maintenance" sub="Clients are told 7 days ahead. Agents pause and hand work to people during the window." right={<CalendarClock className="h-4 w-4 text-muted-foreground" />}>
          <ul className="divide-y text-sm">
            {([
              ["Dec 14, 02:00–02:30 UTC", "Renew the clearinghouse certificate before it expires on Dec 15", "Healtheon", "Scheduled"],
              ["Dec 21, 03:00–04:00 UTC", "Upgrade Aria Synapse to 2026.12 in Staging", "All workspaces (Staging only)", "Scheduled"],
              ["Nov 30, 02:00–02:20 UTC", "Model gateway patch", "All workspaces", "Done, 12 min"],
            ] as const).map(([when, what, who, st]) => (
              <li key={when} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                <span className="w-44 shrink-0 font-mono text-xs">{when}</span>
                <span className="min-w-0 flex-1">
                  {what}
                  <span className="block text-xs text-muted-foreground">{who}</span>
                </span>
                <span className={cn("text-xs font-medium", st.startsWith("Done") ? "text-teal" : "text-amber-700")}>{st}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Env({ e, arrow }: { e: (typeof ENVS)[number]; arrow: boolean }) {
  return (
    <>
      <div className={cn("rounded-xl border p-4", e.here ? "border-primary bg-accent/40" : "opacity-80")}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-semibold">
            <span className={cn("h-2 w-2 rounded-full", e.here ? "bg-cyan-400" : "bg-slate-400")} />
            {e.name}
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", e.here ? "bg-teal-soft text-teal" : "bg-muted text-muted-foreground")}>{e.here ? "You are here" : e.status}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{e.note}</p>
        <dl className="mt-3 space-y-1 text-xs">
          <Row k="Platform">{e.platform}</Row>
          <Row k="Healtheon">
            <span className="font-mono">{e.bundles.rcm}</span>
          </Row>
          <Row k="Octel">
            <span className="font-mono">{e.bundles.telecom}</span>
          </Row>
          <Row k="Regions">{e.regions.join(", ")}</Row>
        </dl>
        {e.here && (
          <Link to="/control-centre/releases" className="mt-3 inline-flex items-center gap-1 text-xs text-primary hover:underline">
            Releases <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </div>
      {arrow && <ArrowRight className="hidden h-5 w-5 self-center text-muted-foreground md:block" />}
    </>
  );
}

function LoadChart() {
  const W = 480;
  const H = 120;
  const y = (v: number) => H - 8 - (v / CAPACITY) * (H - 16);
  const pts = LOAD.map((v, i) => `${(i * W) / (LOAD.length - 1)},${y(v)}`).join(" ");
  const area = `0,${H} ${pts} ${W},${H}`;
  const hour = (i: number) => (NOW_H - 23 + i + 24) % 24;
  return (
    <div className="px-5 py-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[120px] w-full" preserveAspectRatio="none" aria-hidden>
        <line x1="0" x2={W} y1={y(CAPACITY)} y2={y(CAPACITY)} stroke="#dc2626" strokeOpacity=".5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
        <line x1="0" x2={W} y1={y(CAPACITY * 0.7)} y2={y(CAPACITY * 0.7)} stroke="#d97706" strokeOpacity=".4" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
        <polygon points={area} fill="var(--primary)" fillOpacity=".12" />
        <polyline points={pts} fill="none" stroke="var(--primary)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex justify-between text-[11px] text-muted-foreground">
        <span>{String(hour(0)).padStart(2, "0")}:00</span>
        <span>{String(hour(12)).padStart(2, "0")}:00</span>
        <span>Now</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        <span className="text-red-600">Red</span>: capacity ({CAPACITY} an hour). <span className="text-amber-700">Amber</span>: adds capacity on its own above 70%.
      </p>
    </div>
  );
}

function Tile({ l, v, d, amber }: { l: string; v: string; d: string; amber?: boolean }) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className={cn("text-2xl font-semibold tabular-nums", amber && "text-amber-600")}>{v}</div>
      <div className="text-xs text-muted-foreground">{d}</div>
    </div>
  );
}
function Card({ title, sub, right, children }: { title: string; sub?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-3">
        <div>
          <h3 className="text-[15px] font-semibold">{title}</h3>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}
function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}
function Fig({ l, v }: { l: string; v: string }) {
  return (
    <div>
      <div className="text-base font-semibold">{v}</div>
      <div className="text-muted-foreground">{l}</div>
    </div>
  );
}

