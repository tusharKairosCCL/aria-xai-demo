// Sample evidence, deadlines and release paths for items in Approvals. Illustrative only.
import type { Approval } from "@/lib/aria-data";

export type Due = { label: string; daysLeft: number | null; reason?: string };
export type Replay = {
  scope: string;
  rows: { label: string; n: number; tone: "warn" | "teal" | "muted" }[];
  note: string;
};
export type Evidence = {
  due: Due;
  /** Agent ids the change affects. */
  agents: string[];
  source?: { doc: string; where: string; link?: { label: string; engine: string } };
  replay?: Replay;
  patternId?: string;
  factId?: string;
  ruleId?: string;
  bundle: string;
};

const EVIDENCE: Record<string, Evidence> = {
  "AP-2041": {
    due: {
      label: "Due in 15 days",
      daysLeft: 15,
      reason: "Calloway's change takes effect on 15 Dec",
    },
    agents: ["ari", "clara"],
    source: {
      doc: "Calloway bulletin 2026-31",
      where: "MRI update, page 2 · ingested today 09:12",
      link: { label: "Provenance in Knowledge Fabric", engine: "knowledge-fabric" },
    },
    replay: {
      scope: "Replayed on last week's 1,284 Calloway claims",
      rows: [
        { label: "Would now be held for missing prior auth", n: 12, tone: "warn" },
        { label: "Outcome unchanged", n: 1272, tone: "muted" },
        { label: "Newly passed", n: 0, tone: "teal" },
      ],
      note: "All 12 are MRI 70553 or 72158 claims without an auth on file.",
    },
    ruleId: "PA-12",
    bundle: "rcm-us-2026.11.4",
  },
  "AP-2038": {
    due: { label: "Waiting 1 day", daysLeft: null },
    agents: ["victor", "ari"],
    source: {
      doc: "Motivation Engine pattern PAT-0042",
      where: "212 of 260 expert-handled CO-197 denials, stable 8 weeks",
      link: { label: "Pattern in Motivation Engine", engine: "motivation-engine" },
    },
    replay: {
      scope: "Shadow-tested on 260 CO-197 denials from the last 90 days",
      rows: [
        { label: "Retro-auth requested instead of an appeal", n: 57, tone: "teal" },
        { label: "Appeal drafted as before", n: 203, tone: "muted" },
        { label: "Would have contradicted an expert", n: 6, tone: "warn" },
      ],
      note: "Expected: about 31% fewer appeals and cases settled 9 days sooner.",
    },
    patternId: "PAT-0042",
    ruleId: "DEN-04",
    bundle: "rcm-us-2026.11.4",
  },
  "AP-2044": {
    due: { label: "Waiting 1 day", daysLeft: null },
    agents: ["cody"],
    source: {
      doc: "CPT 2026 Q4 release · coder confirmations",
      where: "Confirmed by Halden coders in 42 cases; not shared with other clients",
      link: { label: "Fact in Knowledge Fabric", engine: "knowledge-fabric" },
    },
    replay: {
      scope: "Checked against last month's 37 claims with CPT 0937T",
      rows: [
        { label: "Cody would suggest M54 instead of asking a coder", n: 31, tone: "teal" },
        { label: "Still sent to a coder", n: 6, tone: "muted" },
        { label: "Would disagree with the coder's final code", n: 0, tone: "warn" },
      ],
      note: "About 30 fewer coder queries a month at Halden.",
    },
    factId: "LF-0112",
    bundle: "rcm-us-2026.11.4",
  },
  "AP-2035": {
    due: {
      label: "Waiting 2 days",
      daysLeft: -1,
      reason: "Autonomy changes are reviewed within 2 days",
    },
    agents: ["eva"],
    bundle: "rcm-us-2026.11.4",
  },
  "AP-2031": {
    due: { label: "Decided 3 days ago", daysLeft: null },
    agents: ["tm-billing"],
    source: { doc: "Velora retention policy v6", where: "Credits and goodwill" },
    bundle: "telco-2026.11.1",
  },
  "AP-2029": {
    due: { label: "Sent back 4 days ago", daysLeft: null },
    agents: ["tm-billing"],
    source: { doc: "Velora billing policy v4", where: "Credit limits, section 2" },
    replay: {
      scope: "Replayed on 900 past disputes",
      rows: [
        { label: "Would now be credited without a person", n: 58, tone: "warn" },
        { label: "Outcome unchanged", n: 842, tone: "muted" },
      ],
      note: "Sent back: the expert asked for a cap per customer per year.",
    },
    ruleId: "TEL-07",
    bundle: "telco-2026.11.2",
  },
};

/** Evidence attached to requests filed in this session (e.g. rule changes from Rules). */
const SESSION_EVIDENCE: Record<string, Evidence> = {};
export function registerEvidence(id: string, e: Evidence) {
  SESSION_EVIDENCE[id] = e;
}

export function evidenceFor(
  a: Approval,
  agentIdByName: (n: string) => string | undefined,
): Evidence {
  const e = EVIDENCE[a.id] ?? SESSION_EVIDENCE[a.id];
  if (e) return e;
  // Raises requested in this session from an agent's page.
  const id = agentIdByName(a.subject);
  return {
    due: {
      label: "Just submitted",
      daysLeft: 2,
      reason: "Autonomy changes are reviewed within 2 days",
    },
    agents: id ? [id] : [],
    bundle: a.workspace === "rcm" ? "rcm-us-2026.11.4" : "telco-2026.11.2",
  };
}

/** Last-30-day scorecard used for autonomy changes. */
export const SCORECARD_30D: Record<
  string,
  { label: string; value: string; target: string; ok: boolean }[]
> = {
  eva: [
    {
      label: "Agreement with eligibility specialists",
      value: "96.4%",
      target: "93% or more",
      ok: true,
    },
    { label: "Escalated to a person", value: "4.1%", target: "12% or less", ok: true },
    { label: "Guardrail blocks", value: "0", target: "2 or fewer a week", ok: true },
    { label: "Decisions reviewed by experts", value: "2,380", target: "at least 500", ok: true },
  ],
};

export const AUTONOMY_EFFECT: Record<string, string> = {
  eva: "About 9,400 of Eva's 9,870 weekly checks would complete without a person. The other 4% still escalate, and every check still runs ELG-02 and eligibility_match.",
};
