// Sample knowledge sources, graph entities, changes and memory policy for the Knowledge Fabric view.
// Illustrative only: not real payer, coding or carrier data.
type Ws = "rcm" | "telecom";

export type SourceHealth = "Healthy" | "Stale" | "Degraded" | "Sandbox";
export type Source = {
  name: string;
  workspace: Ws;
  kind: "Document feed" | "Data feed" | "MCP connector";
  health: SourceHealth;
  note?: string;
  lastSync: string;
  /** How much of the freshness target has been used, 0–100. Over 100 is stale. */
  freshUsed: number;
  target: string;
  records: string;
  agents: string[];
};

export const SOURCES: Source[] = [
  {
    name: "Calloway payer bulletins",
    workspace: "rcm",
    kind: "Document feed",
    health: "Healthy",
    lastSync: "2 h ago",
    freshUsed: 8,
    target: "within 24 h",
    records: "1,240 documents",
    agents: ["ari", "clara"],
  },
  {
    name: "CPT / ICD-10 code sets",
    workspace: "rcm",
    kind: "Data feed",
    health: "Healthy",
    lastSync: "2026 Q4 release",
    freshUsed: 22,
    target: "each quarterly release",
    records: "12,900 codes in use",
    agents: ["cody"],
  },
  {
    name: "EHR (FHIR, read only)",
    workspace: "rcm",
    kind: "MCP connector",
    health: "Healthy",
    lastSync: "3 min ago",
    freshUsed: 20,
    target: "within 15 min",
    records: "Encounters, orders, notes",
    agents: ["eva", "cody"],
  },
  {
    name: "Payer portals",
    workspace: "rcm",
    kind: "MCP connector",
    health: "Degraded",
    note: "2 of 9 portals timing out; Eva falls back to X12 270/271",
    lastSync: "3 h 10 min ago",
    freshUsed: 100,
    target: "within 1 h",
    records: "9 payer portals",
    agents: ["eva", "ari"],
  },
  {
    name: "Clearinghouse remits (835)",
    workspace: "rcm",
    kind: "Data feed",
    health: "Sandbox",
    note: "Test feed until Remy goes live",
    lastSync: "18 h ago",
    freshUsed: 75,
    target: "daily",
    records: "Remittances, adjustments",
    agents: ["remy", "clara"],
  },
  {
    name: "Velora tariff catalog",
    workspace: "telecom",
    kind: "Document feed",
    health: "Healthy",
    lastSync: "5 h ago",
    freshUsed: 21,
    target: "within 24 h",
    records: "96 plans, 214 bundles",
    agents: ["tm-sales"],
  },
  {
    name: "Velora billing records",
    workspace: "telecom",
    kind: "MCP connector",
    health: "Healthy",
    lastSync: "6 min ago",
    freshUsed: 40,
    target: "within 15 min",
    records: "Invoices and adjustments",
    agents: ["tm-billing"],
  },
];

export const ENTITY_TYPES: { workspace: Ws; type: string; n: number }[] = [
  { workspace: "rcm", type: "Codes in use", n: 12900 },
  { workspace: "rcm", type: "Payer policies", n: 1236 },
  { workspace: "rcm", type: "Health plans", n: 1180 },
  { workspace: "rcm", type: "Providers", n: 612 },
  { workspace: "rcm", type: "Payers", n: 42 },
  { workspace: "telecom", type: "Tariff rules", n: 2060 },
  { workspace: "telecom", type: "Bundles", n: 214 },
  { workspace: "telecom", type: "Plans", n: 96 },
  { workspace: "telecom", type: "Promotions", n: 58 },
];

export type Provenance = {
  source: string;
  where: string;
  ingested: string;
  validFrom: string;
  confidence: number;
  rules: string[];
  agents: string[];
  pending?: string;
};
export type Entity = {
  id: string;
  type: string;
  name: string;
  workspace: Ws;
  relations: { rel: string; to: string; prov: Provenance }[];
};

export const ENTITIES: Entity[] = [
  {
    id: "payer-calloway",
    type: "Payer",
    name: "Calloway",
    workspace: "rcm",
    relations: [
      {
        rel: "requires prior auth for",
        to: "CPT 72148",
        prov: {
          source: "Calloway provider manual",
          where: "Section 4.2, prior authorization list",
          ingested: "12 Jul 2026",
          validFrom: "1 Jul 2026",
          confidence: 1,
          rules: ["PA-12"],
          agents: ["ari", "clara"],
        },
      },
      {
        rel: "will require auth for",
        to: "CPT 72158",
        prov: {
          source: "Calloway bulletin 2026-31",
          where: "MRI update, page 2",
          ingested: "Today 09:12",
          validFrom: "15 Dec 2026",
          confidence: 0.98,
          rules: ["PA-12"],
          agents: ["ari"],
          pending: "AP-2041",
        },
      },
      {
        rel: "filing window",
        to: "90 days",
        prov: {
          source: "Calloway payer contract",
          where: "Schedule B, timely filing",
          ingested: "3 Mar 2026",
          validFrom: "1 Jan 2026",
          confidence: 1,
          rules: ["TF-01"],
          agents: ["clara"],
        },
      },
      {
        rel: "accepts retro-auth within",
        to: "30 days",
        prov: {
          source: "Calloway provider manual",
          where: "Section 4.6, retroactive authorization",
          ingested: "12 Jul 2026",
          validFrom: "1 Jul 2026",
          confidence: 0.95,
          rules: ["DEN-04"],
          agents: ["victor"],
        },
      },
      {
        rel: "auth must match",
        to: "Rendering NPI",
        prov: {
          source: "Calloway provider manual",
          where: "Section 4.3, provider on the authorization",
          ingested: "12 Jul 2026",
          validFrom: "1 Jul 2026",
          confidence: 1,
          rules: ["NPI-03"],
          agents: ["ari", "clara"],
        },
      },
      {
        rel: "offers",
        to: "214 health plans",
        prov: {
          source: "Payer portals",
          where: "Calloway plan directory",
          ingested: "3 h ago",
          validFrom: "1 Nov 2026",
          confidence: 0.97,
          rules: ["ELG-02"],
          agents: ["eva"],
        },
      },
    ],
  },
  {
    id: "cpt-72148",
    type: "Procedure code",
    name: "CPT 72148 · MRI lumbar spine",
    workspace: "rcm",
    relations: [
      {
        rel: "needs prior auth at",
        to: "Calloway, Medica",
        prov: {
          source: "Payer provider manuals",
          where: "Calloway 4.2; Medica 3.1",
          ingested: "12 Jul 2026",
          validFrom: "1 Jul 2026",
          confidence: 1,
          rules: ["PA-12"],
          agents: ["ari"],
        },
      },
      {
        rel: "supported by",
        to: "M54.5, M51.26",
        prov: {
          source: "CPT / ICD-10 code sets",
          where: "NCCI edits and payer LCD L35936",
          ingested: "6 Oct 2026",
          validFrom: "1 Oct 2026",
          confidence: 1,
          rules: ["COD-05"],
          agents: ["cody"],
        },
      },
      {
        rel: "billed with modifier",
        to: "26 or TC",
        prov: {
          source: "CPT / ICD-10 code sets",
          where: "Professional and technical components",
          ingested: "6 Oct 2026",
          validFrom: "1 Oct 2026",
          confidence: 1,
          rules: ["COD-05"],
          agents: ["cody", "clara"],
        },
      },
      {
        rel: "most common denial",
        to: "CO-197",
        prov: {
          source: "Clearinghouse remits (835)",
          where: "Denials, last 90 days (sandbox feed)",
          ingested: "18 h ago",
          validFrom: "rolling",
          confidence: 0.91,
          rules: ["DEN-04"],
          agents: ["victor"],
        },
      },
    ],
  },
  {
    id: "plan-unlimited-plus",
    type: "Plan",
    name: "Unlimited Plus",
    workspace: "telecom",
    relations: [
      {
        rel: "priced at",
        to: "$65 a month",
        prov: {
          source: "Velora tariff catalog",
          where: "Consumer plans, November 2026",
          ingested: "5 h ago",
          validFrom: "27 Nov 2026",
          confidence: 1,
          rules: ["TEL-11"],
          agents: ["tm-sales"],
        },
      },
      {
        rel: "eligible if",
        to: "Credit check passed",
        prov: {
          source: "Velora tariff catalog",
          where: "Eligibility rules, plan code UP-65",
          ingested: "5 h ago",
          validFrom: "27 Nov 2026",
          confidence: 1,
          rules: ["TEL-11"],
          agents: ["tm-sales"],
        },
      },
      {
        rel: "maximum discount",
        to: "20%",
        prov: {
          source: "Velora pricing policy",
          where: "Section 3, discounts",
          ingested: "2 Sep 2026",
          validFrom: "1 Sep 2026",
          confidence: 1,
          rules: ["TEL-15"],
          agents: ["tm-sales"],
        },
      },
      {
        rel: "credits above",
        to: "$250 need a person",
        prov: {
          source: "Velora retention policy v6",
          where: "Credits and goodwill",
          ingested: "14 Aug 2026",
          validFrom: "1 Aug 2026",
          confidence: 1,
          rules: ["TEL-07"],
          agents: ["tm-billing"],
        },
      },
      {
        rel: "can add",
        to: "Device protection",
        prov: {
          source: "Velora tariff catalog",
          where: "Add-ons, plan code UP-65",
          ingested: "5 h ago",
          validFrom: "27 Nov 2026",
          confidence: 1,
          rules: [],
          agents: ["tm-sales"],
        },
      },
    ],
  },
  {
    id: "payer-medica",
    type: "Payer",
    name: "Medica",
    workspace: "rcm",
    relations: [
      { rel: "requires prior auth for", to: "CPT 72148", prov: { source: "Medica provider manual", where: "Section 3.1", ingested: "2 Aug 2026", validFrom: "1 Aug 2026", confidence: 1, rules: ["PA-12"], agents: ["ari", "clara"] } },
      { rel: "auth must match", to: "Rendering NPI", prov: { source: "Medica provider manual", where: "Section 3.4", ingested: "2 Aug 2026", validFrom: "1 Aug 2026", confidence: 1, rules: ["NPI-03"], agents: ["ari", "clara"] } },
      { rel: "filing window", to: "120 days", prov: { source: "Medica payer contract", where: "Schedule B", ingested: "14 Jan 2026", validFrom: "1 Jan 2026", confidence: 1, rules: ["TF-01"], agents: ["clara"] } },
      { rel: "accepts retro-auth within", to: "14 days", prov: { source: "Medica provider manual", where: "Section 3.6", ingested: "2 Aug 2026", validFrom: "1 Aug 2026", confidence: 0.9, rules: [], agents: ["victor"] } },
      { rel: "offers", to: "168 health plans", prov: { source: "Payer portals", where: "Plan directory", ingested: "3 h ago", validFrom: "1 Nov 2026", confidence: 0.97, rules: ["ELG-02"], agents: ["eva"] } },
    ],
  },
  {
    id: "payer-northfield",
    type: "Payer",
    name: "Northfield",
    workspace: "rcm",
    relations: [
      { rel: "requires prior auth for", to: "CPT 74177", prov: { source: "Northfield provider manual", where: "Imaging policy 7", ingested: "20 Sep 2026", validFrom: "1 Oct 2026", confidence: 1, rules: ["PA-12"], agents: ["ari", "clara"] } },
      { rel: "does not accept", to: "Retro-auth", prov: { source: "Northfield provider manual", where: "Imaging policy 9", ingested: "20 Sep 2026", validFrom: "1 Oct 2026", confidence: 1, rules: ["DEN-04"], agents: ["victor"] } },
      { rel: "filing window", to: "180 days", prov: { source: "Northfield payer contract", where: "Section 6", ingested: "5 Feb 2026", validFrom: "1 Jan 2026", confidence: 1, rules: ["TF-01"], agents: ["clara"] } },
      { rel: "offers", to: "96 health plans", prov: { source: "Payer portals", where: "Plan directory", ingested: "3 h ago", validFrom: "1 Nov 2026", confidence: 0.97, rules: ["ELG-02"], agents: ["eva"] } },
      { rel: "most common denial", to: "CO-50", prov: { source: "Clearinghouse remits (835)", where: "Last 90 days", ingested: "18 h ago", validFrom: "rolling", confidence: 0.88, rules: [], agents: ["victor"] } },
    ],
  },
  {
    id: "payer-brightline",
    type: "Payer",
    name: "Brightline",
    workspace: "rcm",
    relations: [
      { rel: "requires prior auth for", to: "CPT 29881", prov: { source: "Brightline provider manual", where: "Surgery list", ingested: "11 Oct 2026", validFrom: "1 Oct 2026", confidence: 1, rules: ["PA-12"], agents: ["ari", "clara"] } },
      { rel: "filing window", to: "365 days", prov: { source: "Brightline payer contract", where: "Section 4", ingested: "9 Mar 2026", validFrom: "1 Jan 2026", confidence: 1, rules: ["TF-01"], agents: ["clara"] } },
      { rel: "accepts retro-auth within", to: "60 days", prov: { source: "Brightline provider manual", where: "Section 2.8", ingested: "11 Oct 2026", validFrom: "1 Oct 2026", confidence: 0.93, rules: [], agents: ["victor"] } },
      { rel: "offers", to: "52 health plans", prov: { source: "Payer portals", where: "Plan directory", ingested: "3 h ago", validFrom: "1 Nov 2026", confidence: 0.97, rules: ["ELG-02"], agents: ["eva"] } },
    ],
  },
  {
    id: "cpt-70553",
    type: "Procedure code",
    name: "CPT 70553 · MRI brain",
    workspace: "rcm",
    relations: [
      { rel: "needs prior auth at", to: "Calloway, Medica", prov: { source: "Payer provider manuals", where: "Calloway 4.2; Medica 3.1", ingested: "12 Jul 2026", validFrom: "1 Jul 2026", confidence: 1, rules: ["PA-12"], agents: ["ari"] } },
      { rel: "supported by", to: "G43.909, R51.9", prov: { source: "CPT / ICD-10 code sets", where: "Coding guidelines", ingested: "6 Oct 2026", validFrom: "1 Oct 2026", confidence: 1, rules: ["COD-05"], agents: ["cody"] } },
      { rel: "billed with modifier", to: "26 or TC", prov: { source: "CPT / ICD-10 code sets", where: "Modifier rules", ingested: "6 Oct 2026", validFrom: "1 Oct 2026", confidence: 1, rules: [], agents: ["cody", "clara"] } },
      { rel: "most common denial", to: "CO-197", prov: { source: "Clearinghouse remits (835)", where: "Last 90 days", ingested: "18 h ago", validFrom: "rolling", confidence: 0.91, rules: ["DEN-04"], agents: ["victor"] } },
    ],
  },
  {
    id: "cpt-72158",
    type: "Procedure code",
    name: "CPT 72158 · MRI lumbar spine with and without contrast",
    workspace: "rcm",
    relations: [
      { rel: "will need prior auth at", to: "Calloway", prov: { source: "Calloway bulletin 2026-31", where: "Page 2, imaging additions", ingested: "Today 09:12", validFrom: "15 Dec 2026", confidence: 0.98, rules: ["PA-12"], agents: ["ari"], pending: "AP-2041" } },
      { rel: "supported by", to: "M54.5, M51.26", prov: { source: "CPT / ICD-10 code sets", where: "Coding guidelines", ingested: "6 Oct 2026", validFrom: "1 Oct 2026", confidence: 1, rules: ["COD-05"], agents: ["cody"] } },
      { rel: "billed with modifier", to: "26 or TC", prov: { source: "CPT / ICD-10 code sets", where: "Modifier rules", ingested: "6 Oct 2026", validFrom: "1 Oct 2026", confidence: 1, rules: [], agents: ["cody", "clara"] } },
    ],
  },
  {
    id: "cpt-74177",
    type: "Procedure code",
    name: "CPT 74177 · CT abdomen and pelvis",
    workspace: "rcm",
    relations: [
      { rel: "needs prior auth at", to: "Northfield", prov: { source: "Northfield provider manual", where: "Imaging policy 7", ingested: "20 Sep 2026", validFrom: "1 Oct 2026", confidence: 1, rules: ["PA-12"], agents: ["ari"] } },
      { rel: "supported by", to: "R10.9, K57.92", prov: { source: "CPT / ICD-10 code sets", where: "Coding guidelines", ingested: "6 Oct 2026", validFrom: "1 Oct 2026", confidence: 1, rules: ["COD-05"], agents: ["cody"] } },
      { rel: "most common denial", to: "CO-50", prov: { source: "Clearinghouse remits (835)", where: "Last 90 days", ingested: "18 h ago", validFrom: "rolling", confidence: 0.86, rules: [], agents: ["victor"] } },
    ],
  },
  {
    id: "cpt-99214",
    type: "Procedure code",
    name: "CPT 99214 · Office visit, moderate",
    workspace: "rcm",
    relations: [
      { rel: "prior auth", to: "Not required", prov: { source: "Payer provider manuals", where: "All contracted payers", ingested: "12 Jul 2026", validFrom: "1 Jul 2026", confidence: 1, rules: ["PA-12"], agents: ["ari"] } },
      { rel: "supported by", to: "E11.9, I10, J45.909", prov: { source: "CPT / ICD-10 code sets", where: "Coding guidelines", ingested: "6 Oct 2026", validFrom: "1 Oct 2026", confidence: 1, rules: ["COD-05"], agents: ["cody"] } },
      { rel: "most common denial", to: "CO-16", prov: { source: "Clearinghouse remits (835)", where: "Last 90 days", ingested: "18 h ago", validFrom: "rolling", confidence: 0.9, rules: [], agents: ["victor"] } },
    ],
  },
];

export const SOURCE_CHANGES: {
  when: string;
  workspace: Ws;
  source: string;
  what: string;
  effect: string;
  link?: { label: string; approval?: string; to?: string };
  tone: "rule" | "fact" | "info" | "warn";
}[] = [
  {
    when: "Today 09:12",
    workspace: "rcm",
    source: "Calloway bulletin 2026-31",
    what: "Adds MRI codes 70553 and 72158 to the prior-auth list from 15 Dec",
    effect: "Change to rule PA-12 proposed",
    link: { label: "AP-2041", approval: "AP-2041" },
    tone: "rule",
  },
  {
    when: "Today 08:40",
    workspace: "rcm",
    source: "Payer portals",
    what: "2 of 9 portals timing out",
    effect: "Eva switched to X12 270/271 checks for those payers",
    tone: "warn",
  },
  {
    when: "Yesterday",
    workspace: "rcm",
    source: "CPT / ICD-10 code sets",
    what: "2026 Q4 release: 14 new codes, 3 deleted",
    effect: "Learned fact LF-0112 for Cody, in review",
    link: { label: "AP-2044", approval: "AP-2044" },
    tone: "fact",
  },
  {
    when: "27 Nov",
    workspace: "telecom",
    source: "Velora tariff catalog",
    what: "New plan Unlimited Plus, $65 a month",
    effect: "Added to TEL-11 eligible plans; no rule change needed",
    tone: "info",
  },
  {
    when: "26 Nov",
    workspace: "rcm",
    source: "Payer portals",
    what: "Medica publishes a 14-day retro-auth window",
    effect: "Evidence added to learned pattern PAT-0042",
    link: { label: "Motivation Engine", to: "motivation-engine" },
    tone: "info",
  },
];

export const MEMORY = [
  {
    name: "Case memory",
    holds: "Everything about one claim, dispute or order while it is open",
    retention: "Life of the case, then archived to the Audit Ledger",
    masking: "Identifiers visible to the agent on the case only",
    readers: "The agents and people working the case",
  },
  {
    name: "Customer memory",
    holds: "Preferences and history for a patient or subscriber",
    retention: "90 days after last contact",
    masking: "Names, IDs and contact details masked at rest",
    readers: "Agents in the same workspace",
  },
  {
    name: "Learned facts",
    holds: "Facts the Fabric infers from sources and expert work",
    retention: "Until a source supersedes them",
    masking: "No personal data, ever",
    readers: "All agents in the workspace, after approval",
  },
];

export const NEVER_STORED = [
  "Personal identifiers in learned facts",
  "Anything shared between client organizations",
  "Payment card or bank numbers",
  "Free-text clinical notes outside the open case",
];

export const LEARNED_FACTS: {
  id: string;
  workspace: Ws;
  fact: string;
  evidence: string;
  agents: string[];
  approval?: string;
  status: "In Approvals" | "Gathering evidence";
}[] = [
  {
    id: "LF-0112",
    workspace: "rcm",
    fact: "CPT 0937T is supported by the M54 diagnosis group",
    evidence: "CPT 2026 Q4 release, confirmed by coders in 42 cases",
    agents: ["cody"],
    approval: "AP-2044",
    status: "In Approvals",
  },
  {
    id: "LF-0115",
    workspace: "rcm",
    fact: "Medica's retro-auth window is 14 days",
    evidence: "Medica provider FAQ, seen in 9 cases so far",
    agents: ["victor", "ari"],
    status: "Gathering evidence",
  },
];
