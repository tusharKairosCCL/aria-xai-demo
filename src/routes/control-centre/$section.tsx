import { createFileRoute, notFound } from "@tanstack/react-router";
import { PageHeader, PlannedSection } from "@/components/aria/ui";
import { findControlSection } from "@/lib/nav";
import { seo } from "@/lib/seo";

// Control Centre sections that are in the navigation but not designed yet.
export const Route = createFileRoute("/control-centre/$section")({
  loader: ({ params }) => {
    if (!findControlSection(params.section)) throw notFound();
    return { section: params.section };
  },
  head: ({ loaderData }) => {
    const item = loaderData ? findControlSection(loaderData.section) : undefined;
    return seo(item?.label ?? "Control Centre", item?.purpose ?? "Control Centre");
  },
  component: SectionPage,
});

function SectionPage() {
  const { section } = Route.useLoaderData();
  const item = findControlSection(section)!;
  return (
    <div key={section}>
      <PageHeader
        eyebrow={`Control Centre${item.num ? ` · ${item.num}` : ""}`}
        title={item.label}
        desc={item.purpose}
      />
      <div className="p-8">
        <PlannedSection purpose={item.purpose} planned={item.planned ?? []} />
      </div>
    </div>
  );
}
