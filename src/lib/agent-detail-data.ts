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
    decisions: [],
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
