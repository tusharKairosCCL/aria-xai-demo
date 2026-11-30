// Agent health for the demo, worked out from each agent's sample figures against illustrative targets.
import type { AgentRunState } from "@/lib/app-state";
import type { Teammate } from "@/lib/aria-data";

export const TARGETS = {
  /** Escalated to a person, % of decisions: at or below. */
  escalated: 12,
  /** Expert agreement, %: at or above. */
  agreement: 93,
  /** Guardrail blocks in 7 days: at or below. */
  blocks: 2,
} as const;

export type Health = "Healthy" | "Watch" | "Needs attention" | "Paused" | "Stopped";

export function agentHealth(t: Teammate, run: AgentRunState = "Running") {
  const reasons: string[] = [];
  const s = t.sample;
  if (s.escalated > TARGETS.escalated)
    reasons.push(`Escalation ${s.escalated}%, target ${TARGETS.escalated}% or less`);
  if (s.decisions > 0 && s.agreement < TARGETS.agreement)
    reasons.push(`Expert agreement ${s.agreement}%, target ${TARGETS.agreement}%`);
  if (s.blocks > TARGETS.blocks)
    reasons.push(`${s.blocks} guardrail blocks this week, usual is ${TARGETS.blocks} or fewer`);
  let health: Health =
    reasons.length === 0 ? "Healthy" : reasons.length === 1 ? "Watch" : "Needs attention";
  if (run !== "Running") health = run;
  return { health, reasons };
}

/** Illustrative daily series for the last 7 days, oldest first. */
const ESC_TREND: Record<string, number[]> = {
  clara: [12.4, 12.0, 11.6, 11.3, 11.1, 10.8, 11.0],
  eva: [4.6, 4.4, 4.3, 4.1, 4.0, 3.9, 4.0],
  ari: [12.1, 12.8, 13.2, 13.9, 14.3, 14.1, 14.0],
  cody: [7.9, 7.6, 7.4, 7.2, 7.1, 7.0, 7.0],
  victor: [12.6, 12.2, 11.9, 11.5, 11.3, 11.1, 11.0],
  "tm-sales": [9.8, 9.5, 9.4, 9.1, 8.9, 9.0, 9.0],
  "tm-billing": [13.2, 14.0, 14.9, 15.6, 16.1, 16.8, 17.0],
};
const DAILY_SHAPE = [0.13, 0.15, 0.14, 0.16, 0.15, 0.12, 0.15];

export function trends(t: Teammate) {
  return {
    decisions: DAILY_SHAPE.map((f) => Math.round(f * t.sample.decisions)),
    escalated: ESC_TREND[t.id] ?? Array(7).fill(t.sample.escalated),
  };
}
