// Navigation for the two experiences of the Aria UI (direction agreed 30 Nov 2026).
// Control Tower is the default home. Agent Space is for watching live agents and the six
// Aria Synapse subsystems. Agents are built outside this UI; Operate is a separate app.
import {
  Activity,
  BarChart3,
  Bot,
  Brain,
  Building2,
  ClipboardCheck,
  FileCog,
  LayoutDashboard,
  Library,
  Network,
  Plug,
  Rocket,
  ScrollText,
  Server,
  Settings,
  ShieldCheck,
  Smile,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";

export type ExperienceId = "control" | "agents";

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Short line under the page title, and what the placeholder page says the section is for. */
  purpose: string;
  /** What the section will hold, shown on its placeholder page until it is designed. */
  planned?: string[];
  /** Aria Synapse subsystem number, shown beside the label. */
  num?: string;
  /** Aria Synapse subsystem color: menu icon, active marker and page header. */
  color?: string;
  /** Reached from the icon rail, so left out of the section panel. */
  railOnly?: boolean;
};

export type NavGroup = { label?: string; items: NavItem[] };

export const EXPERIENCES: Record<
  ExperienceId,
  { label: string; home: string; blurb: string; icon: LucideIcon; groups: NavGroup[] }
> = {
  control: {
    label: "Control Tower",
    home: "/control-centre",
    blurb: "Govern, review and release",
    icon: ShieldCheck,
    groups: [
      {
        items: [
          {
            to: "/control-centre",
            label: "Overview",
            icon: LayoutDashboard,
            color: "#14b8a6",
            purpose: "What needs action, and the health of every workspace.",
            planned: [
              "Items waiting for a decision (approvals, incidents, releases)",
              "Health by workspace: agents live, escalations, guardrail blocks",
              "Recent changes across rules, policies and releases",
            ],
          },
          {
            to: "/control-centre/approvals",
            label: "Approvals",
            icon: ClipboardCheck,
            color: "#06b6d4",
            purpose: "Review rule, policy, learned-procedure and autonomy changes.",
          },
        ],
      },
      {
        label: "Govern",
        items: [
          {
            to: "/control-centre/rules",
            label: "Rules",
            icon: FileCog,
            color: "#6366f1",
            purpose: "Rules and thresholds in force; propose a change and see its impact.",
            planned: [
              "Rules in force by workspace and bundle, with citations",
              "Propose a change (Kairos solution engineer) with a mandatory source",
              "Replay impact on past decisions before it goes to Approvals",
            ],
          },
          {
            to: "/control-centre/policies",
            label: "Policies",
            icon: ShieldCheck,
            color: "#a855f7",
            purpose: "Risk tiers and approval policies that every agent must follow.",
            planned: [
              "Risk tier for each action (e.g. submit_claim: High)",
              "Approval policies and who may approve",
              "Changes go through Approvals and ship in the bundle",
            ],
          },
          {
            to: "/control-centre/sentinel",
            label: "Governance Sentinel",
            icon: Activity,
            color: "#ef4444",
            purpose: "Incidents, guardrails, egress and the kill switch.",
            planned: [
              "Open incidents and watchdog alerts",
              "Guardrail blocks on input, model and output",
              "Blocked egress and the workspace kill switch",
            ],
          },
          {
            to: "/control-centre/audit",
            label: "Audit Ledger",
            icon: ScrollText,
            color: "#3b82f6",
            purpose: "Find any decision, replay it as known at the time, export the evidence.",
            planned: [
              "Search by decision ID, agent, rule or date",
              "Replay a decision as it was known at the time",
              "Export the signed explanation bundle",
            ],
          },
        ],
      },
      {
        label: "Ship",
        items: [
          {
            to: "/control-centre/releases",
            label: "Releases",
            icon: Rocket,
            color: "#f97316",
            purpose: "Bundles through staged, canary and production, with one-step rollback.",
          },
        ],
      },
      {
        label: "Platform",
        items: [
          {
            to: "/control-centre/integrations",
            label: "Integrations & MCP",
            icon: Plug,
            color: "#22c55e",
            purpose: "Connections to systems of record, their scopes and health.",
            planned: [
              "Connection directory (EHR, clearinghouse, CRM, billing)",
              "Least-privilege scopes; secrets held only as Vault references",
              "Connection health and which agents use each one",
            ],
          },
          {
            to: "/control-centre/organisation",
            label: "Organization & Workspaces",
            icon: Building2,
            color: "#eab308",
            purpose: "Client organizations, their workspaces and the bundles they run.",
            planned: [
              "Organization profile and sign-in",
              "Workspaces per vertical (Healtheon, Telecom)",
              "Domain bundle in use by each workspace",
            ],
          },
          {
            to: "/control-centre/users",
            label: "Users & Access",
            icon: Users,
            color: "#f43f5e",
            purpose: "People, roles and time-limited support access.",
            planned: [
              "Invite users and assign roles",
              "Audited, time-limited Kairos support access",
            ],
          },
          {
            to: "/control-centre/deployment",
            label: "Infrastructure",
            icon: Server,
            color: "#84cc16",
            purpose: "Environments, versions and platform health.",
            planned: [
              "Environments and the bundle version active in each",
              "Platform health and staleness",
            ],
          },
          {
            to: "/control-centre/analytics",
            label: "Platform Analytics",
            icon: BarChart3,
            color: "#d946ef",
            purpose: "Usage and outcomes across workspaces.",
            planned: ["Decisions handled, escalation rates and outcomes over time"],
          },
          {
            to: "/control-centre/settings",
            label: "Settings",
            icon: Settings,
            railOnly: true,
            purpose: "Platform preferences.",
            planned: ["Notifications, time zone and display preferences"],
          },
        ],
      },
    ],
  },
  agents: {
    label: "Agent Space",
    home: "/agents",
    blurb: "Watch live agents and the six subsystems",
    icon: Bot,
    groups: [
      {
        items: [
          {
            to: "/agents",
            label: "Active agents",
            icon: Bot,
            purpose: "Every agent running, with its stage, health and autonomy.",
          },
        ],
      },
      {
        label: "Aria Synapse",
        items: [
          {
            to: "/agents/core/cognitive-core",
            label: "Cognitive Core",
            icon: Brain,
            num: "01",
            color: "#8b5cf6",
            purpose: "Neuro-Symbolic Engine",
          },
          {
            to: "/agents/core/motivation-engine",
            label: "Motivation Engine",
            icon: Target,
            num: "02",
            color: "#f59e0b",
            purpose: "Process Mining + IRL",
          },
          {
            to: "/agents/core/knowledge-fabric",
            label: "Knowledge Fabric",
            icon: Library,
            num: "03",
            color: "#0ea5e9",
            purpose: "Symbolic Memory",
          },
          {
            to: "/agents/core/swarm-orchestrator",
            label: "Swarm Orchestrator",
            icon: Network,
            num: "04",
            color: "#10b981",
            purpose: "Execution & Collaboration",
          },
          {
            to: "/agents/core/anthropomorphic-interface",
            label: "Anthropomorphic Interface",
            icon: Smile,
            num: "05",
            color: "#ec4899",
            purpose: "Digital Human Avatars",
          },
          {
            to: "/agents/core/governance-sentinel",
            label: "Governance Sentinel",
            icon: ShieldCheck,
            num: "06",
            color: "#ef4444",
            purpose: "Security & Auditability",
          },
        ],
      },
    ],
  },
};

export function experienceForPath(path: string): ExperienceId {
  return path.startsWith("/agents") ? "agents" : "control";
}

/** Placeholder sections of Control Tower, by the last part of their path. */
export function findControlSection(section: string): NavItem | undefined {
  return EXPERIENCES.control.groups
    .flatMap((g) => g.items)
    .find((it) => it.to === `/control-centre/${section}` && it.planned);
}
