// Swarm Orchestrator sample data: how work moves between agents, people and systems.
// All figures are illustrative and agree with the other screens (agent volumes, degraded
// payer portals, PA-12 in review, DEN-04 from PAT-0042).

export type SwarmWs = "rcm" | "telecom";
export type NodeKind = "agent" | "human" | "system";
export type SwarmNode = {
  id: string;
  kind: NodeKind;
  label: string;
  sub: string;
  x: number;
  y: number;
  /** Agent id in TEAMMATES, for agent nodes. */
  agent?: string;
  /** Not live yet: drawn dashed. */
  notLive?: string;
  degraded?: string;
  queue?: number;
  concurrency?: string;
  detail?: string;
};
export type SwarmEdge = {
  id: string;
  from: string;
  to: string;
  /** Cases in the last 7 days. */
  v: number;
  /** Median handoff time in seconds. */
  t: number;
  /** Target in seconds. */
  sla: number;
  esc: number;
  block: number;
  retries?: number;
  curve?: number;
  /** Where the label sits along the line, 0 to 1. */
  labelAt?: number;
  rules?: string[];
  payload: string[];
  label: string;
  notLive?: boolean;
  /** Latency follows the payer portal slowdown on the time slider. */
  portal?: boolean;
  examples?: { id: string; text: string; outcome: string }[];
};

export const NODES: Record<SwarmWs, SwarmNode[]> = {
  rcm: [
    { id: "ehr", kind: "system", label: "Scheduling", sub: "EHR", x: 50, y: 210, detail: "Booked visits arrive here first." },
    { id: "eva", kind: "agent", agent: "eva", label: "Eva", sub: "Eligibility", x: 185, y: 210, queue: 12, concurrency: "40 cases at once" },
    { id: "portal", kind: "system", label: "Payer portals", sub: "Degraded", x: 330, y: 62, degraded: "Calloway and Northfield portals answer slowly since 09:10. Eva and Ari retry automatically." },
    { id: "ari", kind: "agent", agent: "ari", label: "Ari", sub: "Prior auth", x: 330, y: 210, queue: 38, concurrency: "8 cases at once (canary)" },
    { id: "hc-auth", kind: "human", label: "Auth team", sub: "People", x: 330, y: 365, queue: 9, detail: "Prior-auth specialists take what Ari escalates." },
    { id: "cody", kind: "agent", agent: "cody", label: "Cody", sub: "Coding", x: 490, y: 210, queue: 21, concurrency: "24 cases at once" },
    { id: "hc-coder", kind: "human", label: "Coder queue", sub: "People", x: 490, y: 365, queue: 17, detail: "Certified coders review what Cody escalates." },
    { id: "clara", kind: "agent", agent: "clara", label: "Clara", sub: "Claims", x: 650, y: 210, queue: 14, concurrency: "30 cases at once" },
    { id: "clear", kind: "system", label: "Clearinghouse", sub: "Claims out", x: 650, y: 62, detail: "Claims are submitted here; denials and remittances come back." },
    { id: "victor", kind: "agent", agent: "victor", label: "Victor", sub: "Denials", x: 800, y: 330, queue: 6, concurrency: "6 cases at once (canary)" },
    { id: "remy", kind: "agent", agent: "remy", label: "Remy", sub: "Payments", x: 820, y: 120, notLive: "Staged, not live. People reconcile payments today." },
    { id: "ledger", kind: "system", label: "Ledger", sub: "Payments posted", x: 950, y: 120, detail: "Where reconciled payments are posted." },
  ],
  telecom: [
    { id: "crm", kind: "system", label: "CRM", sub: "Orders", x: 70, y: 170, detail: "Online and store orders arrive here." },
    { id: "tm-sales", kind: "agent", agent: "tm-sales", label: "B2C Sales", sub: "Teammate", x: 250, y: 170, queue: 25, concurrency: "60 conversations at once" },
    { id: "credit", kind: "system", label: "Credit check", sub: "Bureau", x: 250, y: 40, detail: "Credit decisions for new lines and devices." },
    { id: "hc-retail", kind: "human", label: "Retail supervisors", sub: "People", x: 250, y: 360, queue: 11, detail: "Approve offers above the discount cap and credit exceptions." },
    { id: "billing", kind: "system", label: "Billing system", sub: "Invoices", x: 690, y: 40, detail: "Customer disputes are raised against invoices here." },
    { id: "tm-billing", kind: "agent", agent: "tm-billing", label: "Billing Dispute", sub: "Teammate", x: 690, y: 170, queue: 19, concurrency: "10 disputes at once (canary)" },
    { id: "hc-billing", kind: "human", label: "Billing desk", sub: "People", x: 690, y: 360, queue: 8, detail: "Billing agents take disputes the teammate escalates." },
    { id: "oss", kind: "system", label: "Network OSS", sub: "Alarms", x: 910, y: 40, detail: "Network alarms and fault tickets." },
    { id: "tm-fault", kind: "agent", agent: "tm-fault", label: "Fault Triage", sub: "Teammate", x: 910, y: 170, notLive: "Approved, not live yet. NOC engineers triage faults today." },
    { id: "noc", kind: "human", label: "NOC engineers", sub: "People", x: 910, y: 360, detail: "Network operations centre." },
    { id: "close", kind: "system", label: "Resolved", sub: "Order placed or dispute closed", x: 475, y: 170, detail: "Orders and resolved disputes close here." },
  ],
};

const EX_AUTH = [
  { id: "CLM-48213", text: "MRI 70553, Calloway", outcome: "Auth received after 3 retries" },
  { id: "CLM-48190", text: "CT 74177, Northfield", outcome: "Escalated: portal timed out" },
  { id: "CLM-48166", text: "MRI 72148, Calloway", outcome: "Auth received" },
];

export const EDGES: Record<SwarmWs, SwarmEdge[]> = {
  rcm: [
    { id: "ehr-eva", from: "ehr", to: "eva", v: 9870, t: 1, sla: 5, esc: 0, block: 0, label: "Visits to verify", payload: ["Patient", "Payer and plan", "Visit date", "Ordered services"] },
    { id: "eva-portal", from: "eva", to: "portal", v: 9870, t: 9, sla: 6, esc: 0, block: 0, retries: 590, portal: true, curve: -30, label: "Eligibility checks", payload: ["Member ID", "Date of service"], rules: ["ELG-02"] },
    { id: "eva-ari", from: "eva", to: "ari", v: 212, t: 180, sla: 300, esc: 0, block: 0, label: "Needs prior auth", payload: ["Verified coverage", "Ordered CPT codes", "Rendering provider"], rules: ["ELG-02"] },
    { id: "eva-cody", from: "eva", to: "cody", v: 3348, t: 240, sla: 600, esc: 0, block: 0, curve: -120, labelAt: 0.75, label: "No auth needed", payload: ["Verified coverage", "Visit notes"], },
    { id: "ari-portal", from: "ari", to: "portal", v: 212, t: 2460, sla: 900, esc: 0, block: 0, retries: 61, portal: true, curve: 30, labelAt: 0.75, label: "Auth requests", payload: ["CPT codes", "Diagnosis", "Clinical notes"], rules: ["PA-12", "auth_validity"], examples: EX_AUTH },
    { id: "ari-hc", from: "ari", to: "hc-auth", v: 30, t: 1500, sla: 3600, esc: 30, block: 1, label: "Escalated to people", payload: ["Case summary", "Why Ari stopped", "Portal response"], rules: ["auth_validity"], examples: EX_AUTH.slice(1, 2) },
    { id: "ari-cody", from: "ari", to: "cody", v: 180, t: 300, sla: 900, esc: 0, block: 0, label: "Authorized", payload: ["Auth number", "Valid dates", "Approved codes"], rules: ["PA-12"] },
    { id: "hc-cody", from: "hc-auth", to: "cody", v: 32, t: 5400, sla: 14400, esc: 0, block: 0, label: "Authorized by people", payload: ["Auth number", "Valid dates"] },
    { id: "cody-hc", from: "cody", to: "hc-coder", v: 249, t: 2100, sla: 7200, esc: 249, block: 0, label: "Escalated to coders", payload: ["Proposed codes", "Confidence", "Notes excerpt"], rules: ["COD-05"] },
    { id: "cody-clara", from: "cody", to: "clara", v: 3311, t: 420, sla: 900, esc: 0, block: 0, label: "Coded encounters", payload: ["CPT and ICD-10 codes", "Modifiers", "Rendering NPI"], rules: ["COD-05", "NPI-03"] },
    { id: "hc-clara", from: "hc-coder", to: "clara", v: 240, t: 3600, sla: 14400, esc: 0, block: 0, label: "Coded by people", payload: ["Final codes"] },
    { id: "clara-clear", from: "clara", to: "clear", v: 4112, t: 600, sla: 1800, esc: 452, block: 2, label: "Claims submitted", payload: ["837 claim", "Attachments"], rules: ["PA-12", "TF-01", "NPI-03"], examples: [
      { id: "CLM-48201", text: "Office visit 99214", outcome: "Submitted" },
      { id: "CLM-48188", text: "MRI 70553 without auth on file", outcome: "Blocked by PA-12" },
      { id: "CLM-48172", text: "Lab panel, day 88 of 90", outcome: "Escalated: TF-01 deadline" },
    ] },
    { id: "clear-victor", from: "clear", to: "victor", v: 640, t: 86400, sla: 172800, esc: 0, block: 0, curve: 0, label: "Denials returned", payload: ["835 denial", "CARC and RARC codes"] },
    { id: "victor-clara", from: "victor", to: "clara", v: 410, t: 3000, sla: 7200, esc: 0, block: 0, curve: 30, label: "Corrected, resubmit", payload: ["Correction", "Appeal letter if needed"], rules: ["DEN-04"], examples: [
      { id: "CLM-48213", text: "CO-197, retro-auth attached", outcome: "Resubmitted" },
      { id: "CLM-47990", text: "CO-16, missing modifier", outcome: "Resubmitted" },
    ] },
    { id: "victor-hc", from: "victor", to: "hc-coder", v: 70, t: 4200, sla: 14400, esc: 70, block: 0, curve: -20, label: "Appeals to people", payload: ["Denial", "Draft appeal"], rules: ["DEN-04"] },
    { id: "clear-remy", from: "clear", to: "remy", v: 3180, t: 0, sla: 0, esc: 0, block: 0, notLive: true, curve: -20, label: "Remittances (not live)", payload: ["835 payment", "Adjustments"] },
    { id: "remy-ledger", from: "remy", to: "ledger", v: 3180, t: 0, sla: 0, esc: 0, block: 0, notLive: true, label: "Posted (not live)", payload: ["Posting", "Variance"] },
  ],
  telecom: [
    { id: "crm-sales", from: "crm", to: "tm-sales", v: 6340, t: 2, sla: 5, esc: 0, block: 0, label: "Orders and chats", payload: ["Customer", "Basket", "Channel"] },
    { id: "sales-credit", from: "tm-sales", to: "credit", v: 2100, t: 4, sla: 10, esc: 0, block: 0, label: "Credit checks", payload: ["Customer ID", "Requested limit"], rules: ["TEL-07"] },
    { id: "sales-hc", from: "tm-sales", to: "hc-retail", v: 570, t: 900, sla: 1800, esc: 570, block: 3, label: "Escalated to supervisors", payload: ["Offer", "Discount asked", "Why it stopped"], rules: ["TEL-15", "TEL-07"], examples: [
      { id: "ORD-77102", text: "Family plan, 22% discount asked", outcome: "Escalated: TEL-15 cap" },
      { id: "ORD-77088", text: "Device on credit, thin file", outcome: "Escalated: TEL-07" },
      { id: "ORD-77061", text: "Promo code reused", outcome: "Blocked" },
    ] },
    { id: "hc-sales", from: "hc-retail", to: "tm-sales", v: 410, t: 600, sla: 1800, esc: 0, block: 0, curve: 40, label: "Approved, back to agent", payload: ["Approved offer"] },
    { id: "sales-close", from: "tm-sales", to: "close", v: 5360, t: 60, sla: 120, esc: 0, block: 0, label: "Orders placed", payload: ["Order", "Plan", "Device"], rules: ["TEL-11"] },
    { id: "bill-tm", from: "billing", to: "tm-billing", v: 388, t: 30, sla: 60, esc: 0, block: 0, label: "Disputes raised", payload: ["Invoice", "Disputed lines"] },
    { id: "sales-bill", from: "tm-sales", to: "tm-billing", v: 44, t: 120, sla: 600, esc: 0, block: 0, curve: 110, labelAt: 0.7, label: "Billing question in a sale", payload: ["Conversation", "Invoice"] },
    { id: "billtm-hc", from: "tm-billing", to: "hc-billing", v: 66, t: 2400, sla: 3600, esc: 66, block: 0, label: "Escalated disputes", payload: ["Dispute", "Proposed credit", "Confidence"], rules: ["dispute_confidence"] },
    { id: "billtm-close", from: "tm-billing", to: "close", v: 322, t: 900, sla: 1800, esc: 0, block: 0, label: "Resolved", payload: ["Credit or explanation"] },
    { id: "oss-fault", from: "oss", to: "tm-fault", v: 1450, t: 0, sla: 0, esc: 0, block: 0, notLive: true, label: "Alarms (not live)", payload: ["Alarm", "Site", "Severity"] },
    { id: "fault-noc", from: "tm-fault", to: "noc", v: 1450, t: 0, sla: 0, esc: 0, block: 0, notLive: true, label: "Triaged faults (not live)", payload: ["Probable cause", "Priority"] },
  ],
};

export type TraceStep = { at: string; node: string; edge?: string; what: string; rule?: string; tone?: "ok" | "esc" | "block" };
export type Trace = { id: string; ws: SwarmWs; title: string; total: string; steps: TraceStep[] };

export const TRACES: Trace[] = [
  {
    id: "CLM-48213",
    ws: "rcm",
    title: "MRI brain 70553 · Calloway · denied, then paid",
    total: "9 days 4 h",
    steps: [
      { at: "Nov 18 08:02", node: "ehr", what: "Visit booked for Nov 21" },
      { at: "Nov 18 08:02", node: "eva", edge: "ehr-eva", what: "Eva picks up the visit" },
      { at: "Nov 18 08:03", node: "portal", edge: "eva-portal", what: "Coverage active on date of service", rule: "ELG-02", tone: "ok" },
      { at: "Nov 18 08:06", node: "ari", edge: "eva-ari", what: "70553 needs prior auth for Calloway", rule: "ELG-02" },
      { at: "Nov 18 08:49", node: "portal", edge: "ari-portal", what: "Auth requested; portal slow, 3 retries", rule: "PA-12", tone: "esc" },
      { at: "Nov 18 09:31", node: "cody", edge: "ari-cody", what: "Auth received, valid Nov 18 to Dec 18", rule: "auth_validity", tone: "ok" },
      { at: "Nov 21 16:40", node: "clara", edge: "cody-clara", what: "Coded 70553 with G43.909", rule: "COD-05", tone: "ok" },
      { at: "Nov 21 16:52", node: "clear", edge: "clara-clear", what: "Claim submitted", rule: "PA-12", tone: "ok" },
      { at: "Nov 25 10:15", node: "victor", edge: "clear-victor", what: "Denied CO-197: auth number not on claim", tone: "esc" },
      { at: "Nov 25 11:05", node: "clara", edge: "victor-clara", what: "Victor attaches the auth number", rule: "DEN-04", tone: "ok" },
      { at: "Nov 25 11:14", node: "clear", edge: "clara-clear", what: "Corrected claim resubmitted", tone: "ok" },
      { at: "Nov 27 12:20", node: "clear", what: "Paid. Reconciled by people (Remy not live)", tone: "ok" },
    ],
  },
  {
    id: "CLM-48201",
    ws: "rcm",
    title: "Office visit 99214 · straight through",
    total: "1 day 2 h",
    steps: [
      { at: "Nov 24 07:40", node: "ehr", what: "Visit booked for Nov 24" },
      { at: "Nov 24 07:40", node: "eva", edge: "ehr-eva", what: "Eva picks up the visit" },
      { at: "Nov 24 07:41", node: "portal", edge: "eva-portal", what: "Coverage active", rule: "ELG-02", tone: "ok" },
      { at: "Nov 24 17:05", node: "cody", edge: "eva-cody", what: "No auth needed; visit notes to Cody" },
      { at: "Nov 24 17:11", node: "clara", edge: "cody-clara", what: "Coded 99214 with E11.9", rule: "COD-05", tone: "ok" },
      { at: "Nov 25 09:30", node: "clear", edge: "clara-clear", what: "Claim submitted", rule: "TF-01", tone: "ok" },
    ],
  },
  {
    id: "ORD-77102",
    ws: "telecom",
    title: "Family plan with a 22% discount request",
    total: "38 min",
    steps: [
      { at: "Nov 30 10:02", node: "crm", what: "Chat started on the web shop" },
      { at: "Nov 30 10:02", node: "tm-sales", edge: "crm-sales", what: "B2C Sales takes the chat" },
      { at: "Nov 30 10:06", node: "credit", edge: "sales-credit", what: "Credit approved for 4 lines", rule: "TEL-07", tone: "ok" },
      { at: "Nov 30 10:11", node: "hc-retail", edge: "sales-hc", what: "22% asked; cap is 15%", rule: "TEL-15", tone: "esc" },
      { at: "Nov 30 10:31", node: "tm-sales", edge: "hc-sales", what: "Supervisor approves 18%", tone: "ok" },
      { at: "Nov 30 10:40", node: "close", edge: "sales-close", what: "Order placed", rule: "TEL-11", tone: "ok" },
    ],
  },
];

/** Relative load per hour over the last 24 hours (index 23 is the current hour). */
export const LOAD = [0.2, 0.15, 0.12, 0.1, 0.12, 0.25, 0.5, 0.8, 1.1, 1.3, 1.35, 1.4, 1.3, 1.2, 1.25, 1.2, 1.1, 1.0, 0.8, 0.6, 0.5, 0.4, 0.35, 0.3];
/** Payer portal delay multiplier per hour: builds from 09:00, peaks at 11:00, eases from 14:00 but is still above normal now. */
export const PORTAL = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1.8, 3.5, 5.2, 4.1, 2.6, 1.9, 1.7, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6, 1.6];
/** Hour of day for index 23. */
export const NOW_HOUR = 21;
