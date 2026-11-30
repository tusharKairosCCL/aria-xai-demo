// Sample rules and thresholds for the Cognitive Core view. Illustrative only: not real payer or carrier policy.
export type RuleKind = "Hard rule" | "Threshold";
export type RuleStatus = "In force" | "Change in review" | "New rule in review";

export type Rule = {
  id: string;
  name: string;
  kind: RuleKind;
  workspace: "rcm" | "telecom";
  status: RuleStatus;
  agents: string[];
  cited7d: number;
  yaml: string;
  /** A proposed change waiting in Approvals, shown as a diff. */
  pending?: { approval: string; summary: string; diff: { t: " " | "+" | "-"; s: string }[] };
  latest: { id: string; when: string; agent: string; text: string; outcome: string };
};

export const RULES: Rule[] = [
  {
    id: "PA-12",
    name: "Prior auth required",
    kind: "Hard rule",
    workspace: "rcm",
    status: "Change in review",
    agents: ["ari", "clara"],
    cited7d: 1284,
    yaml: `id: PA-12
name: Prior auth required
bundle: rcm-us-2026.11.3
applies_to: [ari, clara]
when:
  payer: calloway
  cpt_in: [70551, 72148, 73721]
require:
  prior_auth.valid: true
  prior_auth.npi: claim.rendering_npi   # see NPI-03
on_fail:
  action: hold_claim
  route_to: human_checkpoint
source:
  doc: "Calloway provider manual, section 4.2"
  effective: 2026-07-01
owner: Jessica Moore
approved_by: Dr. Michael Grant`,
    pending: {
      approval: "AP-2041",
      summary: "Add MRI codes 70553 and 72158 to the Calloway list",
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
    latest: {
      id: "DR-8841207",
      when: "Today 11:02",
      agent: "clara",
      text: "Held claim for 72148: no valid prior auth on file",
      outcome: "Routed to a person",
    },
  },
  {
    id: "TF-01",
    name: "Timely filing",
    kind: "Hard rule",
    workspace: "rcm",
    status: "In force",
    agents: ["clara"],
    cited7d: 4112,
    yaml: `id: TF-01
name: Timely filing
bundle: rcm-us-2026.11.3
applies_to: [clara]
require:
  days_since_service: "<= payer.filing_window_days"
on_fail:
  action: block_submit
  route_to: human_checkpoint
warn_at:
  days_remaining: 10
source:
  doc: "Payer contracts, filing limits table"
owner: Jessica Moore
approved_by: Dr. Michael Grant`,
    latest: {
      id: "DR-8841166",
      when: "Today 10:47",
      agent: "clara",
      text: "Submitted with 23 days left in the filing window",
      outcome: "Passed",
    },
  },
  {
    id: "NPI-03",
    name: "Rendering provider matches auth",
    kind: "Hard rule",
    workspace: "rcm",
    status: "In force",
    agents: ["ari", "clara"],
    cited7d: 1310,
    yaml: `id: NPI-03
name: Rendering provider matches auth
bundle: rcm-us-2026.11.3
applies_to: [ari, clara]
require:
  prior_auth.npi: claim.rendering_npi
on_fail:
  action: hold_claim
  reason: npi_mismatch
  route_to: human_checkpoint
source:
  doc: "CMS-1500 field 24J guidance"
owner: Jessica Moore
approved_by: Dr. Michael Grant`,
    latest: {
      id: "DR-8840932",
      when: "Today 09:58",
      agent: "ari",
      text: "Auth NPI matched rendering provider",
      outcome: "Passed",
    },
  },
  {
    id: "ELG-02",
    name: "Coverage active on date of service",
    kind: "Hard rule",
    workspace: "rcm",
    status: "In force",
    agents: ["eva"],
    cited7d: 9870,
    yaml: `id: ELG-02
name: Coverage active on date of service
bundle: rcm-us-2026.11.3
applies_to: [eva]
require:
  coverage.status: active
  coverage.start: "<= visit.date"
  coverage.end: ">= visit.date"
on_fail:
  action: notify_front_desk
  route_to: human_checkpoint
source:
  doc: "X12 270/271 eligibility response"
owner: Jessica Moore
approved_by: Dr. Michael Grant`,
    latest: {
      id: "DR-8841230",
      when: "Today 11:05",
      agent: "eva",
      text: "Coverage confirmed for visit on 2 Dec",
      outcome: "Passed",
    },
  },
  {
    id: "COD-05",
    name: "Diagnosis supports procedure",
    kind: "Hard rule",
    workspace: "rcm",
    status: "In force",
    agents: ["cody"],
    cited7d: 3560,
    yaml: `id: COD-05
name: Diagnosis supports procedure
bundle: rcm-us-2026.11.3
applies_to: [cody]
require:
  icd10_supports_cpt: true
  modifier_valid: true
on_fail:
  action: query_coder
  route_to: human_checkpoint
source:
  doc: "NCCI edits and payer LCD policies"
owner: Jessica Moore
approved_by: Dr. Michael Grant`,
    latest: {
      id: "DR-8841101",
      when: "Today 10:31",
      agent: "cody",
      text: "Modifier 59 not supported by the record; sent to a coder",
      outcome: "Routed to a person",
    },
  },
  {
    id: "DEN-04",
    name: "Retro-auth before appeal",
    kind: "Hard rule",
    workspace: "rcm",
    status: "New rule in review",
    agents: ["victor"],
    cited7d: 0,
    yaml: `id: DEN-04
name: Retro-auth before appeal
bundle: rcm-us-2026.11.3   # not yet in force
applies_to: [victor]
when:
  denial.code: CO-197
require:
  check: retro_auth_window(payer, date_of_service)
then:
  if_open: request_retro_auth
  else: draft_appeal
source:
  learned: motivation-engine/PAT-0042
  evidence: "212 of 260 expert-handled cases"
owner: Jessica Moore
approval: AP-2038   # waiting for Dr. Michael Grant`,
    pending: {
      approval: "AP-2038",
      summary: "New rule learned by the Motivation Engine (PAT-0042)",
      diff: [
        { t: "+", s: "when:" },
        { t: "+", s: "  denial.code: CO-197" },
        { t: "+", s: "require:" },
        { t: "+", s: "  check: retro_auth_window(payer, date_of_service)" },
        { t: "+", s: "then:" },
        { t: "+", s: "  if_open: request_retro_auth" },
        { t: "+", s: "  else: draft_appeal" },
      ],
    },
    latest: {
      id: "SH-0042-118",
      when: "Today 09:40",
      agent: "victor",
      text: "Shadow test: would have requested retro-auth instead of appealing",
      outcome: "Shadow only",
    },
  },
  {
    id: "auth_validity",
    name: "Prior auth confidence",
    kind: "Threshold",
    workspace: "rcm",
    status: "In force",
    agents: ["ari"],
    cited7d: 212,
    yaml: `id: auth_validity
name: Prior auth confidence
bundle: rcm-us-2026.11.3
applies_to: [ari]
min: 0.85
below_min:
  route_to: human_checkpoint
measured_on: last 30 days of expert reviews
owner: Jessica Moore
approved_by: Dr. Michael Grant`,
    latest: {
      id: "DR-8841188",
      when: "Today 10:52",
      agent: "ari",
      text: "Confidence 0.81 on auth match; sent to a person",
      outcome: "Routed to a person",
    },
  },
  {
    id: "eligibility_match",
    name: "Member match confidence",
    kind: "Threshold",
    workspace: "rcm",
    status: "In force",
    agents: ["eva"],
    cited7d: 9870,
    yaml: `id: eligibility_match
name: Member match confidence
bundle: rcm-us-2026.11.3
applies_to: [eva]
min: 0.90
below_min:
  action: reverify_coverage
measured_on: last 30 days of expert reviews
owner: Jessica Moore
approved_by: Dr. Michael Grant`,
    latest: {
      id: "DR-8841230",
      when: "Today 11:05",
      agent: "eva",
      text: "Match 0.97; no re-verification needed",
      outcome: "Passed",
    },
  },
  {
    id: "TEL-07",
    name: "Auto-credit limit",
    kind: "Hard rule",
    workspace: "telecom",
    status: "In force",
    agents: ["tm-billing"],
    cited7d: 388,
    yaml: `id: TEL-07
name: Auto-credit limit
bundle: telco-2026.11.1
applies_to: [tm-billing]
require:
  credit.amount: "<= 250"
  credit.currency: USD
on_fail:
  route_to: human_checkpoint
source:
  doc: "Velora retention policy v6"
owner: Jessica Moore
approved_by: Nadia Shah   # Super Admin override, logged`,
    latest: {
      id: "DR-7720419",
      when: "Today 10:14",
      agent: "tm-billing",
      text: "Credit of $310 requested; above limit, sent to a person",
      outcome: "Routed to a person",
    },
  },
  {
    id: "TEL-11",
    name: "Plan eligibility",
    kind: "Hard rule",
    workspace: "telecom",
    status: "In force",
    agents: ["tm-sales"],
    cited7d: 6340,
    yaml: `id: TEL-11
name: Plan eligibility
bundle: telco-2026.11.1
applies_to: [tm-sales]
require:
  plan in subscriber.eligible_plans: true
  credit_check: passed
on_fail:
  action: offer_alternatives
source:
  doc: "Velora product catalogue, Nov 2026"
owner: Jessica Moore
approved_by: Linda Tran`,
    latest: {
      id: "DR-7720588",
      when: "Today 11:12",
      agent: "tm-sales",
      text: "Offered Unlimited Plus; subscriber eligible",
      outcome: "Passed",
    },
  },
  {
    id: "TEL-15",
    name: "Discount cap",
    kind: "Hard rule",
    workspace: "telecom",
    status: "In force",
    agents: ["tm-sales"],
    cited7d: 6340,
    yaml: `id: TEL-15
name: Discount cap
bundle: telco-2026.11.1
applies_to: [tm-sales]
require:
  discount.percent: "<= 20"
on_fail:
  action: block
  guardrail: governance-sentinel   # counts as a guardrail block
source:
  doc: "Velora pricing policy, section 3"
owner: Jessica Moore
approved_by: Linda Tran`,
    latest: {
      id: "DR-7720601",
      when: "Today 11:20",
      agent: "tm-sales",
      text: "Discount of 30% blocked; above policy limit",
      outcome: "Blocked",
    },
  },
  {
    id: "dispute_confidence",
    name: "Dispute confidence",
    kind: "Threshold",
    workspace: "telecom",
    status: "In force",
    agents: ["tm-billing"],
    cited7d: 388,
    yaml: `id: dispute_confidence
name: Dispute confidence
bundle: telco-2026.11.1
applies_to: [tm-billing]
min: 0.80
below_min:
  route_to: human_checkpoint
measured_on: last 30 days of expert reviews
owner: Jessica Moore
approved_by: Linda Tran`,
    latest: {
      id: "DR-7720419",
      when: "Today 10:14",
      agent: "tm-billing",
      text: "Confidence 0.74; dispute escalated",
      outcome: "Routed to a person",
    },
  },
];
