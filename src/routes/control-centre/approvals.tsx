import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Lock, MessageSquare, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Panel, Pill, RiskPill, SampleTag } from "@/components/aria/ui";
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
} from "@/lib/aria-data";
import { useApp } from "@/lib/app-state";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

const KINDS: ApprovalKind[] = [
  "Rule change",
  "Learned procedure",
  "Learned fact",
  "Policy change",
  "Autonomy change",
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
      "Review rule, learned-procedure, policy and autonomy changes. The approver must differ from the author.",
    ),
  component: Approvals,
});

const STATUS_TONE: Record<ApprovalStatus, "blue" | "warn" | "teal"> = {
  "Awaiting review": "blue",
  "Changes requested": "warn",
  Approved: "teal",
};

function Approvals() {
  const { reviewId, kind: kindParam } = Route.useSearch();
  const { role, workspace, requests, setAutonomy, decisions: decided, recordDecision } = useApp();
  const me = ROLES[role].person;
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const isSuper = role === "superadmin";
  const items = useMemo(
    () =>
      [...requests, ...APPROVALS]
        .map((a) => ({ ...a, status: decided[a.id] ?? a.status }))
        .filter((a) => workspace === "all" || a.workspace === workspace),
    [requests, decided, workspace],
  );
  const [kind, setKind] = useState<"all" | ApprovalKind>(kindParam ?? "all");
  const [selId, setSelId] = useState(
    reviewId ?? items.find((i) => !kindParam || i.kind === kindParam)?.id,
  );
  useEffect(() => {
    if (reviewId && items.some((i) => i.id === reviewId)) setSelId(reviewId);
  }, [reviewId, items]);
  const [comments, setComments] = useState<
    { id: string; line: number; who: string; text: string }[]
  >([
    {
      id: "AP-2041",
      line: 3,
      who: "Dr. Michael Grant",
      text: "Check 70553 also needs the contrast modifier.",
    },
  ]);
  const [pinLine, setPinLine] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const shown = items.filter((i) => kind === "all" || i.kind === kind);
  const sel = items.find((i) => i.id === selId) ?? shown[0];

  const decide = (a: Approval, status: ApprovalStatus, override = false) => {
    recordDecision(a.id, status);
    if (override) setOverrides((o) => ({ ...o, [a.id]: note.trim() }));
    setNote("");
    if (status === "Approved" && a.kind === "Autonomy change") {
      const agent = TEAMMATES.find((t) => t.name === a.subject);
      const target = a.diff.find((d) => d.t === "+")?.s.replace("autonomy: ", "") as Autonomy;
      if (agent && AUTONOMY.includes(target)) setAutonomy(agent.id, target);
    }
    toast.success(
      override
        ? `${a.id}: ${status} by Super Admin override, logged in the Audit Ledger (simulated)`
        : `${a.id}: ${status} (simulated)`,
    );
  };

  return (
    <div>
      <PageHeader
        eyebrow="Control Centre"
        title="Approvals"
        desc="Rule, learned-procedure, policy and autonomy changes wait here for a domain expert. Nobody approves their own change, except a Super Admin override, which is logged."
        actions={<SampleTag />}
      />
      <div className="grid gap-6 p-8 xl:grid-cols-[360px_1fr]">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1">
            {(["all", ...KINDS] as const).map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs",
                  kind === k ? "border-primary bg-blue-soft text-primary" : "text-muted-foreground",
                )}
              >
                {k === "all" ? "All" : k}
              </button>
            ))}
          </div>
          {shown.length === 0 && (
            <p className="rounded-lg border p-4 text-sm text-muted-foreground">
              Nothing to review here.
            </p>
          )}
          {shown.map((i) => (
            <button
              key={i.id}
              onClick={() => {
                setSelId(i.id);
                setPinLine(null);
              }}
              className={cn(
                "w-full rounded-lg border bg-card p-3 text-left",
                sel?.id === i.id && "border-primary ring-1 ring-primary",
              )}
            >
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  {i.id} · {i.kind}
                </span>
                <span>{i.submitted}</span>
              </div>
              <div className="mt-1 text-sm font-medium">{i.title}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                <Pill tone={STATUS_TONE[i.status]}>{i.status}</Pill>
                <RiskPill risk={i.risk} />
                <Pill>{SAMPLE_WORKSPACES.find((w) => w.id === i.workspace)?.name}</Pill>
              </div>
            </button>
          ))}
        </div>
        {sel && (
          <div className="space-y-4">
            <Panel
              title={
                <span>
                  {sel.title}{" "}
                  <span className="font-mono text-xs text-muted-foreground">{sel.id}</span>
                </span>
              }
              action={
                <span className="text-xs text-muted-foreground">
                  Proposed by {sel.author} · assigned to {sel.assignee}
                </span>
              }
            >
              <dl className="mb-4 grid gap-3 text-sm md:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Why</dt>
                  <dd>{sel.basis}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Impact if approved</dt>
                  <dd>{sel.impact}</dd>
                </div>
              </dl>
              <div className="overflow-hidden rounded-md border font-mono text-xs">
                {sel.diff.map((d, n) => (
                  <div key={n}>
                    <div
                      onClick={() => setPinLine(n)}
                      className={cn(
                        "group flex cursor-pointer",
                        d.t === "+" && "bg-teal-soft",
                        d.t === "-" && "bg-danger-soft",
                      )}
                    >
                      <span className="w-10 shrink-0 select-none border-r px-2 text-right text-muted-foreground">
                        {n + 1}
                      </span>
                      <span className="w-5 text-center">{d.t}</span>
                      <span className="flex-1 whitespace-pre">{d.s}</span>
                      <MessageSquare className="mr-2 mt-0.5 h-3.5 w-3.5 opacity-0 group-hover:opacity-60" />
                    </div>
                    {comments
                      .filter((c) => c.id === sel.id && c.line === n)
                      .map((c, k) => (
                        <div
                          key={k}
                          className="border-y bg-warning-soft px-12 py-2 font-sans text-xs"
                        >
                          <b>{c.who}</b>: {c.text}
                        </div>
                      ))}
                    {pinLine === n && (
                      <div className="space-y-2 border-y bg-muted p-3 font-sans">
                        <Textarea
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          placeholder={`Pin a comment to line ${n + 1}`}
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={!text}
                            onClick={() => {
                              setComments([...comments, { id: sel.id, line: n, who: me, text }]);
                              setText("");
                              setPinLine(null);
                            }}
                          >
                            Pin comment
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setPinLine(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {sel.kind === "Autonomy change" && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Lowering autonomy or pausing an agent is instant in{" "}
                  <Link to="/agents" className="text-primary hover:underline">
                    Agent Space
                  </Link>
                  ; only raising it comes here.
                </p>
              )}
            </Panel>
            <Panel title="Decision">
              {sel.status !== "Awaiting review" ? (
                <p className="text-sm text-muted-foreground">
                  Decision recorded: {sel.status}
                  {overrides[sel.id] !== undefined &&
                    ` · Super Admin override by ${me}: “${overrides[sel.id]}”`}
                  .
                </p>
              ) : sel.assignee === me && sel.author !== me ? (
                <div className="space-y-3">
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Note (required to request changes)"
                  />
                  <div className="flex gap-2">
                    <Button onClick={() => decide(sel, "Approved")}>Approve</Button>
                    <Button
                      variant="outline"
                      disabled={!note.trim()}
                      onClick={() => decide(sel, "Changes requested")}
                    >
                      Request changes
                    </Button>
                  </div>
                </div>
              ) : isSuper ? (
                <div className="space-y-3">
                  <p className="flex items-center gap-2 text-sm text-warning">
                    <ShieldAlert className="h-4 w-4" />
                    {sel.author === me
                      ? "You proposed this change. As Super Admin you can still decide it, as a logged override."
                      : `Assigned to ${sel.assignee}. As Super Admin you can decide it, as a logged override.`}
                  </p>
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Reason for the override (required, recorded in the Audit Ledger)"
                  />
                  <div className="flex gap-2">
                    <Button disabled={!note.trim()} onClick={() => decide(sel, "Approved", true)}>
                      Approve (override)
                    </Button>
                    <Button
                      variant="outline"
                      disabled={!note.trim()}
                      onClick={() => decide(sel, "Changes requested", true)}
                    >
                      Request changes (override)
                    </Button>
                  </div>
                </div>
              ) : sel.author === me ? (
                <p className="flex items-center gap-2 text-sm text-destructive">
                  <Lock className="h-4 w-4" />
                  You proposed this change, so you can't approve it. {sel.assignee} decides.
                </p>
              ) : (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Lock className="h-4 w-4" />
                  Assigned to {sel.assignee}. Switch persona to Domain Expert / Reviewer to decide.
                </p>
              )}
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}
