import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  FileText,
  FlaskConical,
  Lock,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { DiffLine } from "@/components/aria/cognitive-core";
import { Tip } from "@/components/aria/tip";
import { PageHeader, Pill, RiskPill, SampleTag } from "@/components/aria/ui";
import {
  APPROVALS,
  AUTONOMY,
  ROLES,
  SAMPLE_WORKSPACES,
  TEAMMATES,
  type Approval,
  type ApprovalKind,
  type ApprovalStatus,
  type Autonomy,
  type Role,
} from "@/lib/aria-data";
import {
  AUTONOMY_EFFECT,
  SCORECARD_30D,
  evidenceFor,
  type Evidence,
} from "@/lib/approval-evidence";
import { LEARNED_FACTS } from "@/lib/knowledge-data";
import { PATTERNS } from "@/lib/motivation-data";
import { useApp } from "@/lib/app-state";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

const KINDS: ApprovalKind[] = [
  "Rule change",
  "Learned procedure",
  "Learned fact",
  "Policy change",
  "Autonomy change",
  "Persona script",
  "Knowledge source",
  "Integration",
  "Role change",
  "Platform setting",
];

export const Route = createFileRoute("/control-centre/approvals")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { reviewId?: string | undefined; kind?: ApprovalKind | undefined } => ({
    reviewId: typeof search["reviewId"] === "string" ? search["reviewId"] : undefined,
    kind: KINDS.includes(search["kind"] as ApprovalKind)
      ? (search["kind"] as ApprovalKind)
      : undefined,
  }),
  head: () =>
    seo(
      "Approvals",
      "Every change to rules, learned procedures, facts, policies and autonomy, decided by a person with the evidence in front of them.",
    ),
  component: Approvals,
});

const STATUS_LABEL: Record<ApprovalStatus, string> = {
  "Awaiting review": "Waiting",
  "Changes requested": "Sent back",
  Approved: "Approved",
  "Approved for canary": "Approved for canary",
  Rejected: "Rejected",
};
const STATUS_TONE: Record<ApprovalStatus, "blue" | "warn" | "teal" | "danger"> = {
  "Awaiting review": "blue",
  "Changes requested": "warn",
  Approved: "teal",
  "Approved for canary": "teal",
  Rejected: "danger",
};
const RISK_ORDER = { High: 0, Medium: 1, Low: 2 } as const;
const agentIdByName = (n: string) => TEAMMATES.find((t) => t.name === n)?.id;
const agentById = (id: string) => TEAMMATES.find((t) => t.id === id);
const roleOf = (person: string) =>
  (Object.keys(ROLES) as Role[]).find((r) => ROLES[r].person === person);

type Tab = "mine" | "waiting" | "decided";
type Item = Approval & { ev: Evidence };

function Approvals() {
  const { reviewId, kind: kindParam } = Route.useSearch();
  const {
    role,
    setRole,
    workspace,
    requests,
    setAutonomy,
    decisions: decided,
    recordDecision,
  } = useApp();
  const me = ROLES[role].person;
  const isSuper = role === "superadmin";
  const items: Item[] = useMemo(
    () =>
      [...requests, ...APPROVALS]
        .map((a) => ({
          ...a,
          status: decided[a.id] ?? a.status,
          ev: evidenceFor(a, agentIdByName),
        }))
        .filter((a) => workspace === "all" || a.workspace === workspace),
    [requests, decided, workspace],
  );
  const waiting = items.filter((i) => i.status === "Awaiting review");
  const mine = waiting.filter((i) => i.assignee === me);
  const decidedItems = items.filter((i) => i.status !== "Awaiting review");
  const [tab, setTab] = useState<Tab>(mine.length ? "mine" : "waiting");
  const [kind, setKind] = useState<"all" | ApprovalKind>(kindParam ?? "all");
  const pool = tab === "mine" ? mine : tab === "waiting" ? waiting : decidedItems;
  const shown = pool
    .filter((i) => kind === "all" || i.kind === kind)
    .sort(
      (a, b) =>
        RISK_ORDER[a.risk] - RISK_ORDER[b.risk] ||
        (a.ev.due.daysLeft ?? 99) - (b.ev.due.daysLeft ?? 99),
    );
  const [selId, setSelId] = useState(reviewId ?? shown[0]?.id);
  useEffect(() => {
    if (reviewId && items.some((i) => i.id === reviewId)) {
      setSelId(reviewId);
      const it = items.find((i) => i.id === reviewId)!;
      setTab(it.status !== "Awaiting review" ? "decided" : it.assignee === me ? "mine" : "waiting");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewId]);
  const sel = items.find((i) => i.id === selId) ?? shown[0];
  const highRisk = waiting.filter((i) => i.risk === "High").length;
  const late = waiting.filter((i) => (i.ev.due.daysLeft ?? 99) < 0).length;
  const nextDue = waiting
    .filter((i) => i.ev.due.daysLeft !== null && i.ev.due.daysLeft >= 0)
    .sort((a, b) => a.ev.due.daysLeft! - b.ev.due.daysLeft!)[0];
  const approverRole = sel ? roleOf(sel.assignee) : undefined;

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Approvals"
        desc="Every change to what agents do is decided here by a person, with the evidence in front of them. Nobody approves their own change; a Super Admin can override, and it is logged."
        actions={
          <>
            {approverRole && approverRole !== role ? (
              <Tip
                side="bottom"
                label={`View as ${sel!.assignee}`}
                desc={`Switch persona to ${ROLES[approverRole].label}, the person who decides this item.`}
              >
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRole(approverRole);
                    setTab("mine");
                    toast(`Now viewing as ${sel!.assignee}, ${ROLES[approverRole].label}`);
                  }}
                >
                  <UserCheck className="mr-1.5 h-4 w-4" /> View as approver
                </Button>
              </Tip>
            ) : (
              role !== "superadmin" && (
                <Tip
                  side="bottom"
                  label={`View as ${ROLES.superadmin.person}`}
                  desc="Switch back to the Super Admin persona."
                >
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRole("superadmin");
                      setTab("waiting");
                      toast(`Now viewing as ${ROLES.superadmin.person}, Super Admin`);
                    }}
                  >
                    <UserCheck className="mr-1.5 h-4 w-4" /> View as Super Admin
                  </Button>
                </Tip>
              )
            )}
            <SampleTag />
          </>
        }
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border bg-card px-5 py-3 text-sm card-shadow">
          <Fact n={waiting.length} label="waiting" />
          <Fact n={highRisk} label="high risk" tone={highRisk ? "danger" : undefined} />
          <Fact n={late} label="past review target" tone={late ? "warn" : undefined} />
          {nextDue && (
            <span className="text-muted-foreground">
              Next deadline: <b className="text-foreground">{nextDue.id}</b> ·{" "}
              {nextDue.ev.due.label.toLowerCase()}
            </span>
          )}
          <span className="ml-auto text-muted-foreground">
            Viewing as <b className="text-foreground">{me}</b> · {ROLES[role].label}
          </span>
        </div>

        <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
          {/* Queue */}
          <div className="space-y-3">
            <div className="flex rounded-lg border bg-muted/50 p-0.5 text-sm" role="tablist">
              {(
                [
                  ["mine", "Waiting for me", mine.length],
                  ["waiting", "All waiting", waiting.length],
                  ["decided", "Decided", decidedItems.length],
                ] as const
              ).map(([k, l, n]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cn(
                    "flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors",
                    tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {l} <span className="tabular-nums opacity-70">{n}</span>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Type
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
                className="flex-1 rounded-md border bg-card px-2 py-1.5 text-sm text-foreground"
              >
                <option value="all">All types</option>
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            {shown.length === 0 && (
              <p className="rounded-lg border p-4 text-sm text-muted-foreground">
                {tab === "mine"
                  ? `Nothing is waiting for ${me}.`
                  : tab === "waiting"
                    ? "Nothing is waiting."
                    : "Nothing decided yet."}
              </p>
            )}
            {shown.map((i) => {
              const late = (i.ev.due.daysLeft ?? 99) < 0;
              return (
                <button
                  key={i.id}
                  onClick={() => setSelId(i.id)}
                  aria-current={sel?.id === i.id}
                  className={cn(
                    "relative w-full overflow-hidden rounded-xl border bg-card py-3.5 pl-5 pr-3.5 text-left transition-[border-color,box-shadow] duration-200 card-shadow hover:border-primary/40",
                    sel?.id === i.id &&
                      "border-primary/60 shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_14%,transparent)]",
                  )}
                >
                  <span
                    className={cn(
                      "absolute inset-y-0 left-0 w-1",
                      i.risk === "High"
                        ? "bg-destructive/70"
                        : i.risk === "Medium"
                          ? "bg-warning/70"
                          : "bg-teal/70",
                    )}
                  />
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="font-mono">{i.id}</span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1",
                        late && "font-medium text-warning",
                        i.ev.due.daysLeft !== null && i.ev.due.daysLeft >= 0 && "text-primary",
                      )}
                    >
                      <Clock className="h-3 w-3" />
                      {i.ev.due.label}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-medium leading-snug">{i.title}</div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="flex flex-wrap gap-1">
                      <Pill>{i.kind}</Pill>
                      {i.status !== "Awaiting review" && (
                        <Pill tone={STATUS_TONE[i.status]}>{STATUS_LABEL[i.status]}</Pill>
                      )}
                    </span>
                    <span className="flex -space-x-1">
                      {i.ev.agents.map((a) => {
                        const t = agentById(a);
                        return t ? (
                          <AgentAvatar key={a} t={t} size={20} className="ring-2 ring-card" />
                        ) : null;
                      })}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail */}
          {sel && (
            <div className="min-w-0 space-y-4">
              <DecisionCard
                key={sel.id + sel.status + role}
                a={sel}
                me={me}
                isSuper={isSuper}
                onDecide={(status, note, override) => {
                  recordDecision(sel.id, status);
                  if (status === "Approved" && sel.kind === "Autonomy change") {
                    const agent = TEAMMATES.find((t) => t.name === sel.subject);
                    const target = sel.diff
                      .find((d) => d.t === "+")
                      ?.s.replace("autonomy: ", "") as Autonomy;
                    if (agent && AUTONOMY.includes(target)) setAutonomy(agent.id, target);
                  }
                  toast.success(
                    `${sel.id}: ${STATUS_LABEL[status]}${override ? " by Super Admin override, logged in the Audit Ledger" : ""}${note ? ` · “${note}”` : ""} (simulated)`,
                  );
                }}
                onViewAsApprover={
                  approverRole && approverRole !== role
                    ? () => {
                        setRole(approverRole);
                        setTab("mine");
                      }
                    : undefined
                }
              />
              <EvidenceView a={sel} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Fact({
  n,
  label,
  tone,
}: {
  n: number;
  label: string;
  tone?: "danger" | "warn" | undefined;
}) {
  return (
    <span>
      <b
        className={cn(
          "tabular-nums",
          tone === "danger" && "text-destructive",
          tone === "warn" && "text-warning",
        )}
      >
        {n}
      </b>{" "}
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}

function DecisionCard({
  a,
  me,
  isSuper,
  onDecide,
  onViewAsApprover,
}: {
  a: Item;
  me: string;
  isSuper: boolean;
  onDecide: (s: ApprovalStatus, note: string, override: boolean) => void;
  onViewAsApprover: (() => void) | undefined;
}) {
  const [note, setNote] = useState("");
  const [override, setOverride] = useState(false);
  const isAssignee = a.assignee === me && a.author !== me;
  const canOverride = isSuper && !isAssignee;
  const canDecide = isAssignee || (canOverride && override);
  const needNote = (s: ApprovalStatus) =>
    s === "Changes requested" || s === "Rejected" || (canOverride && override);
  const go = (s: ApprovalStatus) => onDecide(s, note.trim(), canOverride && override);

  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono text-muted-foreground">{a.id}</span>
            <Pill>{a.kind}</Pill>
            <RiskPill risk={a.risk} />
            <Pill>{SAMPLE_WORKSPACES.find((w) => w.id === a.workspace)?.name}</Pill>
          </div>
          <h2 className="mt-1.5 text-lg font-semibold leading-snug">{a.title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Proposed by {a.author} · decided by <b className="text-foreground">{a.assignee}</b>
            {a.ev.due.reason && <> · {a.ev.due.reason}</>}
          </p>
        </div>
        <Pill tone={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Pill>
      </div>

      <div className="px-5 py-4">
        {a.status !== "Awaiting review" ? (
          <Timeline a={a} />
        ) : !isAssignee && !canOverride ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
              <Lock className="h-4 w-4" />
              {a.author === me
                ? `You proposed this change, so you can't decide it. ${a.assignee} decides.`
                : `Waiting for ${a.assignee}.`}
            </span>
            {onViewAsApprover && (
              <Button size="sm" variant="outline" onClick={onViewAsApprover}>
                <UserCheck className="mr-1.5 h-4 w-4" /> View as {a.assignee}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {canOverride && (
              <label className="flex items-center gap-2 text-sm text-warning">
                <input
                  type="checkbox"
                  checked={override}
                  onChange={(e) => setOverride(e.target.checked)}
                  className="h-4 w-4 accent-[var(--warning)]"
                />
                <ShieldAlert className="h-4 w-4" />
                Decide as Super Admin instead of {a.assignee} (logged override)
                {onViewAsApprover && (
                  <button
                    type="button"
                    onClick={onViewAsApprover}
                    className="ml-1 text-xs text-primary underline-offset-2 hover:underline"
                  >
                    or view as {a.assignee}
                  </button>
                )}
              </label>
            )}
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={!canDecide}
              rows={2}
              placeholder={
                canOverride && override
                  ? "Reason for the override (required, recorded in the Audit Ledger)"
                  : "Note for the author (required to send back or reject)"
              }
            />
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!canDecide || (needNote("Approved") && !note.trim())}
                onClick={() => go("Approved")}
              >
                <Check className="mr-1.5 h-4 w-4" /> Approve
              </Button>
              {a.kind !== "Policy change" && (
                <Tip
                  side="top"
                  label="Approve for canary only"
                  desc="Ships to a small share of cases first; a wider rollout is decided in Releases."
                >
                  <Button
                    variant="outline"
                    disabled={!canDecide || (needNote("Approved for canary") && !note.trim())}
                    onClick={() => go("Approved for canary")}
                  >
                    <FlaskConical className="mr-1.5 h-4 w-4" /> Approve for canary
                  </Button>
                </Tip>
              )}
              <Button
                variant="outline"
                disabled={!canDecide || !note.trim()}
                onClick={() => go("Changes requested")}
              >
                <RotateCcw className="mr-1.5 h-4 w-4" /> Send back
              </Button>
              <Button
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={!canDecide || !note.trim()}
                onClick={() => go("Rejected")}
              >
                <X className="mr-1.5 h-4 w-4" /> Reject
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Timeline({ a }: { a: Item }) {
  if (a.status === "Changes requested" || a.status === "Rejected")
    return (
      <p className="text-sm text-muted-foreground">
        {a.status === "Rejected"
          ? "Rejected. Nothing changes for any agent."
          : `Sent back to ${a.author}. Nothing changes until a new version is approved.`}
      </p>
    );
  const steps = ["Approved", `In bundle ${a.ev.bundle}`, "Staged", "Canary", "Production"];
  const reached = a.status === "Approved for canary" ? 3 : a.id === "AP-2031" ? 4 : 1;
  return (
    <div>
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        What happens next
      </div>
      <ol className="flex flex-wrap items-center gap-y-2">
        {steps.map((s, i) => (
          <Fragment key={s}>
            {i > 0 && (
              <span className={cn("mx-2 h-px w-6", i <= reached ? "bg-primary" : "bg-border")} />
            )}
            <li
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-medium",
                i < reached
                  ? "bg-accent text-primary"
                  : i === reached
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
              )}
            >
              {s}
            </li>
          </Fragment>
        ))}
      </ol>
      <p className="mt-2 text-xs text-muted-foreground">
        {a.status === "Approved for canary"
          ? "Runs on a small share of cases first. A wider rollout is decided in "
          : "Rolls out through the usual release stages in "}
        <Link to="/control-centre/releases" className="text-primary hover:underline">
          Releases
        </Link>
        .
      </p>
    </div>
  );
}

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {aside}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function EvidenceView({ a }: { a: Item }) {
  const ev = a.ev;
  const pattern = ev.patternId ? PATTERNS.find((p) => p.id === ev.patternId) : undefined;
  const fact = ev.factId ? LEARNED_FACTS.find((f) => f.id === ev.factId) : undefined;
  const agentId = ev.agents[0];
  const score = a.kind === "Autonomy change" && agentId ? SCORECARD_30D[agentId] : undefined;
  return (
    <div className="space-y-4">
      <Section
        title="What changes"
        aside={
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            Affects
            {ev.agents.map((id) => {
              const t = agentById(id);
              return t ? (
                <Link
                  key={id}
                  to="/agents/$agentId"
                  params={{ agentId: id }}
                  className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 hover:bg-muted"
                >
                  <AgentAvatar t={t} size={16} className="rounded" />
                  <span className="text-foreground">{t.name.replace(" Teammate", "")}</span>
                </Link>
              ) : null;
            })}
          </span>
        }
      >
        <dl className="mb-4 grid gap-4 text-sm md:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Why</dt>
            <dd className="mt-0.5">{a.basis}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">If approved</dt>
            <dd className="mt-0.5">{a.impact}</dd>
          </div>
        </dl>
        <pre className="overflow-auto rounded-lg bg-[#0b1220] py-2.5 font-mono text-[13px] leading-[1.7] text-[#dfe7f1]">
          {a.diff.map((d, i) => (
            <DiffLine key={i} n={i + 1} t={d.t} s={d.s} />
          ))}
        </pre>
        {ev.ruleId && (
          <Link
            to="/agents/core/$engine"
            params={{ engine: "cognitive-core" }}
            className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            See {ev.ruleId} in Cognitive Core <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </Section>

      {ev.replay && (
        <Section title="Replay on past cases" aside={<SampleTag />}>
          <p className="text-sm text-muted-foreground">{ev.replay.scope}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {ev.replay.rows.map((r) => (
              <div key={r.label} className="rounded-lg border p-3">
                <div
                  className={cn(
                    "text-2xl font-semibold tabular-nums",
                    r.tone === "warn" && r.n > 0 && "text-warning",
                    r.tone === "teal" && r.n > 0 && "text-teal",
                  )}
                >
                  {r.n.toLocaleString("en-US")}
                </div>
                <div className="text-xs text-muted-foreground">{r.label}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm">{ev.replay.note}</p>
        </Section>
      )}

      {pattern && (
        <Section
          title="What the Motivation Engine learned"
          aside={<span className="font-mono text-xs text-violet">{pattern.id}</span>}
        >
          <p className="border-l-2 border-violet/60 pl-3 text-[15px] leading-relaxed">
            {pattern.plain}
          </p>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <div>
              <div className="text-3xl font-semibold tabular-nums">
                {Math.round((pattern.evidence.seen / pattern.evidence.of) * 100)}%
              </div>
              <div className="text-sm text-muted-foreground">
                {pattern.evidence.seen} of {pattern.evidence.of} expert-handled cases ·{" "}
                {pattern.evidence.experts} experts · stable {pattern.evidence.stableWeeks} weeks
              </div>
            </div>
            <ul className="space-y-2">
              {pattern.factors.map((f) => (
                <li key={f.label}>
                  <div className="flex justify-between text-sm">
                    <span>{f.label}</span>
                    <span className="tabular-nums text-muted-foreground">{f.weight}%</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full bg-primary"
                      style={{ width: `${f.weight}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      {fact && (
        <Section
          title="Learned fact"
          aside={<span className="font-mono text-xs text-violet">{fact.id}</span>}
        >
          <p className="text-[15px] font-medium">{fact.fact}</p>
          <p className="mt-1 text-sm text-muted-foreground">{fact.evidence}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            A fact, not a procedure: it changes what Cody knows, not how he works. Kept for Halden
            only.
          </p>
        </Section>
      )}

      {score && agentId && (
        <Section title={`${agentById(agentId)?.name} over the last 30 days`} aside={<SampleTag />}>
          <div className="grid gap-3 sm:grid-cols-2">
            {score.map((s) => (
              <div key={s.label} className="rounded-lg border p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-semibold tabular-nums">{s.value}</span>
                  <Pill tone={s.ok ? "teal" : "warn"}>
                    {s.ok ? "Meets target" : "Below target"}
                  </Pill>
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {s.label} · target {s.target}
                </div>
              </div>
            ))}
          </div>
          {AUTONOMY_EFFECT[agentId] && (
            <p className="mt-4 rounded-lg bg-muted/60 p-3 text-sm">
              <b className="font-medium">In practice: </b>
              {AUTONOMY_EFFECT[agentId]}
            </p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Lowering autonomy or pausing an agent is instant in{" "}
            <Link to="/agents" className="text-primary hover:underline">
              Agent Space
            </Link>
            ; only raising it comes here.
          </p>
        </Section>
      )}

      {ev.source && (
        <Section title="Source">
          <div className="flex items-start gap-3 text-sm">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="font-medium">{ev.source.doc}</div>
              <div className="text-muted-foreground">{ev.source.where}</div>
            </div>
            {ev.source.link && (
              <Link
                to="/agents/core/$engine"
                params={{ engine: ev.source.link.engine }}
                className="shrink-0 text-xs text-primary hover:underline"
              >
                {ev.source.link.label} →
              </Link>
            )}
          </div>
        </Section>
      )}

      <Discussion id={a.id} />
    </div>
  );
}

const SEED_COMMENTS: Record<string, { who: string; text: string }[]> = {
  "AP-2041": [{ who: "Dr. Michael Grant", text: "Check 70553 also needs the contrast modifier." }],
  "AP-2029": [
    { who: "Dr. Michael Grant", text: "Add a cap per customer per year before this goes higher." },
  ],
};

function Discussion({ id }: { id: string }) {
  const { role } = useApp();
  const [extra, setExtra] = useState<{ who: string; text: string }[]>([]);
  const [text, setText] = useState("");
  const all = [...(SEED_COMMENTS[id] ?? []), ...extra];
  return (
    <Section title="Discussion" aside={<MessageSquare className="h-4 w-4 text-muted-foreground" />}>
      <ul className="space-y-3">
        {all.map((c, i) => (
          <li key={i} className="text-sm">
            <b className="font-medium">{c.who}</b>{" "}
            <span className="text-muted-foreground">{c.text}</span>
          </li>
        ))}
        {all.length === 0 && <li className="text-sm text-muted-foreground">No comments yet.</li>}
      </ul>
      <div className="mt-3 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a comment"
          className="flex-1 rounded-md border bg-background px-3 py-1.5 text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter" && text.trim()) {
              setExtra([...extra, { who: ROLES[role].person, text: text.trim() }]);
              setText("");
            }
          }}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={!text.trim()}
          onClick={() => {
            setExtra([...extra, { who: ROLES[role].person, text: text.trim() }]);
            setText("");
          }}
        >
          Comment
        </Button>
      </div>
    </Section>
  );
}
