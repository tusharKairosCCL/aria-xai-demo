import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, Panel, Pill, RunPill, SampleTag, StageBadge } from "@/components/aria/ui";
import { TEAMMATES, workspaceOf, type Teammate } from "@/lib/aria-data";
import { useApp } from "@/lib/app-state";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

type SortKey = "decisions" | "escalated" | "blocks";
const SORTS: SortKey[] = ["decisions", "escalated", "blocks"];

export const Route = createFileRoute("/agents/")({
  validateSearch: (search: Record<string, unknown>): { sort?: SortKey | undefined } => ({
    sort: SORTS.includes(search["sort"] as SortKey) ? (search["sort"] as SortKey) : undefined,
  }),
  head: () => seo("Active agents", "Every agent running, with its stage, health and autonomy."),
  component: ActiveAgents,
});

const LIVE: Teammate["stage"][] = ["Canary", "Production"];

function ActiveAgents() {
  const { workspace, agents } = useApp();
  const { sort } = Route.useSearch();
  const inScope = TEAMMATES.filter(
    (t) => workspace === "all" || workspaceOf(t.id)?.id === workspace,
  );
  const live = inScope
    .filter((t) => LIVE.includes(t.stage))
    .sort((a, b) => (sort ? b.sample[sort] - a.sample[sort] : 0));
  const th = (key: SortKey, label: string) => (
    <th className={cn("px-4 py-2 text-right font-medium", sort === key && "text-foreground")}>
      <Link
        to="/agents"
        search={{ sort: sort === key ? undefined : key }}
        className="hover:text-foreground"
        aria-sort={sort === key ? "descending" : undefined}
      >
        {label}
        {sort === key && " ↓"}
      </Link>
    </th>
  );
  const pipeline = inScope.filter((t) => !LIVE.includes(t.stage));
  const needsLook = live.filter((t) => agents[t.id]?.run !== "Running");
  return (
    <div>
      <PageHeader
        eyebrow="Agent Space"
        title="Active agents"
        desc="Every agent running on real work. Agents are built by Kairos engineers outside this UI; here you watch them and step in."
        actions={<SampleTag>Sample data</SampleTag>}
      />
      <div className="space-y-6 p-8">
        {needsLook.length > 0 && (
          <div className="rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning">
            {needsLook.map((t) => `${t.name} is ${agents[t.id]!.run.toLowerCase()}`).join(" · ")}
          </div>
        )}
        <Panel title={`Live · ${live.length}`} contentClassName="p-0">
          {live.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No live agents in this workspace.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="px-4 py-2 font-medium">Agent</th>
                  <th className="px-4 py-2 font-medium">Workspace</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Stage</th>
                  <th className="px-4 py-2 font-medium">Autonomy</th>
                  {th("decisions", "Decisions · 7d")}
                  {th("escalated", "Escalated")}
                  {th("blocks", "Blocks")}
                </tr>
              </thead>
              <tbody className="divide-y">
                {live.map((t) => {
                  const s = agents[t.id]!;
                  return (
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
                      <td className="px-4 py-3 text-muted-foreground">{workspaceOf(t.id)?.name}</td>
                      <td className="px-4 py-3">
                        <RunPill run={s.run} />
                      </td>
                      <td className="px-4 py-3">
                        <StageBadge stage={t.stage} />
                      </td>
                      <td className="px-4 py-3">{s.autonomy}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {t.sample.decisions.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{t.sample.escalated}%</td>
                      <td className="px-4 py-3 text-right tabular-nums">{t.sample.blocks}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Panel>
        {pipeline.length > 0 && (
          <Panel title={`Not live yet · ${pipeline.length}`}>
            <ul className="divide-y text-sm">
              {pipeline.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                  <Link
                    to="/agents/$agentId"
                    params={{ agentId: t.id }}
                    className="hover:underline"
                  >
                    {t.name}
                  </Link>
                  <span className="flex items-center gap-2">
                    <Pill>{workspaceOf(t.id)?.name}</Pill>
                    <StageBadge stage={t.stage} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Promoted through{" "}
              <Link to="/control-centre/releases" className="text-primary hover:underline">
                Releases
              </Link>
              .
            </p>
          </Panel>
        )}
      </div>
    </div>
  );
}
