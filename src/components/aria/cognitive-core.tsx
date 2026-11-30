import { Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { Check, Copy, FileCode2, GitPullRequestArrow, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Panel, Pill, SampleTag } from "@/components/aria/ui";
import { Tip } from "@/components/aria/tip";
import { useApp } from "@/lib/app-state";
import { SAMPLE_WORKSPACES, TEAMMATES } from "@/lib/aria-data";
import { RULES, type Rule, type RuleKind } from "@/lib/rules-data";
import { cn } from "@/lib/utils";

const agentById = (id: string) => TEAMMATES.find((t) => t.id === id)!;
const WS_NAME = { rcm: "Healthcare RCM", telecom: "Telecom" } as const;

export function CognitiveCoreView() {
  const { workspace } = useApp();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | RuleKind | "review">("all");
  const inScope = RULES.filter((r) => workspace === "all" || r.workspace === workspace);
  const shown = inScope.filter(
    (r) =>
      (kind === "all" || (kind === "review" ? r.status !== "In force" : r.kind === kind)) &&
      (q === "" ||
        `${r.id} ${r.name} ${r.agents.map((a) => agentById(a).name).join(" ")}`
          .toLowerCase()
          .includes(q.toLowerCase())),
  );
  const [selId, setSelId] = useState(RULES[0]!.id);
  const sel = shown.find((r) => r.id === selId) ?? shown[0];
  const cited = inScope.reduce((s, r) => s + r.cited7d, 0);
  const hard = inScope.filter(
    (r) => r.kind === "Hard rule" && r.status !== "New rule in review",
  ).length;
  const thresholds = inScope.filter((r) => r.kind === "Threshold").length;
  const review = inScope.filter((r) => r.status !== "In force").length;
  const groups = (["rcm", "telecom"] as const)
    .filter((w) => workspace === "all" || w === workspace)
    .map((w) => ({ w, rows: shown.filter((r) => r.workspace === w) }));

  return (
    <div className="space-y-6 px-8 pb-8 pt-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Fig
          label="Hard rules in force"
          value={String(hard)}
          sub={`${review} with a change in review`}
        />
        <Fig label="Thresholds" value={String(thresholds)} sub="Below these, a person decides" />
        <Fig
          label="Decisions citing a rule, 7 days"
          value={cited.toLocaleString("en-US")}
          sub="Every decision names its rule"
        />
        <Tip
          side="bottom"
          label="Why this is always zero"
          desc="An action that leaves the platform (submit a claim, issue a credit) is refused unless it carries a decision record naming the rules it passed."
        >
          <div className="card-shadow rounded-xl border border-teal/40 bg-teal-soft/60 p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-teal">
              <ShieldCheck className="h-3.5 w-3.5" /> Uncited external actions
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-teal">0</div>
            <div className="mt-1 text-xs text-muted-foreground">Enforced, not measured</div>
          </div>
        </Tip>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
        {/* Rule list */}
        <Panel title="Rules and thresholds" action={<SampleTag />} contentClassName="p-0">
          <div className="space-y-2.5 border-b p-3">
            <label className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search rules or agents"
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
                aria-label="Search rules"
              />
            </label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter rules">
              {(
                [
                  ["all", "All"],
                  ["Hard rule", "Hard rules"],
                  ["Threshold", "Thresholds"],
                  ["review", "In review"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  aria-pressed={kind === k}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                    kind === k
                      ? "border-primary bg-accent font-medium text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="max-h-[640px] overflow-y-auto">
            {shown.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">No rules match.</p>
            )}
            {groups.map(({ w, rows }) =>
              rows.length === 0 ? null : (
                <div key={w}>
                  {workspace === "all" && (
                    <div className="bg-muted/40 px-4 py-1.5 text-xs font-semibold text-muted-foreground">
                      {SAMPLE_WORKSPACES.find((x) => x.id === w)?.org} · {WS_NAME[w]}
                    </div>
                  )}
                  {rows.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setSelId(r.id)}
                      aria-current={sel?.id === r.id}
                      className={cn(
                        "relative flex w-full items-center gap-3 border-b px-4 py-2.5 text-left outline-none transition-colors last:border-b-0 hover:bg-muted/50 focus-visible:bg-muted/60",
                        sel?.id === r.id && "bg-accent/70",
                      )}
                    >
                      {sel?.id === r.id && (
                        <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-primary" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="font-mono text-[12px] text-primary">{r.id}</span>
                          {r.status !== "In force" && (
                            <span className="rounded bg-warning-soft px-1.5 text-[10px] font-semibold text-warning">
                              {r.status === "New rule in review" ? "NEW · IN REVIEW" : "IN REVIEW"}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-sm">{r.name}</span>
                      </span>
                      <span className="flex -space-x-1.5">
                        {r.agents.map((a) => (
                          <AgentAvatar
                            key={a}
                            t={agentById(a)}
                            size={22}
                            className="ring-2 ring-card"
                          />
                        ))}
                      </span>
                    </button>
                  ))}
                </div>
              ),
            )}
          </div>
        </Panel>

        {/* Selected rule */}
        {sel ? <RuleDetail key={sel.id} r={sel} /> : <div />}
      </div>
    </div>
  );
}

function RuleDetail({ r }: { r: Rule }) {
  const [view, setView] = useState<"rule" | "change">("rule");
  const [copied, setCopied] = useState(false);
  const text = view === "rule" ? r.yaml : r.pending!.diff.map((d) => `${d.t} ${d.s}`).join("\n");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(`${r.id} copied as YAML`);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Copy is not available here");
    }
  };
  const latestAgent = agentById(r.latest.agent);
  return (
    <div className="min-w-0 space-y-4">
      <section className="card-shadow overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm text-primary">{r.id}</span>
              <Pill>{r.kind}</Pill>
              <Pill>{WS_NAME[r.workspace]}</Pill>
              <Pill tone={r.status === "In force" ? "teal" : "warn"}>{r.status}</Pill>
            </div>
            <h2 className="mt-1 text-xl font-semibold">{r.name}</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            Read-only · change it in{" "}
            <Link to={"/control-centre/rules" as "/"} className="text-primary hover:underline">
              Control Centre › Rules
            </Link>
          </span>
        </div>

        {r.pending && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-warning-soft/60 px-5 py-2.5 text-sm">
            <span className="flex items-center gap-2 text-warning">
              <GitPullRequestArrow className="h-4 w-4" />
              <b className="font-medium">{r.pending.approval}</b> {r.pending.summary}
            </span>
            <Link
              to="/control-centre/approvals"
              search={{ reviewId: r.pending.approval }}
              className="text-xs font-medium text-warning underline-offset-2 hover:underline"
            >
              Open in Approvals →
            </Link>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-b bg-[#0b1220] px-3 py-1.5">
          <div className="flex gap-1">
            <ViewTab on={view === "rule"} onClick={() => setView("rule")}>
              <FileCode2 className="h-3.5 w-3.5" /> {r.id.toLowerCase()}.yaml
            </ViewTab>
            {r.pending && (
              <ViewTab on={view === "change"} onClick={() => setView("change")}>
                <GitPullRequestArrow className="h-3.5 w-3.5" /> Proposed change
              </ViewTab>
            )}
          </div>
          <button
            onClick={copy}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-[#9fb0c4] hover:bg-white/10 hover:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre
          className="max-h-[440px] overflow-auto bg-[#0b1220] py-3 font-mono text-[13px] leading-[1.7] text-[#dfe7f1]"
          aria-label={`${r.id} as YAML, read-only`}
        >
          {view === "rule"
            ? r.yaml.split("\n").map((line, i) => <YamlLine key={i} n={i + 1} line={line} />)
            : r.pending!.diff.map((d, i) => <DiffLine key={i} n={i + 1} t={d.t} s={d.s} />)}
        </pre>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Used by">
          <ul className="space-y-2">
            {r.agents.map((a) => {
              const t = agentById(a);
              return (
                <li key={a}>
                  <Link
                    to="/agents/$agentId"
                    params={{ agentId: a }}
                    className="flex items-center gap-3 rounded-lg p-1.5 hover:bg-muted"
                  >
                    <AgentAvatar t={t} size={32} />
                    <span className="leading-tight">
                      <span className="block text-sm font-medium">{t.name}</span>
                      <span className="text-xs text-muted-foreground">{t.role}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel
          title="Latest decision"
          action={
            <span className="text-xs text-muted-foreground">
              {r.cited7d
                ? `${r.cited7d.toLocaleString("en-US")} cite it this week`
                : "Not in force yet"}
            </span>
          }
        >
          <div className="flex items-start gap-3">
            <AgentAvatar t={latestAgent} size={32} />
            <div className="min-w-0 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono">{r.latest.id}</span>· {r.latest.when} ·{" "}
                {latestAgent.name}
              </div>
              <p className="mt-0.5">{r.latest.text}</p>
              <span
                className={cn(
                  "mt-1.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium",
                  r.latest.outcome === "Passed"
                    ? "bg-teal-soft text-teal"
                    : r.latest.outcome === "Shadow only"
                      ? "bg-violet-soft text-violet"
                      : r.latest.outcome === "Blocked"
                        ? "bg-danger-soft text-destructive"
                        : "bg-warning-soft text-warning",
                )}
              >
                {r.latest.outcome}
              </span>
              <Link
                to={"/control-centre/audit" as "/"}
                className="mt-2 block text-xs font-medium text-primary hover:underline"
              >
                Replay in the Audit Ledger →
              </Link>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ViewTab({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-xs transition-colors",
        on ? "bg-white/10 text-white" : "text-[#9fb0c4] hover:text-white",
      )}
    >
      {children}
    </button>
  );
}

function Fig({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card-shadow rounded-xl border bg-card p-4">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

const LN = "inline-block w-10 select-none pr-4 text-right text-[#4f5f74]";

export function YamlLine({ n, line }: { n: number; line: string }) {
  const parts = useMemo(() => tokenize(line), [line]);
  return (
    <div className="px-2 hover:bg-white/5">
      <span className={LN}>{n}</span>
      {parts}
    </div>
  );
}

export function DiffLine({ n, t, s }: { n: number; t: " " | "+" | "-"; s: string }) {
  return (
    <div
      className={cn(
        "px-2",
        t === "+" && "bg-[#12392a] text-[#b7f0cf]",
        t === "-" && "bg-[#3b1a1f] text-[#f6c1c6]",
      )}
    >
      <span className={LN}>{n}</span>
      <span className="inline-block w-4 select-none opacity-70">{t === " " ? "" : t}</span>
      {s}
    </div>
  );
}

/** Minimal YAML colouring: keys, strings, numbers and booleans, comments. */
function tokenize(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  let body = line;
  let comment = "";
  const hash = line.search(/\s#\s/);
  if (hash !== -1 && (line.slice(0, hash).match(/"/g)?.length ?? 0) % 2 === 0) {
    body = line.slice(0, hash);
    comment = line.slice(hash);
  }
  const m = body.match(/^(\s*)(- )?([^:]+?):(\s*)(.*)$/);
  if (m) {
    out.push(m[1], m[2] ?? "");
    out.push(
      <span key="k" className="text-[#7dd3e3]">
        {m[3]}
      </span>,
    );
    out.push(":", m[4]);
    out.push(<Val key="v" v={m[5] ?? ""} />);
  } else {
    out.push(<Val key="v" v={body} />);
  }
  if (comment)
    out.push(
      <span key="c" className="italic text-[#6b7c93]">
        {comment}
      </span>,
    );
  return out;
}

function Val({ v }: { v: string }) {
  const s = v.trim();
  const tone = /^".*"$/.test(s)
    ? "text-[#f0c27b]"
    : /^(true|false|null|-?\d[\d.,-]*)$/.test(s)
      ? "text-[#c3a6ff]"
      : s.startsWith("[")
        ? "text-[#dfe7f1]"
        : "text-[#a8e6b8]";
  return <span className={tone}>{v}</span>;
}
