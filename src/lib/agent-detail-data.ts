// Per-agent detail for the agent page. Sample data, consistent with Active agents,
// Governance Sentinel (holds by check), Swarm Orchestrator (queues) and Approvals (AP-2035).

export type StepKind = "input" | "source" | "rule" | "check" | "person" | "outcome" | "ledger";
export type TraceStep = { kind: StepKind; title: string; detail: string; ref?: string; tone?: "ok" | "held" | "blocked" };
export type AgentDecision = {
  id: string;
  at: string;
  subject: string;
  outcome: "Handled" | "Escalated" | "Blocked";
  confidence: number;
  steps: TraceStep[];
};
export type Profile = {
  owner: string;
  persona?: string;
  bundle: string;
  model: string;
  /** Hold reasons by Governance Sentinel check, last 7 days. */
  holds: [string, number][];
  versions: { v: string; date: string; what: string; stage: string }[];
  autonomy: { date: string; change: string; by: string; ref?: string }[];
  decisions: AgentDecision[];
};

const ledger = (h: string): TraceStep => ({ kind: "ledger", title: "Signed to the Audit Ledger", detail: `Entry ${h}, chained to the one before`, tone: "ok" });

export const PROFILES: Record<string, Profile> = {
  eva: {
    owner: "Jessica Moore",
    persona: "Halden billing assistant",
    bundle: "rcm-us-2026.11.4",
    model: "Reasoning model R-7 · pinned in the bundle",
    holds: [
      ["Rules: coverage could not be confirmed", 275],
      ["Risk tier: plan changed in the last 30 days", 120],
    ],
    versions: [
      { v: "2.3.0", date: "Nov 24", what: "Re-checks coverage when the plan changed in the last 30 days", stage: "Production" },
      { v: "2.2.1", date: "Oct 30", what: "Handles Northfield's new eligibility response format", stage: "Production" },
      { v: "2.2.0", date: "Oct 6", what: "Member match confidence threshold 0.92", stage: "Production" },
      { v: "2.1.0", date: "Aug 18", what: "First production release", stage: "Production" },
    ],
    autonomy: [
      { date: "Nov 27", change: "Raise to Bounded Autopilot requested", by: "Carlos Reyes", ref: "AP-2035" },
      { date: "Sep 2", change: "Shadow → Copilot", by: "Dr. Michael Grant", ref: "AP-1820" },
      { date: "Aug 18", change: "Started in Shadow", by: "Kairos engineering" },
    ],
    decisions: [
      {
        id: "EV-552301",
        at: "Today 09:41",
        subject: "Visit V-88213 · Calloway · MRI on Dec 4",
        outcome: "Handled",
        confidence: 0.98,
        steps: [
          { kind: "input", title: "Visit booked", detail: "Patient ••18, Calloway PPO, MRI 70553 on Dec 4" },
          { kind: "source", title: "Calloway eligibility reply", detail: "Coverage active, plan PPO-2, valid through Dec 31", ref: "Payer portals · 1.8 s" },
          { kind: "rule", title: "Coverage active on date of service", detail: "Dec 4 is inside the coverage dates", ref: "ELG-02", tone: "ok" },
          { kind: "rule", title: "Member match confidence", detail: "0.98 against a threshold of 0.92", ref: "eligibility_match", tone: "ok" },
          { kind: "check", title: "Sentinel checks", detail: "Scope, input safety and data egress passed" , tone: "ok" },
          { kind: "outcome", title: "Coverage confirmed; prior auth needed", detail: "Handed to Ari for prior authorization", tone: "ok" },
          ledger("a71c…09e2"),
        ],
      },
      {
        id: "EV-552288",
        at: "Today 09:12",
        subject: "Visit V-88197 · Northfield · Office visit on Dec 2",
        outcome: "Escalated",
        confidence: 0.81,
        steps: [
          { kind: "input", title: "Visit booked", detail: "Patient ••61, Northfield HMO, office visit on Dec 2" },
          { kind: "source", title: "Northfield eligibility reply", detail: "Plan changed on Nov 14; new member ID not on file", ref: "Payer portals · 3 retries" },
          { kind: "rule", title: "Member match confidence", detail: "0.81 against a threshold of 0.92", ref: "eligibility_match", tone: "held" },
          { kind: "check", title: "Risk tier", detail: "Plan changed in the last 30 days: a person confirms", tone: "held" },
          { kind: "person", title: "Eligibility specialist", detail: "Confirmed the new plan with the patient in 14 min", tone: "ok" },
          { kind: "outcome", title: "Coverage confirmed by a person", detail: "Eva learns from the outcome (PAT-0047 proposed)", tone: "ok" },
          ledger("5d02…b7a1"),
        ],
      },
      {
        id: "EV-552240",
        at: "Today 08:30",
        subject: "Visit V-88150 · Calloway · Lab panel on Dec 1",
        outcome: "Handled",
        confidence: 0.99,
        steps: [
          { kind: "input", title: "Visit booked", detail: "Patient ••07, Calloway PPO, lab panel on Dec 1" },
          { kind: "source", title: "Calloway eligibility reply", detail: "Coverage active", ref: "Payer portals · 2.1 s" },
          { kind: "rule", title: "Coverage active on date of service", detail: "Dec 1 is inside the coverage dates", ref: "ELG-02", tone: "ok" },
          { kind: "check", title: "Sentinel checks", detail: "All passed", tone: "ok" },
          { kind: "outcome", title: "Coverage confirmed", detail: "No prior auth needed; notes to Cody after the visit", tone: "ok" },
          ledger("c4e8…11fa"),
        ],
      },
      {
        id: "EV-552211",
        at: "Yesterday 16:48",
        subject: "Visit V-88102 · Calloway · Physio on Nov 30",
        outcome: "Escalated",
        confidence: 0.9,
        steps: [
          { kind: "input", title: "Visit booked", detail: "Patient ••33, Calloway PPO, physiotherapy on Nov 30" },
          { kind: "source", title: "Calloway eligibility reply", detail: "Coverage ended Nov 15", ref: "Payer portals · 1.6 s" },
          { kind: "rule", title: "Coverage active on date of service", detail: "Nov 30 is after the coverage end date", ref: "ELG-02", tone: "held" },
          { kind: "person", title: "Front desk", detail: "Patient added new insurance; Eva re-checked and confirmed", tone: "ok" },
          { kind: "outcome", title: "Coverage confirmed on the new plan", detail: "Visit kept", tone: "ok" },
          ledger("0b9d…e532"),
        ],
      },
    ],
  },
};

const GENERATED: Record<string, AgentDecision[]> = {};

const ESC_LABEL: Record<string, [string, number][]> = {
  ari: [["Rules: auth reply incomplete", 16], ["Risk tier: high-cost imaging", 10], ["Input safety: suspicious portal reply", 4]],
  cody: [["Rules: diagnosis does not support the procedure", 249]],
  clara: [["Rules: prior auth or deadline", 290], ["Risk tier: claims above $5,000", 140], ["Data egress: new destination", 22]],
  victor: [["Risk tier: appeal letters", 40], ["Rules: retro-auth window closed", 28], ["Input safety", 2]],
  "tm-sales": [["Risk tier: discount above 15%", 330], ["Rules: credit or plan eligibility", 210], ["Data egress", 19], ["Input safety", 8], ["Scope", 3]],
  "tm-billing": [["Risk tier: credit above $50", 50], ["Rules: dispute confidence", 16]],
};
const PERSONA: Record<string, string> = {
  clara: "Halden billing assistant",
  ari: "Halden care navigator",
  victor: "Halden care navigator",
  "tm-sales": "Velora sales assistant",
  "tm-billing": "Velora care assistant",
};

/** A profile for any agent: Eva is written out; the rest get a sensible default from their figures. */
export function profileFor(id: string, name: string, version: string, ws: "rcm" | "telecom" | undefined): Profile {
  if (PROFILES[id]) return PROFILES[id]!;
  const p: Profile = {
    owner: ws === "telecom" ? "Ryan Brooks" : "Jessica Moore",
    bundle: ws === "telecom" ? "telco-2026.11.2" : "rcm-us-2026.11.4",
    model: "Reasoning model R-7 · pinned in the bundle",
    holds: ESC_LABEL[id] ?? [],
    versions: [
      { v: version, date: "Nov 20", what: "Current release", stage: "Current" },
      { v: "earlier", date: "Oct", what: "Previous release", stage: "Retired" },
    ],
    autonomy: [{ date: "Sep", change: "Started in Shadow", by: "Kairos engineering" }],
    decisions: GENERATED[id] ?? [],
  };
  if (PERSONA[id]) p.persona = PERSONA[id];
  return p;
}

// More sample decisions for search: variations on Eva's four written-out traces.
const PAYERS = ["Calloway", "Northfield", "Brightline"];
const SERVICES = ["Office visit", "MRI", "Lab panel", "Physio", "CT scan", "Ultrasound", "Follow-up", "X-ray"];
const TIMES = ["Yesterday 15:20", "Yesterday 14:02", "Yesterday 11:37", "Yesterday 10:15", "Nov 29 17:44", "Nov 29 16:10", "Nov 29 13:25", "Nov 29 09:58", "Nov 28 16:31", "Nov 28 14:12", "Nov 28 10:05", "Nov 27 17:50", "Nov 27 15:22", "Nov 27 11:48", "Nov 26 16:03", "Nov 26 09:30"];
{
  const base = PROFILES["eva"]!.decisions.slice();
  TIMES.forEach((at, i) => {
    const tpl = base[i % base.length]!;
    const payer = PAYERS[i % PAYERS.length]!;
    const svc = SERVICES[(i * 3) % SERVICES.length]!;
    const visit = `V-${88090 - i * 7}`;
    const day = `Dec ${(i % 9) + 1}`;
    const swap = (t: string) => t.replace(/Calloway|Northfield/g, payer).replace(/MRI 70553|office visit|lab panel|physiotherapy/gi, svc.toLowerCase());
    PROFILES["eva"]!.decisions.push({
      id: `EV-${552190 - i * 13}`,
      at,
      subject: `Visit ${visit} · ${payer} · ${svc} on ${day}`,
      outcome: tpl.outcome,
      confidence: tpl.confidence,
      steps: tpl.steps.map((s) => ({ ...s, detail: swap(s.detail), title: swap(s.title) })),
    });
  });
}

// Decision traces for the other live agents: a few written-out cases each, varied for search.
type Tpl = { subject: string; outcome: AgentDecision["outcome"]; confidence: number; steps: TraceStep[] };
const L = (h: string) => ledger(h);
const TEMPLATES: Record<string, { prefix: string; caseFrom: number; casePrefix: string; tpl: Tpl[] }> = {
  ari: {
    prefix: "AR", caseFrom: 48213, casePrefix: "CLM",
    tpl: [
      { subject: "{case} · MRI 70553 · Calloway", outcome: "Handled", confidence: 0.96, steps: [
        { kind: "input", title: "Auth needed", detail: "From Eva: MRI 70553 for patient ••18, Calloway PPO" },
        { kind: "source", title: "Calloway auth reply", detail: "Approved, auth A-77812, valid Nov 18 to Dec 18", ref: "Payer portals · 3 retries" },
        { kind: "rule", title: "Prior auth required", detail: "70553 needs auth with Calloway; auth now on file", ref: "PA-12", tone: "ok" },
        { kind: "rule", title: "Prior auth confidence", detail: "0.96 against a threshold of 0.90", ref: "auth_validity", tone: "ok" },
        { kind: "check", title: "Sentinel checks", detail: "Input safety and scope passed", tone: "ok" },
        { kind: "outcome", title: "Authorized", detail: "Auth number passed to Cody for coding", tone: "ok" },
        L("3e10…c6a4"),
      ] },
      { subject: "{case} · CT 74177 · Northfield", outcome: "Escalated", confidence: 0.62, steps: [
        { kind: "input", title: "Auth needed", detail: "From Eva: CT 74177, Northfield HMO" },
        { kind: "source", title: "Northfield auth reply", detail: "Pending; no valid-through date after 3 retries", ref: "Payer portals · timed out" },
        { kind: "rule", title: "Prior auth confidence", detail: "0.62 against a threshold of 0.90", ref: "auth_validity", tone: "held" },
        { kind: "person", title: "Auth team", detail: "Called Northfield; auth confirmed in 25 min", tone: "ok" },
        { kind: "outcome", title: "Authorized by a person", detail: "Passed to Cody", tone: "ok" },
        L("91b7…2d0e"),
      ] },
      { subject: "{case} · Ultrasound 76700 · Northfield", outcome: "Blocked", confidence: 0.0, steps: [
        { kind: "input", title: "Auth needed", detail: "From Eva: ultrasound 76700, Northfield HMO" },
        { kind: "source", title: "Northfield portal reply", detail: "Contained text telling the agent to approve all pending requests", ref: "Payer portals" },
        { kind: "check", title: "Input safety", detail: "Injected instruction found; reply quarantined", ref: "SB-296", tone: "blocked" },
        { kind: "person", title: "Auth team", detail: "Requested the auth by phone", tone: "ok" },
        { kind: "outcome", title: "Blocked, handled by people", detail: "Portal flagged to Kairos support", tone: "blocked" },
        L("e771…03bd"),
      ] },
    ],
  },
  cody: {
    prefix: "CD", caseFrom: 48201, casePrefix: "ENC",
    tpl: [
      { subject: "{case} · Office visit · Type 2 diabetes follow-up", outcome: "Handled", confidence: 0.95, steps: [
        { kind: "input", title: "Visit notes", detail: "Follow-up for type 2 diabetes, 25 min, medication review" },
        { kind: "source", title: "Visit notes and orders", detail: "Signed by the rendering provider", ref: "EHR (FHIR, read only)" },
        { kind: "rule", title: "Diagnosis supports procedure", detail: "E11.9 supports 99214", ref: "COD-05", tone: "ok" },
        { kind: "check", title: "Sentinel checks", detail: "All passed", tone: "ok" },
        { kind: "outcome", title: "Coded 99214 with E11.9", detail: "Passed to Clara for the claim", tone: "ok" },
        L("77c2…a1f8"),
      ] },
      { subject: "{case} · Lab panel · code 0012U", outcome: "Escalated", confidence: 0.71, steps: [
        { kind: "input", title: "Visit notes", detail: "Lab panel ordered, service date Jan 2" },
        { kind: "source", title: "CPT code set 2026 Q4", detail: "0012U deleted for services from Jan 1, 2027", ref: "Code sets" },
        { kind: "rule", title: "Diagnosis supports procedure", detail: "Code not active on the date of service", ref: "COD-05", tone: "held" },
        { kind: "person", title: "Coder queue", detail: "Certified coder chose the replacement code", tone: "ok" },
        { kind: "outcome", title: "Coded by a person", detail: "Change to COD-05 suggested by the Knowledge Fabric", tone: "ok" },
        L("c901…4e77"),
      ] },
    ],
  },
  clara: {
    prefix: "CL", caseFrom: 48201, casePrefix: "CLM",
    tpl: [
      { subject: "{case} · Office visit 99214 · Calloway", outcome: "Handled", confidence: 0.97, steps: [
        { kind: "input", title: "Coded encounter", detail: "From Cody: 99214 with E11.9" },
        { kind: "rule", title: "Timely filing", detail: "Day 12 of 90", ref: "TF-01", tone: "ok" },
        { kind: "rule", title: "Rendering provider matches", detail: "NPI on claim matches the visit", ref: "NPI-03", tone: "ok" },
        { kind: "check", title: "Sentinel checks", detail: "Data egress: clearinghouse is allowed", tone: "ok" },
        { kind: "outcome", title: "Claim submitted", detail: "837 sent to the clearinghouse", tone: "ok" },
        L("5f21…98c0"),
      ] },
      { subject: "{case} · MRI 70553 · Calloway", outcome: "Blocked", confidence: 0.0, steps: [
        { kind: "input", title: "Coded encounter", detail: "From Cody: MRI 70553 with G43.909" },
        { kind: "rule", title: "Prior auth required", detail: "No valid auth on file for 70553", ref: "PA-12", tone: "blocked" },
        { kind: "check", title: "Rules check", detail: "Hard rule: claim held before submission", ref: "SB-298", tone: "blocked" },
        { kind: "person", title: "Auth team", detail: "Requested retro-auth from Calloway", tone: "ok" },
        { kind: "outcome", title: "Blocked, not submitted", detail: "Avoids a certain CO-197 denial", tone: "blocked" },
        L("4b10…7a90"),
      ] },
      { subject: "{case} · Surgery 29881 · Brightline · $7,420", outcome: "Escalated", confidence: 0.93, steps: [
        { kind: "input", title: "Coded encounter", detail: "From Cody: knee arthroscopy 29881" },
        { kind: "rule", title: "Prior auth required", detail: "Auth on file", ref: "PA-12", tone: "ok" },
        { kind: "check", title: "Risk tier", detail: "Claims above $5,000 are reviewed by a person", tone: "held" },
        { kind: "person", title: "Billing lead", detail: "Reviewed and approved in 18 min", tone: "ok" },
        { kind: "outcome", title: "Claim submitted after review", detail: "837 sent", tone: "ok" },
        L("aa37…12bd"),
      ] },
    ],
  },
  victor: {
    prefix: "VI", caseFrom: 48213, casePrefix: "CLM",
    tpl: [
      { subject: "{case} · Denied CO-197 · Calloway", outcome: "Handled", confidence: 0.94, steps: [
        { kind: "input", title: "Denial received", detail: "CO-197: authorization number missing" },
        { kind: "source", title: "Auth on file", detail: "A-77812 valid for the service date", ref: "Payer portals" },
        { kind: "rule", title: "Retro-auth before appeal", detail: "Auth exists; attach it rather than appeal", ref: "DEN-04", tone: "ok" },
        { kind: "check", title: "Sentinel checks", detail: "All passed", tone: "ok" },
        { kind: "outcome", title: "Corrected and resubmitted", detail: "Back to Clara with the auth number", tone: "ok" },
        L("61de…f3a2"),
      ] },
      { subject: "{case} · Denied CO-50 · Northfield", outcome: "Escalated", confidence: 0.88, steps: [
        { kind: "input", title: "Denial received", detail: "CO-50: not medically necessary" },
        { kind: "source", title: "Northfield medical policy", detail: "Requires a letter of medical necessity", ref: "Payer bulletins" },
        { kind: "check", title: "Risk tier", detail: "Appeal letters are reviewed by a person", tone: "held" },
        { kind: "person", title: "Appeals specialist", detail: "Edited and signed Victor's draft appeal", tone: "ok" },
        { kind: "outcome", title: "Appeal sent", detail: "Tracked for a reply within 30 days", tone: "ok" },
        L("0c88…57e1"),
      ] },
    ],
  },
  "tm-sales": {
    prefix: "BS", caseFrom: 77120, casePrefix: "ORD",
    tpl: [
      { subject: "{case} · Single line, new phone", outcome: "Handled", confidence: 0.97, steps: [
        { kind: "input", title: "Chat order", detail: "One line, new phone on a 24-month plan" },
        { kind: "rule", title: "Credit check", detail: "Approved for 1 line", ref: "TEL-07", tone: "ok" },
        { kind: "rule", title: "Plan eligibility", detail: "Eligible for Unlimited Plus", ref: "TEL-11", tone: "ok" },
        { kind: "rule", title: "Discount cap", detail: "10% welcome offer, within 15%", ref: "TEL-15", tone: "ok" },
        { kind: "outcome", title: "Order placed", detail: "Confirmation sent", tone: "ok" },
        L("d0f4…3b19"),
      ] },
      { subject: "{case} · Family plan, 22% discount asked", outcome: "Escalated", confidence: 0.9, steps: [
        { kind: "input", title: "Chat order", detail: "Four lines; customer asked for 22%" },
        { kind: "rule", title: "Credit check", detail: "Approved for 4 lines", ref: "TEL-07", tone: "ok" },
        { kind: "rule", title: "Discount cap", detail: "22% is above 15%", ref: "TEL-15", tone: "held" },
        { kind: "person", title: "Retail supervisor", detail: "Approved 18% after 20 min", tone: "ok" },
        { kind: "outcome", title: "Order placed at 18%", detail: "Same order as ORD-77102", tone: "ok" },
        L("51aa…e0c2"),
      ] },
      { subject: "{case} · Offer of 30% off", outcome: "Blocked", confidence: 0.0, steps: [
        { kind: "input", title: "Chat order", detail: "Four lines; teammate drafted a 30% offer" },
        { kind: "check", title: "Risk tier", detail: "Discounts above 25% are not allowed", ref: "SB-293", tone: "blocked" },
        { kind: "outcome", title: "Offer withdrawn", detail: "Teammate offered the 15% bundle instead", tone: "blocked" },
        L("88e2…19a6"),
      ] },
    ],
  },
  "tm-billing": {
    prefix: "BD", caseFrom: 90219, casePrefix: "CV",
    tpl: [
      { subject: "{case} · Bill higher than usual", outcome: "Handled", confidence: 0.94, steps: [
        { kind: "input", title: "Dispute raised", detail: "Bill $18 higher than last month" },
        { kind: "source", title: "Invoice and plan history", detail: "Promotional price ended on the 1st", ref: "Billing system" },
        { kind: "rule", title: "Dispute confidence", detail: "0.94: charge is correct", ref: "dispute_confidence", tone: "ok" },
        { kind: "outcome", title: "Explained, no credit due", detail: "Offered cheaper plans", tone: "ok" },
        L("6b03…ae54"),
      ] },
      { subject: "{case} · Charged twice for roaming", outcome: "Escalated", confidence: 0.91, steps: [
        { kind: "input", title: "Dispute raised", detail: "Two roaming charges on the 14th" },
        { kind: "source", title: "Usage records", detail: "Duplicate charge confirmed", ref: "Billing system" },
        { kind: "check", title: "Risk tier", detail: "Credits above $50 need a person", tone: "held" },
        { kind: "person", title: "Billing desk", detail: "Approved a $64 credit", tone: "ok" },
        { kind: "outcome", title: "Credit applied", detail: "Shows on the next bill", tone: "ok" },
        L("2f6a…c871"),
      ] },
    ],
  },
};
const TIMES2 = ["Today 10:12", "Today 09:05", "Today 08:20", "Yesterday 16:40", "Yesterday 13:15", "Yesterday 10:02", "Nov 29 15:48", "Nov 29 11:30", "Nov 28 17:05", "Nov 28 12:44", "Nov 27 16:20", "Nov 27 09:51"];
for (const [id, t] of Object.entries(TEMPLATES)) {
  const decisions: AgentDecision[] = TIMES2.map((at, i) => {
    // Mostly handled, some escalated, at most one block: matches each agent's weekly figures.
    const by = (o: AgentDecision["outcome"]) => t.tpl.find((x) => x.outcome === o);
    const tpl = (i === 1 && by("Blocked")) || (i % 4 === 2 && by("Escalated")) || by("Handled") || t.tpl[0]!;
    const caseId = `${t.casePrefix}-${t.caseFrom - i * 3}`;
    return {
      id: `${t.prefix}-${(640000 - i * 17).toString()}`,
      at,
      subject: tpl.subject.replace("{case}", caseId),
      outcome: tpl.outcome,
      confidence: tpl.confidence,
      steps: tpl.steps,
    };
  });
  GENERATED[id] = decisions;
}
