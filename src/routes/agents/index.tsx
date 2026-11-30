import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, Panel, Pill, SampleTag, StageBadge } from "@/components/aria/ui";
import { SAMPLE_WORKSPACES, TEAMMATES, type Teammate } from "@/lib/aria-data";
import { useApp } from "@/lib/app-state";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/agents/")({
  head: () => seo("Active agents", "Every agent running, with its stage, health and autonomy."),
  component: ActiveAgents,
});

const LIVE: Teammate["stage"][] = ["Canary", "Production"];

function workspaceOf(id: string) {
  return SAMPLE_WORKSPACES.find((w) => w.teammateIds?.includes(id))?.name ?? "—";
}

function ActiveAgents() {
  const { workspace } = useApp();
  const inScope = TEAMMATES.filter(
    (t) =>
      workspace === "all" ||
      SAMPLE_WORKSPACES.find((w) => w.id === workspace)?.teammateIds?.includes(t.id),
  );
  const live = inScope.filter((t) => LIVE.includes(t.stage));
  const pipeline = inScope.filter((t) => ["Approved", "Staged"].includes(t.stage));
  return (
    <div>
      <PageHeader
        eyebrow="Agent Space"
        title="Active agents"
        desc="Every agent running on real work, with its stage and autonomy. Agents are built by Kairos engineers outside this UI."
        actions={<SampleTag>Seeded sample records</SampleTag>}
      />
      <div className="space-y-6 p-8">
        <Panel title={`Live · ${live.length}`} contentClassName="p-0">
          {live.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No live agents in this workspace.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="px-4 py-2 font-medium">Agent</th>
                  <th className="px-4 py-2 font-medium">Workspace</th>
                  <th className="px-4 py-2 font-medium">Stage</th>
                  <th className="px-4 py-2 font-medium">Autonomy</th>
                  <th className="px-4 py-2 font-medium">Version</th>
                  <th className="px-4 py-2 font-medium">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {live.map((t) => (
                  <tr key={t.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <Link
                        to="/agents/$agentId"
                        params={{ agentId: t.id }}
                        className="font-medium hover:underline"
                      >
                        {t.name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{t.outcome}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{workspaceOf(t.id)}</td>
                    <td className="px-4 py-3">
                      <StageBadge stage={t.stage} />
                    </td>
                    <td className="px-4 py-3">{t.autonomy}</td>
                    <td className="px-4 py-3 font-mono text-xs">v{t.version}</td>
                    <td className="px-4 py-3">
                      <Pill>Unavailable · not connected</Pill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        {pipeline.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {pipeline.length} more {pipeline.length === 1 ? "agent is" : "agents are"} approved or
            staged and not yet live.{" "}
            <Link to="/control-centre/releases" className="text-primary hover:underline">
              See Releases
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
