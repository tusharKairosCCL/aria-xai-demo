import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Loader2, Lock, Package, RotateCcw, Rocket, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Tip } from "@/components/aria/tip";
import { PageHeader, Pill, SampleTag } from "@/components/aria/ui";
import { BUNDLES, TEAMMATES, workspaceOf } from "@/lib/aria-data";
import { useApp } from "@/lib/app-state";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/releases")({
  head: () => seo("Releases", "Approved changes ship in releases: staged, canary, then production, with rollback."),
  component: Releases,
});

const STAGES = ["Approved", "Staged", "Canary", "Production"] as const;
type RStage = (typeof STAGES)[number];
const WS = { rcm: "Healtheon", telecom: "Octel" } as const;
const TRAFFIC = [5, 25, 50, 100];

type Rel = {
  id: string;
  agent: string;
  version: string;
  from?: string;
  stage: RStage;
  traffic: number;
  started: string;
  bundle: string;
  changes: { ref: string; text: string }[];
  canary?: { label: string; canary: number; base: number; unit: string; worseIfHigher: boolean; limit: number }[];
  history: { at: string; what: string; who: string }[];
};

const INITIAL: Rel[] = [
  {
    id: "RL-0318", agent: "ari", version: "0.9.0", from: "0.8.2", stage: "Canary", traffic: 25, started: "Nov 27", bundle: "rcm-us-2026.12.1",
    changes: [{ ref: "AP-2019", text: "Retries portal calls 3 times before escalating" }, { ref: "auth_validity", text: "Threshold 0.90 (was 0.85)" }],
    canary: [
      { label: "Escalated to a person", canary: 14.0, base: 15.2, unit: "%", worseIfHigher: true, limit: 18 },
      { label: "Expert agreement", canary: 93.1, base: 92.4, unit: "%", worseIfHigher: false, limit: 90 },
      { label: "Guardrail blocks / 1,000", canary: 4.7, base: 2.1, unit: "", worseIfHigher: true, limit: 5 },
      { label: "Median decision time", canary: 2.4, base: 2.6, unit: " s", worseIfHigher: true, limit: 4 },
    ],
    history: [
      { at: "Nov 27 09:00", what: "Canary at 5%", who: "Carlos Reyes" },
      { at: "Nov 29 10:00", what: "Raised to 25% after 48 h within limits", who: "Carlos Reyes" },
    ],
  },
  {
    id: "RL-0317", agent: "victor", version: "0.7.1", from: "0.7.0", stage: "Canary", traffic: 5, started: "Nov 30", bundle: "rcm-us-2026.12.1",
    changes: [{ ref: "DEN-04", text: "Retro-auth before appeal (when approved)" }],
    canary: [
      { label: "Escalated to a person", canary: 11.0, base: 12.6, unit: "%", worseIfHigher: true, limit: 15 },
      { label: "Expert agreement", canary: 94.0, base: 93.5, unit: "%", worseIfHigher: false, limit: 90 },
      { label: "Guardrail blocks / 1,000", canary: 0, base: 0.4, unit: "", worseIfHigher: true, limit: 5 },
      { label: "Median decision time", canary: 3.1, base: 3.0, unit: " s", worseIfHigher: true, limit: 5 },
    ],
    history: [{ at: "Nov 30 14:00", what: "Canary at 5%", who: "Carlos Reyes" }],
  },
  {
    id: "RL-0316", agent: "tm-billing", version: "0.6.2", from: "0.6.1", stage: "Canary", traffic: 5, started: "Nov 26", bundle: "telco-2026.12.0",
    changes: [{ ref: "KB-118", text: "Roaming charges article" }, { ref: "dispute_confidence", text: "Unchanged at 0.85" }],
    canary: [
      { label: "Escalated to a person", canary: 17.0, base: 14.1, unit: "%", worseIfHigher: true, limit: 15 },
      { label: "Expert agreement", canary: 92.5, base: 93.0, unit: "%", worseIfHigher: false, limit: 90 },
      { label: "Guardrail blocks / 1,000", canary: 0, base: 0, unit: "", worseIfHigher: true, limit: 5 },
      { label: "Median decision time", canary: 1.9, base: 2.0, unit: " s", worseIfHigher: true, limit: 4 },
    ],
    history: [{ at: "Nov 26 11:00", what: "Canary at 5%", who: "Ryan Brooks" }],
  },
  {
    id: "RL-0319", agent: "remy", version: "0.4.0", stage: "Staged", traffic: 0, started: "Dec 1", bundle: "rcm-us-2026.12.1",
    changes: [{ ref: "New agent", text: "Payment reconciliation against 835 remits" }],
    history: [{ at: "Dec 1 16:00", what: "Staged in Sandbox", who: "Kairos engineering" }],
  },
  {
    id: "RL-0320", agent: "tm-fault", version: "0.3.0", stage: "Approved", traffic: 0, started: "Dec 2", bundle: "telco-2026.12.0",
    changes: [{ ref: "New agent", text: "Network fault triage from OSS alarms" }],
    history: [{ at: "Dec 2 12:00", what: "Approved for release", who: "Linda Tran" }],
  },
  {
    id: "RL-0311", agent: "eva", version: "2.3.0", from: "2.2.1", stage: "Production", traffic: 100, started: "Nov 24", bundle: "rcm-us-2026.11.4",
    changes: [{ ref: "PAT-0047", text: "Re-checks coverage when the plan changed in the last 30 days" }],
    history: [
      { at: "Nov 20 09:00", what: "Canary at 5%", who: "Carlos Reyes" },
      { at: "Nov 22 09:00", what: "Canary at 50%", who: "Carlos Reyes" },
      { at: "Nov 24 18:00", what: "Production at 100%", who: "Carlos Reyes" },
    ],
  },
  {
    id: "RL-0309", agent: "clara", version: "1.1.0", from: "1.0.4", stage: "Production", traffic: 100, started: "Nov 17", bundle: "rcm-us-2026.11.4",
    changes: [{ ref: "PA-12", text: "v3: auth NPI must match the rendering provider" }, { ref: "POL-H6", text: "Claims above $5,000 reviewed" }],
    history: [{ at: "Nov 17 18:00", what: "Production at 100%", who: "Carlos Reyes" }],
  },
  {
    id: "RL-0305", agent: "tm-sales", version: "1.4.0", from: "1.3.2", stage: "Production", traffic: 100, started: "Nov 10", bundle: "telco-2026.11.2",
    changes: [{ ref: "AP-2031", text: "Credits over $50 moved to High" }, { ref: "TEL-15", text: "Discount cap 15%" }],
    history: [
      { at: "Nov 8 10:00", what: "Rolled back from 1.4.0-rc after blocks rose", who: "Ryan Brooks" },
      { at: "Nov 10 18:00", what: "Production at 100%", who: "Ryan Brooks" },
    ],
  },
];

const ok = (m: NonNullable<Rel["canary"]>[number]) => (m.worseIfHigher ? m.canary <= m.limit : m.canary >= m.limit);
const better = (m: NonNullable<Rel["canary"]>[number]) => (m.worseIfHigher ? m.canary <= m.base : m.canary >= m.base);

function Releases() {
  const { role, workspace } = useApp();
  const [rels, setRels] = useState(INITIAL);
  const [sel, setSel] = useState<string>("RL-0318");
  const inWs = (r: Rel) => workspace === "all" || workspaceOf(r.agent)?.id === workspace;
  const list = rels.filter(inWs);
  const rel = list.find((r) => r.id === sel) ?? list[0];
  const isOp = role === "operator" || role === "superadmin";
  const failing = list.filter((r) => r.stage === "Canary" && r.canary?.some((m) => !ok(m)));
  const patch = (id: string, p: Partial<Rel>, what: string) =>
    setRels((all) => all.map((r) => (r.id === id ? { ...r, ...p, history: [...r.history, { at: "Just now", what, who: "Nadia Shah" }] } : r)));

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Releases"
        desc="Approved changes ship in releases: staged in Sandbox, tried on a slice of real work in canary, then rolled out to production. One step rolls back."
        actions={<SampleTag>Simulated deployments</SampleTag>}
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4">
          <Tile l="In canary" v={String(list.filter((r) => r.stage === "Canary").length)} d="Trying on a slice of real work" />
          <Tile l="Outside canary limits" v={String(failing.length)} d={failing.length ? `${failing.map((r) => name(r.agent)).join(", ")}: review before raising` : "All within limits"} red={failing.length > 0} />
          <Tile l="Waiting to ship" v={String(list.filter((r) => r.stage === "Approved" || r.stage === "Staged").length)} d="Approved or staged" />
          <Tile l="Last rollback" v="Nov 8" d="B2C Sales 1.4.0-rc, blocks rose" />
        </section>

        {/* Pipeline board */}
        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-3">
            <h3 className="text-[15px] font-semibold">Release pipeline</h3>
            <p className="text-xs text-muted-foreground">Each card is one agent version. Click to see its checks and promote or roll back.</p>
          </div>
          <div className="grid gap-3 overflow-x-auto p-4 md:grid-cols-4">
            {STAGES.map((s, si) => (
              <div key={s} className="min-w-[200px]">
                <div className="mb-2 flex items-center justify-between px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <span>
                    {si + 1}. {s}
                  </span>
                  <span className="tabular-nums">{list.filter((r) => r.stage === s).length}</span>
                </div>
                <div className="min-h-[120px] space-y-2 rounded-lg bg-muted/40 p-2">
                  {list
                    .filter((r) => r.stage === s)
                    .map((r) => {
                      const t = TEAMMATES.find((x) => x.id === r.agent)!;
                      const bad = r.canary?.some((m) => !ok(m));
                      return (
                        <button
                          key={r.id}
                          onClick={() => setSel(r.id)}
                          className={cn(
                            "block w-full rounded-lg border bg-card p-2.5 text-left shadow-sm transition-colors hover:border-primary/50",
                            rel?.id === r.id && "border-primary ring-2 ring-primary/20",
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <AgentAvatar t={t} size={24} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{t.name.replace(" Teammate", "")}</span>
                              <span className="font-mono text-[11px] text-muted-foreground">
                                {r.from ? `${r.from} → ` : ""}
                                {r.version}
                              </span>
                            </span>
                            {bad && (
                              <Tip label="Outside canary limits" desc="Review before raising traffic">
                                <AlertTriangle className="h-4 w-4 text-red-600" />
                              </Tip>
                            )}
                          </span>
                          {r.stage === "Canary" && (
                            <span className="mt-2 block">
                              <span className="flex h-1.5 overflow-hidden rounded-full bg-muted">
                                <span className={cn("h-full", bad ? "bg-red-500" : "bg-primary")} style={{ width: `${r.traffic}%` }} />
                              </span>
                              <span className="mt-0.5 block text-[11px] text-muted-foreground">{r.traffic}% of work · since {r.started}</span>
                            </span>
                          )}
                          {r.stage !== "Canary" && <span className="mt-1 block text-[11px] text-muted-foreground">{r.bundle}</span>}
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {rel && <ReleaseDetail key={rel.id} r={rel} isOp={isOp} patch={patch} />}

        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-3">
            <h3 className="text-[15px] font-semibold">Aria Synapse bundles</h3>
            <p className="text-xs text-muted-foreground">Platform versions are pinned per bundle; each workspace runs one. Agent releases ride on top.</p>
          </div>
          <div className="grid gap-3 p-4 md:grid-cols-3">
            {BUNDLES.map((b) => (
              <div key={b.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{b.name}</span>
                  <Pill tone={b.status === "Active" ? "teal" : b.status === "Preview" ? "violet" : "muted"}>{b.status}</Pill>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {b.status === "Active" ? "Healtheon and Octel" : b.status === "Preview" ? "Sandbox only" : "Rollback target"}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-2 text-xs">
                  {Object.entries(b.pinned).map(([k, v]) => (
                    <div key={k} className="contents">
                      <span className="truncate text-muted-foreground">{k}</span>
                      <span className="font-mono">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

const name = (id: string) => TEAMMATES.find((t) => t.id === id)?.name.replace(" Teammate", "") ?? id;

function Tile({ l, v, d, red }: { l: string; v: string; d: string; red?: boolean }) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className={cn("text-2xl font-semibold tabular-nums", red && "text-red-600")}>{v}</div>
      <div className="text-xs text-muted-foreground">{d}</div>
    </div>
  );
}

function ReleaseDetail({ r, isOp, patch }: { r: Rel; isOp: boolean; patch: (id: string, p: Partial<Rel>, what: string) => void }) {
  const t = TEAMMATES.find((x) => x.id === r.agent)!;
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<boolean | null>(null);
  const idx = STAGES.indexOf(r.stage);
  const next = STAGES[idx + 1];
  const bad = r.canary?.some((m) => !ok(m)) ?? false;
  const nextTraffic = TRAFFIC.find((x) => x > r.traffic);
  const blockers = [
    !isOp && "Only Platform Operators or a Super Admin promote releases",
    (next === "Canary" || next === "Production" || (r.stage === "Canary" && nextTraffic)) && health !== true && "Run a passing health check first",
    r.stage === "Canary" && bad && "Canary is outside its limits",
  ].filter(Boolean) as string[];
  const promote = () => {
    if (r.stage === "Canary" && nextTraffic && nextTraffic < 100) {
      patch(r.id, { traffic: nextTraffic }, `Canary raised to ${nextTraffic}%`);
      toast.success(`${t.name}: canary raised to ${nextTraffic}% (simulated)`);
    } else if (next) {
      patch(r.id, { stage: next, traffic: next === "Canary" ? 5 : next === "Production" ? 100 : 0 }, next === "Canary" ? "Canary at 5%" : next === "Production" ? "Production at 100%" : `Moved to ${next}`);
      toast.success(`${t.name} ${r.version}: ${next} (simulated)`);
    }
    setHealth(null);
  };
  const label = r.stage === "Canary" && nextTraffic && nextTraffic < 100 ? `Raise canary to ${nextTraffic}%` : next ? (next === "Canary" ? "Start canary at 5%" : `Promote to ${next}`) : null;

  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-3 border-b px-5 py-4">
        <AgentAvatar t={t} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono">{r.id}</span> · {WS[workspaceOf(r.agent)?.id as "rcm" | "telecom"]} · {r.bundle}
          </div>
          <h3 className="text-[16px] font-semibold">
            {t.name} {r.from && <span className="font-mono text-sm text-muted-foreground">{r.from} →</span>} <span className="font-mono">{r.version}</span>
          </h3>
        </div>
        <ol className="flex items-center gap-1">
          {STAGES.map((s, i) => (
            <li key={s} className="flex items-center gap-1">
              {i > 0 && <span className={cn("h-px w-5", i <= idx ? "bg-primary" : "bg-border")} />}
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", i < idx ? "bg-accent text-primary" : i === idx ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                {i < idx && <Check className="mr-0.5 inline h-3 w-3" />}
                {s}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {r.stage === "Canary" && r.canary && (
            <Block t={`Canary · ${r.traffic}% of work since ${r.started} · against production`}>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-1.5 font-medium">Check</th>
                    <th className="py-1.5 text-right font-medium">Canary</th>
                    <th className="py-1.5 text-right font-medium">Production</th>
                    <th className="py-1.5 text-right font-medium">Limit</th>
                    <th className="py-1.5 text-right font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {r.canary.map((m) => (
                    <tr key={m.label}>
                      <td className="py-1.5">{m.label}</td>
                      <td className={cn("py-1.5 text-right font-medium tabular-nums", !ok(m) ? "text-red-600" : better(m) ? "text-teal" : "")}>
                        {m.canary}
                        {m.unit}
                      </td>
                      <td className="py-1.5 text-right tabular-nums text-muted-foreground">
                        {m.base}
                        {m.unit}
                      </td>
                      <td className="py-1.5 text-right text-xs tabular-nums text-muted-foreground">
                        {m.worseIfHigher ? "≤" : "≥"} {m.limit}
                        {m.unit}
                      </td>
                      <td className="py-1.5 pl-2 text-right">{ok(m) ? <Check className="ml-auto h-4 w-4 text-teal" /> : <X className="ml-auto h-4 w-4 text-red-600" />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-muted-foreground">Rolls back on its own if any check stays outside its limit for 2 hours.</p>
            </Block>
          )}
          <Block t="What ships in this release">
            <ul className="space-y-1.5">
              {r.changes.map((c) => (
                <li key={c.ref} className="flex gap-2">
                  <span className="shrink-0 rounded bg-muted px-1.5 font-mono text-[11px] text-primary">{c.ref}</span>
                  {c.text}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">Only changes approved in Approvals can ship.</p>
          </Block>
          <Block t="History">
            <ol className="space-y-1.5 border-l pl-4">
              {r.history.map((h, i) => (
                <li key={i} className="relative text-sm">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-muted-foreground/50" />
                  {h.what}
                  <span className="block text-xs text-muted-foreground">
                    {h.at} · {h.who}
                  </span>
                </li>
              ))}
            </ol>
          </Block>
        </div>
        <div className="space-y-4">
          <Block t="Before the next step">
            <ul className="space-y-1.5 text-sm">
              <Check1 ok={health === true} text="Health check: latency, errors, checkpoints reachable, ledger writing" />
              <Check1 ok={!bad} text="Canary checks within limits" />
              <Check1 ok text="Tools and connectors live" />
              <Check1 ok text="Changes approved in Approvals" />
            </ul>
          </Block>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={checking}
              onClick={() => {
                setChecking(true);
                setTimeout(() => {
                  setChecking(false);
                  setHealth(true);
                  toast("Health check passed (simulated)");
                }, 1000);
              }}
            >
              {checking ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-4 w-4" />} Run health check
            </Button>
            {label && (
              <Button disabled={blockers.length > 0} onClick={promote}>
                <Rocket className="mr-1.5 h-4 w-4" /> {label}
              </Button>
            )}
            {(r.stage === "Canary" || r.stage === "Production") && (
              <Button
                variant="destructive"
                disabled={!isOp}
                onClick={() => {
                  patch(r.id, { stage: "Staged", traffic: 0 }, `Rolled back${r.from ? ` to ${r.from}` : ""}`);
                  toast.warning(`${t.name} rolled back${r.from ? ` to ${r.from}` : ""} (simulated)`);
                }}
              >
                <RotateCcw className="mr-1.5 h-4 w-4" /> Roll back{r.from ? ` to ${r.from}` : ""}
              </Button>
            )}
          </div>
          {blockers.length > 0 && label && (
            <ul className="space-y-1 text-sm">
              {blockers.map((b) => (
                <li key={b} className="flex items-center gap-2 text-amber-700">
                  {b.startsWith("Only") ? <Lock className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                  {b}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-3 border-t pt-3 text-xs">
            <Link to="/agents/$agentId" params={{ agentId: r.agent }} className="inline-flex items-center gap-1 text-primary hover:underline">
              {t.name}'s page <ArrowRight className="h-3 w-3" />
            </Link>
            <Link to="/control-centre/audit" className="inline-flex items-center gap-1 text-primary hover:underline">
              <Package className="h-3 w-3" /> Release entries in the Audit Ledger
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Check1({ ok, text }: { ok: boolean; text: string }) {
  return (
    <li className="flex items-start gap-2">
      {ok ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal" /> : <span className="mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-muted-foreground/40" />}
      <span className={cn(!ok && "text-muted-foreground")}>{text}</span>
    </li>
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

