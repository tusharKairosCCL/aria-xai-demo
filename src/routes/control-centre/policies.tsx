import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, ArrowUp, Ban, Check, CircleCheck, Clock, Eye, GitPullRequestArrow, History, Loader2, Lock, PencilLine, Play, Search, ShieldAlert, UserCheck, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DiffLine } from "@/components/aria/cognitive-core";
import { registerEvidence } from "@/lib/approval-evidence";
import { lineDiff } from "@/lib/rules-authoring";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { YamlLine } from "@/components/aria/cognitive-core";
import { Tip } from "@/components/aria/tip";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { APPROVALS, AUTONOMY, ROLES, TEAMMATES, type Autonomy, type Role } from "@/lib/aria-data";
import {
  APPROVER_POOL,
  applyDraft,
  cellFor,
  limitOf,
  POLICIES,
  POLICY_SOURCES,
  policyYaml,
  replayPolicy,
  REVIEW_TIMES,
  TIER_INFO,
  type Cell,
  type Policy,
  type PolicyDraft,
  type Tier,
} from "@/lib/policies-data";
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
  const { workspace, agents, requests, decisions, role, setRole } = useApp();
  const pendingFor = (id: string) =>
    requests.find((r) => r.subject === `Policy ${id}` && (decisions[r.id] ?? r.status) === "Awaiting review")?.id;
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
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const to: Role = role === "builder" ? "superadmin" : "builder";
                setRole(to);
                toast(`Now viewing as ${ROLES[to].person}, ${ROLES[to].label}`);
              }}
            >
              <UserCheck className="mr-1.5 h-4 w-4" />
              {role === "builder" ? "View as Super Admin" : "View as Solution Engineer"}
            </Button>
            <SampleTag />
          </>
        }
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
                                  <span className="flex items-center gap-2 font-medium">
                                    {p.action}
                                    {pendingFor(p.id) && (
                                      <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800">In review</span>
                                    )}
                                  </span>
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
          {policy && <PolicyDetail key={policy.id} p={policy} pending={pendingFor(policy.id)} role={role} onClose={() => setSel(null)} />}
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <ApproverCoverage ws={workspace} />
          <ReviewTimes policies={policies} />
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

function PolicyDetail({ p, pending, role, onClose }: { p: Policy; pending: string | undefined; role: Role; onClose: () => void }) {
  const [tab, setTab] = useState<"policy" | "history">("policy");
  const [editing, setEditing] = useState(false);
  const canEdit = role === "builder" || role === "superadmin";
  const expert = role === "reviewer" || role === "compliance";
  if (editing) return <PolicyEditor p={p} isSuper={role === "superadmin"} onClose={() => setEditing(false)} />;
  const needsPerson = p.tier === "Medium" || p.tier === "High";
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 w-[440px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-primary">{p.id}</span>
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", TIER_STYLE[p.tier])}>{p.tier}</span>
            <span className="text-muted-foreground">{WS[p.ws]}</span>
          </div>
          <h3 className="mt-1 text-[15px] font-semibold">{p.action}</h3>
          <p className="text-sm text-muted-foreground">{p.plain}</p>
          <div className="mt-2.5">
            {pending ? (
              <Link to="/control-centre/approvals" search={{ reviewId: pending }} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:underline">
                <GitPullRequestArrow className="h-3.5 w-3.5" /> {expert ? `Review ${pending} in Approvals` : `${pending} in review`}
              </Link>
            ) : canEdit ? (
              <Button size="sm" onClick={() => setEditing(true)}>
                <PencilLine className="mr-1.5 h-4 w-4" /> Propose a change
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5" /> Read-only for {ROLES[role].label}
              </span>
            )}
          </div>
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

const STEPS = ["Edit", "Source", "Replay", "Submit"] as const;
const RESPOND = ["30 min", "1 h", "2 h", "4 h", "1 day"];

function PolicyEditor({ p, isSuper, onClose }: { p: Policy; isSuper: boolean; onClose: () => void }) {
  const { agents, role, submitRequest } = useApp();
  const me = ROLES[role].person;
  const lim = limitOf(p);
  const roles = [...new Set([...APPROVER_POOL.filter((a) => a.ws === p.ws).map((a) => a.role), "Compliance"])];
  const [d, setD] = useState<PolicyDraft>({ tier: p.tier, limit: lim?.value, approver: roles.includes(p.approver) ? p.approver : roles[0]!, respond: RESPOND.includes(p.respond) ? p.respond : "2 h", fallback: p.fallback === "–" ? "Escalate to the team lead" : p.fallback });
  const [step, setStep] = useState(0);
  const [source, setSource] = useState<string | undefined>();
  const [running, setRunning] = useState(false);
  const [ran, setRan] = useState(false);
  const [summary, setSummary] = useState("");
  const [effective, setEffective] = useState("2026-12-15");
  const [done, setDone] = useState<string | null>(null);
  const next = applyDraft(p, d);
  const diff = lineDiff(policyYaml(p), policyYaml(next));
  const changed = diff.filter((x) => x.t !== " ").length;
  const levels = p.agents.map((a) => agents[a]?.autonomy ?? TEAMMATES.find((t) => t.id === a)!.autonomy);
  const rp = replayPolicy(p, next, levels);
  const rank: Record<Tier, number> = { Low: 0, Medium: 1, High: 2, Never: 3 };
  const loosens = rank[d.tier] < rank[p.tier] || (lim && d.limit !== undefined && (lim.op.startsWith(">") ? d.limit > lim.value : d.limit < lim.value));
  const canNext = [changed > 0 && (!lim || (d.limit ?? 0) > 0), !!source, ran, false][step]!;
  const wsLabel = WS[p.ws];

  if (done)
    return (
      <aside className="fixed bottom-0 right-0 top-16 z-40 w-[560px] max-w-full overflow-y-auto border-l bg-card p-8 text-center shadow-2xl">
        <CircleCheck className="mx-auto h-10 w-10 text-teal" />
        <h3 className="mt-3 text-lg font-semibold">Sent for approval as {done}</h3>
        <p className="mt-1 text-sm text-muted-foreground">Linda Tran (Compliance) decides. {p.id} keeps working as it is until the change is approved and released.</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button asChild>
            <Link to="/control-centre/approvals" search={{ reviewId: done }}>
              Open {done} <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" onClick={onClose}>
            Back to {p.id}
          </Button>
        </div>
      </aside>
    );

  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 flex w-[560px] max-w-full flex-col border-l bg-card shadow-2xl">
      <div className="border-b px-5 py-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs text-muted-foreground">
              Proposing a change to <span className="font-mono text-primary">{p.id}</span> · {wsLabel}
            </div>
            <h3 className="text-[15px] font-semibold">{p.action}</h3>
          </div>
          <button onClick={onClose} aria-label="Cancel" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <ol className="mt-3 flex items-center gap-1.5">
          {STEPS.map((s, i) => (
            <Fragment key={s}>
              {i > 0 && <span className={cn("h-px w-5", i <= step ? "bg-primary" : "bg-border")} />}
              <li>
                <button
                  disabled={i > step}
                  onClick={() => setStep(i)}
                  className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", i < step ? "bg-accent text-primary" : i === step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}
                >
                  {i < step ? <Check className="h-3 w-3" /> : i + 1} {s}
                </button>
              </li>
            </Fragment>
          ))}
        </ol>
        {isSuper && <p className="mt-2 text-xs text-amber-700">Editing as Super Admin: normally done by a Solution Engineer; logged as an override.</p>}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
        {step === 0 && (
          <>
            <Row t="Tier">
              <div className="grid grid-cols-4 gap-1.5">
                {(["Low", "Medium", "High", "Never"] as Tier[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setD({ ...d, tier: t })}
                    className={cn("rounded-lg border-2 p-2 text-left text-xs", d.tier === t ? "border-primary" : "border-transparent bg-muted/50")}
                  >
                    <span className={cn("rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold", TIER_STYLE[t])}>{t}</span>
                    {t === p.tier && <span className="ml-1 text-[10px] text-muted-foreground">now</span>}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{TIER_INFO[d.tier].rule}.</p>
            </Row>
            {lim && (
              <Row t={`Limit · ${lim.field} ${lim.op}`}>
                <input type="number" value={d.limit ?? ""} onChange={(e) => setD({ ...d, limit: e.target.value === "" ? undefined : Number(e.target.value) })} className="w-40 rounded-md border bg-background px-3 py-1.5" />
                <span className="ml-2 text-xs text-muted-foreground">now {lim.value}</span>
              </Row>
            )}
            {(d.tier === "Medium" || d.tier === "High") && (
              <div className="grid grid-cols-2 gap-3">
                <Row t="Who approves">
                  <select value={d.approver} onChange={(e) => setD({ ...d, approver: e.target.value })} className="w-full rounded-md border bg-background px-2 py-1.5">
                    {roles.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </Row>
                <Row t="Respond within">
                  <select value={d.respond} onChange={(e) => setD({ ...d, respond: e.target.value })} className="w-full rounded-md border bg-background px-2 py-1.5">
                    {RESPOND.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </Row>
                <div className="col-span-2">
                  <Row t="If no one responds">
                    <input value={d.fallback} onChange={(e) => setD({ ...d, fallback: e.target.value })} className="w-full rounded-md border bg-background px-3 py-1.5" />
                  </Row>
                </div>
              </div>
            )}
            <Row t={`Changes · ${changed} line${changed === 1 ? "" : "s"}`}>
              <pre className="max-h-[220px] overflow-auto rounded-lg bg-[#0b1220] py-2 font-mono text-[12.5px] leading-[1.7] text-[#dfe7f1]">
                {diff.map((x, i) => (
                  <DiffLine key={i} n={i + 1} t={x.t} s={x.s} />
                ))}
              </pre>
            </Row>
            {loosens && (
              <p className="flex gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" /> This loosens a control: more actions would run without a person. Compliance must approve it.
              </p>
            )}
          </>
        )}
        {step === 1 && (
          <Row t="Why is this changing? Cite the source">
            <div className="space-y-2">
              {POLICY_SOURCES[p.ws].map((c) => (
                <label key={c.doc} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3", source === c.doc && "border-primary bg-accent/60")}>
                  <input type="radio" name="psrc" checked={source === c.doc} onChange={() => setSource(c.doc)} className="mt-1" />
                  <span>
                    <span className="block font-medium">{c.doc}</span>
                    <span className="text-xs text-muted-foreground">{c.where}</span>
                  </span>
                </label>
              ))}
            </div>
          </Row>
        )}
        {step === 2 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-muted-foreground">Replay last week's {p.volume.toLocaleString("en-US")} actions under the new policy.</p>
              <Button
                size="sm"
                disabled={running}
                onClick={() => {
                  setRunning(true);
                  setTimeout(() => {
                    setRunning(false);
                    setRan(true);
                  }, 1000);
                }}
              >
                {running ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Play className="mr-1.5 h-4 w-4" />}
                {ran ? "Run again" : "Run replay"}
              </Button>
            </div>
            {ran && (
              <>
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b">
                      <th className="py-1.5 font-medium">Last 7 days</th>
                      <th className="py-1.5 text-right font-medium">Now</th>
                      <th className="py-1.5 text-right font-medium">With the change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(
                      [
                        ["Actions covered by this policy", rp.volBefore, rp.volAfter],
                        ["Held for a person", rp.before.held, rp.after.held],
                        ["Ran on their own", rp.before.runs, rp.after.runs],
                        ["Blocked", rp.before.blocked, rp.after.blocked],
                      ] as const
                    ).map(([l, a, b]) => (
                      <tr key={l}>
                        <td className="py-1.5">{l}</td>
                        <td className="py-1.5 text-right tabular-nums">{a.toLocaleString("en-US")}</td>
                        <td className={cn("py-1.5 text-right font-medium tabular-nums", b !== a && "text-amber-700")}>
                          {b.toLocaleString("en-US")}
                          {b !== a && <span className="ml-1 text-xs">({b > a ? "+" : ""}{(b - a).toLocaleString("en-US")})</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-muted-foreground">
                  Agents keep their current autonomy ({[...new Set(levels)].join(", ")}). Simulated on sample data.
                </p>
              </>
            )}
          </div>
        )}
        {step === 3 && (
          <div className="space-y-3">
            <Row t="Summary">
              <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="e.g. review claims above $3,000" className="w-full rounded-md border bg-background px-3 py-1.5" />
            </Row>
            <div className="grid grid-cols-2 gap-3">
              <Row t="Takes effect">
                <input type="date" value={effective} onChange={(e) => setEffective(e.target.value)} className="w-full rounded-md border bg-background px-3 py-1.5" />
              </Row>
              <Row t="Decided by">
                <span className="flex items-center gap-1.5 py-1.5">
                  <Users className="h-4 w-4 text-muted-foreground" /> Linda Tran (Compliance)
                </span>
              </Row>
            </div>
            <p className="rounded-lg bg-muted/50 p-3 text-xs">
              <b className="font-medium">Attached:</b> {changed} changed lines · source {source} · replay ({rp.after.held.toLocaleString("en-US")} held with the change)
            </p>
          </div>
        )}
      </div>

      <div className="flex justify-between border-t px-5 py-3">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {step < 3 ? (
          <Button disabled={!canNext} onClick={() => setStep(step + 1)}>
            Next: {STEPS[step + 1]} <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        ) : (
          <Button
            disabled={!summary.trim()}
            onClick={() => {
              const id = submitRequest({
                kind: "Policy change",
                title: `${p.id} · ${summary.trim()}`,
                subject: `Policy ${p.id}`,
                workspace: p.ws,
                author: me,
                assignee: "Linda Tran",
                submitted: "Just now",
                status: "Awaiting review",
                risk: loosens ? "High" : "Medium",
                basis: source ?? "",
                impact: `Held for a person: ${rp.before.held} → ${rp.after.held} a week`,
                diff: diff.filter((x) => x.t !== " "),
              });
              const c = POLICY_SOURCES[p.ws].find((x) => x.doc === source);
              registerEvidence(id, {
                due: { label: `Takes effect ${effective}`, daysLeft: 8, reason: `Requested to take effect on ${effective}` },
                agents: p.agents,
                ...(c ? { source: { doc: c.doc, where: c.where } } : {}),
                replay: {
                  scope: `Replayed on last week's ${p.volume.toLocaleString("en-US")} actions`,
                  rows: [
                    { label: "Held for a person with the change", n: rp.after.held, tone: "warn" },
                    { label: "Ran on their own with the change", n: rp.after.runs, tone: "teal" },
                    { label: "Blocked with the change", n: rp.after.blocked, tone: "muted" },
                  ],
                  note: "Simulated from Policies.",
                },
                bundle: p.ws === "rcm" ? "rcm-us-2026.11.4" : "telco-2026.11.2",
              });
              setDone(id);
              toast.success(`${p.id} change sent to Linda Tran as ${id}`);
            }}
          >
            Send for approval
          </Button>
        )}
      </div>
    </aside>
  );
}

function ApproverCoverage({ ws }: { ws: string }) {
  const pool = APPROVER_POOL.filter((a) => ws === "all" || a.ws === ws);
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="border-b px-5 py-3">
        <h3 className="text-[15px] font-semibold">Who can approve</h3>
        <p className="text-xs text-muted-foreground">People able to decide each kind of held action. One person is a single point of failure.</p>
      </div>
      <ul className="divide-y">
        {pool.map((a) => (
          <li key={a.role} className="flex items-center gap-3 px-5 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{a.role}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {a.on.join(", ")} · {a.people.join(", ")}
              </span>
            </span>
            <span className="flex gap-0.5">
              {a.people.map((p) => (
                <span key={p} className={cn("h-3.5 w-3.5 rounded-full", a.people.length === 1 ? "bg-amber-500" : "bg-primary/70")} title={p} />
              ))}
            </span>
            {a.people.length === 1 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                <AlertTriangle className="h-3 w-3" /> Only 1
              </span>
            ) : (
              <span className="w-14 text-right text-xs tabular-nums text-muted-foreground">{a.people.length} people</span>
            )}
          </li>
        ))}
      </ul>
      <p className="border-t px-5 py-2 text-xs text-muted-foreground">
        People are managed in{" "}
        <Link to={"/control-centre/users" as "/"} className="text-primary hover:underline">
          Users &amp; Access
        </Link>
        .
      </p>
    </section>
  );
}

const fmtMin = (m: number) => (m < 60 ? `${m} min` : m < 1440 ? `${(m / 60).toFixed(m % 60 ? 1 : 0)} h` : m === 1440 ? "1 day" : `${(m / 1440).toFixed(1)} days`);

function ReviewTimes({ policies }: { policies: Policy[] }) {
  const rows = REVIEW_TIMES.filter((r) => policies.some((p) => p.id === r.id));
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="border-b px-5 py-3">
        <h3 className="text-[15px] font-semibold">How fast people decide</h3>
        <p className="text-xs text-muted-foreground">Median time from hold to decision, last 7 days, against each policy's target.</p>
      </div>
      <ul className="space-y-3 p-5">
        {rows.map((r) => {
          const p = policies.find((x) => x.id === r.id)!;
          const pct = r.median / r.target;
          const color = pct > 1 ? "#dc2626" : pct > 0.8 ? "#d97706" : "var(--primary)";
          return (
            <li key={r.id}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate">
                  <span className="font-mono text-xs text-muted-foreground">{r.id}</span> {p.action}
                </span>
                <span className="shrink-0 text-xs tabular-nums" style={{ color }}>
                  {fmtMin(r.median)} <span className="text-muted-foreground">/ {fmtMin(r.target)}</span>
                </span>
              </div>
              <div className="relative mt-1 h-2 rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct * 100)}%`, background: color }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="border-t px-5 py-2 text-xs text-muted-foreground">Amber: within 20% of the target. Red: over it.</p>
    </section>
  );
}
