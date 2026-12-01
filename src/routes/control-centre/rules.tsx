import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  FileText,
  GitPullRequestArrow,
  History,
  Loader2,
  Lock,
  PencilLine,
  Play,
  Search,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { DiffLine, YamlLine } from "@/components/aria/cognitive-core";
import { Tip } from "@/components/aria/tip";
import { PageHeader, Pill, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { ROLES, SAMPLE_WORKSPACES, TEAMMATES, type Role } from "@/lib/aria-data";
import { registerEvidence } from "@/lib/approval-evidence";
import {
  CITABLE,
  LAST_CHANGED,
  SUGGESTIONS,
  historyFor,
  lineDiff,
  replay,
  validate,
  type ReplayResult,
} from "@/lib/rules-authoring";
import { RULES, type Rule } from "@/lib/rules-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/rules")({
  head: () =>
    seo("Rules", "Propose a change to a rule, cite its source, replay it on past cases and send it for approval."),
  component: RulesPage,
});

const WS_NAME = { rcm: "Healthcare RCM", telecom: "Telecom" } as const;
const agentById = (id: string) => TEAMMATES.find((t) => t.id === id);
const EXPERTS = ["Dr. Michael Grant", "Linda Tran"];
type Tab = "force" | "review" | "drafts";
type Mode = { kind: "view" } | { kind: "edit"; prefill?: string; source?: string };

function RulesPage() {
  const { role, setRole, workspace, requests, decisions, ruleDrafts } = useApp();
  const me = ROLES[role].person;
  const canEdit = role === "builder" || role === "superadmin";
  const inScope = RULES.filter((r) => workspace === "all" || r.workspace === workspace);
  const sessionPending = (r: Rule) =>
    requests.find(
      (a) => a.subject === `Rule ${r.id}` && (decisions[a.id] ?? a.status) === "Awaiting review",
    );
  const pendingId = (r: Rule) => sessionPending(r)?.id ?? r.pending?.approval;
  const inReview = (r: Rule) => !!pendingId(r);
  const [tab, setTab] = useState<Tab>("force");
  const [q, setQ] = useState("");
  const pool =
    tab === "force"
      ? inScope.filter((r) => r.status !== "New rule in review")
      : tab === "review"
        ? inScope.filter(inReview)
        : inScope.filter((r) => ruleDrafts[r.id]);
  const shown = pool.filter(
    (r) => q === "" || `${r.id} ${r.name}`.toLowerCase().includes(q.toLowerCase()),
  );
  const [selId, setSelId] = useState(RULES[0]!.id);
  const sel = inScope.find((r) => r.id === selId) ?? shown[0];
  const [mode, setMode] = useState<Mode>({ kind: "view" });
  const suggestions = SUGGESTIONS.filter((s) => workspace === "all" || s.workspace === workspace);
  const counts = {
    force: inScope.filter((r) => r.status !== "New rule in review").length,
    review: inScope.filter(inReview).length,
    drafts: inScope.filter((r) => ruleDrafts[r.id]).length,
  };
  const open = (id: string, m: Mode = { kind: "view" }) => {
    setSelId(id);
    setMode(m);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Rules"
        desc="Change what agents are allowed to do. Every change cites its source, is replayed on past cases and goes to a domain expert before it takes effect."
        actions={
          <>
            <PersonaSwitch role={role} setRole={setRole} />
            <SampleTag />
          </>
        }
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        {suggestions.map((sg) => {
          const rule = RULES.find((r) => r.id === sg.ruleId)!;
          return (
            <div
              key={sg.id}
              className="card-shadow flex flex-wrap items-center gap-4 rounded-xl border border-violet/30 bg-violet-soft/50 px-5 py-3.5"
            >
              <Sparkles className="h-5 w-5 shrink-0 text-violet" />
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-medium">
                  Knowledge Fabric: {sg.headline}
                </div>
                <div className="text-muted-foreground">
                  {sg.detail} May affect <b className="font-mono text-foreground">{sg.ruleId}</b>.
                </div>
              </div>
              {canEdit ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setTab("force");
                    open(sg.ruleId, { kind: "edit", prefill: sg.edit(rule.yaml), source: sg.source });
                  }}
                >
                  <PencilLine className="mr-1.5 h-4 w-4" /> Draft a change to {sg.ruleId}
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">A Solution Engineer drafts this change.</span>
              )}
            </div>
          );
        })}

        <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
          {/* List */}
          <div className="space-y-3">
            <div className="flex rounded-lg border bg-muted/50 p-0.5 text-[13px]" role="tablist">
              {(
                [
                  ["force", "In force"],
                  ["review", "In review"],
                  ["drafts", "My drafts"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cn(
                    "flex-1 whitespace-nowrap rounded-md px-2 py-1.5 font-medium transition-colors",
                    tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {l} <span className="tabular-nums opacity-70">{counts[k]}</span>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search rules"
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
              />
            </label>
            {shown.length === 0 && (
              <p className="rounded-lg border p-4 text-sm text-muted-foreground">
                {tab === "drafts" ? "No drafts. Open a rule and choose Propose a change." : "Nothing here."}
              </p>
            )}
            <div className="card-shadow overflow-hidden rounded-xl border bg-card">
              {(["rcm", "telecom"] as const)
                .filter((w) => shown.some((r) => r.workspace === w))
                .map((w) => (
                  <div key={w}>
                    {workspace === "all" && (
                      <div className="bg-muted/40 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
                        {SAMPLE_WORKSPACES.find((x) => x.id === w)?.org} · {WS_NAME[w]}
                      </div>
                    )}
                    {shown
                      .filter((r) => r.workspace === w)
                      .map((r) => (
                        <button
                          key={r.id}
                          onClick={() => open(r.id)}
                          aria-current={sel?.id === r.id}
                          className={cn(
                            "relative block w-full border-b px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-muted/50",
                            sel?.id === r.id && "bg-accent/70",
                          )}
                        >
                          {sel?.id === r.id && (
                            <span className="absolute inset-y-0 left-0 w-[3px] bg-primary" />
                          )}
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[12px] text-primary">{r.id}</span>
                            <span className="flex gap-1">
                              {ruleDrafts[r.id] && <Pill tone="violet">Draft</Pill>}
                              {inReview(r) && <Pill tone="warn">In review</Pill>}
                            </span>
                          </span>
                          <span className="block truncate text-sm font-medium">{r.name}</span>
                          <span className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>
                              Changed {LAST_CHANGED[r.id] ?? "—"} ·{" "}
                              {r.cited7d ? `${r.cited7d.toLocaleString("en-US")} decisions` : "not in force"}
                            </span>
                            <span className="flex -space-x-1">
                              {r.agents.map((a) => {
                                const t = agentById(a);
                                return t ? (
                                  <AgentAvatar key={a} t={t} size={18} className="ring-2 ring-card" />
                                ) : null;
                              })}
                            </span>
                          </span>
                        </button>
                      ))}
                  </div>
                ))}
            </div>
          </div>

          {/* Detail or editor */}
          {sel &&
            (mode.kind === "edit" && canEdit ? (
              <RuleEditor
                key={sel.id + (mode.prefill ?? "")}
                r={sel}
                me={me}
                isSuper={role === "superadmin"}
                prefill={mode.prefill}
                presetSource={mode.source}
                onClose={() => setMode({ kind: "view" })}
                onSubmitted={() => setTab("review")}
              />
            ) : (
              <RuleView
                key={sel.id}
                r={sel}
                role={role}
                canEdit={canEdit}
                pendingId={pendingId(sel)}
                hasDraft={!!ruleDrafts[sel.id]}
                onEdit={() => setMode({ kind: "edit" })}
              />
            ))}
        </div>
      </div>
    </div>
  );
}

function PersonaSwitch({ role, setRole }: { role: Role; setRole: (r: Role) => void }) {
  const target: Role = role === "builder" ? "superadmin" : "builder";
  return (
    <Tip
      side="bottom"
      label={`View as ${ROLES[target].person}`}
      desc={
        target === "builder"
          ? "Solution Engineers draft and submit rule changes."
          : "Switch back to the Super Admin persona."
      }
    >
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setRole(target);
          toast(`Now viewing as ${ROLES[target].person}, ${ROLES[target].label}`);
        }}
      >
        <UserCheck className="mr-1.5 h-4 w-4" />
        {target === "builder" ? "View as Solution Engineer" : "View as Super Admin"}
      </Button>
    </Tip>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("card-shadow overflow-hidden rounded-xl border bg-card", className)}>
      {children}
    </section>
  );
}

function YamlBlock({ text, label }: { text: string; label?: string }) {
  return (
    <div className="overflow-hidden rounded-lg">
      {label && (
        <div className="bg-[#0b1220] px-3 pt-2 font-mono text-xs text-[#9fb0c4]">{label}</div>
      )}
      <pre className="max-h-[460px] overflow-auto bg-[#0b1220] py-2.5 font-mono text-[13px] leading-[1.7] text-[#dfe7f1]">
        {text.split("\n").map((l, i) => (
          <YamlLine key={i} n={i + 1} line={l} />
        ))}
      </pre>
    </div>
  );
}

function DiffBlock({ diff }: { diff: { t: " " | "+" | "-"; s: string }[] }) {
  return (
    <pre className="max-h-[360px] overflow-auto rounded-lg bg-[#0b1220] py-2.5 font-mono text-[13px] leading-[1.7] text-[#dfe7f1]">
      {diff.map((d, i) => (
        <DiffLine key={i} n={i + 1} t={d.t} s={d.s} />
      ))}
    </pre>
  );
}

function RuleView({
  r,
  role,
  canEdit,
  pendingId,
  hasDraft,
  onEdit,
}: {
  r: Rule;
  role: Role;
  canEdit: boolean;
  pendingId: string | undefined;
  hasDraft: boolean;
  onEdit: () => void;
}) {
  const [view, setView] = useState<"current" | "history">("current");
  const [openV, setOpenV] = useState<string | null>(null);
  const history = historyFor(r);
  const expert = role === "reviewer" || role === "compliance";
  return (
    <div className="min-w-0 space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm text-primary">{r.id}</span>
              <Pill>{r.kind}</Pill>
              <Pill>{WS_NAME[r.workspace]}</Pill>
              <Pill tone={pendingId ? "warn" : "teal"}>
                {r.status === "New rule in review" ? "New, in review" : pendingId ? "Change in review" : "In force"}
              </Pill>
            </div>
            <h2 className="mt-1 text-xl font-semibold">{r.name}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Owner Jessica Moore · {history[0]!.version} · last changed {history[0]!.date}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {pendingId ? (
              <Link
                to="/control-centre/approvals"
                search={{ reviewId: pendingId }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-warning/40 bg-warning-soft px-3 py-1.5 text-sm font-medium text-warning hover:underline"
              >
                <GitPullRequestArrow className="h-4 w-4" />
                {expert ? `Review ${pendingId} in Approvals` : `${pendingId} in review`}
              </Link>
            ) : canEdit ? (
              <Button onClick={onEdit}>
                <PencilLine className="mr-1.5 h-4 w-4" />
                {hasDraft ? "Continue draft" : "Propose a change"}
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5" /> Read-only for {ROLES[role].label}
              </span>
            )}
            {pendingId && canEdit && (
              <span className="text-xs text-muted-foreground">One change at a time per rule</span>
            )}
          </div>
        </div>
        <div className="flex gap-1 border-b px-4 py-2">
          {(
            [
              ["current", "Current version", FileText],
              ["history", `History · ${history.length}`, History],
            ] as const
          ).map(([k, l, I]) => (
            <button
              key={k}
              onClick={() => setView(k)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm",
                view === k ? "bg-accent font-medium text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <I className="h-3.5 w-3.5" /> {l}
            </button>
          ))}
        </div>
        <div className="p-5">
          {view === "current" ? (
            <YamlBlock text={r.yaml} />
          ) : (
            <ol className="relative space-y-4 border-l pl-5">
              {history.map((v, i) => (
                <li key={v.version} className="relative">
                  <span
                    className={cn(
                      "absolute -left-[26px] top-1 h-3 w-3 rounded-full border-2 border-card",
                      i === 0 ? "bg-primary" : "bg-muted-foreground/40",
                    )}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium">
                      {v.version} · {v.change}
                    </span>
                    <span className="text-xs text-muted-foreground">{v.date}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    By {v.by}
                    {v.approver && <> · approved by {v.approver}</>}
                    {v.approval && (
                      <>
                        {" "}
                        · <span className="font-mono">{v.approval}</span>
                      </>
                    )}{" "}
                    · shipped in <span className="font-mono">{v.bundle}</span>
                    {i === 0 && <Pill tone="teal">Current</Pill>}
                  </div>
                  {v.yaml && (
                    <div className="mt-2">
                      <button
                        onClick={() => setOpenV(openV === v.version ? null : v.version)}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        {openV === v.version ? "Hide" : `Compare ${v.version} with the current version`}
                      </button>
                      {openV === v.version && (
                        <div className="mt-2">
                          <DiffBlock diff={lineDiff(v.yaml, r.yaml)} />
                        </div>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <div className="border-b px-5 py-3 text-[15px] font-semibold">Used by</div>
          <ul className="space-y-2 p-4">
            {r.agents.map((a) => {
              const t = agentById(a);
              return t ? (
                <li key={a}>
                  <Link
                    to="/agents/$agentId"
                    params={{ agentId: a }}
                    className="flex items-center gap-3 rounded-lg p-1.5 hover:bg-muted"
                  >
                    <AgentAvatar t={t} size={30} />
                    <span className="leading-tight">
                      <span className="block text-sm font-medium">{t.name}</span>
                      <span className="text-xs text-muted-foreground">{t.role}</span>
                    </span>
                  </Link>
                </li>
              ) : null;
            })}
          </ul>
        </Card>
        <Card>
          <div className="border-b px-5 py-3 text-[15px] font-semibold">How changes work</div>
          <ol className="space-y-2 p-5 text-sm">
            {["Edit the rule", "Cite a source", "Replay on past cases", "Submit to a domain expert"].map(
              (s, i) => (
                <li key={s} className="flex items-center gap-2.5">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-accent text-[11px] font-semibold text-primary">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ),
            )}
            <li className="pt-1 text-xs text-muted-foreground">
              Nothing changes for agents until the change is approved and released. Read-only view in{" "}
              <Link to="/agents/core/$engine" params={{ engine: "cognitive-core" }} className="text-primary hover:underline">
                Cognitive Core
              </Link>
              .
            </li>
          </ol>
        </Card>
      </div>
    </div>
  );
}

const STEPS = ["Edit", "Source", "Replay", "Submit"] as const;

function RuleEditor({
  r,
  me,
  isSuper,
  prefill,
  presetSource,
  onClose,
  onSubmitted,
}: {
  r: Rule;
  me: string;
  isSuper: boolean;
  prefill: string | undefined;
  presetSource: string | undefined;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const { ruleDrafts, setRuleDraft, submitRequest } = useApp();
  const draft = ruleDrafts[r.id];
  const [step, setStep] = useState(0);
  const [yaml, setYaml] = useState(prefill ?? draft?.yaml ?? r.yaml);
  const [source, setSource] = useState(presetSource ?? draft?.source);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ReplayResult | null>(null);
  const [summary, setSummary] = useState("");
  const [effective, setEffective] = useState("2026-12-15");
  const [assignee, setAssignee] = useState(EXPERTS.find((e) => e !== me)!);
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const diff = useMemo(() => lineDiff(r.yaml, yaml), [r.yaml, yaml]);
  const changed = diff.filter((d) => d.t !== " ").length;
  const issues = validate(yaml, r.yaml, r.id);
  const errors = issues.filter((i) => i.level === "error");
  const sources = CITABLE.filter((c) => c.workspace === r.workspace);
  const saveDraft = () => {
    setRuleDraft(r.id, { yaml, source, saved: "just now" });
    toast.success(`Draft of ${r.id} saved (this session)`);
  };
  const canNext = [errors.length === 0 && changed > 0, !!source, !!result, false][step]!;

  if (done)
    return (
      <Card className="p-8 text-center">
        <CircleCheck className="mx-auto h-10 w-10 text-teal" />
        <h2 className="mt-3 text-xl font-semibold">Sent for approval as {done}</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {assignee} decides. The replay, the source and your note are attached. {r.id} keeps
          working as it is until the change is approved and released.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button asChild>
            <Link to="/control-centre/approvals" search={{ reviewId: done }}>
              Open {done} in Approvals <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" onClick={onClose}>
            Back to {r.id}
          </Button>
        </div>
      </Card>
    );

  return (
    <div className="min-w-0 space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <div className="text-xs text-muted-foreground">
              Proposing a change to <span className="font-mono text-primary">{r.id}</span> ·{" "}
              {WS_NAME[r.workspace]}
            </div>
            <h2 className="text-lg font-semibold">{r.name}</h2>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="outline" size="sm" onClick={saveDraft}>
              Save draft
            </Button>
          </div>
        </div>
        <ol className="flex flex-wrap items-center gap-y-2 px-5 py-3">
          {STEPS.map((s, i) => (
            <Fragment key={s}>
              {i > 0 && <span className={cn("mx-2 h-px w-8", i <= step ? "bg-primary" : "bg-border")} />}
              <li>
                <button
                  disabled={i > step}
                  onClick={() => setStep(i)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
                    i < step
                      ? "bg-accent text-primary"
                      : i === step
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {i < step ? <Check className="h-3 w-3" /> : <span>{i + 1}</span>}
                  {s}
                </button>
              </li>
            </Fragment>
          ))}
        </ol>
        {isSuper && (
          <p className="border-t bg-warning-soft/50 px-5 py-2 text-xs text-warning">
            You are editing as Super Admin. Authoring is normally done by a Solution Engineer; this
            is recorded in the Audit Ledger.
          </p>
        )}
      </Card>

      {step === 0 && (
        <Card>
          <div className="grid gap-0 lg:grid-cols-2 [&>*]:min-w-0">
            <div className="border-b p-4 lg:border-b-0 lg:border-r">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Edit
              </div>
              <textarea
                value={yaml}
                onChange={(e) => {
                  setYaml(e.target.value);
                  setResult(null);
                }}
                spellCheck={false}
                wrap="off"
                aria-label={`${r.id} YAML`}
                rows={Math.min(22, Math.max(14, yaml.split("\n").length + 1))}
                className="w-full resize-y overflow-auto whitespace-pre rounded-lg bg-[#0b1220] p-3 font-mono text-[13px] leading-[1.7] text-[#dfe7f1] caret-[#7dd3e3] outline-none ring-primary/50 focus:ring-2"
              />
            </div>
            <div className="p-4">
              <div className="mb-2 flex items-baseline justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-muted-foreground">
                  Changes · live
                </span>
                <span className="text-muted-foreground">{changed} line{changed === 1 ? "" : "s"}</span>
              </div>
              <DiffBlock diff={diff} />
              <ul className="mt-3 space-y-1.5 text-sm">
                {issues.length === 0 && (
                  <li className="flex items-center gap-2 text-teal">
                    <Check className="h-4 w-4" /> Valid rule. No clash with other rules found.
                  </li>
                )}
                {issues.map((i) => (
                  <li
                    key={i.text}
                    className={cn(
                      "flex items-start gap-2",
                      i.level === "error" ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {i.text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}

      {step === 1 && (
        <Card className="p-5">
          <h3 className="font-semibold">Which source requires this change?</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Required. Every rule cites a document the Knowledge Fabric holds, so the reason can be
            traced later.
          </p>
          <div className="mt-4 grid gap-2 md:grid-cols-2">
            {sources.map((c) => (
              <label
                key={c.doc}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:border-primary/50",
                  source === c.doc && "border-primary bg-accent/60",
                )}
              >
                <input
                  type="radio"
                  name="source"
                  checked={source === c.doc}
                  onChange={() => setSource(c.doc)}
                  className="mt-1 accent-[var(--primary)]"
                />
                <span className="text-sm">
                  <span className="block font-medium">{c.doc}</span>
                  <span className="text-xs text-muted-foreground">
                    {c.where} · ingested {c.ingested}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">Replay the change on past cases</h3>
              <p className="text-sm text-muted-foreground">
                See what would have happened last week, before anyone approves it.
              </p>
            </div>
            <Button
              disabled={running}
              onClick={() => {
                setRunning(true);
                setTimeout(() => {
                  setResult(replay(r, changed));
                  setRunning(false);
                }, 1100);
              }}
            >
              {running ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Play className="mr-1.5 h-4 w-4" />
              )}
              {result ? "Run again" : "Run replay"}
            </Button>
          </div>
          {result && (
            <div className="mt-4">
              <p className="text-sm text-muted-foreground">{result.scope}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {result.rows.map((row) => (
                  <div key={row.label} className="rounded-lg border p-3">
                    <div
                      className={cn(
                        "text-2xl font-semibold tabular-nums",
                        row.tone === "warn" && row.n > 0 && "text-warning",
                        row.tone === "teal" && row.n > 0 && "text-teal",
                      )}
                    >
                      {row.n.toLocaleString("en-US")}
                    </div>
                    <div className="text-xs text-muted-foreground">{row.label}</div>
                  </div>
                ))}
              </div>
              {result.examples.length > 0 && (
                <table className="mt-4 w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b">
                      <th className="py-2 font-medium">Case</th>
                      <th className="py-2 font-medium">Before</th>
                      <th className="py-2 font-medium">With the change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {result.examples.map((e) => (
                      <tr key={e.id}>
                        <td className="py-2">
                          <span className="font-mono text-xs text-muted-foreground">{e.id}</span>{" "}
                          {e.text}
                        </td>
                        <td className="py-2 text-muted-foreground">{e.before}</td>
                        <td
                          className={cn(
                            "py-2",
                            e.after !== e.before ? "font-medium text-warning" : "text-muted-foreground",
                          )}
                        >
                          {e.after}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="mt-3 text-xs text-muted-foreground">Simulated on sample data.</p>
            </div>
          )}
        </Card>
      )}

      {step === 3 && (
        <Card className="p-5">
          <h3 className="font-semibold">Send for approval</h3>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Summary (shown in Approvals)">
              <input
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="e.g. block CPT codes deleted in 2026 Q4"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Takes effect">
              <input
                type="date"
                value={effective}
                onChange={(e) => setEffective(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Decided by">
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                {EXPERTS.filter((e) => e !== me).map((e) => (
                  <option key={e}>{e}</option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-muted-foreground">
                Never the author. Domain experts only.
              </span>
            </Field>
            <Field label="Note for the expert (optional)">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </Field>
          </div>
          <div className="mt-4 rounded-lg bg-muted/50 p-3 text-sm">
            <b className="font-medium">Attached:</b> {changed} changed lines · source {source} · replay
            ({result?.rows[0]?.n ?? 0} cases would change)
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              disabled={!summary.trim()}
              onClick={() => {
                const id = submitRequest({
                  kind: "Rule change",
                  title: `${r.id} · ${summary.trim()}`,
                  subject: `Rule ${r.id}`,
                  workspace: r.workspace,
                  author: me,
                  assignee,
                  submitted: "Just now",
                  status: "Awaiting review",
                  risk: r.kind === "Hard rule" ? "High" : "Medium",
                  basis: `${source}${note.trim() ? ` · ${note.trim()}` : ""}`,
                  impact: result
                    ? `${result.rows[0]!.n} of ${result.rows.reduce((s, x) => s + x.n, 0).toLocaleString("en-US")} replayed cases would change`
                    : "Not replayed",
                  diff: diff.filter((d) => d.t !== " "),
                });
                const c = CITABLE.find((x) => x.doc === source);
                registerEvidence(id, {
                  due: { label: `Takes effect ${effective}`, daysLeft: 14, reason: `Requested to take effect on ${effective}` },
                  agents: r.agents,
                  ...(c
                    ? {
                        source: {
                          doc: c.doc,
                          where: `${c.where} · ingested ${c.ingested}`,
                          link: { label: "Provenance in Knowledge Fabric", engine: "knowledge-fabric" },
                        },
                      }
                    : {}),
                  ...(result
                    ? { replay: { scope: result.scope, rows: result.rows, note: note.trim() || "Attached from Rules." } }
                    : {}),
                  ruleId: r.id,
                  bundle: r.workspace === "rcm" ? "rcm-us-2026.11.4" : "telco-2026.11.2",
                });
                setRuleDraft(r.id, null);
                setDone(id);
                onSubmitted();
                toast.success(`${r.id} change sent to ${assignee} as ${id}`);
              }}
            >
              Send for approval <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step < 3 && (
        <div className="flex justify-between">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
          </Button>
          <Tip
            side="top"
            label={canNext ? `Next: ${STEPS[step + 1]}` : "Not ready yet"}
            desc={
              canNext
                ? undefined
                : ["Make a change and fix any errors first.", "Choose a source.", "Run the replay first."][step]
            }
          >
            <span>
              <Button disabled={!canNext} onClick={() => setStep(step + 1)}>
                Next: {STEPS[step + 1]} <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </span>
          </Tip>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
