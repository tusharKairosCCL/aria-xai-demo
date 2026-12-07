// SAMPLE DATA — illustrative only. No real integrations, deployments, organizations or people.
// Sample story: Halden Health System (Healtheon) and Velora Mobile (Telecom), both fictional.
// "builder" is the Kairos solution engineer: builds agents outside this UI, proposes rule changes.
// "superadmin" is the Kairos platform owner: full access across all organizations, and may
// override separation of duties (every override is logged in the Audit Ledger).
export type Role = "superadmin" | "supervisor" | "operator" | "reviewer" | "compliance" | "builder";
export type WorkspaceId = "all" | "rcm" | "telecom";
/** Clients in each workspace. Only the first in Healtheon and Octel has live agents and sample data. */
export const CLIENTS: Record<"rcm" | "telecom" | "legal", { id: string; name: string; kind: string; live: boolean }[]> = {
  rcm: [
    { id: "halden", name: "Halden Health System", kind: "Healthcare provider", live: true },
    { id: "riverside", name: "Riverside Medical Group", kind: "Healthcare provider", live: false },
  ],
  telecom: [
    { id: "velora", name: "Velora Mobile", kind: "Telco", live: true },
    { id: "northwind", name: "Northwind Telecom", kind: "Telco", live: false },
  ],
  legal: [
    { id: "ashford", name: "Ashford & Vale LLP", kind: "Law firm", live: false },
    { id: "morrow", name: "Morrow Legal Partners", kind: "Law firm", live: false },
  ],
};

export const SAMPLE_WORKSPACES: {
  id: WorkspaceId;
  name: string;
  org?: string;
  bundle?: string;
  teammateIds?: string[];
}[] = [
  { id: "all", name: "All workspaces" },
  {
    id: "rcm",
    name: "Healtheon",
    org: "Halden Health System",
    bundle: "rcm-us-2026.11.3",
    teammateIds: ["eva", "ari", "cody", "clara", "remy", "victor"],
  },
  {
    id: "telecom",
    name: "Octel",
    org: "Velora Mobile",
    bundle: "telco-2026.11.1",
    teammateIds: ["tm-sales", "tm-billing", "tm-fault"],
  },
];
export const ROLES: Record<
  Role,
  { label: string; person: string; initials: string; blurb: string }
> = {
  superadmin: {
    label: "Super Admin",
    person: "Nadia Shah",
    initials: "NS",
    blurb: "Kairos platform owner: full access across all organizations; overrides are logged",
  },
  supervisor: {
    label: "Agent Supervisor",
    person: "Carlos Reyes",
    initials: "CR",
    blurb: "Watches live agents; pauses them or lowers their autonomy",
  },
  operator: {
    label: "Platform Operator",
    person: "Ryan Brooks",
    initials: "RB",
    blurb: "Promotes releases, runs health checks, rolls back",
  },
  reviewer: {
    label: "Domain Expert / Reviewer",
    person: "Dr. Michael Grant",
    initials: "MG",
    blurb: "Reviews rule, procedure, policy and autonomy changes",
  },
  compliance: {
    label: "Compliance Officer",
    person: "Linda Tran",
    initials: "LT",
    blurb: "Owns policies, incidents and audit",
  },
  builder: {
    label: "Solution Engineer",
    person: "Jessica Moore",
    initials: "JM",
    blurb: "Builds agents outside this UI; proposes rule changes",
  },
};

export const LIFECYCLE = [
  "Draft",
  "In review",
  "Approved",
  "Staged",
  "Canary",
  "Production",
] as const;
export type Stage = (typeof LIFECYCLE)[number];

/** Adoption stages, lowest autonomy first. */
export const AUTONOMY = ["Shadow", "Copilot", "Bounded Autopilot", "Teammate"] as const;
export type Autonomy = (typeof AUTONOMY)[number];

export type Teammate = {
  id: string;
  name: string;
  /** What the agent does, shown under its name. */
  role?: string;
  outcome: string;
  stage: Stage;
  autonomy: Autonomy;
  owner: string;
  version: string;
  readiness: number;
  updated: string;
  taskmates: number;
  /** Sample figures for the last 7 days. */
  sample: { decisions: number; escalated: number; agreement: number; blocks: number };
};
export const TEAMMATES: Teammate[] = [
  {
    id: "eva",
    name: "Eva",
    role: "Eligibility and verification",
    outcome: "Verify coverage and benefits before the visit",
    stage: "Production",
    autonomy: "Copilot",
    owner: "Kairos engineering",
    version: "2.3.0",
    readiness: 96,
    updated: "1 w ago",
    taskmates: 2,
    sample: { decisions: 9870, escalated: 4, agreement: 96.4, blocks: 0 },
  },
  {
    id: "ari",
    name: "Ari",
    role: "Prior authorization",
    outcome: "Secure prior auth before the service is delivered",
    stage: "Canary",
    autonomy: "Copilot",
    owner: "Kairos engineering",
    version: "0.9.0",
    readiness: 88,
    updated: "6 h ago",
    taskmates: 3,
    sample: { decisions: 212, escalated: 14, agreement: 93.1, blocks: 1 },
  },
  {
    id: "cody",
    name: "Cody",
    role: "Clinical coding",
    outcome: "Accurate CPT and ICD-10 codes from the clinical record",
    stage: "Production",
    autonomy: "Copilot",
    owner: "Kairos engineering",
    version: "1.2.0",
    readiness: 92,
    updated: "4 d ago",
    taskmates: 3,
    sample: { decisions: 3560, escalated: 7, agreement: 95.1, blocks: 0 },
  },
  {
    id: "clara",
    name: "Clara",
    role: "Claims management",
    outcome: "Clean claims, submitted first time",
    stage: "Production",
    autonomy: "Copilot",
    owner: "Kairos engineering",
    version: "1.1.0",
    readiness: 91,
    updated: "2 d ago",
    taskmates: 4,
    sample: { decisions: 4112, escalated: 11, agreement: 95.8, blocks: 2 },
  },
  {
    id: "remy",
    name: "Remy",
    role: "Payment reconciliation",
    outcome: "Match remittances to claims and flag underpayments",
    stage: "Staged",
    autonomy: "Shadow",
    owner: "Kairos engineering",
    version: "0.6.0",
    readiness: 86,
    updated: "Yesterday",
    taskmates: 3,
    sample: { decisions: 0, escalated: 0, agreement: 0, blocks: 0 },
  },
  {
    id: "victor",
    name: "Victor",
    role: "Denials and appeals",
    outcome: "Work denials and draft appeals with the right evidence",
    stage: "Canary",
    autonomy: "Copilot",
    owner: "Kairos engineering",
    version: "0.7.1",
    readiness: 89,
    updated: "Today",
    taskmates: 3,
    sample: { decisions: 640, escalated: 11, agreement: 94.0, blocks: 0 },
  },
  {
    id: "tm-sales",
    name: "B2C Sales Teammate",
    role: "B2C sales",
    outcome: "Match subscribers to the right plan and close the sale",
    stage: "Production",
    autonomy: "Copilot",
    owner: "Kairos engineering",
    version: "1.4.0",
    readiness: 93,
    updated: "3 d ago",
    taskmates: 4,
    sample: { decisions: 6340, escalated: 9, agreement: 94.2, blocks: 3 },
  },
  {
    id: "tm-billing",
    name: "Billing Dispute Teammate",
    role: "Billing disputes",
    outcome: "Resolve billing disputes within policy",
    stage: "Canary",
    autonomy: "Copilot",
    owner: "Kairos engineering",
    version: "0.8.2",
    readiness: 87,
    updated: "9 h ago",
    taskmates: 3,
    sample: { decisions: 388, escalated: 17, agreement: 92.5, blocks: 0 },
  },
  {
    id: "tm-fault",
    name: "Network Fault Triage Teammate",
    role: "Network fault triage",
    outcome: "Route network faults to the right team with the evidence",
    stage: "Approved",
    autonomy: "Shadow",
    owner: "Kairos engineering",
    version: "0.3.0",
    readiness: 85,
    updated: "2 d ago",
    taskmates: 2,
    sample: { decisions: 0, escalated: 0, agreement: 0, blocks: 0 },
  },
];

export function workspaceOf(teammateId: string) {
  return SAMPLE_WORKSPACES.find((w) => w.teammateIds?.includes(teammateId));
}

export type Taskmate = {
  id: string;
  name: string;
  purpose: string;
  inputs: string[];
  outputs: string[];
  risk: "Low" | "Medium" | "High";
  version: string;
  usedBy: number;
  custom?: boolean;
  tools: string[];
};
export const TASKMATES: Taskmate[] = [
  {
    id: "tk-intake",
    name: "Document Intake",
    purpose: "Extract structured fields from submitted documents",
    inputs: ["document_ref"],
    outputs: ["fields{}", "confidence"],
    risk: "Low",
    version: "2.1.0",
    usedBy: 9,
    tools: ["OCR Service (sample)"],
  },
  {
    id: "tk-policy",
    name: "Policy Check",
    purpose: "Evaluate claim against coverage rules",
    inputs: ["policy_id", "claim{}"],
    outputs: ["covered:boolean", "clauses[]"],
    risk: "Medium",
    version: "1.4.2",
    usedBy: 6,
    tools: ["Policy API (sample)"],
  },
  {
    id: "tk-fraud",
    name: "Fraud Signals",
    purpose: "Score claim against fraud indicators",
    inputs: ["claim{}"],
    outputs: ["score:0-100", "signals[]"],
    risk: "Medium",
    version: "3.0.0",
    usedBy: 4,
    tools: ["Risk MCP (sample)"],
  },
  {
    id: "tk-payout",
    name: "Payout Preparation",
    purpose: "Prepare payment instruction for approval",
    inputs: ["amount", "payee"],
    outputs: ["instruction_id"],
    risk: "High",
    version: "1.1.0",
    usedBy: 3,
    tools: ["Payments API (sample)"],
  },
  {
    id: "tk-notify",
    name: "Customer Notification",
    purpose: "Draft and send templated customer updates",
    inputs: ["customer_id", "template"],
    outputs: ["message_id"],
    risk: "Medium",
    version: "2.3.1",
    usedBy: 11,
    tools: ["Email MCP (sample)"],
  },
  {
    id: "tk-kyc",
    name: "Identity Verification",
    purpose: "Verify identity documents against registry",
    inputs: ["id_doc"],
    outputs: ["verified:boolean"],
    risk: "High",
    version: "1.0.4",
    usedBy: 2,
    tools: ["IDV API (sample)"],
  },
  {
    id: "tk-summ",
    name: "Case Summary",
    purpose: "Produce deterministic case summary template",
    inputs: ["case{}"],
    outputs: ["summary"],
    risk: "Low",
    version: "1.2.0",
    usedBy: 8,
    custom: true,
    tools: [],
  },
];

export const ENGINES = [
  {
    slug: "cognitive-core",
    name: "Cognitive Core",
    short: "Neuro-Symbolic Engine",
    color: "primary",
    summary: "14 reasoning policies · 3 decision record templates",
    metric: "100% external actions recorded",
  },
  {
    slug: "motivation-engine",
    name: "Motivation Engine",
    short: "Process Mining + IRL",
    color: "teal",
    summary: "22 goal definitions · 6 priority schemes",
    metric: "8 outcome KPIs tracked",
  },
  {
    slug: "knowledge-fabric",
    name: "Knowledge Fabric",
    short: "Symbolic Memory",
    color: "violet",
    summary: "31 sources · 4 memory scopes",
    metric: "98.2% source freshness",
  },
  {
    slug: "swarm-orchestrator",
    name: "Swarm Orchestrator",
    short: "Execution & Collaboration",
    color: "primary",
    summary: "47 Taskmates · 12 workflow templates",
    metric: "0 unresolved handoffs",
  },
  {
    slug: "anthropomorphic-interface",
    name: "Anthropomorphic Interface",
    short: "Digital Human Avatars",
    color: "teal",
    summary: "9 personas · 4 channels",
    metric: "3 accessibility profiles",
  },
  {
    slug: "governance-sentinel",
    name: "Governance Sentinel",
    short: "Security & Auditability",
    color: "violet",
    summary: "58 hard rules · 11 checkpoint policies",
    metric: "0 open violations",
  },
] as const;
export type EngineSlug = (typeof ENGINES)[number]["slug"];

export const BUNDLES = [
  {
    id: "aria-2026.11",
    name: "Aria Synapse Bundle 2026.11",
    status: "Active",
    pinned: {
      "Cognitive Core": "4.2.1",
      "Motivation Engine": "2.0.3",
      "Knowledge Fabric": "5.1.0",
      "Swarm Orchestrator": "3.4.2",
      "Anthropomorphic Interface": "1.9.0",
      "Governance Sentinel": "6.0.1",
    },
  },
  {
    id: "aria-2026.10",
    name: "Aria Synapse Bundle 2026.10",
    status: "Supported",
    pinned: {
      "Cognitive Core": "4.1.0",
      "Motivation Engine": "2.0.1",
      "Knowledge Fabric": "5.0.2",
      "Swarm Orchestrator": "3.3.0",
      "Anthropomorphic Interface": "1.8.4",
      "Governance Sentinel": "5.9.0",
    },
  },
  {
    id: "aria-2026.12-rc",
    name: "Aria Synapse Bundle 2026.12 RC",
    status: "Preview",
    pinned: {
      "Cognitive Core": "4.3.0-rc",
      "Motivation Engine": "2.1.0-rc",
      "Knowledge Fabric": "5.2.0-rc",
      "Swarm Orchestrator": "3.5.0-rc",
      "Anthropomorphic Interface": "2.0.0-rc",
      "Governance Sentinel": "6.1.0-rc",
    },
  },
] as const;

export const RECENT_CHANGES = [
  {
    who: "Maya Chen",
    what: "Added human checkpoint before Payout Preparation",
    target: "Claims Resolution",
    when: "12 min ago",
  },
  {
    who: "Leo Martins",
    what: "Promoted v3.1.0 to Canary (5%)",
    target: "Care Plan",
    when: "3 h ago",
  },
  {
    who: "Dr. Omar Haddad",
    what: "Requested changes on escalation rule R-07",
    target: "KYC Onboarding",
    when: "5 h ago",
  },
  {
    who: "Aiko Tan",
    what: "Pinned bundle aria-2026.11",
    target: "Supplier Risk",
    when: "Yesterday",
  },
  {
    who: "Priya Raman",
    what: "Health check passed (simulated)",
    target: "Refund Desk",
    when: "Yesterday",
  },
];

export type ApprovalKind =
  | "Rule change"
  | "Learned procedure"
  | "Learned fact"
  | "Policy change"
  | "Autonomy change"
  | "Persona script"
  | "Knowledge source"
  | "Integration"
  | "Role change"
  | "Platform setting";
export type ApprovalStatus =
  "Awaiting review" | "Changes requested" | "Approved" | "Approved for canary" | "Rejected";
export type Approval = {
  id: string;
  kind: ApprovalKind;
  title: string;
  /** Agent or rule the change is about. */
  subject: string;
  workspace: Exclude<WorkspaceId, "all">;
  author: string;
  assignee: string;
  submitted: string;
  status: ApprovalStatus;
  risk: "Low" | "Medium" | "High";
  /** Why the change is proposed: a citation, evidence or a request reason. */
  basis: string;
  /** What changes if it is approved. */
  impact: string;
  diff: { t: " " | "+" | "-"; s: string }[];
};
export const APPROVALS: Approval[] = [
  {
    id: "AP-2044",
    kind: "Learned fact",
    title: "LF-0112 · CPT 0937T maps to the M54 diagnosis group",
    subject: "Cody",
    workspace: "rcm",
    author: "Knowledge Fabric",
    assignee: "Dr. Michael Grant",
    submitted: "Yesterday",
    status: "Awaiting review",
    risk: "Low",
    basis: "CPT 2026 Q4 release, plus 42 coder confirmations at Halden (sample)",
    impact: "Cody suggests M54 diagnoses for 0937T instead of asking a coder",
    diff: [
      { t: " ", s: "entity: CPT 0937T" },
      { t: "+", s: "supported_by_icd10: [M54.5, M54.16, M54.17]" },
      { t: "+", s: "source: cpt-2026-q4 · coder confirmations (42)" },
      { t: "+", s: "scope: halden-health   # not shared with other clients" },
    ],
  },
  {
    id: "AP-2041",
    kind: "Rule change",
    title: "PA-12 · add MRI codes to Calloway prior-auth list",
    subject: "Rule PA-12",
    workspace: "rcm",
    author: "Jessica Moore",
    assignee: "Dr. Michael Grant",
    submitted: "1 h ago",
    status: "Awaiting review",
    risk: "High",
    basis: "Calloway bulletin 2026-31 adds two MRI codes to the prior-auth list from 15 Dec",
    impact: "Ari and Clara hold MRI 70553 and 72158 claims until a valid auth is on file",
    diff: [
      { t: " ", s: "when:" },
      { t: " ", s: "  payer: calloway" },
      { t: "-", s: "  cpt_in: [70551, 72148, 73721]" },
      { t: "+", s: "  cpt_in: [70551, 70553, 72148, 72158, 73721]" },
      { t: " ", s: "source:" },
      { t: "-", s: '  doc: "Calloway provider manual, section 4.2"' },
      { t: "+", s: '  doc: "Calloway bulletin 2026-31, MRI update"' },
      { t: "+", s: "  effective: 2026-12-15" },
    ],
  },
  {
    id: "AP-2038",
    kind: "Learned procedure",
    title: "DEN-04 · retro-auth before appealing a CO-197 denial",
    subject: "Victor",
    workspace: "rcm",
    author: "Jessica Moore",
    assignee: "Dr. Michael Grant",
    submitted: "Yesterday",
    status: "Awaiting review",
    risk: "Medium",
    basis:
      "Motivation Engine pattern PAT-0042: experts did this in 212 of 260 CO-197 cases (sample)",
    impact: "Victor requests retro-auth instead of appealing when the window is open",
    diff: [
      { t: " ", s: "when: denial.code == CO-197" },
      { t: "+", s: "first: check retro_auth_window(payer, date_of_service)" },
      { t: "+", s: "if open: request_retro_auth   # instead of appeal" },
      { t: " ", s: "else: draft_appeal" },
      { t: "+", s: "source: motivation-engine/PAT-0042" },
    ],
  },
  {
    id: "AP-2035",
    kind: "Autonomy change",
    title: "Eva · Copilot → Bounded Autopilot",
    subject: "Eva",
    workspace: "rcm",
    author: "Carlos Reyes",
    assignee: "Dr. Michael Grant",
    submitted: "2 d ago",
    status: "Awaiting review",
    risk: "High",
    basis: "96.4% agreement with eligibility specialists over 30 days (sample)",
    impact: "Acts on its own when every check passes; escalates otherwise",
    diff: [
      { t: "-", s: "autonomy: Copilot" },
      { t: "+", s: "autonomy: Bounded Autopilot" },
      { t: " ", s: "checkpoints: unchanged" },
    ],
  },
  {
    id: "AP-2031",
    kind: "Policy change",
    title: "issue_credit · risk tier Medium → High",
    subject: "Risk tiers",
    workspace: "telecom",
    author: "Linda Tran",
    assignee: "Dr. Michael Grant",
    submitted: "3 d ago",
    status: "Approved",
    risk: "Medium",
    basis: "Credits above plan value need a person to approve",
    impact: "Billing Dispute Teammate pauses for approval before any credit",
    diff: [
      { t: " ", s: "action: issue_credit" },
      { t: "-", s: "risk_tier: Medium" },
      { t: "+", s: "risk_tier: High   # always needs a human checkpoint" },
    ],
  },
  {
    id: "AP-2029",
    kind: "Rule change",
    title: "TEL-07 · raise auto-credit limit",
    subject: "Rule TEL-07",
    workspace: "telecom",
    author: "Jessica Moore",
    assignee: "Dr. Michael Grant",
    submitted: "4 d ago",
    status: "Changes requested",
    risk: "Medium",
    basis: "Velora billing policy v4 (fictional)",
    impact: "Replay: 58 of 900 past disputes change outcome (sample)",
    diff: [
      { t: " ", s: "rule: TEL-07 auto_credit_limit" },
      { t: "-", s: "limit_usd: 25.00" },
      { t: "+", s: "limit_usd: 40.00" },
    ],
  },
];

export const SECTIONS = [
  { id: "identity", title: "Identity and purpose", mandatory: true },
  { id: "responsibilities", title: "Responsibilities", mandatory: true },
  { id: "instructions", title: "Instructions and boundaries", mandatory: true },
  { id: "reasoning", title: "Reasoning", mandatory: true },
  { id: "knowledge", title: "Knowledge and memory", mandatory: false },
  { id: "tools", title: "Tools and integrations", mandatory: true },
  { id: "workflow", title: "Taskmate team and workflow", mandatory: true },
  { id: "persona", title: "Persona and interface", mandatory: false },
  { id: "governance", title: "Governance and autonomy", mandatory: true },
  { id: "testing", title: "Testing and evaluation", mandatory: true },
  { id: "versions", title: "Versions and deployment", mandatory: true },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];

export const READINESS_THRESHOLD = 85; // illustrative
