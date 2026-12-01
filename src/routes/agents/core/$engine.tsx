import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, Panel, Pill, SampleTag, Stat } from "@/components/aria/ui";
import { BUNDLES, ENGINES } from "@/lib/aria-data";
import { EXPERIENCES } from "@/lib/nav";
import { seo } from "@/lib/seo";
import { CognitiveCoreView } from "@/components/aria/cognitive-core";
import { MotivationEngineView } from "@/components/aria/motivation-engine";
import { KnowledgeFabricView } from "@/components/aria/knowledge-fabric";
import { SwarmOrchestratorView } from "@/components/aria/swarm-orchestrator";
import { GovernanceSentinelView } from "@/components/aria/governance-sentinel";
import { AnthropomorphicInterfaceView } from "@/components/aria/anthropomorphic-interface";
import { AnthropomorphicPage } from "@/components/aria/persona-workbench";

// Read-only views of the six Aria Synapse subsystems. All figures and entries are sample data.
// Changes happen elsewhere: rules and policies in Control Center, everything through Approvals.

type Row = { name: string; detail: string; scope: string; status: string };
type Content = {
  purpose: string;
  stats: [string, string][];
  tabs: { label: string; rows: Row[] }[];
  changeIn?: { label: string; to: string };
};

const CONTENT: Record<string, Content> = {
  "cognitive-core": {
    purpose:
      "Rules as logic constraints, not suggestions. Every decision cites the rule behind it, and nothing leaves the platform without a decision record.",
    stats: [
      ["Hard rules in force", "42"],
      ["Thresholds", "18"],
      ["Decisions cited (7d)", "21,120"],
      ["Uncited external actions", "0"],
    ],
    tabs: [
      {
        label: "Rules in force",
        rows: [
          {
            name: "PA-12 Prior auth required",
            detail: "Listed codes need a valid prior auth (Calloway)",
            scope: "Healthcare RCM",
            status: "Change in review",
          },
          {
            name: "TF-01 Timely filing",
            detail: "Submit within the payer's filing window",
            scope: "Healthcare RCM",
            status: "In force",
          },
          {
            name: "NPI-03 Rendering provider",
            detail: "Auth NPI must match the rendering provider",
            scope: "Healthcare RCM",
            status: "In force",
          },
          {
            name: "TEL-07 Auto-credit limit",
            detail: "Credits above the limit need a person",
            scope: "Telecom",
            status: "In force",
          },
          {
            name: "TEL-11 Plan eligibility",
            detail: "Only offer plans the subscriber qualifies for",
            scope: "Telecom",
            status: "In force",
          },
        ],
      },
      {
        label: "Thresholds",
        rows: [
          {
            name: "auth_validity",
            detail: "Below 0.85 the auth check goes to a person",
            scope: "Healthcare RCM",
            status: "0.85",
          },
          {
            name: "eligibility_match",
            detail: "Below 0.90 coverage is re-verified",
            scope: "Healthcare RCM",
            status: "0.90",
          },
          {
            name: "dispute_confidence",
            detail: "Below 0.80 the dispute is escalated",
            scope: "Telecom",
            status: "0.80",
          },
        ],
      },
    ],
    changeIn: { label: "Control Center › Rules", to: "/control-centre/rules" },
  },
  "motivation-engine": {
    purpose:
      "Discover the happy path from event logs and learn why experts decide the way they do. What it learns is proposed, never applied on its own.",
    stats: [
      ["Processes discovered", "3"],
      ["Cases analyzed", "18,600"],
      ["Patterns proposed", "5"],
      ["Waiting in Approvals", "1"],
    ],
    tabs: [
      {
        label: "Discovered processes",
        rows: [
          {
            name: "Claim submission",
            detail: "14,200 cases · happy path in 71%",
            scope: "Healthcare RCM",
            status: "Current",
          },
          {
            name: "Denial follow-up",
            detail: "3,100 cases · 3 main deviations",
            scope: "Healthcare RCM",
            status: "Current",
          },
          {
            name: "Billing dispute",
            detail: "1,300 cases · happy path in 64%",
            scope: "Telecom",
            status: "Current",
          },
        ],
      },
      {
        label: "Proposed procedures",
        rows: [
          {
            name: "DEN-04 Retro-auth before appeal",
            detail: "Seen in 212 of 260 expert-handled CO-197 denials",
            scope: "Healthcare RCM",
            status: "In Approvals",
          },
          {
            name: "Check NPI before submission",
            detail: "Seen in 88% of clean resubmissions",
            scope: "Healthcare RCM",
            status: "Approved",
          },
          {
            name: "Offer loyalty credit before escalating",
            detail: "Seen in 61% of resolved disputes",
            scope: "Telecom",
            status: "Not proposed",
          },
        ],
      },
    ],
    changeIn: { label: "Control Center › Approvals", to: "/control-centre/approvals" },
  },
  "knowledge-fabric": {
    purpose:
      "Connected, sourced knowledge over MCP. No answer without provenance: every fact keeps where it came from and when.",
    stats: [
      ["Sources", "7"],
      ["Entities", "18,400"],
      ["Fresh within SLA", "98.2%"],
      ["Memories awaiting approval", "2"],
    ],
    tabs: [
      {
        label: "Sources",
        rows: [
          {
            name: "Calloway payer bulletins",
            detail: "Ingested 2 h ago · published 25 Nov",
            scope: "Healthcare RCM",
            status: "Fresh",
          },
          {
            name: "CPT / ICD-10 code sets",
            detail: "2026 Q4 release",
            scope: "Healthcare RCM",
            status: "Fresh",
          },
          {
            name: "EHR (FHIR, read)",
            detail: "Encounters, orders, notes",
            scope: "Healthcare RCM",
            status: "Connected",
          },
          {
            name: "Clearinghouse remits (835)",
            detail: "Daily",
            scope: "Healthcare RCM",
            status: "Sandbox",
          },
          {
            name: "Velora tariff catalog",
            detail: "Plans, bundles, promotions",
            scope: "Telecom",
            status: "Fresh",
          },
          {
            name: "Velora billing records",
            detail: "Invoices and adjustments",
            scope: "Telecom",
            status: "Connected",
          },
        ],
      },
      {
        label: "Memory",
        rows: [
          {
            name: "Case memory",
            detail: "Kept for the life of the case",
            scope: "Per case",
            status: "On",
          },
          {
            name: "Customer memory",
            detail: "90 days, identifiers masked",
            scope: "Per patient / subscriber",
            status: "On",
          },
          {
            name: "Learned memory",
            detail: "Needs approval before agents use it",
            scope: "Per workspace",
            status: "2 waiting",
          },
        ],
      },
    ],
    changeIn: { label: "Control Center › Integrations & MCP", to: "/control-centre/integrations" },
  },
  "swarm-orchestrator": {
    purpose:
      "Manager agents plan and delegate; worker agents execute domain subtasks at scale. Workflows pause for people at critical points.",
    stats: [
      ["Runs today", "4,112"],
      ["Workflows", "7"],
      ["Waiting at a checkpoint", "23"],
      ["Avg. delegation depth", "2.1"],
    ],
    tabs: [
      {
        label: "Workflows",
        rows: [
          {
            name: "Clara · claims",
            detail:
              "Eva (eligibility) → Cody (coding) → Ari (auth check) → checkpoint → submit_claim",
            scope: "Healthcare RCM",
            status: "Live",
          },
          {
            name: "Victor · denials and appeals",
            detail: "Denial reason → retro-auth check with Ari → evidence → checkpoint → appeal",
            scope: "Healthcare RCM",
            status: "Canary",
          },
          {
            name: "B2C Sales Teammate",
            detail: "Needs → Plan match → Offer → checkpoint → order",
            scope: "Telecom",
            status: "Live",
          },
          {
            name: "Billing Dispute Teammate",
            detail: "Evidence → Policy check → checkpoint → issue_credit",
            scope: "Telecom",
            status: "Canary",
          },
        ],
      },
      {
        label: "Checkpoints",
        rows: [
          {
            name: "Before submit_claim",
            detail: "Billing specialist approves · escalate after 4 h",
            scope: "Healthcare RCM",
            status: "23 waiting",
          },
          {
            name: "Before issue_credit",
            detail: "Care lead approves · High risk",
            scope: "Telecom",
            status: "4 waiting",
          },
        ],
      },
    ],
  },
  "anthropomorphic-interface": {
    purpose:
      "Text, voice or a digital human for trust-critical conversations. The persona changes how things are said, never what is decided.",
    stats: [
      ["Personas", "3"],
      ["Channels", "4"],
      ["Conversations (7d)", "2,960"],
      ["Handed to a person", "7%"],
    ],
    tabs: [
      {
        label: "Personas",
        rows: [
          {
            name: "Halden billing assistant",
            detail: "Plain language, patient-facing",
            scope: "Healthcare RCM",
            status: "Text",
          },
          {
            name: "Velora sales assistant",
            detail: "Friendly, concise",
            scope: "Telecom",
            status: "Voice + avatar",
          },
          {
            name: "Velora care assistant",
            detail: "Calm, apologetic when needed",
            scope: "Telecom",
            status: "Text + voice",
          },
        ],
      },
      {
        label: "Channels",
        rows: [
          { name: "Web chat", detail: "Client's own site", scope: "All", status: "On" },
          { name: "Voice", detail: "Inbound calls", scope: "Telecom", status: "On" },
          { name: "Digital human", detail: "Store kiosks", scope: "Telecom", status: "Pilot" },
          { name: "Patient portal", detail: "Messages", scope: "Healthcare RCM", status: "On" },
        ],
      },
    ],
  },
  "governance-sentinel": {
    purpose:
      "Guardrails on input, model and output, with an immutable audit ledger. High-risk actions always pause for a person.",
    stats: [
      ["Policies applied", "24"],
      ["Guardrail blocks (7d)", "6"],
      ["Open incidents", "0"],
      ["Audit retention", "7 yrs"],
    ],
    tabs: [
      {
        label: "Guardrails",
        rows: [
          {
            name: "Mask identifiers before egress",
            detail: "Patient and subscriber identifiers",
            scope: "All",
            status: "On",
          },
          {
            name: "Prompt-injection screen",
            detail: "Payer notes, emails, chat input",
            scope: "All",
            status: "On",
          },
          {
            name: "Egress needs a decision record",
            detail: "No external action without a cited decision",
            scope: "All",
            status: "On",
          },
        ],
      },
      {
        label: "Risk tiers",
        rows: [
          {
            name: "submit_claim",
            detail: "Needs approval and a valid decision",
            scope: "Healthcare RCM",
            status: "High",
          },
          {
            name: "send_appeal_with_records",
            detail: "Always needs approval",
            scope: "Healthcare RCM",
            status: "High",
          },
          {
            name: "issue_credit",
            detail: "Always needs approval",
            scope: "Telecom",
            status: "High",
          },
          {
            name: "check_eligibility",
            detail: "Runs directly",
            scope: "Healthcare RCM",
            status: "Low",
          },
        ],
      },
    ],
    changeIn: { label: "Control Center › Governance Sentinel", to: "/control-centre/sentinel" },
  },
};

const STATUS_TONE: Record<string, "teal" | "warn" | "blue" | "danger" | "muted"> = {
  "In force": "teal",
  On: "teal",
  Fresh: "teal",
  Connected: "teal",
  Live: "teal",
  Current: "teal",
  Approved: "teal",
  "Change in review": "warn",
  "In Approvals": "warn",
  Sandbox: "warn",
  Canary: "warn",
  Pilot: "warn",
  High: "danger",
  Low: "muted",
};

export const Route = createFileRoute("/agents/core/$engine")({
  loader: ({ params }) => {
    const e = ENGINES.find((x) => x.slug === params.engine);
    if (!e) throw notFound();
    return { slug: e.slug };
  },
  head: ({ loaderData }) => {
    const e = ENGINES.find((x) => x.slug === loaderData?.slug);
    return seo(e?.name ?? "Aria Synapse", e ? `${e.name} · ${e.short}` : "Aria Synapse subsystem");
  },
  component: EnginePage,
});

function EnginePage() {
  const { slug } = Route.useLoaderData();
  const e = ENGINES.find((x) => x.slug === slug)!;
  const c = CONTENT[slug]!;
  const item = EXPERIENCES.agents.groups
    .flatMap((g) => g.items)
    .find((it) => it.to === `/agents/core/${slug}`);
  const num = item?.num;
  const Icon = item?.icon;
  return (
    <div key={slug}>
      <PageHeader
        eyebrow={`Agent Space · Aria Synapse ${num ?? ""}`}
        accent={item?.color}
        leading={
          Icon && item?.color ? (
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl"
              style={{ background: `color-mix(in oklab, ${item.color} 16%, transparent)`, color: item.color }}
            >
              <Icon className="h-6 w-6" />
            </span>
          ) : undefined
        }
        title={`${e.name} · ${e.short}`}
        desc={c.purpose}
        actions={
          <>
            <SampleTag />
            <Pill tone="blue">Pinned v{BUNDLES[0].pinned[e.name]}</Pill>
          </>
        }
      />
      {slug === "cognitive-core" ? (
        <CognitiveCoreView />
      ) : slug === "motivation-engine" ? (
        <MotivationEngineView />
      ) : slug === "knowledge-fabric" ? (
        <KnowledgeFabricView />
      ) : slug === "swarm-orchestrator" ? (
        <SwarmOrchestratorView />
      ) : slug === "governance-sentinel" ? (
        <GovernanceSentinelView />
      ) : slug === "anthropomorphic-interface" ? (
        <AnthropomorphicPage overview={<AnthropomorphicInterfaceView />} />
      ) : (
        <div className="space-y-6 p-8">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {c.stats.map(([l, v]) => (
              <Stat key={l} label={l} value={v} />
            ))}
          </div>
          <Tabs defaultValue="0">
            <TabsList>
              {c.tabs.map((t, i) => (
                <TabsTrigger key={t.label} value={String(i)}>
                  {t.label}
                </TabsTrigger>
              ))}
              <TabsTrigger value="versions">Bundle versions</TabsTrigger>
            </TabsList>
            {c.tabs.map((t, i) => (
              <TabsContent key={t.label} value={String(i)}>
                <Panel
                  title={t.label}
                  action={
                    c.changeIn && (
                      <span className="text-xs text-muted-foreground">
                        Read-only · changes in{" "}
                        <Link to={c.changeIn.to as "/"} className="text-primary hover:underline">
                          {c.changeIn.label}
                        </Link>
                      </span>
                    )
                  }
                >
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="pb-2">Name</th>
                        <th className="pb-2">Detail</th>
                        <th className="pb-2">Scope</th>
                        <th className="pb-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {t.rows.map((r) => (
                        <tr key={r.name}>
                          <td className="py-2.5 font-medium">{r.name}</td>
                          <td className="text-muted-foreground">{r.detail}</td>
                          <td>
                            <Pill>{r.scope}</Pill>
                          </td>
                          <td className="text-right">
                            <Pill tone={STATUS_TONE[r.status] ?? "muted"}>{r.status}</Pill>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Panel>
              </TabsContent>
            ))}
            <TabsContent value="versions">
              <Panel title="Version per Aria Synapse bundle">
                <div className="grid gap-3 md:grid-cols-3">
                  {BUNDLES.map((b) => (
                    <div key={b.id} className="rounded-md border p-3">
                      <div className="text-xs text-muted-foreground">{b.name}</div>
                      <div className="font-mono text-lg">{b.pinned[e.name]}</div>
                      <Pill
                        tone={
                          b.status === "Active"
                            ? "teal"
                            : b.status === "Preview"
                              ? "violet"
                              : "muted"
                        }
                      >
                        {b.status}
                      </Pill>
                    </div>
                  ))}
                </div>
              </Panel>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
