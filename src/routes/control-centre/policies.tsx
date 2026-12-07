import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useState, type ReactNode } from "react";
import { ArrowUp, Ban, Check, Clock, Eye, History, Search, ShieldAlert, UserCheck, X } from "lucide-react";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { YamlLine } from "@/components/aria/cognitive-core";
import { Tip } from "@/components/aria/tip";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { APPROVALS, AUTONOMY, TEAMMATES, type Autonomy } from "@/lib/aria-data";
import { cellFor, policyYaml, POLICIES, TIER_INFO, type Cell, type Policy, type Tier } from "@/lib/policies-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/policies")({
  head: () => seo("Policies", "How risky each agent action is, and who must agree before it happens."),
  component: PoliciesPage,
});

const WS = { rcm: "Healtheon", telecom: "Octel" } as const;
const TIER_STYLE: Record<Tier, string> = {
  Low: "bg-teal-soft text-teal",
  Medium: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  High: "bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300",
  Never: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
};
/** Solid, well-separated colors for the tier mix bar and its legend. */
const TIER_SOLID: Record<Tier, string> = { Low: "#0d9488", Medium: "#f59e0b", High: "#ea580c", Never: "#dc2626" };
const CELL: Record<Cell, { label: string; cls: string; icon: typeof Check }> = {
  Suggests: { label: "Suggests", cls: "bg-muted text-muted-foreground", icon: Eye },
  Runs: { label: "Runs", cls: "bg-teal-soft text-teal", icon: Check },
  Waits: { label: "Asks a person", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300", icon: Clock },
  Never: { label: "Never", cls: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300", icon: Ban },
};
const n = (x: number) => x.toLocaleString("en-US");

function PoliciesPage() {
  const { workspace, agents, requests, decisions } = useApp();
  const policies = POLICIES.filter((p) => workspace === "all" || p.ws === workspace);
  const [q, setQ] = useState("");
  const [agentId, setAgentId] = useState<string>("");
  const [sel, setSel] = useState<string | null>(null);
  const agent = TEAMMATES.find((t) => t.id === agentId);
  const level = agent ? (agents[agent.id]?.autonomy ?? agent.autonomy) : undefined;
  const raise = agent
    ? [...requests, ...APPROVALS].find((r) => r.subject === agent.name && r.kind === "Autonomy change" && (decisions[r.id] ?? r.status) === "Awaiting review")
    : undefined;
  const raiseTo = raise?.diff.find((d) => d.t === "+")?.s.replace("autonomy: ", "") as Autonomy | undefined;
  const list = policies.filter((p) => !q || `${p.id} ${p.action} ${p.plain} ${p.source}`.toLowerCase().includes(q.toLowerCase()));
  const policy = policies.find((p) => p.id === sel);
  const byTier = (t: Tier) => policies.filter((p) => p.tier === t).length;
  const volume = policies.reduce((s, p) => s + p.volume, 0);
  const held = policies.reduce((s, p) => s + p.held, 0);
  const blocked = policies.reduce((s, p) => s + p.blocked, 0);
  const wsAgents = TEAMMATES.filter((t) => policies.some((p) => p.agents.includes(t.id)));

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Policies"
        desc="How risky each agent action is, and who must agree before it happens. Rules say what is allowed; policies say who gets a say."
        actions={<SampleTag />}
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4">
          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Policies</div>
            <div className="text-2xl font-semibold tabular-nums">{policies.length}</div>
            <div className="mt-1.5 flex h-2.5 gap-[2px] overflow-hidden rounded-full">
              {(["Low", "Medium", "High", "Never"] as Tier[]).map((t) => (
                <Tip key={t} label={`${t}: ${byTier(t)}`} desc={TIER_INFO[t].rule}>
                  <span className="h-full" style={{ width: `${(byTier(t) / policies.length) * 100}%`, background: TIER_SOLID[t] }} />
                </Tip>
              ))}
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
              {(["Low", "Medium", "High", "Never"] as Tier[]).map((t) => (
                <span key={t} className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm" style={{ background: TIER_SOLID[t] }} />
                  {t} <span className="tabular-nums text-foreground">{byTier(t)}</span>
                </span>
              ))}
            </div>
          </div>
          <Tile l="Actions checked" v={n(volume)} d="Against a policy, last 7 days" />
          <Tile l="Held for a person" v={n(held)} d="Medium and high tiers, last 7 days" amber />
          <Tile l="Blocked" v={String(blocked)} d="Never-allowed actions attempted" red={blocked > 0} />
        </section>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {(["Low", "Medium", "High", "Never"] as Tier[]).map((t) => (
            <div key={t} className="flex items-start gap-2.5 rounded-lg border bg-card px-3 py-2">
              <span className={cn("mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold", TIER_STYLE[t])}>{t}</span>
              <span className="text-xs text-muted-foreground">{TIER_INFO[t].rule}</span>
            </div>
          ))}
        </div>

        <div>
          <section className="card-shadow min-w-0 overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
              <div>
                <h3 className="text-[15px] font-semibold">What happens at each autonomy level</h3>
                <p className="text-xs text-muted-foreground">Each action's tier decides what an agent can do on its own. Click a row for the policy.</p>
              </div>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5 text-sm">
                  <UserCheck className="h-4 w-4 text-muted-foreground" />
                  <select value={agentId} onChange={(e) => setAgentId(e.target.value)} className="bg-transparent outline-none" aria-label="Show for agent">
                    <option value="">Show for an agent…</option>
                    {wsAgents.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} · {agents[t.id]?.autonomy ?? t.autonomy}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5 text-sm">
                  <Search className="h-4 w-4 text-muted-foreground" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search actions" className="w-40 bg-transparent outline-none placeholder:text-muted-foreground" />
                </label>
              </div>
            </div>
            {agent && level && (
              <div className="flex flex-wrap items-center gap-2 border-b bg-accent/40 px-5 py-2 text-sm">
                <AgentAvatar t={agent} size={22} />
                <span>
                  <b className="font-medium">{agent.name}</b> is at <b className="font-medium">{level}</b>.
                  {raise && raiseTo && (
                    <>
                      {" "}
                      Raising to <b className="font-medium">{raiseTo}</b> (
                      <Link to="/control-centre/approvals" search={{ reviewId: raise.id }} className="text-primary hover:underline">
                        {raise.id}
                      </Link>
                      ) would let the actions marked <ArrowUp className="inline h-3.5 w-3.5 text-teal" /> run on their own.
                    </>
                  )}
                </span>
                <button onClick={() => setAgentId("")} className="ml-auto text-xs text-primary hover:underline">
                  Clear
                </button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="px-5 py-2 font-medium">Action</th>
                    <th className="px-2 py-2 font-medium">Tier</th>
                    {AUTONOMY.map((a) => (
                      <th
                        key={a}
                        className={cn(
                          "px-2 py-2 text-center font-medium",
                          a === level && "bg-primary/10 text-primary",
                          a === raiseTo && "bg-amber-50 text-amber-800 dark:bg-amber-950/30",
                        )}
                      >
                        {a}
                        {a === level && <span className="block text-[10px] font-semibold">{agent?.name} now</span>}
                        {a === raiseTo && <span className="block text-[10px] font-semibold">Requested</span>}
                      </th>
                    ))}
                    <th className="px-5 py-2 text-right font-medium">Last 7 days</th>
                  </tr>
                </thead>
                <tbody>
                  {(["rcm", "telecom"] as const)
                    .filter((w) => list.some((p) => p.ws === w))
                    .map((w) => (
                      <Fragment key={w}>
                        {workspace === "all" && (
                          <tr className="bg-muted/40">
                            <td colSpan={7} className="px-5 py-1.5 text-xs font-semibold text-muted-foreground">
                              {WS[w]}
                            </td>
                          </tr>
                        )}
                        {list
                          .filter((p) => p.ws === w)
                          .map((p) => {
                            const touches = !agent || p.agents.includes(agent.id);
                            return (
                              <tr
                                key={p.id}
                                onClick={() => setSel(sel === p.id ? null : p.id)}
                                className={cn(
                                  "cursor-pointer border-b transition-colors last:border-b-0 hover:bg-muted/40",
                                  sel === p.id && "bg-accent/60",
                                  !touches && "opacity-35",
                                )}
                              >
                                <td className="px-5 py-2">
                                  <span className="block font-medium">{p.action}</span>
                                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <span className="font-mono">{p.id}</span>
                                    <span className="flex -space-x-1">
                                      {p.agents.map((a) => {
                                        const t = TEAMMATES.find((x) => x.id === a);
                                        return t ? <AgentAvatar key={a} t={t} size={16} className="ring-2 ring-card" /> : null;
                                      })}
                                    </span>
                                  </span>
                                </td>
                                <td className="px-2 py-2">
                                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", TIER_STYLE[p.tier])}>{p.tier}</span>
                                </td>
                                {AUTONOMY.map((a) => {
                                  const c = cellFor(p.tier, a);
                                  const I = CELL[c].icon;
                                  const unlocks = touches && !!agent && a === raiseTo && level && cellFor(p.tier, level) !== "Runs" && c === "Runs";
                                  return (
                                    <td key={a} className={cn("px-1.5 py-1.5", a === level && touches && "bg-primary/5", a === raiseTo && touches && "bg-amber-50/60 dark:bg-amber-950/20")}>
                                      <span
                                        className={cn(
                                          "flex items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[11.5px] font-medium",
                                          CELL[c].cls,
                                          a === level && touches && "ring-2 ring-primary/50",
                                          unlocks && "ring-2 ring-amber-400",
                                        )}
                                      >
                                        {unlocks ? <ArrowUp className="h-3.5 w-3.5" /> : <I className="h-3.5 w-3.5" />}
                                        {CELL[c].label}
                                      </span>
                                    </td>
                                  );
                                })}
                                <td className="whitespace-nowrap px-5 py-2 text-right text-xs tabular-nums">
                                  {n(p.volume)}
                                  <span className="block text-muted-foreground">
                                    {p.blocked ? <span className="text-red-600">{p.blocked} blocked</span> : p.held ? `${n(p.held)} held` : "none held"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                      </Fragment>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
          {policy && <PolicyDetail p={policy} onClose={() => setSel(null)} />}
        </div>
      </div>
    </div>
  );
}

function Tile({ l, v, d, amber, red }: { l: string; v: string; d: string; amber?: boolean; red?: boolean }) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className={cn("text-2xl font-semibold tabular-nums", amber && "text-amber-600", red && "text-red-600")}>{v}</div>
      <div className="text-xs text-muted-foreground">{d}</div>
    </div>
  );
}

function PolicyDetail({ p, onClose }: { p: Policy; onClose: () => void }) {
  const [tab, setTab] = useState<"policy" | "history">("policy");
  const needsPerson = p.tier === "Medium" || p.tier === "High";
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 w-[420px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-primary">{p.id}</span>
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", TIER_STYLE[p.tier])}>{p.tier}</span>
            <span className="text-muted-foreground">{WS[p.ws]}</span>
          </div>
          <h3 className="mt-1 text-[15px] font-semibold">{p.action}</h3>
          <p className="text-sm text-muted-foreground">{p.plain}</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex gap-1 border-b px-4 py-2">
        {(
          [
            ["policy", "Policy", ShieldAlert],
            ["history", `History · ${p.versions.length}`, History],
          ] as const
        ).map(([k, l, I]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm", tab === k ? "bg-accent font-medium text-primary" : "text-muted-foreground")}
          >
            <I className="h-3.5 w-3.5" /> {l}
          </button>
        ))}
      </div>
      {tab === "policy" ? (
        <div className="space-y-4 p-5 text-sm">
          <Row t="What the tier means">{TIER_INFO[p.tier].rule}.</Row>
          {needsPerson && (
            <div className="grid grid-cols-2 gap-3">
              <Row t="Who approves">{p.approver}</Row>
              <Row t="Respond within">{p.respond}</Row>
              <div className="col-span-2">
                <Row t="If no one responds">{p.fallback}</Row>
              </div>
            </div>
          )}
          {p.tier === "Never" && <Row t="On an attempt">{p.fallback}. Logged in the Audit Ledger.</Row>}
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            The person who asked can never approve their own request. A Super Admin can override; every override is logged.
          </p>
          <Row t="As YAML">
            <pre className="max-h-[260px] overflow-auto rounded-lg bg-[#0b1220] py-2 font-mono text-[12.5px] leading-[1.7] text-[#dfe7f1]">
              {policyYaml(p)
                .split("\n")
                .map((l, i) => (
                  <YamlLine key={i} n={i + 1} line={l} />
                ))}
            </pre>
          </Row>
          <div className="grid grid-cols-2 gap-3">
            <Row t="Source">{p.source}</Row>
            <Row t="Applies to">
              <span className="flex flex-wrap gap-2">
                {p.agents.map((a) => {
                  const t = TEAMMATES.find((x) => x.id === a);
                  return t ? (
                    <Link key={a} to="/agents/$agentId" params={{ agentId: a }} className="flex items-center gap-1 hover:underline">
                      <AgentAvatar t={t} size={18} /> {t.name.replace(" Teammate", "")}
                    </Link>
                  ) : null;
                })}
              </span>
            </Row>
          </div>
          <Row t={`Last 7 days · ${n(p.volume)} actions`}>
            <ul className="space-y-1.5">
              {p.examples.map((x) => (
                <li key={x.id}>
                  <span className="font-mono text-xs text-muted-foreground">{x.id}</span> {x.text}
                  <span className="block text-xs text-muted-foreground">{x.outcome}</span>
                </li>
              ))}
            </ul>
            <Link to="/agents/core/$engine" params={{ engine: "governance-sentinel" }} className="mt-2 inline-block text-xs text-primary hover:underline">
              See holds and blocks in Governance Sentinel →
            </Link>
          </Row>
          <p className="border-t pt-3 text-xs text-muted-foreground">
            Owner {p.owner} · approved by {p.approvedBy}. Changes go through Approvals and ship in a release.
          </p>
        </div>
      ) : (
        <ol className="space-y-3 border-l p-5 pl-8 text-sm">
          {p.versions.map((v, i) => (
            <li key={v.v} className="relative">
              <span className={cn("absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full", i === 0 ? "bg-primary" : "bg-muted-foreground/40")} />
              <span className="font-medium">{v.v}</span> · {v.what}
              <span className="block text-xs text-muted-foreground">
                {v.date}
                {i === 0 && " · current"}
              </span>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

function Row({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t}</div>
      <div>{children}</div>
    </div>
  );
}
