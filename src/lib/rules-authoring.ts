// Sample history, sources and replay results for the Rules authoring screen. Illustrative only.
import type { Rule } from "@/lib/rules-data";

export type Version = {
  version: string;
  date: string;
  change: string;
  by: string;
  approval?: string;
  approver?: string;
  bundle: string;
  /** Full rule text for this version, when kept for comparison. */
  yaml?: string;
};

const PA12_V1 = `id: PA-12
name: Prior auth required
bundle: rcm-us-2026.09.1
applies_to: [ari, clara]
when:
  payer: calloway
  cpt_in: [72148, 73721]
require:
  prior_auth.valid: true
on_fail:
  action: hold_claim
  route_to: human_checkpoint
source:
  doc: "Calloway provider manual, section 4.2"
  effective: 2026-01-01
owner: Jessica Moore
approved_by: Dr. Michael Grant`;

const PA12_V2 = `id: PA-12
name: Prior auth required
bundle: rcm-us-2026.11.3
applies_to: [ari, clara]
when:
  payer: calloway
  cpt_in: [70551, 72148, 73721]
require:
  prior_auth.valid: true
on_fail:
  action: hold_claim
  route_to: human_checkpoint
source:
  doc: "Calloway provider manual, section 4.2"
  effective: 2026-07-01
owner: Jessica Moore
approved_by: Dr. Michael Grant`;

export const HISTORY: Record<string, Version[]> = {
  "PA-12": [
    { version: "v3", date: "6 Oct 2026", change: "Requires the auth NPI to match the rendering provider (with NPI-03)", by: "Jessica Moore", approval: "AP-1987", approver: "Dr. Michael Grant", bundle: "rcm-us-2026.11.3" },
    { version: "v2", date: "14 Jul 2026", change: "Adds MRI brain 70551 after the July manual update", by: "Jessica Moore", approval: "AP-1902", approver: "Dr. Michael Grant", bundle: "rcm-us-2026.07.2", yaml: PA12_V2 },
    { version: "v1", date: "12 Jan 2026", change: "Created from the Calloway provider manual", by: "Jessica Moore", approval: "AP-1755", approver: "Dr. Michael Grant", bundle: "rcm-us-2026.01.1", yaml: PA12_V1 },
  ],
  "TF-01": [
    { version: "v2", date: "2 Sep 2026", change: "Warns 10 days before the filing window closes", by: "Jessica Moore", approval: "AP-1944", approver: "Dr. Michael Grant", bundle: "rcm-us-2026.09.1" },
    { version: "v1", date: "12 Jan 2026", change: "Created from payer contracts", by: "Jessica Moore", approval: "AP-1756", approver: "Dr. Michael Grant", bundle: "rcm-us-2026.01.1" },
  ],
  "TEL-07": [
    { version: "v3", date: "27 Nov 2026", change: "Limit kept at $250; raise sent back (AP-2029)", by: "Jessica Moore", approval: "AP-2029", approver: "Dr. Michael Grant", bundle: "telco-2026.11.1" },
    { version: "v2", date: "18 Aug 2026", change: "Limit lowered from $400 to $250 (Super Admin override)", by: "Jessica Moore", approval: "AP-1921", approver: "Nadia Shah", bundle: "telco-2026.08.2" },
    { version: "v1", date: "3 Mar 2026", change: "Created from Velora retention policy v5", by: "Jessica Moore", approval: "AP-1801", approver: "Linda Tran", bundle: "telco-2026.03.1" },
  ],
};

export function historyFor(r: Rule): Version[] {
  return (
    HISTORY[r.id] ?? [
      {
        version: "v1",
        date: r.workspace === "rcm" ? "12 Jan 2026" : "3 Mar 2026",
        change: "Created",
        by: "Jessica Moore",
        approver: r.workspace === "rcm" ? "Dr. Michael Grant" : "Linda Tran",
        bundle: r.workspace === "rcm" ? "rcm-us-2026.01.1" : "telco-2026.03.1",
      },
    ]
  );
}

export const LAST_CHANGED: Record<string, string> = {
  "PA-12": "6 Oct",
  "TF-01": "2 Sep",
  "NPI-03": "6 Oct",
  "ELG-02": "12 Jan",
  "COD-05": "6 Oct",
  "DEN-04": "New",
  auth_validity: "14 Jul",
  eligibility_match: "12 Jan",
  "TEL-07": "27 Nov",
  "TEL-11": "27 Nov",
  "TEL-15": "1 Sep",
  dispute_confidence: "3 Mar",
};

/** Documents the Knowledge Fabric holds that a rule change can cite. */
export const CITABLE: { workspace: "rcm" | "telecom"; doc: string; where: string; ingested: string }[] = [
  { workspace: "rcm", doc: "Calloway bulletin 2026-31", where: "MRI update, page 2", ingested: "Today 09:12" },
  { workspace: "rcm", doc: "Calloway provider manual", where: "Section 4, prior authorization", ingested: "12 Jul 2026" },
  { workspace: "rcm", doc: "CPT / ICD-10 code sets, 2026 Q4", where: "New, revised and deleted codes", ingested: "Yesterday" },
  { workspace: "rcm", doc: "NCCI edits, October 2026", where: "Procedure-to-procedure edits", ingested: "6 Oct 2026" },
  { workspace: "rcm", doc: "Payer contracts", where: "Filing limits table", ingested: "3 Mar 2026" },
  { workspace: "telecom", doc: "Velora retention policy v6", where: "Credits and goodwill", ingested: "14 Aug 2026" },
  { workspace: "telecom", doc: "Velora pricing policy", where: "Section 3, discounts", ingested: "2 Sep 2026" },
  { workspace: "telecom", doc: "Velora tariff catalogue", where: "Consumer plans, November 2026", ingested: "5 h ago" },
];

/** Changes the Knowledge Fabric detected that may need a rule change. */
export const SUGGESTIONS: {
  id: string;
  workspace: "rcm" | "telecom";
  ruleId: string;
  headline: string;
  detail: string;
  source: string;
  /** Applied to the rule's current YAML to prefill the draft. */
  edit: (yaml: string) => string;
}[] = [
  {
    id: "SG-07",
    workspace: "rcm",
    ruleId: "COD-05",
    headline: "CPT 2026 Q4 deletes 3 codes that Cody can still assign",
    detail: "0012U, 0013U and 0014U are no longer valid for services from 1 Jan 2027. COD-05 does not check that a code is active.",
    source: "CPT / ICD-10 code sets, 2026 Q4",
    edit: (y) =>
      y.replace(
        "  modifier_valid: true",
        "  modifier_valid: true\n  code_active_on: date_of_service   # CPT 2026 Q4 deletions",
      ),
  },
];

export type ReplayResult = {
  scope: string;
  rows: { label: string; n: number; tone: "warn" | "teal" | "muted" }[];
  examples: { id: string; text: string; before: string; after: string }[];
};

const KNOWN: Record<string, ReplayResult> = {
  "PA-12": {
    scope: "Replayed on last week's 1,284 Calloway claims",
    rows: [
      { label: "Would now be held for missing prior auth", n: 12, tone: "warn" },
      { label: "Outcome unchanged", n: 1272, tone: "muted" },
      { label: "Newly passed", n: 0, tone: "teal" },
    ],
    examples: [
      { id: "CLM-88412", text: "MRI 72158, no auth on file", before: "Submitted", after: "Held for auth" },
      { id: "CLM-88430", text: "MRI 70553, auth pending at payer", before: "Submitted", after: "Held for auth" },
      { id: "CLM-88467", text: "MRI 72148, valid auth", before: "Submitted", after: "Submitted" },
    ],
  },
  "COD-05": {
    scope: "Replayed on last week's 3,560 coded encounters",
    rows: [
      { label: "Would now go to a coder (deleted code)", n: 4, tone: "warn" },
      { label: "Outcome unchanged", n: 3556, tone: "muted" },
      { label: "Newly passed", n: 0, tone: "teal" },
    ],
    examples: [
      { id: "ENC-31207", text: "Lab panel coded 0013U, service on 4 Jan 2027", before: "Coded", after: "Sent to a coder" },
      { id: "ENC-31166", text: "Lab panel coded 0012U, service on 2 Jan 2027", before: "Coded", after: "Sent to a coder" },
      { id: "ENC-31098", text: "MRI 72148 with M54.5", before: "Coded", after: "Coded" },
    ],
  },
};

/** Simulated replay: known results for the demo rules, a size-based estimate otherwise. */
export function replay(r: Rule, changedLines: number): ReplayResult {
  const k = KNOWN[r.id];
  if (k) return k;
  const base = Math.max(200, r.cited7d);
  const changed = Math.max(1, Math.round((base * changedLines) / 900));
  return {
    scope: `Replayed on last week's ${base.toLocaleString("en-US")} decisions citing ${r.id}`,
    rows: [
      { label: "Outcome would change", n: changed, tone: "warn" },
      { label: "Outcome unchanged", n: base - changed, tone: "muted" },
      { label: "Newly passed", n: 0, tone: "teal" },
    ],
    examples: [],
  };
}

/** Light checks while editing; not a full YAML parser. */
export function validate(yaml: string, original: string, id: string) {
  const issues: { level: "error" | "warn"; text: string }[] = [];
  const lines = yaml.split("\n");
  if (lines.some((l) => l.includes("\t"))) issues.push({ level: "error", text: "Use spaces, not tabs, for indentation." });
  if (!/^id: /m.test(yaml)) issues.push({ level: "error", text: "The rule needs an id." });
  else if (!new RegExp(`^id: ${id}$`, "m").test(yaml))
    issues.push({ level: "error", text: `The id must stay ${id}. Create a new rule instead of renaming one.` });
  if (!/^applies_to: \[.+\]$/m.test(yaml)) issues.push({ level: "error", text: "applies_to must list at least one agent." });
  lines.forEach((l, i) => {
    const m = l.match(/^(\s*)\S/);
    if (m && m[1]!.length % 2 === 1) issues.push({ level: "error", text: `Line ${i + 1}: indentation must be a multiple of 2 spaces.` });
  });
  if (/approved_by:/.test(yaml) && yaml.match(/approved_by:.*/)?.[0] !== original.match(/approved_by:.*/)?.[0])
    issues.push({ level: "error", text: "approved_by is set by Approvals, not by the author." });
  if (yaml.trim() === original.trim()) issues.push({ level: "warn", text: "No changes yet." });
  return issues;
}

/** Line diff (LCS) between two texts, for the live preview. */
export function lineDiff(a: string, b: string): { t: " " | "+" | "-"; s: string }[] {
  const x = a.split("\n");
  const y = b.split("\n");
  const m = x.length;
  const n = y.length;
  const L = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--)
      L[i]![j] = x[i] === y[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const out: { t: " " | "+" | "-"; s: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (x[i] === y[j]) {
      out.push({ t: " ", s: x[i]! });
      i++;
      j++;
    } else if (L[i + 1]![j]! >= L[i]![j + 1]!) out.push({ t: "-", s: x[i++]! });
    else out.push({ t: "+", s: y[j++]! });
  }
  while (i < m) out.push({ t: "-", s: x[i++]! });
  while (j < n) out.push({ t: "+", s: y[j++]! });
  return out;
}
