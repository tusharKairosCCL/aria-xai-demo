import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, Octagon, Pause, Play } from "lucide-react";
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
  RunPill,
  SampleTag,
  StageBadge,
} from "@/components/aria/ui";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { APPROVALS, AUTONOMY, ROLES, TEAMMATES, workspaceOf, type Role } from "@/lib/aria-data";
import { agentHealth } from "@/lib/agent-health";
import { profileFor } from "@/lib/agent-detail-data";
import {
  AgentFigures,
  AutonomyLadder,
  DecisionTrace,
  FollowsAndKnows,
  HealthPill,
  VersionPanel,
  WhereItSits,
} from "@/components/aria/agent-detail";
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
  const ws = workspaceOf(id);
  const level = AUTONOMY.indexOf(state.autonomy);
  const lower = AUTONOMY[level - 1];
  const higher = AUTONOMY[level + 1];
  const pending = [...requests, ...APPROVALS].find(
    (r) =>
      r.subject === agent.name &&
      r.kind === "Autonomy change" &&
      (decisions[r.id] ?? r.status) === "Awaiting review",
  );
  const wsId = ws?.id === "rcm" || ws?.id === "telecom" ? ws.id : undefined;
  const profile = profileFor(id, agent.name, agent.version, wsId);
  const { health, reasons } = agentHealth(agent, state.run);
  const canControl = CAN_CONTROL.includes(role);
  const stopped = state.run === "Stopped";
  const isSuper = role === "superadmin";
  const live = agent.stage === "Canary" || agent.stage === "Production";

  return (
    <div key={id}>
      <div className="flex items-center gap-3 px-8 pt-6 text-sm">
        <Link
          to="/agents"
          className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 font-medium shadow-sm transition-colors hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Active agents
        </Link>
        <span className="text-muted-foreground">
          Active agents <ChevronRight className="inline h-3.5 w-3.5" /> <span className="text-foreground">{agent.name}</span>
        </span>
      </div>
      <PageHeader
        eyebrow={`Agent Space · ${ws?.name ?? ""}`}
        title={agent.name}
        desc={`${agent.role ? `${agent.role} · ` : ""}${agent.outcome}. Owner ${profile.owner}${profile.persona ? ` · speaks to customers as ${profile.persona}` : ""}.`}
        leading={<AgentAvatar t={agent} size={60} className="rounded-xl" />}
        actions={
          <>
            {live && <HealthPill health={health} reasons={reasons} />}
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
          <AgentFigures agent={agent} holds={profile.holds} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Not live yet ({agent.stage}). Health figures appear once it reaches canary. See{" "}
            <Link to="/control-centre/releases" className="text-primary hover:underline">
              Releases
            </Link>
            .
          </p>
        )}

        {live && <DecisionTrace agent={agent} decisions={profile.decisions} />}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AutonomyLadder agent={agent} current={state.autonomy} pending={pending} history={profile.autonomy} />
        <Panel
          title="Controls"
          className="h-full"
          action={
            !canControl && (
              <span className="text-xs text-muted-foreground">
                Super Admin, Agent Supervisor, Platform Operator or Compliance Officer only
              </span>
            )
          }
        >
          <div className="grid gap-5">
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
                    : "Stopped by the kill switch. Restarting is done from Control Tower › Governance Sentinel."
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
                    toast.warning(`${agent.name} lowered to ${lower} mode (simulated)`);
                  }}
                >
                  <ArrowDown className="h-4 w-4" /> {lower ? `Lower to ${lower} mode` : "Lowest level"}
                </Button>
                <Button
                  variant="outline"
                  disabled={!canControl || !higher || !!pending}
                  onClick={() => {
                    const req = requestRaise(id);
                    if (req) toast.success(`${req}: raise to ${higher} mode sent to Approvals`);
                  }}
                >
                  <ArrowUp className="h-4 w-4" /> {higher ? `Request ${higher} mode` : "Highest level"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {pending ? (
                  <>
                    Raise to {pending.diff.find((d) => d.t === "+")?.s.replace("autonomy: ", "")} mode is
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
                      progress is handed to people. Restarting needs Control Tower › Governance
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

        </div>

        <WhereItSits agentId={id} />
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <FollowsAndKnows agentId={id} persona={profile.persona} />
          <VersionPanel profile={profile} agent={agent} />
        </div>
      </div>
    </div>
  );
}
