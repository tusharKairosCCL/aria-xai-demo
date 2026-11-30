// Sample process-mining and learned-pattern data for the Motivation Engine view. Illustrative only.
export type Handler = string; // agent id, or "person"

export type Process = {
  id: string;
  name: string;
  workspace: "rcm" | "telecom";
  cases: number;
  window: string;
  happyPct: number;
  cycleDays: { happy: number; overall: number };
  steps: { label: string; by: Handler }[];
  /** Branches off the happy path. `to` is the step index it rejoins, or null if the case leaves the flow. */
  deviations: {
    from: number;
    to: number | null;
    label: string;
    pct: number;
    delta: string;
    pattern?: string;
  }[];
};

export const PROCESSES: Process[] = [
  {
    id: "claim-submission",
    name: "Claim submission",
    workspace: "rcm",
    cases: 14200,
    window: "last 90 days",
    happyPct: 71,
    cycleDays: { happy: 4.2, overall: 6.8 },
    steps: [
      { label: "Visit scheduled", by: "person" },
      { label: "Eligibility verified", by: "eva" },
      { label: "Codes assigned", by: "cody" },
      { label: "Prior auth checked", by: "ari" },
      { label: "Claim submitted", by: "clara" },
      { label: "Payment matched", by: "remy" },
    ],
    deviations: [
      { from: 1, to: 2, label: "Coverage re-verified", pct: 9, delta: "+2 days" },
      { from: 2, to: 3, label: "Coder query", pct: 11, delta: "+3 days" },
      { from: 3, to: 4, label: "Held for missing auth", pct: 6, delta: "+6 days" },
      { from: 4, to: 5, label: "Rejected, resubmitted", pct: 3, delta: "+5 days" },
    ],
  },
  {
    id: "denial-follow-up",
    name: "Denial follow-up",
    workspace: "rcm",
    cases: 3100,
    window: "last 90 days",
    happyPct: 58,
    cycleDays: { happy: 21, overall: 26 },
    steps: [
      { label: "Denial received", by: "clara" },
      { label: "Reason classified", by: "victor" },
      { label: "Evidence gathered", by: "victor" },
      { label: "Appeal drafted", by: "victor" },
      { label: "Expert review", by: "person" },
      { label: "Resolved", by: "person" },
    ],
    deviations: [
      {
        from: 1,
        to: 5,
        label: "Retro-auth requested instead",
        pct: 22,
        delta: "9 days faster",
        pattern: "PAT-0042",
      },
      { from: 1, to: null, label: "Written off", pct: 9, delta: "leaves the flow" },
      { from: 3, to: 4, label: "More evidence requested", pct: 11, delta: "+12 days" },
    ],
  },
  {
    id: "billing-dispute",
    name: "Billing dispute",
    workspace: "telecom",
    cases: 1300,
    window: "last 90 days",
    happyPct: 64,
    cycleDays: { happy: 0.6, overall: 1.9 },
    steps: [
      { label: "Dispute opened", by: "tm-billing" },
      { label: "Usage evidence pulled", by: "tm-billing" },
      { label: "Policy checked", by: "tm-billing" },
      { label: "Credit issued", by: "tm-billing" },
      { label: "Closed", by: "tm-billing" },
    ],
    deviations: [
      { from: 1, to: 2, label: "Customer callback", pct: 15, delta: "+2 days" },
      { from: 2, to: 3, label: "Above $250: to a person", pct: 21, delta: "+1 day" },
      {
        from: 2,
        to: null,
        label: "Loyalty credit offered",
        pct: 6,
        delta: "held back",
        pattern: "PAT-0051",
      },
    ],
  },
];

export type PatternStatus = "In force" | "In Approvals" | "Proposed" | "Held back";
export const PATTERN_STAGES = ["Discovered", "Proposed", "In Approvals", "In force"] as const;

export type Pattern = {
  id: string;
  name: string;
  workspace: "rcm" | "telecom";
  process: string;
  status: PatternStatus;
  plain: string;
  agents: string[];
  evidence: { seen: number; of: number; experts: number; stableWeeks: number; impact: string };
  /** What experts weigh, from inverse reinforcement learning. Weights sum to 100. */
  factors: { label: string; weight: number }[];
  rule?: string;
  approval?: string;
  heldBack?: string;
  diff: { t: " " | "+" | "-"; s: string }[];
  discovered: string;
};

export const PATTERNS: Pattern[] = [
  {
    id: "PAT-0042",
    name: "Retro-auth before appeal",
    workspace: "rcm",
    process: "denial-follow-up",
    status: "In Approvals",
    plain:
      "When a CO-197 denial arrives and the payer's retro-auth window is still open, experts request the auth instead of appealing.",
    agents: ["victor", "ari"],
    evidence: {
      seen: 212,
      of: 260,
      experts: 4,
      stableWeeks: 8,
      impact: "About 31% fewer appeals; cases settled 9 days sooner",
    },
    factors: [
      { label: "Retro-auth window still open", weight: 62 },
      { label: "Payer accepts retro-auth (Calloway, Medica)", weight: 24 },
      { label: "Claim value above $1,500", weight: 14 },
    ],
    rule: "DEN-04",
    approval: "AP-2038",
    discovered: "6 Nov",
    diff: [
      { t: "+", s: "id: DEN-04" },
      { t: "+", s: "when:" },
      { t: "+", s: "  denial.code: CO-197" },
      { t: "+", s: "require:" },
      { t: "+", s: "  check: retro_auth_window(payer, date_of_service)" },
      { t: "+", s: "then:" },
      { t: "+", s: "  if_open: request_retro_auth" },
      { t: "+", s: "  else: draft_appeal" },
    ],
  },
  {
    id: "PAT-0031",
    name: "Check NPI before submission",
    workspace: "rcm",
    process: "claim-submission",
    status: "In force",
    plain:
      "Before submitting, experts confirm the prior auth was issued to the provider who rendered the service.",
    agents: ["clara", "ari"],
    evidence: {
      seen: 1104,
      of: 1255,
      experts: 6,
      stableWeeks: 14,
      impact: "NPI-mismatch denials down from 2.1% to 0.4%",
    },
    factors: [
      { label: "Auth NPI differs from rendering NPI", weight: 71 },
      { label: "Group practice with several providers", weight: 19 },
      { label: "Payer enforces NPI match", weight: 10 },
    ],
    rule: "NPI-03",
    approval: "AP-1987",
    discovered: "12 Aug",
    diff: [
      { t: "+", s: "id: NPI-03" },
      { t: "+", s: "require:" },
      { t: "+", s: "  prior_auth.npi: claim.rendering_npi" },
      { t: "+", s: "on_fail:" },
      { t: "+", s: "  action: hold_claim" },
    ],
  },
  {
    id: "PAT-0047",
    name: "Re-verify after a plan change",
    workspace: "rcm",
    process: "claim-submission",
    status: "Proposed",
    plain:
      "If the patient changed plans in the last 30 days, experts re-verify coverage on the day of the visit, not at booking.",
    agents: ["eva"],
    evidence: {
      seen: 318,
      of: 371,
      experts: 3,
      stableWeeks: 5,
      impact: "Expected to cut eligibility denials by about a fifth",
    },
    factors: [
      { label: "Plan changed in the last 30 days", weight: 58 },
      { label: "Visit booked more than 14 days ahead", weight: 29 },
      { label: "Employer-sponsored plan", weight: 13 },
    ],
    discovered: "21 Nov",
    diff: [
      { t: " ", s: "id: ELG-02" },
      { t: "+", s: "reverify:" },
      { t: "+", s: "  when: plan_changed_within_days <= 30" },
      { t: "+", s: "  at: visit.date" },
    ],
  },
  {
    id: "PAT-0051",
    name: "Offer loyalty credit before escalating",
    workspace: "telecom",
    process: "billing-dispute",
    status: "Held back",
    plain:
      "In disputes from long-standing customers, experts offer a loyalty credit before escalating to a supervisor.",
    agents: ["tm-billing"],
    evidence: {
      seen: 79,
      of: 130,
      experts: 2,
      stableWeeks: 3,
      impact: "Would resolve more disputes at first contact",
    },
    factors: [
      { label: "Customer for more than 3 years", weight: 54 },
      { label: "Dispute under $80", weight: 31 },
      { label: "No dispute in the last 12 months", weight: 15 },
    ],
    heldBack: "Clashes with TEL-07: credits above $250 need a person. A domain expert must decide.",
    discovered: "18 Nov",
    diff: [
      { t: " ", s: "id: TEL-07" },
      { t: "+", s: "allow:" },
      { t: "+", s: "  loyalty_credit: tenure_years >= 3" },
    ],
  },
  {
    id: "PAT-0053",
    name: "Add device protection on upgrades",
    workspace: "telecom",
    process: "",
    status: "Held back",
    plain: "On device upgrades, experts add device protection when the old device had a claim.",
    agents: ["tm-sales"],
    evidence: {
      seen: 34,
      of: 52,
      experts: 2,
      stableWeeks: 2,
      impact: "Too early to estimate",
    },
    factors: [
      { label: "Previous device had a claim", weight: 66 },
      { label: "Premium handset", weight: 34 },
    ],
    heldBack: "Not enough evidence yet: 34 cases, at least 60 needed.",
    discovered: "26 Nov",
    diff: [{ t: "+", s: "offer: device_protection   # draft only" }],
  },
];
