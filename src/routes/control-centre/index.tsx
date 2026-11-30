import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, Panel, PlannedSection, SampleTag } from "@/components/aria/ui";
import { EXPERIENCES } from "@/lib/nav";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/")({
  head: () => seo("Control Centre", "Govern, review and release Aria agents."),
  component: ControlOverview,
});

function ControlOverview() {
  const [first, ...rest] = EXPERIENCES.control.groups;
  const overview = first!.items[0]!;
  return (
    <div>
      <PageHeader
        eyebrow="Control Centre"
        title="Overview"
        desc={overview.purpose}
        actions={<SampleTag>Shell in progress</SampleTag>}
      />
      <div className="space-y-6 p-8">
        <PlannedSection purpose={overview.purpose} planned={overview.planned ?? []} />
        {[{ label: "Decide", items: first!.items.slice(1) }, ...rest].map((g) => (
          <Panel key={g.label} title={g.label}>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {g.items.map((it) => (
                <Link
                  key={it.to}
                  to={it.to as "/"}
                  className="flex gap-3 rounded-md border p-3 transition-colors hover:bg-muted"
                >
                  <it.icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>
                    <span className="block text-sm font-medium">
                      {it.label}
                      {it.num && (
                        <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                          {it.num}
                        </span>
                      )}
                    </span>
                    <span className="block text-xs text-muted-foreground">{it.purpose}</span>
                  </span>
                </Link>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
