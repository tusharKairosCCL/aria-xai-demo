import { createFileRoute, notFound } from "@tanstack/react-router";
import { PageHeader, Pill, PlannedSection, SampleTag, StageBadge } from "@/components/aria/ui";
import { TEAMMATES } from "@/lib/aria-data";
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

function AgentDetail() {
  const { id } = Route.useLoaderData();
  const agent = TEAMMATES.find((t) => t.id === id)!;
  return (
    <div key={id}>
      <PageHeader
        eyebrow="Agent Space · Active agents"
        title={agent.name}
        desc={agent.outcome}
        actions={
          <>
            <StageBadge stage={agent.stage} />
            <Pill>{agent.autonomy}</Pill>
            <span className="font-mono text-xs text-muted-foreground">v{agent.version}</span>
            <SampleTag />
          </>
        }
      />
      <div className="p-8">
        <PlannedSection
          purpose="One place to see what this agent is doing, why it decided what it did, and to step in when needed."
          planned={[
            "Outcomes and health: volume, escalations, guardrail blocks",
            "Decisions with their full trace (rules applied, sources, checkpoints)",
            "Workflow: the agent and its Taskmates, read-only",
            "Configuration and versions, read-only",
            "Controls: pause or resume, lower autonomy, kill switch (instant); raise autonomy (goes to Approvals)",
          ]}
        />
      </div>
    </div>
  );
}
