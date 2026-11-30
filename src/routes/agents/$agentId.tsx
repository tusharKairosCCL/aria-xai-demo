import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Octagon, Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  PageHeader,
  Panel,
  Pill,
  PlannedSection,
  RunPill,
  SampleTag,
  StageBadge,
  Stat,
} from "@/components/aria/ui";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { AUTONOMY, ROLES, TEAMMATES, workspaceOf, type Role } from "@/lib/aria-data";
import { useApp } from "@/lib/app-state";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/agents/$agentId")({
  loader: ({ params }) => {
    const agent = TEAMMATES.find((t) => t.id === params.agentId);
    if (!agent) throw notFound();
    return { id: agent.id };
  },
  head: ({ loaderData }) => {
    const agent = TEAMMATES.find((t) => t.id === loaderData?.id);
    return seo(agent?.name ?? "Agent", agent?.outcome ?? "Agent detail");
  },
  component: AgentDetail,
});

/** Personas allowed to use the agent controls. */
const CAN_CONTROL: Role[] = ["superadmin", "supervisor", "operator", "compliance"];

function AgentDetail() {
  const { id } = Route.useLoaderData();
  const agent = TEAMMATES.find((t) => t.id === id)!;
  const { role, agents, setRun, lowerAutonomy, requestRaise, requests, decisions } = useApp();
  const state = agents[id]!;
  const level = AUTONOMY.indexOf(state.autonomy);
  const lower = AUTONOMY[level - 1];
  const higher = AUTONOMY[level + 1];
  const pending = requests.find(
    (r) =>
      r.subject === agent.name &&
      r.kind === "Autonomy change" &&
      (decisions[r.id] ?? r.status) === "Awaiting review",
  );
  const canControl = CAN_CONTROL.includes(role);
  const stopped = state.run === "Stopped";
  const isSuper = role === "superadmin";
  const ws = workspaceOf(id);
  const live = agent.stage === "Canary" || agent.stage === "Production";

  return (
    <div key={id}>
      <PageHeader
        eyebrow={`Agent Space · ${ws?.name ?? ""}`}
        title={agent.name}
        desc={agent.role ? `${agent.role} · ${agent.outcome}` : agent.outcome}
        leading={<AgentAvatar t={agent} size={60} className="rounded-xl" />}
        actions={
          <>
            <RunPill run={state.run} />
            <StageBadge stage={agent.stage} />
            <Pill>{state.autonomy}</Pill>
            <span className="font-mono text-xs text-muted-foreground">v{agent.version}</span>
            <SampleTag />
          </>
        }
      />
      <div className="space-y-6 p-8">
        {live ? (
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Decisions (7 days)"
              value={agent.sample.decisions.toLocaleString()}
              sub="Sample data"
            />
            <Stat
              label="Escalated to a person"
              value={`${agent.sample.escalated}%`}
              sub="Sample data"
            />
            <Stat
              label="Agrees with specialists"
              value={`${agent.sample.agreement}%`}
              sub="Sample data"
            />
            <Stat label="Guardrail blocks" value={agent.sample.blocks} sub="Sample data · 06" />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Not live yet ({agent.stage}). Health figures appear once it reaches canary. See{" "}
            <Link to="/control-centre/releases" className="text-primary hover:underline">
              Releases
            </Link>
            .
          </p>
        )}

        <Panel
          title="Controls"
          action={
            !canControl && (
              <span className="text-xs text-muted-foreground">
                Super Admin, Agent Supervisor, Platform Operator or Compliance Officer only
              </span>
            )
          }
        >
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Run</div>
              {state.run === "Running" ? (
                <Button
                  variant="outline"
                  disabled={!canControl}
                  onClick={() => {
                    setRun(id, "Paused");
                    toast.warning(`${agent.name} paused (simulated)`);
                  }}
                >
                  <Pause className="h-4 w-4" /> Pause
                </Button>
              ) : (
                <Button
                  variant="outline"
                  disabled={!canControl || (stopped && !isSuper)}
                  onClick={() => {
                    setRun(id, "Running");
                    toast.success(
                      stopped
                        ? `${agent.name} restarted by Super Admin override, logged (simulated)`
                        : `${agent.name} resumed (simulated)`,
                    );
                  }}
                >
                  <Play className="h-4 w-4" /> {stopped ? "Restart (override)" : "Resume"}
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                {stopped
                  ? isSuper
                    ? "Stopped by the kill switch. As Super Admin you can restart it; the override is logged in the Audit Ledger."
                    : "Stopped by the kill switch. Restarting is done from Control Centre › Governance Sentinel."
                  : "Takes effect straight away. Work in progress waits until you resume."}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Autonomy</div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={!canControl || !lower}
                  onClick={() => {
                    lowerAutonomy(id);
                    toast.warning(`${agent.name} lowered to ${lower} (simulated)`);
                  }}
                >
                  <ArrowDown className="h-4 w-4" /> {lower ? `Lower to ${lower}` : "Lowest level"}
                </Button>
                <Button
                  variant="outline"
                  disabled={!canControl || !higher || !!pending}
                  onClick={() => {
                    const req = requestRaise(id);
                    if (req) toast.success(`${req}: raise to ${higher} sent to Approvals`);
                  }}
                >
                  <ArrowUp className="h-4 w-4" /> {higher ? `Request ${higher}` : "Highest level"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {pending ? (
                  <>
                    Raise to {pending.diff.find((d) => d.t === "+")?.s.replace("autonomy: ", "")} is
                    waiting in{" "}
                    <Link
                      to="/control-centre/approvals"
                      search={{ reviewId: pending.id }}
                      className="text-primary hover:underline"
                    >
                      Approvals ({pending.id})
                    </Link>
                    .
                  </>
                ) : (
                  <>Lowering is instant. Raising goes to {ROLES.reviewer.person} for approval.</>
                )}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">Kill switch</div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={!canControl || stopped}>
                    <Octagon className="h-4 w-4" /> {stopped ? "Stopped" : "Stop agent"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Stop {agent.name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      The agent stops at once and no further actions leave the platform. Work in
                      progress is handed to people. Restarting needs Control Centre › Governance
                      Sentinel. This is a simulation.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        setRun(id, "Stopped");
                        toast.error(`${agent.name} stopped by kill switch (simulated)`);
                      }}
                    >
                      Stop agent
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <p className="text-xs text-muted-foreground">
                For when something is going wrong. Logged in the Audit Ledger.
              </p>
            </div>
          </div>
        </Panel>

        <PlannedSection
          purpose="Still to design on this page."
          planned={[
            "Decisions with their full trace (rules applied, sources, checkpoints)",
            "Workflow: the agent and its Taskmates, read-only",
            "Configuration and versions, read-only",
          ]}
        />
      </div>
    </div>
  );
}
