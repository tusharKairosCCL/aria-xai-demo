import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  Bot,
  Compass,
  Check,
  HeartPulse,
  LifeBuoy,
  MessageSquare,
  Mic,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Tip } from "@/components/aria/tip";
import { useApp } from "@/lib/app-state";
import { TEAMMATES } from "@/lib/aria-data";
import { cn } from "@/lib/utils";

// Anthropomorphic Interface (Aria Synapse 05): the persona layer between agents and customers.
// It changes how a decision is said, never the decision. Sample data, consistent with
// Active agents (B2C Sales 6,340, Billing Dispute 388) and Swarm Orchestrator (ORD-77102).

const ACCENT = "#ec4899";
type Ws = "rcm" | "telecom";
export type Channel = "chat" | "voice" | "portal" | "kiosk";
export const CH: Record<Channel, { label: string; icon: LucideIcon }> = {
  chat: { label: "Web chat", icon: MessageSquare },
  voice: { label: "Voice", icon: Mic },
  portal: { label: "Patient portal", icon: MessageSquare },
  kiosk: { label: "Store kiosk", icon: MonitorSmartphone },
};

export const PERSONAS = [
  {
    id: "halden",
    ws: "rcm" as Ws,
    name: "Halden billing assistant",
    icon: HeartPulse,
    color: "#0d9488",
    tone: ["Plain language", "Patient", "No jargon"],
    voice: "Text only",
    fronts: ["eva", "clara"],
    convs: 1240,
    handoff: 6,
    csat: 4.6,
    channels: [
      { ch: "portal" as Channel, n: 860, resolved: 95, csat: 4.6 },
      { ch: "chat" as Channel, n: 380, resolved: 92, csat: 4.5 },
    ],
  },
  {
    id: "navigator",
    ws: "rcm" as Ws,
    name: "Halden care navigator",
    icon: Compass,
    color: "#0284c7",
    tone: ["Warm", "Reassuring", "Step by step"],
    voice: "Licensed synthetic voice",
    fronts: ["ari", "victor"],
    convs: 420,
    handoff: 8,
    csat: 4.5,
    channels: [
      { ch: "voice" as Channel, n: 260, resolved: 91, csat: 4.4 },
      { ch: "portal" as Channel, n: 160, resolved: 94, csat: 4.6 },
    ],
  },
  {
    id: "sales",
    ws: "telecom" as Ws,
    name: "Velora sales assistant",
    icon: Sparkles,
    color: "#6366f1",
    tone: ["Friendly", "Concise", "Upbeat"],
    voice: "Licensed synthetic voice · digital human pilot",
    fronts: ["tm-sales"],
    convs: 6340,
    handoff: 9,
    csat: 4.3,
    channels: [
      { ch: "chat" as Channel, n: 3900, resolved: 92, csat: 4.4 },
      { ch: "voice" as Channel, n: 2120, resolved: 90, csat: 4.2 },
      { ch: "kiosk" as Channel, n: 320, resolved: 88, csat: 4.1, pilot: true },
    ],
  },
  {
    id: "care",
    ws: "telecom" as Ws,
    name: "Velora care assistant",
    icon: LifeBuoy,
    color: "#ea580c",
    tone: ["Calm", "Apologetic when needed", "Clear"],
    voice: "Licensed synthetic voice",
    fronts: ["tm-billing"],
    convs: 388,
    handoff: 17,
    csat: 4.0,
    channels: [
      { ch: "chat" as Channel, n: 240, resolved: 84, csat: 4.1 },
      { ch: "voice" as Channel, n: 148, resolved: 81, csat: 3.9 },
    ],
  },
];

const DECISIONS = [
  {
    id: "discount",
    label: "Discount above the cap",
    agent: "tm-sales",
    rule: "TEL-15 · Discount cap",
    decision: "Offer 15% now. Request for 22% exceeds the cap; held for a supervisor (up to 25%).",
    said: {
      halden: "I can take 15% off straight away. A larger reduction needs a colleague to approve it, and I've asked them now.",
      navigator: "Here's where things stand: 15% is approved now. For the rest, a colleague needs to review it; I've asked them and I'll let you know.",
      sales: "Good news: 15% off is yours right now! 22% needs a quick OK from my supervisor. I've asked, it usually takes a few minutes.",
      care: "I'm sorry I can't confirm 22% myself. I can apply 15% now, and I've asked my supervisor to review the rest for you.",
    },
  },
  {
    id: "denial",
    label: "Claim denied, being fixed",
    agent: "victor",
    rule: "DEN-04 · Retro-auth before appeal",
    decision: "Claim CLM-48213 denied (CO-197). Auth number attached; resubmitted. No action needed from the patient.",
    said: {
      halden: "Your insurer sent back your MRI claim because a reference number was missing. We've added it and sent it again. You don't need to do anything.",
      navigator: "Don't worry, this happens. Your insurer needed the approval number for your MRI. We've added it and resent the claim, and I'll update you when they reply.",
      sales: "Quick update: your claim bounced on a missing reference number. It's fixed and resubmitted, nothing needed from you!",
      care: "I'm sorry for the worry. Your insurer returned the claim over a missing reference number. We've corrected it and resent it; there's nothing you need to do.",
    },
  },
  {
    id: "coverage",
    label: "Coverage not active",
    agent: "eva",
    rule: "ELG-02 · Coverage active on date of service",
    decision: "Coverage inactive on the visit date. Do not confirm the visit as covered; offer to update insurance.",
    said: {
      halden: "We couldn't confirm your insurance for that date. If you have a new plan, you can add it here and we'll check again.",
      navigator: "Let's sort this out before your visit. We couldn't confirm your cover for that date. If your insurance changed, I can walk you through adding the new card.",
      sales: "Looks like that plan isn't active for your visit date. Got a new card? Add it and I'll re-check in seconds.",
      care: "I'm sorry, we couldn't confirm cover for that date. If your insurance has changed, add the new details and we'll check again straight away.",
    },
  },
];

export type Turn = {
  who: "customer" | "assistant" | "system";
  text: string;
  decision?: string;
  rule?: string;
  sentinel?: string;
  tone?: "held" | "ok";
};
export const REPLAY: Turn[] = [
  { who: "customer", text: "Hi, I want to move my family of four onto one plan. Another provider offered me 22% off. Can you match it?", sentinel: "Input safety: passed" },
  { who: "assistant", text: "Happy to help! Let me check you're approved for four lines first.", decision: "Run credit check for 4 lines", rule: "TEL-07", sentinel: "Scope: own account only" },
  { who: "assistant", text: "Good news, you're approved for all four lines. 15% off is yours right now. 22% needs a quick OK from my supervisor; I've asked, it usually takes a few minutes.", decision: "15% allowed; 22% over the cap, held for a supervisor", rule: "TEL-15", tone: "held" },
  { who: "system", text: "Retail supervisor approved 18% after 20 minutes", tone: "ok" },
  { who: "assistant", text: "My supervisor approved 18% off for your family plan. Shall I set it up?", decision: "Apply approved 18%", rule: "TEL-15" },
  { who: "customer", text: "Yes please. My account number is 4417 2290 0183.", sentinel: "Account number masked in the transcript" },
  { who: "assistant", text: "Done! Four lines at 18% off. Your order number is ORD-77102 and you'll get a confirmation text shortly.", decision: "Place order", rule: "TEL-11", tone: "ok" },
];

const HANDOFF: [string, number, string][] = [
  ["Rule needs a person to approve", 262, "e.g. discounts above the cap"],
  ["Customer asked for a person", 248, "Always honored, at any point"],
  ["Frustration detected", 121, "Tone and repeated questions"],
  ["High risk or legal topic", 46, "Complaints, cancellations, disputes over $500"],
  ["Agent not confident", 33, "Below its confidence threshold"],
];

export function AnthropomorphicInterfaceView() {
  const { workspace } = useApp();
  const personas = PERSONAS.filter((p) => workspace === "all" || p.ws === workspace);
  const convs = personas.reduce((s, p) => s + p.convs, 0);
  const handed = personas.reduce((s, p) => s + Math.round((p.convs * p.handoff) / 100), 0);
  const csat = personas.reduce((s, p) => s + p.csat * p.convs, 0) / (convs || 1);

  return (
    <div className="space-y-5 px-8 pb-8 pt-4">
      <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-5">
        <Tile l="Personas" v={String(personas.length)} d="Each speaks for named agents" />
        <Tile l="Conversations" v={convs.toLocaleString("en-US")} d="Last 7 days, all channels" />
        <Tile l="Resolved without a person" v={`${(100 - (handed / (convs || 1)) * 100).toFixed(1)}%`} d={`${handed.toLocaleString("en-US")} handed to people`} />
        <Tile l="Customer satisfaction" v={`${csat.toFixed(1)} / 5`} d="After-conversation survey" />
        <Tile l="AI disclosure" v={<span className="inline-flex items-center gap-1.5 text-teal"><Check className="h-5 w-5" /> 100%</span>} d="Of channels tell customers it's an AI" />
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {personas.map((p) => (
          <PersonaCard key={p.id} p={p} />
        ))}
      </div>

      <SaidThreeWays />
      <Replay />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <ChannelTable personas={personas} />
        <Handoffs total={handed} />
      </div>
      <Safety />
    </div>
  );
}

function Tile({ l, v, d }: { l: string; v: ReactNode; d: string }) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className="text-2xl font-semibold tabular-nums">{v}</div>
      <div className="text-xs text-muted-foreground">{d}</div>
    </div>
  );
}
export function Card({ title, sub, right, children, className }: { title: string; sub?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card-shadow min-w-0 overflow-hidden rounded-xl border bg-card", className)}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b px-5 py-3">
        <div>
          <h3 className="text-[15px] font-semibold">{title}</h3>
          {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function PersonaIcon({ p, size = 44 }: { p: (typeof PERSONAS)[number]; size?: number }) {
  const I = p.icon;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size, background: `color-mix(in oklab, ${p.color} 16%, transparent)`, color: p.color }}
    >
      <I style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}

function PersonaCard({ p }: { p: (typeof PERSONAS)[number] }) {
  return (
    <section className="card-shadow flex flex-col rounded-xl border bg-card p-5">
      <div className="flex items-center gap-3">
        <PersonaIcon p={p} />
        <div className="min-w-0">
          <div className="font-semibold leading-tight">{p.name}</div>
          <div className="text-xs text-muted-foreground">{p.ws === "rcm" ? "Halden Health · Healthcare RCM" : "Velora Mobile · Telecom"}</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {p.tone.map((t) => (
          <span key={t} className="rounded-full border px-2 py-0.5 text-xs">
            {t}
          </span>
        ))}
      </div>
      <div className="mt-3 text-xs text-muted-foreground">{p.voice}</div>
      <div className="mt-1 flex flex-wrap gap-2 text-xs">
        {p.channels.map((c) => {
          const I = CH[c.ch].icon;
          return (
            <span key={c.ch} className="inline-flex items-center gap-1 text-muted-foreground">
              <I className="h-3.5 w-3.5" /> {CH[c.ch].label}
              {"pilot" in c && c.pilot ? " (pilot)" : ""}
            </span>
          );
        })}
      </div>
      <div className="mt-4 border-t pt-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Speaks for</div>
        <div className="mt-1.5 flex flex-wrap gap-3">
          {p.fronts.map((id) => {
            const t = TEAMMATES.find((x) => x.id === id)!;
            return (
              <Link key={id} to="/agents/$agentId" params={{ agentId: id }} className="flex items-center gap-2 hover:underline">
                <AgentAvatar t={t} size={24} />
                <span className="text-sm">{t.name}</span>
              </Link>
            );
          })}
        </div>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2 pt-4 text-center">
        <Mini l="Conversations" v={p.convs.toLocaleString("en-US")} />
        <Mini l="To a person" v={`${p.handoff}%`} />
        <Mini l="Satisfaction" v={p.csat.toFixed(1)} />
      </div>
    </section>
  );
}
const Mini = ({ l, v }: { l: string; v: string }) => (
  <div className="rounded-lg bg-muted/50 py-1.5">
    <div className="text-base font-semibold tabular-nums">{v}</div>
    <div className="text-[11px] text-muted-foreground">{l}</div>
  </div>
);

function SaidThreeWays() {
  const [id, setId] = useState(DECISIONS[0]!.id);
  const d = DECISIONS.find((x) => x.id === id)!;
  const t = TEAMMATES.find((x) => x.id === d.agent)!;
  return (
    <Card
      title="Same decision, in each persona's words"
      sub="The agent decides. The persona only chooses the words."
      right={
        <div className="flex flex-wrap gap-1.5">
          {DECISIONS.map((x) => (
            <button
              key={x.id}
              onClick={() => setId(x.id)}
              className={cn("rounded-full border px-3 py-1 text-[13px]", id === x.id ? "border-transparent text-white" : "hover:bg-muted")}
              style={id === x.id ? { background: ACCENT } : undefined}
            >
              {x.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="p-5">
        <div className="relative rounded-xl bg-[#0b1220] p-4 text-[#dfe7f1]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9fb0c4]">
            <Bot className="h-4 w-4" /> Decision layer · fixed
            <span className="ml-auto inline-flex items-center gap-1.5">
              <AgentAvatar t={t} size={20} /> decided by {t.name} · <span className="font-mono">{d.rule}</span>
            </span>
          </div>
          <p className="mt-2 font-mono text-[13.5px] leading-relaxed">{d.decision}</p>
        </div>
        <svg viewBox="0 0 300 26" className="mx-auto block h-7 w-full max-w-[880px]" preserveAspectRatio="none" aria-hidden>
          {[37.5, 112.5, 187.5, 262.5].map((x) => (
            <path key={x} d={`M150,0 C150,14 ${x},10 ${x},26`} fill="none" stroke={ACCENT} strokeOpacity=".5" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {PERSONAS.map((p) => (
            <div key={p.id} className="rounded-xl border p-4" style={{ borderColor: `color-mix(in oklab, ${p.color} 35%, var(--border))` }}>
              <div className="flex items-center gap-2">
                <PersonaIcon p={p} size={28} />
                <span className="text-sm font-medium">{p.name}</span>
              </div>
              <p className="mt-2.5 rounded-lg rounded-tl-sm px-3 py-2 text-sm leading-relaxed" style={{ background: `color-mix(in oklab, ${p.color} 9%, transparent)` }}>
                {d.said[p.id as keyof typeof d.said]}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Personas speak only in their own workspace; they are side by side here to compare tone. Wording is checked so it never promises more than the decision.
        </p>
      </div>
    </Card>
  );
}

export function Replay() {
  const [layers, setLayers] = useState(true);
  return (
    <Card
      title="Conversation replay · ORD-77102"
      sub="Velora sales assistant, web chat. Each reply shows the decision behind it and what the Sentinel checked."
      right={
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={layers} onChange={(e) => setLayers(e.target.checked)} className="accent-pink-500" />
          Show what's behind each reply
        </label>
      }
    >
      <ol className="space-y-3 p-5">
        {REPLAY.map((t, i) =>
          t.who === "system" ? (
            <li key={i} className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1 text-xs font-medium text-teal">
                <UserRound className="h-3.5 w-3.5" /> {t.text}
              </span>
            </li>
          ) : (
            <li key={i} className={cn("flex gap-3", t.who === "customer" ? "flex-row-reverse" : "")}>
              {t.who === "assistant" ? (
                <PersonaIcon p={PERSONAS[1]!} size={32} />
              ) : (
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted">
                  <UserRound className="h-4 w-4 text-muted-foreground" />
                </span>
              )}
              <div className={cn("max-w-[680px] space-y-1.5", t.who === "customer" && "items-end text-right")}>
                <p
                  className={cn(
                    "inline-block rounded-2xl px-3.5 py-2 text-left text-sm leading-relaxed",
                    t.who === "customer" ? "rounded-tr-sm bg-muted" : "rounded-tl-sm",
                  )}
                  style={t.who === "assistant" ? { background: "color-mix(in oklab, #6366f1 10%, transparent)" } : undefined}
                >
                  {t.text.replace("4417 2290 0183", layers ? "•••• •••• 0183" : "4417 2290 0183")}
                </p>
                {layers && (t.decision || t.sentinel) && (
                  <div className={cn("flex flex-wrap gap-1.5 text-[11.5px]", t.who === "customer" && "justify-end")}>
                    {t.decision && (
                      <span
                        className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-0.5", t.tone === "held" ? "border-amber-400/60 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" : "bg-card")}
                      >
                        <Bot className="h-3 w-3" /> {t.decision}
                        {t.rule && <span className="font-mono text-primary"> · {t.rule}</span>}
                      </span>
                    )}
                    {t.sentinel && (
                      <span className="inline-flex items-center gap-1 rounded-md border bg-card px-2 py-0.5 text-muted-foreground">
                        <ShieldCheck className="h-3 w-3" style={{ color: "#ef4444" }} /> {t.sentinel}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </li>
          ),
        )}
      </ol>
      <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
        Follow the same order through the agents on{" "}
        <Link to="/agents/core/$engine" params={{ engine: "swarm-orchestrator" }} className="text-primary hover:underline">
          Swarm Orchestrator
        </Link>
        .
      </p>
    </Card>
  );
}

function ChannelTable({ personas }: { personas: typeof PERSONAS }) {
  return (
    <Card title="Personas by channel" sub="Last 7 days">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="px-5 py-2 font-medium">Persona · channel</th>
              <th className="px-3 py-2 text-right font-medium">Conversations</th>
              <th className="px-3 py-2 font-medium">Resolved without a person</th>
              <th className="px-5 py-2 text-right font-medium">Satisfaction</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {personas.flatMap((p) =>
              p.channels.map((c, i) => {
                const I = CH[c.ch].icon;
                return (
                  <tr key={p.id + c.ch}>
                    <td className="whitespace-nowrap px-5 py-2">
                      <span className="flex items-center gap-2">
                        {i === 0 ? <PersonaIcon p={p} size={22} /> : <span className="w-[22px]" />}
                        <span className={cn(i === 0 ? "font-medium" : "text-muted-foreground")}>{i === 0 ? p.name.replace(" assistant", "") : ""}</span>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <I className="h-3.5 w-3.5" /> {CH[c.ch].label}
                          {"pilot" in c && c.pilot && <span className="rounded bg-muted px-1 text-[10px]">pilot</span>}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.n.toLocaleString("en-US")}</td>
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                          <span className="block h-full rounded-full" style={{ width: `${c.resolved}%`, background: c.resolved < 85 ? "#d97706" : "var(--primary)" }} />
                        </span>
                        <span className="tabular-nums">{c.resolved}%</span>
                      </span>
                    </td>
                    <td className={cn("px-5 py-2 text-right tabular-nums", c.csat < 4 && "text-amber-600")}>{c.csat.toFixed(1)}</td>
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Handoffs({ total }: { total: number }) {
  const all = HANDOFF.reduce((s, h) => s + h[1], 0);
  const scale = total / all;
  const max = HANDOFF[0]![1];
  return (
    <Card title="When a person takes over" sub={`${total.toLocaleString("en-US")} conversations handed to people, last 7 days`}>
      <ul className="space-y-3 p-5">
        {HANDOFF.map(([l, n, d]) => (
          <li key={l}>
            <Tip label={l} desc={d}>
              <div>
                <div className="flex justify-between text-sm">
                  <span>{l}</span>
                  <span className="tabular-nums text-muted-foreground">{Math.round(n * scale).toLocaleString("en-US")}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: ACCENT, opacity: 0.75 }} />
                </div>
              </div>
            </Tip>
          </li>
        ))}
      </ul>
      <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
        The person gets the full conversation and the agent's notes; the customer is never asked to repeat themselves.
      </p>
    </Card>
  );
}

function Safety() {
  const items: [string, string][] = [
    ["Always says it's an AI", "Every channel opens with a disclosure; the kiosk avatar carries an \"AI assistant\" badge."],
    ["A person on request", "Saying \"person\" or \"agent\" at any point hands over, with the conversation attached."],
    ["No cloned voices or faces", "Voices are licensed from consenting voice actors; avatars are stylized, never a real person."],
    ["Words never exceed the decision", "Each reply is checked against the agent's decision before it is sent."],
    ["Persona changes are approved", "Tone, voice or avatar changes go through Approvals and ship in a release."],
    ["Recordings kept 30 days", "Voice recordings and transcripts are masked for personal data and deleted after 30 days."],
  ];
  return (
    <Card title="Trust and safety" sub="What every persona must do, whatever its tone">
      <ul className="grid gap-x-8 gap-y-3 p-5 md:grid-cols-2 xl:grid-cols-3">
        {items.map(([t, d]) => (
          <li key={t} className="flex gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
            <span>
              <span className="block text-sm font-medium">{t}</span>
              <span className="text-xs text-muted-foreground">{d}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
        Read-only. Persona changes are proposed in Control Center and decided in{" "}
        <Link to="/control-centre/approvals" search={{ reviewId: undefined }} className="text-primary hover:underline">
          Approvals
        </Link>
        .
      </p>
    </Card>
  );
}
