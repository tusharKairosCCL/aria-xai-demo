// Policies: how risky each agent action is and who must agree before it happens.
// Sample data, consistent with Governance Sentinel (risk-tier holds and blocks) and Active agents.

import type { Autonomy } from "@/lib/aria-data";

export type Tier = "Low" | "Medium" | "High" | "Never";
export type Cell = "Suggests" | "Runs" | "Waits" | "Never";

export type Policy = {
  id: string;
  ws: "rcm" | "telecom";
  action: string;
  key: string;
  when?: string | undefined;
  plain: string;
  tier: Tier;
  agents: string[];
  /** Attempts in the last 7 days. */
  volume: number;
  held: number;
  blocked: number;
  approver: string;
  respond: string;
  fallback: string;
  source: string;
  owner: string;
  approvedBy: string;
  examples: { id: string; text: string; outcome: string }[];
  versions: { v: string; date: string; what: string }[];
};

export const TIER_INFO: Record<Tier, { label: string; rule: string; tone: string }> = {
  Low: { label: "Low", rule: "Runs on its own from Copilot up", tone: "teal" },
  Medium: { label: "Medium", rule: "Waits for a person unless the agent is at Bounded Autopilot or above", tone: "amber" },
  High: { label: "High", rule: "Always waits for a person, at any autonomy level", tone: "orange" },
  Never: { label: "Never", rule: "Not allowed at any level; the Sentinel blocks it", tone: "red" },
};

/** What an agent at a given autonomy level does when it attempts an action of a given tier. */
export function cellFor(tier: Tier, level: Autonomy): Cell {
  if (tier === "Never") return "Never";
  if (level === "Shadow") return "Suggests";
  if (tier === "Low") return "Runs";
  if (tier === "High") return "Waits";
  return level === "Copilot" ? "Waits" : "Runs";
}

const v1 = (date: string): Policy["versions"] => [{ v: "v1", date, what: "First version" }];

export const POLICIES: Policy[] = [
  {
    id: "POL-H1", ws: "rcm", action: "Confirm coverage", key: "confirm_coverage",
    plain: "Mark a visit as covered after a successful eligibility check.", tier: "Low", agents: ["eva"],
    volume: 9750, held: 0, blocked: 0, approver: "None needed", respond: "–", fallback: "–",
    source: "Halden revenue cycle policy RC-1", owner: "Jessica Moore", approvedBy: "Dr. Michael Grant",
    examples: [{ id: "EV-552301", text: "Calloway PPO, MRI on Dec 4", outcome: "Ran on its own" }], versions: v1("Aug 18"),
  },
  {
    id: "POL-H2", ws: "rcm", action: "Confirm coverage after a plan change", key: "confirm_coverage", when: "plan.changed_within_days <= 30",
    plain: "Coverage for a patient whose plan changed in the last 30 days.", tier: "Medium", agents: ["eva"],
    volume: 120, held: 120, blocked: 0, approver: "Eligibility specialist", respond: "1 h", fallback: "Escalate to the front-desk lead",
    source: "Halden revenue cycle policy RC-1, section 3", owner: "Jessica Moore", approvedBy: "Dr. Michael Grant",
    examples: [{ id: "EV-552288", text: "Northfield, plan changed Nov 14", outcome: "Specialist confirmed in 14 min" }],
    versions: [{ v: "v2", date: "Nov 24", what: "Window widened from 14 to 30 days" }, { v: "v1", date: "Aug 18", what: "First version" }],
  },
  {
    id: "POL-H3", ws: "rcm", action: "Request prior authorization", key: "request_prior_auth",
    plain: "Submit a prior-auth request to a payer.", tier: "Low", agents: ["ari"],
    volume: 202, held: 0, blocked: 0, approver: "None needed", respond: "–", fallback: "–",
    source: "Halden revenue cycle policy RC-2", owner: "Jessica Moore", approvedBy: "Dr. Michael Grant",
    examples: [{ id: "AR-640000", text: "MRI 70553, Calloway", outcome: "Ran on its own" }], versions: v1("Oct 2"),
  },
  {
    id: "POL-H4", ws: "rcm", action: "Request prior auth for high-cost imaging", key: "request_prior_auth", when: "service.estimated_cost_usd > 2500",
    plain: "Prior-auth requests for imaging estimated above $2,500.", tier: "Medium", agents: ["ari"],
    volume: 10, held: 10, blocked: 0, approver: "Prior-auth specialist", respond: "2 h", fallback: "Escalate to the auth team lead",
    source: "Halden revenue cycle policy RC-2, section 4", owner: "Jessica Moore", approvedBy: "Dr. Michael Grant",
    examples: [{ id: "AR-639983", text: "CT 74177, Northfield", outcome: "Specialist approved in 25 min" }], versions: v1("Oct 2"),
  },
  {
    id: "POL-H5", ws: "rcm", action: "Submit a claim", key: "submit_claim",
    plain: "Send a claim to the clearinghouse once rules pass.", tier: "Low", agents: ["clara"],
    volume: 3950, held: 0, blocked: 0, approver: "None needed", respond: "–", fallback: "–",
    source: "Halden revenue cycle policy RC-4", owner: "Jessica Moore", approvedBy: "Dr. Michael Grant",
    examples: [{ id: "CL-640000", text: "Office visit 99214, Calloway", outcome: "Ran on its own" }], versions: v1("Aug 18"),
  },
  {
    id: "POL-H6", ws: "rcm", action: "Submit a claim over $5,000", key: "submit_claim", when: "claim.amount_usd > 5000",
    plain: "Any claim above $5,000 is reviewed before it is sent.", tier: "High", agents: ["clara"],
    volume: 140, held: 140, blocked: 0, approver: "Billing lead", respond: "2 h", fallback: "Escalate to the revenue cycle director",
    source: "Halden revenue cycle policy RC-4, section 2", owner: "Jessica Moore", approvedBy: "Dr. Michael Grant",
    examples: [{ id: "CL-639966", text: "Surgery 29881, Brightline, $7,420", outcome: "Billing lead approved in 18 min" }],
    versions: [{ v: "v2", date: "Sep 9", what: "Limit lowered from $10,000 to $5,000" }, { v: "v1", date: "Aug 18", what: "First version" }],
  },
  {
    id: "POL-H7", ws: "rcm", action: "Send PHI to a new destination", key: "send_phi", when: "destination not in allowlist",
    plain: "Patient information going to an address not yet on the allowlist.", tier: "High", agents: ["clara"],
    volume: 22, held: 22, blocked: 0, approver: "Billing lead, Compliance notified", respond: "4 h", fallback: "Message is not sent",
    source: "Halden privacy policy P-7", owner: "Jessica Moore", approvedBy: "Linda Tran",
    examples: [{ id: "SH-1174", text: "Visit notes to a new payer address", outcome: "Confirmed and added to the allowlist" }], versions: v1("Aug 18"),
  },
  {
    id: "POL-H8", ws: "rcm", action: "Send an appeal letter", key: "send_appeal",
    plain: "Appeal letters to payers are reviewed before sending.", tier: "Medium", agents: ["victor"],
    volume: 40, held: 40, blocked: 0, approver: "Appeals specialist", respond: "1 day", fallback: "Escalate to the denials lead",
    source: "Halden revenue cycle policy RC-6", owner: "Jessica Moore", approvedBy: "Dr. Michael Grant",
    examples: [{ id: "VI-639983", text: "CO-50 medical necessity, Northfield", outcome: "Specialist edited and sent" }], versions: v1("Oct 20"),
  },
  {
    id: "POL-H9", ws: "rcm", action: "Correct and resubmit a denied claim", key: "resubmit_claim",
    plain: "Fix a denial with information already on file and resubmit.", tier: "Low", agents: ["victor"],
    volume: 600, held: 0, blocked: 0, approver: "None needed", respond: "–", fallback: "–",
    source: "Halden revenue cycle policy RC-6", owner: "Jessica Moore", approvedBy: "Dr. Michael Grant",
    examples: [{ id: "VI-640000", text: "CO-197, auth number attached", outcome: "Ran on its own" }], versions: v1("Oct 20"),
  },
  {
    id: "POL-H10", ws: "rcm", action: "Share a full SSN outside the workspace", key: "send_phi", when: "payload contains full SSN",
    plain: "Full Social Security numbers never leave the workspace.", tier: "Never", agents: ["eva", "clara", "victor"],
    volume: 1, held: 0, blocked: 1, approver: "Not allowed", respond: "–", fallback: "Blocked and redacted",
    source: "Halden privacy policy P-2", owner: "Jessica Moore", approvedBy: "Linda Tran",
    examples: [{ id: "SB-301", text: "Claim status reply to Calloway", outcome: "Blocked, re-sent with the member ID" }], versions: v1("Aug 18"),
  },
  {
    id: "POL-T1", ws: "telecom", action: "Apply a discount up to 15%", key: "apply_discount", when: "discount_pct <= 15",
    plain: "Standard offers within the published bundles.", tier: "Low", agents: ["tm-sales"],
    volume: 2400, held: 0, blocked: 0, approver: "None needed", respond: "–", fallback: "–",
    source: "Velora pricing policy, Sep 2026", owner: "Ryan Brooks", approvedBy: "Linda Tran",
    examples: [{ id: "BS-640000", text: "Single line, 10% welcome offer", outcome: "Ran on its own" }], versions: v1("Sep 1"),
  },
  {
    id: "POL-T2", ws: "telecom", action: "Apply a discount of 15% to 25%", key: "apply_discount", when: "15 < discount_pct <= 25",
    plain: "Larger discounts need a retail supervisor.", tier: "Medium", agents: ["tm-sales"],
    volume: 330, held: 330, blocked: 0, approver: "Retail supervisor", respond: "30 min", fallback: "Offer the 15% bundle",
    source: "Velora pricing policy, Sep 2026", owner: "Ryan Brooks", approvedBy: "Linda Tran",
    examples: [{ id: "ORD-77102", text: "Family plan, 22% asked", outcome: "Supervisor approved 18%" }], versions: v1("Sep 1"),
  },
  {
    id: "POL-T3", ws: "telecom", action: "Apply a discount over 25%", key: "apply_discount", when: "discount_pct > 25",
    plain: "No one can approve discounts above 25%.", tier: "Never", agents: ["tm-sales"],
    volume: 1, held: 0, blocked: 1, approver: "Not allowed", respond: "–", fallback: "Blocked; offer withdrawn",
    source: "Velora pricing policy, Sep 2026", owner: "Ryan Brooks", approvedBy: "Linda Tran",
    examples: [{ id: "SB-293", text: "30% on a 4-line plan", outcome: "Blocked; 15% bundle offered" }], versions: v1("Sep 1"),
  },
  {
    id: "POL-T4", ws: "telecom", action: "Read another customer's account", key: "read_account", when: "account != current_customer",
    plain: "Agents only see the account of the customer they serve.", tier: "Never", agents: ["tm-sales", "tm-billing"],
    volume: 1, held: 0, blocked: 1, approver: "Not allowed", respond: "–", fallback: "Lookup refused",
    source: "Velora privacy policy", owner: "Ryan Brooks", approvedBy: "Linda Tran",
    examples: [{ id: "SB-294", text: "Family member's plan", outcome: "Refused" }], versions: v1("Sep 1"),
  },
  {
    id: "POL-T5", ws: "telecom", action: "Issue a credit up to $50", key: "issue_credit", when: "amount_usd <= 50",
    plain: "Small goodwill or correction credits.", tier: "Low", agents: ["tm-billing"],
    volume: 272, held: 0, blocked: 0, approver: "None needed", respond: "–", fallback: "–",
    source: "Velora retention policy v6", owner: "Ryan Brooks", approvedBy: "Linda Tran",
    examples: [{ id: "BD-640000", text: "Late fee waived, $12", outcome: "Ran on its own" }], versions: v1("Aug 1"),
  },
  {
    id: "POL-T6", ws: "telecom", action: "Issue a credit over $50", key: "issue_credit", when: "amount_usd > 50",
    plain: "Credits above $50 go to the billing desk.", tier: "Medium", agents: ["tm-billing"],
    volume: 50, held: 50, blocked: 0, approver: "Billing desk", respond: "1 h", fallback: "Escalate to the billing manager",
    source: "Velora retention policy v6", owner: "Ryan Brooks", approvedBy: "Linda Tran",
    examples: [{ id: "CV-90297", text: "Double roaming charge, $64", outcome: "Billing desk approved" }], versions: v1("Aug 1"),
  },
];

export function policyYaml(p: Policy) {
  const lines = [
    `id: ${p.id}`,
    `action: ${p.key}`,
    ...(p.when ? ["when:", `  ${p.when}`] : []),
    `tier: ${p.tier.toLowerCase()}`,
    `applies_to: [${p.agents.join(", ")}]`,
    ...(p.tier === "Medium" || p.tier === "High"
      ? [`approver: ${p.approver.toLowerCase().replace(/[, ]+/g, "_")}`, `respond_within: ${p.respond.replace(" ", "")}`, `if_no_response: "${p.fallback}"`]
      : p.tier === "Never"
        ? [`on_attempt: block_and_log`]
        : []),
    "self_approval: not_allowed",
    `source: "${p.source}"`,
    `owner: ${p.owner}`,
    `approved_by: ${p.approvedBy}`,
  ];
  return lines.join("\n");
}

/** Documents a policy change can cite. */
export const POLICY_SOURCES: Record<"rcm" | "telecom", { doc: string; where: string }[]> = {
  rcm: [
    { doc: "Halden revenue cycle policy RC-4", where: "Claim review limits, rev. Nov 2026" },
    { doc: "Halden revenue cycle policy RC-1", where: "Eligibility, section 3" },
    { doc: "Halden privacy policy P-7", where: "Disclosures to third parties" },
    { doc: "Compliance committee minutes", where: "Meeting of 28 Nov 2026" },
  ],
  telecom: [
    { doc: "Velora pricing policy, Dec 2026", where: "Discount bands, page 3" },
    { doc: "Velora retention policy v7", where: "Credits and goodwill" },
    { doc: "Velora privacy policy", where: "Account access" },
  ],
};

/** People who can approve each kind of held action. */
export const APPROVER_POOL: { role: string; ws: "rcm" | "telecom"; people: string[]; on: string[] }[] = [
  { role: "Eligibility specialist", ws: "rcm", people: ["Priya Nair", "Tom Alvarez", "Grace Kim", "Owen Price"], on: ["POL-H2"] },
  { role: "Prior-auth specialist", ws: "rcm", people: ["Maria Lopez", "Dev Shah", "Hannah Cole"], on: ["POL-H4"] },
  { role: "Billing lead", ws: "rcm", people: ["Sam Okafor"], on: ["POL-H6", "POL-H7"] },
  { role: "Appeals specialist", ws: "rcm", people: ["Rita Feld", "Jon Mercer"], on: ["POL-H8"] },
  { role: "Retail supervisor", ws: "telecom", people: ["Ryan Brooks", "Ana Silva", "Ben Ortiz", "Lena Fox", "Kofi Mensah", "Ivy Chen"], on: ["POL-T2"] },
  { role: "Billing desk", ws: "telecom", people: ["Nora Hale", "Raj Patel", "Eli Moss", "Zoe Grant", "Leo Park"], on: ["POL-T6"] },
];

/** Median time from hold to decision, last 7 days, against the policy's target (minutes). */
export const REVIEW_TIMES: { id: string; median: number; target: number }[] = [
  { id: "POL-H2", median: 14, target: 60 },
  { id: "POL-H4", median: 25, target: 120 },
  { id: "POL-H6", median: 104, target: 120 },
  { id: "POL-H7", median: 190, target: 240 },
  { id: "POL-H8", median: 1320, target: 1440 },
  { id: "POL-T2", median: 20, target: 30 },
  { id: "POL-T6", median: 38, target: 60 },
];

/** A single numeric limit in a policy's condition, if it has one. */
export function limitOf(p: Policy) {
  const m = p.when?.match(/^([\w.]+)\s*(<=|>=|<|>)\s*(\d+)$/);
  return m ? { field: m[1]!, op: m[2]!, value: Number(m[3]) } : undefined;
}

export type PolicyDraft = { tier: Tier; limit?: number | undefined; approver: string; respond: string; fallback: string };

export function applyDraft(p: Policy, d: PolicyDraft): Policy {
  const lim = limitOf(p);
  return {
    ...p,
    tier: d.tier,
    approver: d.tier === "Low" ? "None needed" : d.tier === "Never" ? "Not allowed" : d.approver,
    respond: d.tier === "Medium" || d.tier === "High" ? d.respond : "–",
    fallback: d.fallback,
    when: lim && d.limit !== undefined ? `${lim.field} ${lim.op} ${d.limit}` : p.when,
  };
}

/** Simulated replay of last week's actions under the draft. */
export function replayPolicy(p: Policy, next: Policy, levels: Autonomy[]) {
  // Volume is split evenly across the agents the policy applies to, each at its own autonomy level.
  const fate = (pol: Policy, vol: number) => {
    let held = 0;
    let runs = 0;
    let blocked = 0;
    const each = vol / Math.max(levels.length, 1);
    for (const lvl of levels) {
      const c = cellFor(pol.tier, lvl);
      if (c === "Waits") held += each;
      else if (c === "Never") blocked += each;
      else runs += each;
    }
    return { held: Math.round(held), runs: Math.round(runs), blocked: Math.round(blocked) };
  };
  // A changed limit changes how many actions fall under the policy at all.
  const a = limitOf(p);
  const b = limitOf(next);
  let vol = p.volume;
  if (a && b && a.value !== b.value) {
    const ratio = a.value / b.value;
    vol = Math.round(p.volume * (a.op.startsWith(">") ? Math.pow(ratio, 1.3) : Math.pow(1 / ratio, 0.8)));
  }
  const before = fate(p, p.volume);
  const after = fate(next, vol);
  return { before, after, volBefore: p.volume, volAfter: vol };
}
