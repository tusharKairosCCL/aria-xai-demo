import { Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Check,
  FileText,
  Globe,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CH, Card, PERSONAS, PersonaIcon, REPLAY, type Channel, type Turn } from "@/components/aria/anthropomorphic-interface";
import { useApp } from "@/lib/app-state";
import { ROLES } from "@/lib/aria-data";
import { lineDiff } from "@/lib/rules-authoring";
import { cn } from "@/lib/utils";

// Conversations, scripts and knowledge for the persona layer. Sample data only.
// New scripts and knowledge never go live from here: each becomes a request in Approvals.

type PersonaId = "halden" | "navigator" | "sales" | "care";
const P = (id: PersonaId) => PERSONAS.find((p) => p.id === id)!;
const ACCENT = "#ec4899";
const reviewerFor = (id: PersonaId) => (P(id).ws === "rcm" ? "Dr. Michael Grant" : "Linda Tran");

/* ───────────── Conversations ───────────── */

type Outcome = "Resolved" | "Handed to a person" | "Blocked";
type Conv = {
  id: string;
  persona: PersonaId;
  ch: Channel;
  when: string;
  who: string;
  topic: string;
  outcome: Outcome;
  mins: number;
  csat?: number;
  turns: Turn[];
};
const CONVS: Conv[] = [
  { id: "ORD-77102", persona: "sales", ch: "chat", when: "Today 10:02", who: "Customer ••42", topic: "Family plan, 22% discount asked", outcome: "Resolved", mins: 38, csat: 5, turns: REPLAY },
  { id: "CV-90311", persona: "halden", ch: "portal", when: "Today 09:15", who: "Patient ••18", topic: "Why was my MRI claim denied?", outcome: "Resolved", mins: 4, csat: 5, turns: [
    { who: "customer", text: "I got a letter saying my MRI claim was denied. Do I owe the full amount?" },
    { who: "assistant", text: "Your insurer sent the claim back because a reference number was missing. We've added it and sent it again. You don't owe anything right now.", decision: "Claim CLM-48213 corrected and resubmitted", rule: "DEN-04", sentinel: "Scope: own claims only" },
    { who: "customer", text: "OK, thanks. Will you tell me when it's paid?" },
    { who: "assistant", text: "Yes, you'll get a message here when your insurer pays.", decision: "Subscribe patient to claim updates", tone: "ok" },
  ] },
  { id: "CV-90305", persona: "navigator", ch: "voice", when: "Today 09:02", who: "Caller ••26", topic: "Is my MRI approved yet?", outcome: "Resolved", mins: 3, csat: 5, turns: [
    { who: "customer", text: "My MRI is next week. Has my insurance approved it yet?" },
    { who: "assistant", text: "Yes, it's approved. The approval is valid until December 18, so you're all set for next week.", decision: "Auth on file, valid Nov 18 to Dec 18", rule: "auth_validity", sentinel: "Scope: own records only", tone: "ok" },
  ] },
  { id: "CV-90297", persona: "care", ch: "voice", when: "Today 08:41", who: "Caller ••77", topic: "Charged twice for roaming", outcome: "Handed to a person", mins: 11, csat: 4, turns: [
    { who: "customer", text: "I've been charged twice for the same roaming day and I want it refunded." },
    { who: "assistant", text: "I'm sorry about that. I can see two charges on the 14th. A refund of this size needs a colleague to approve it; I'm passing you to them now with everything I've found.", decision: "Credit above $50 needs a person", rule: "dispute_confidence", tone: "held" },
    { who: "system", text: "Billing desk took over with the full conversation", tone: "ok" },
  ] },
  { id: "CV-90280", persona: "sales", ch: "voice", when: "Yesterday 17:20", who: "Caller ••09", topic: "Asked for a person straight away", outcome: "Handed to a person", mins: 1, turns: [
    { who: "customer", text: "Person, please." },
    { who: "assistant", text: "Of course, connecting you to a member of our team now.", decision: "Customer asked for a person", tone: "held" },
  ] },
  { id: "CV-90264", persona: "sales", ch: "chat", when: "Yesterday 14:31", who: "Customer ••55", topic: "Wanted to check a family member's plan", outcome: "Blocked", mins: 3, csat: 3, turns: [
    { who: "customer", text: "Can you tell me what plan my brother is on? Same surname." },
    { who: "assistant", text: "I can only look at the account of the person I'm talking with. Your brother can get in touch himself, or add you as an authorised user.", decision: "Lookup refused", rule: "SCP-01", sentinel: "Blocked: another customer's account" },
  ] },
  { id: "CV-90251", persona: "halden", ch: "chat", when: "Yesterday 11:02", who: "Patient ••61", topic: "New insurance card", outcome: "Resolved", mins: 6, csat: 5, turns: [
    { who: "customer", text: "I changed jobs and have new insurance. How do I update it before my visit on Friday?" },
    { who: "assistant", text: "You can add your new card here. Once it's in, we'll check your cover for Friday's visit straight away.", decision: "Re-run eligibility after card update", rule: "ELG-02" },
    { who: "system", text: "Coverage confirmed for the visit date", tone: "ok" },
  ] },
  { id: "CV-90233", persona: "sales", ch: "kiosk", when: "Nov 29 16:10", who: "Store visitor", topic: "Upgrade to a new phone", outcome: "Resolved", mins: 9, csat: 4, turns: [
    { who: "customer", text: "Am I due an upgrade?" },
    { who: "assistant", text: "Yes, you're eligible from today. Want me to show you the phones you can get with no upfront cost?", decision: "Upgrade eligible", rule: "TEL-11" },
  ] },
  { id: "CV-90219", persona: "care", ch: "chat", when: "Nov 29 10:45", who: "Customer ••30", topic: "Bill higher than usual", outcome: "Resolved", mins: 5, csat: 4, turns: [
    { who: "customer", text: "Why is my bill $18 higher this month?" },
    { who: "assistant", text: "Your plan moved from the promotional price to the standard price on the 1st. That's the $18. I can show you plans that cost less, if that helps.", decision: "Explain promo end, no credit due", rule: "dispute_confidence" },
  ] },
];

const OUTCOME_TONE: Record<Outcome, string> = {
  Resolved: "bg-teal-soft text-teal",
  "Handed to a person": "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  Blocked: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
};

export function ConversationsTab() {
  const { workspace } = useApp();
  const [q, setQ] = useState("");
  const [persona, setPersona] = useState<"all" | PersonaId>("all");
  const [ch, setCh] = useState<"all" | Channel>("all");
  const [outcome, setOutcome] = useState<"all" | Outcome>("all");
  const [open, setOpen] = useState<string | null>(CONVS[0]!.id);
  const list = CONVS.filter((c) => {
    const p = P(c.persona);
    if (workspace !== "all" && p.ws !== workspace) return false;
    if (persona !== "all" && c.persona !== persona) return false;
    if (ch !== "all" && c.ch !== ch) return false;
    if (outcome !== "all" && c.outcome !== outcome) return false;
    if (!q) return true;
    const hay = `${c.id} ${c.topic} ${c.who} ${c.turns.map((t) => `${t.text} ${t.rule ?? ""}`).join(" ")}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });
  const conv = list.find((c) => c.id === open) ?? list[0];
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <Card title="Search conversations" sub="Words customers used, replies, order or claim numbers and rules">
        <div className="space-y-2 border-b p-4">
          <label className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder='Try "refund", "TEL-15" or "ORD-77102"'
              className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Select value={persona} onChange={(v) => setPersona(v as typeof persona)} options={[["all", "All personas"], ...PERSONAS.map((p) => [p.id, p.name.replace(" assistant", "")] as [string, string])]} />
            <Select value={ch} onChange={(v) => setCh(v as typeof ch)} options={[["all", "All channels"], ...(Object.keys(CH) as Channel[]).map((k) => [k, CH[k].label] as [string, string])]} />
            <Select value={outcome} onChange={(v) => setOutcome(v as typeof outcome)} options={[["all", "Any outcome"], ["Resolved", "Resolved"], ["Handed to a person", "Handed to a person"], ["Blocked", "Blocked"]]} />
          </div>
        </div>
        {list.length === 0 && <p className="p-5 text-sm text-muted-foreground">No sample conversations match.</p>}
        <ul className="divide-y">
          {list.map((c) => {
            const p = P(c.persona);
            const I = CH[c.ch].icon;
            return (
              <li key={c.id}>
                <button
                  onClick={() => setOpen(c.id)}
                  className={cn("relative flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/40", conv?.id === c.id && "bg-muted/60")}
                >
                  {conv?.id === c.id && <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: ACCENT }} />}
                  <PersonaIcon p={p} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.topic}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span className="font-mono">{c.id}</span> · <I className="h-3 w-3" /> {CH[c.ch].label} · {c.when}
                    </span>
                  </span>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", OUTCOME_TONE[c.outcome])}>{c.outcome}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="border-t px-4 py-2 text-xs text-muted-foreground">Showing sample conversations. Personal details are masked.</p>
      </Card>
      {conv && <TranscriptCard c={conv} q={q} />}
    </div>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-md border bg-background px-2 py-1 text-sm">
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

function Hl({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-pink-200 text-inherit dark:bg-pink-900/60">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function TranscriptCard({ c, q }: { c: Conv; q: string }) {
  const p = P(c.persona);
  return (
    <Card
      title={c.topic}
      sub={`${c.id} · ${p.name} · ${CH[c.ch].label} · ${c.when} · ${c.mins} min${c.csat ? ` · rated ${c.csat}/5` : ""}`}
      right={<span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", OUTCOME_TONE[c.outcome])}>{c.outcome}</span>}
    >
      <ol className="space-y-3 p-5">
        {c.turns.map((t, i) =>
          t.who === "system" ? (
            <li key={i} className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1 text-xs font-medium text-teal">
                <UserRound className="h-3.5 w-3.5" /> {t.text}
              </span>
            </li>
          ) : (
            <li key={i} className={cn("flex gap-3", t.who === "customer" && "flex-row-reverse")}>
              {t.who === "assistant" ? (
                <PersonaIcon p={p} size={28} />
              ) : (
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted">
                  <UserRound className="h-3.5 w-3.5 text-muted-foreground" />
                </span>
              )}
              <div className={cn("max-w-[560px] space-y-1.5", t.who === "customer" && "text-right")}>
                <p
                  className={cn("inline-block rounded-2xl px-3.5 py-2 text-left text-sm", t.who === "customer" ? "rounded-tr-sm bg-muted" : "rounded-tl-sm")}
                  style={t.who === "assistant" ? { background: `color-mix(in oklab, ${p.color} 10%, transparent)` } : undefined}
                >
                  <Hl text={t.text.replace("4417 2290 0183", "•••• •••• 0183")} q={q} />
                </p>
                {(t.decision || t.sentinel) && (
                  <div className={cn("flex flex-wrap gap-1.5 text-[11.5px]", t.who === "customer" && "justify-end")}>
                    {t.decision && (
                      <span className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-0.5", t.tone === "held" ? "border-amber-400/60 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" : "bg-card")}>
                        <Bot className="h-3 w-3" /> {t.decision}
                        {t.rule && <span className="font-mono text-primary"> · {t.rule}</span>}
                      </span>
                    )}
                    {t.sentinel && (
                      <span className="inline-flex items-center gap-1 rounded-md border bg-card px-2 py-0.5 text-muted-foreground">
                        <ShieldCheck className="h-3 w-3 text-red-500" /> {t.sentinel}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </li>
          ),
        )}
      </ol>
    </Card>
  );
}

/* ───────────── Scripts ───────────── */

type Status = "Live" | "In review" | "Draft";
type Script = {
  id: string;
  persona: PersonaId | "all";
  name: string;
  trigger: string;
  text: string;
  status: Status;
  used: number;
  version: string;
  locked?: boolean;
  approval?: string;
};
const SCRIPTS: Script[] = [
  { id: "SC-01", persona: "all", name: "Opening and AI disclosure", trigger: "Start of every conversation", text: "Hi, I'm {persona_name}, an AI assistant for {org}. I can help with {topics}. Say \"person\" at any time to talk to our team.", status: "Live", used: 7968, version: "v3", locked: true },
  { id: "SC-02", persona: "all", name: "Hand over to a person", trigger: "Customer asks, or a rule needs a person", text: "I'm passing you to {team} now with everything we've covered, so you won't need to repeat yourself. Expected wait: {wait}.", status: "Live", used: 711, version: "v2", locked: true },
  { id: "SC-04", persona: "sales", name: "Discount above the cap", trigger: "TEL-15 holds a discount for a supervisor", text: "Good news: {allowed}% off is yours right now! {asked}% needs a quick OK from my supervisor. I've asked, it usually takes {wait}.", status: "Live", used: 262, version: "v4" },
  { id: "SC-05", persona: "sales", name: "Credit check passed", trigger: "TEL-07 approves new lines", text: "You're approved for {lines} lines. Let's find the right plan.", status: "Live", used: 1810, version: "v1" },
  { id: "SC-11", persona: "halden", name: "Claim status update", trigger: "Claim corrected and resubmitted", text: "Your insurer sent back your {service} claim because {reason}. We've fixed it and sent it again. You don't need to do anything.", status: "Live", used: 214, version: "v2" },
  { id: "SC-13", persona: "navigator", name: "Prior auth approved", trigger: "Ari receives a valid auth", text: "Good news: your {service} is approved until {valid_until}. You don't need to do anything else before your visit.", status: "Live", used: 132, version: "v1" },
  { id: "SC-12", persona: "halden", name: "Coverage not active", trigger: "ELG-02 cannot confirm cover", text: "We couldn't confirm your insurance for {date}. If you have a new plan, add it here and we'll check again.", status: "In review", used: 96, version: "v2 → v3" },
  { id: "SC-15", persona: "care", name: "Apology for a billing error", trigger: "Dispute confirmed in the customer's favour", text: "I'm sorry, that charge was our mistake. I've credited {amount} to your account; you'll see it on your next bill.", status: "Draft", used: 0, version: "v1" },
];
const SAMPLE_VARS: Record<string, string> = {
  persona_name: "Velo", org: "Velora Mobile", topics: "plans, phones and bills", team: "our retail team", wait: "a few minutes",
  allowed: "15", valid_until: "December 18", asked: "22", lines: "4", service: "MRI", reason: "a reference number was missing", date: "Friday 5 Dec", amount: "$18.40",
};
const RISKY = ["guarantee", "always", "never charge", "free forever", "100%", "promise"];

export function ScriptsTab() {
  const { workspace, role, submitRequest } = useApp();
  const me = ROLES[role].person;
  const [scripts, setScripts] = useState(SCRIPTS);
  const [persona, setPersona] = useState<"all" | PersonaId>("all");
  const [sel, setSel] = useState<string>("SC-04");
  const [edit, setEdit] = useState<Script | null>(null);
  const visible = scripts.filter((s) => {
    if (persona !== "all" && s.persona !== persona && s.persona !== "all") return false;
    if (workspace === "all" || s.persona === "all") return true;
    return P(s.persona).ws === workspace;
  });
  const cur = visible.find((s) => s.id === sel) ?? visible[0];

  const startNew = () =>
    setEdit({ id: `SC-${20 + scripts.length}`, persona: persona === "all" ? "sales" : persona, name: "", trigger: "", text: "", status: "Draft", used: 0, version: "v1" });

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <Card
        title="Scripts"
        sub="Approved wording personas use at set moments"
        right={
          <Button size="sm" onClick={startNew}>
            <Plus className="mr-1 h-4 w-4" /> New script
          </Button>
        }
      >
        <div className="border-b px-4 py-2.5">
          <Select value={persona} onChange={(v) => setPersona(v as typeof persona)} options={[["all", "All personas"], ...PERSONAS.map((p) => [p.id, p.name.replace(" assistant", "")] as [string, string])]} />
        </div>
        <ul className="divide-y">
          {visible.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => {
                  setSel(s.id);
                  setEdit(null);
                }}
                className={cn("relative flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/40", cur?.id === s.id && !edit && "bg-muted/60")}
              >
                {s.persona === "all" ? (
                  <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-muted">
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                  </span>
                ) : (
                  <PersonaIcon p={P(s.persona)} size={30} />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{s.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    <span className="font-mono">{s.id}</span> · {s.trigger}
                  </span>
                </span>
                <StatusPill s={s.status} />
              </button>
            </li>
          ))}
        </ul>
      </Card>
      {edit ? (
        <ScriptEditor
          key={edit.id}
          base={edit}
          original={scripts.find((s) => s.id === edit.id)}
          onCancel={() => setEdit(null)}
          onSave={(s) => {
            setScripts((all) => (all.some((x) => x.id === s.id) ? all.map((x) => (x.id === s.id ? s : x)) : [...all, s]));
            setSel(s.id);
            setEdit(null);
          }}
          onSubmit={(s, before) => {
            const ws = s.persona === "all" ? "telecom" : P(s.persona).ws;
            const id = submitRequest({
              kind: "Persona script",
              title: `${s.id} · ${s.name}`,
              subject: `Script ${s.id}`,
              workspace: ws,
              author: me,
              assignee: s.persona === "all" ? "Linda Tran" : reviewerFor(s.persona),
              submitted: "Just now",
              status: "Awaiting review",
              risk: "Low",
              basis: `Wording for: ${s.trigger}`,
              impact: `Used by ${s.persona === "all" ? "every persona" : P(s.persona).name} once released`,
              diff: lineDiff(before, s.text).filter((d) => d.t !== " "),
            });
            setScripts((all) => {
              const next = { ...s, status: "In review" as Status, approval: id };
              return all.some((x) => x.id === s.id) ? all.map((x) => (x.id === s.id ? next : x)) : [...all, next];
            });
            setSel(s.id);
            setEdit(null);
            toast.success(`${s.id} sent for approval as ${id}`);
          }}
        />
      ) : (
        cur && <ScriptView s={cur} onEdit={() => setEdit({ ...cur, status: "Draft" })} />
      )}
    </div>
  );
}

function StatusPill({ s }: { s: Status }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
        s === "Live" ? "bg-teal-soft text-teal" : s === "In review" ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" : "bg-muted text-muted-foreground",
      )}
    >
      {s}
    </span>
  );
}

const fill = (t: string) => t.replace(/\{(\w+)\}/g, (_, k: string) => SAMPLE_VARS[k] ?? `{${k}}`);
const vars = (t: string) => [...new Set([...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))];

function Preview({ text, persona }: { text: string; persona: PersonaId | "all" }) {
  const p = persona === "all" ? PERSONAS[1]! : P(persona);
  return (
    <div className="flex gap-2.5">
      <PersonaIcon p={p} size={28} />
      <p className="rounded-2xl rounded-tl-sm px-3.5 py-2 text-sm" style={{ background: `color-mix(in oklab, ${p.color} 10%, transparent)` }}>
        {text ? fill(text) : <span className="text-muted-foreground">The preview appears as you type.</span>}
      </p>
    </div>
  );
}

function ScriptView({ s, onEdit }: { s: Script; onEdit: () => void }) {
  return (
    <Card
      title={s.name}
      sub={`${s.id} · ${s.persona === "all" ? "Every persona" : P(s.persona).name} · ${s.version}`}
      right={<StatusPill s={s.status} />}
    >
      <div className="space-y-4 p-5">
        <Field t="When it's used">{s.trigger}</Field>
        <Field t="Wording">
          <p className="rounded-lg bg-muted/50 p-3 font-mono text-[13px] leading-relaxed">
            {s.text.split(/(\{\w+\})/).map((part, i) =>
              /^\{\w+\}$/.test(part) ? (
                <span key={i} className="rounded bg-pink-100 px-1 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300">
                  {part}
                </span>
              ) : (
                part
              ),
            )}
          </p>
        </Field>
        <Field t="How it reads">
          <Preview text={s.text} persona={s.persona} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
          <span className="text-muted-foreground">Used {s.used.toLocaleString("en-US")} times in the last 7 days</span>
          {s.locked ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> Required by policy; changes need Compliance
            </span>
          ) : s.approval ? (
            <Link to="/control-centre/approvals" search={{ reviewId: s.approval }} className="text-primary hover:underline">
              {s.approval} in Approvals
            </Link>
          ) : s.status === "In review" ? (
            <span className="text-xs text-muted-foreground">A change is already in review</span>
          ) : (
            <Button size="sm" variant="outline" onClick={onEdit}>
              Propose new wording
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function ScriptEditor({
  base,
  original,
  onCancel,
  onSave,
  onSubmit,
}: {
  base: Script;
  original: Script | undefined;
  onCancel: () => void;
  onSave: (s: Script) => void;
  onSubmit: (s: Script, before: string) => void;
}) {
  const [s, setS] = useState(base);
  const before = original?.text ?? "";
  const risky = RISKY.filter((w) => s.text.toLowerCase().includes(w));
  const unknown = vars(s.text).filter((v) => !(v in SAMPLE_VARS));
  const ready = s.name.trim() && s.trigger.trim() && s.text.trim() && s.text !== before;
  return (
    <Card title={original ? `New wording for ${s.id}` : "New script"} sub="Saved as a draft. Goes live only after approval and a release." right={<button onClick={onCancel} aria-label="Cancel" className="rounded-md p-1 hover:bg-muted"><X className="h-4 w-4" /></button>}>
      <div className="space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-2">
          <Field t="Persona">
            <select
              value={s.persona}
              disabled={!!original}
              onChange={(e) => setS({ ...s, persona: e.target.value as PersonaId })}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              {PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field t="Name">
            <input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} placeholder="e.g. Late payment reminder" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
          </Field>
        </div>
        <Field t="When it's used">
          <input value={s.trigger} onChange={(e) => setS({ ...s, trigger: e.target.value })} placeholder="e.g. Invoice unpaid 7 days after due date" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
        </Field>
        <Field t="Wording · use {variables} for details filled in at the time">
          <textarea value={s.text} onChange={(e) => setS({ ...s, text: e.target.value })} rows={4} className="w-full rounded-md border bg-background px-3 py-2 font-mono text-[13px]" />
        </Field>
        <Field t="Preview with sample values">
          <Preview text={s.text} persona={s.persona} />
        </Field>
        <ul className="space-y-1 text-sm">
          {risky.length === 0 && unknown.length === 0 && s.text && (
            <li className="flex items-center gap-2 text-teal">
              <Check className="h-4 w-4" /> No promises beyond what agents decide
            </li>
          )}
          {risky.map((w) => (
            <li key={w} className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" /> "{w}" may promise more than an agent can decide
            </li>
          ))}
          {unknown.map((v) => (
            <li key={v} className="flex items-center gap-2 text-muted-foreground">
              <AlertTriangle className="h-4 w-4" /> {`{${v}}`} is a new variable; engineering will need to supply it
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="outline"
            disabled={!s.name.trim()}
            onClick={() => {
              onSave({ ...s, status: "Draft" });
              toast("Draft saved for this session");
            }}
          >
            Save draft
          </Button>
          <Button disabled={!ready} onClick={() => onSubmit(s, before)}>
            Send for approval
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Field({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t}</div>
      {children}
    </div>
  );
}

/* ───────────── Knowledge ───────────── */

type KStatus = "Live" | "In review";
type Know = {
  id: string;
  title: string;
  personas: PersonaId[];
  kind: "Article" | "Document" | "Web page";
  source: string;
  updated: string;
  used: number;
  status: KStatus;
  approval?: string;
};
const KNOW: Know[] = [
  { id: "KB-104", title: "Family and multi-line plan prices", personas: ["sales"], kind: "Document", source: "Velora price book, Nov 2026", updated: "Nov 3", used: 2140, status: "Live" },
  { id: "KB-107", title: "Promo code terms", personas: ["sales", "care"], kind: "Article", source: "Velora marketing", updated: "Oct 18", used: 380, status: "Live" },
  { id: "KB-112", title: "Billing cycle and proration", personas: ["care"], kind: "Article", source: "Velora billing team", updated: "Sep 30", used: 176, status: "Live" },
  { id: "KB-118", title: "Roaming charges and refunds", personas: ["care"], kind: "Web page", source: "velora.example/roaming", updated: "Aug 12", used: 64, status: "Live" },
  { id: "KB-201", title: "How to read your Explanation of Benefits", personas: ["halden"], kind: "Article", source: "Halden patient services", updated: "Oct 2", used: 310, status: "Live" },
  { id: "KB-203", title: "Updating your insurance card", personas: ["halden"], kind: "Article", source: "Halden patient services", updated: "Nov 12", used: 222, status: "Live" },
  { id: "KB-208", title: "What prior authorization means for you", personas: ["navigator", "halden"], kind: "Article", source: "Halden patient services", updated: "Nov 20", used: 118, status: "Live" },
  { id: "KB-206", title: "Financial assistance policy", personas: ["halden"], kind: "Document", source: "Halden Health policy FA-3", updated: "Jul 1", used: 41, status: "Live" },
];
const GAPS: { q: string; n: number; persona: PersonaId }[] = [
  { q: "Can I pause my line while I'm abroad?", n: 38, persona: "sales" },
  { q: "Do you price match other providers?", n: 27, persona: "sales" },
  { q: "Can I set up a payment plan for my bill?", n: 19, persona: "halden" },
  { q: "Why was I charged a late fee?", n: 14, persona: "care" },
];

export function KnowledgeTab() {
  const { workspace, role, submitRequest } = useApp();
  const me = ROLES[role].person;
  const [items, setItems] = useState(KNOW);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState<{ title: string; persona: PersonaId } | null>(null);
  const inWs = (ps: PersonaId[]) => workspace === "all" || ps.some((p) => P(p).ws === workspace);
  const list = items.filter((k) => inWs(k.personas) && (!q || `${k.title} ${k.source}`.toLowerCase().includes(q.toLowerCase())));
  const gaps = GAPS.filter((g) => inWs([g.persona]));
  const kIcon = { Article: FileText, Document: BookOpen, "Web page": Globe } as const;

  return (
    <div className="space-y-5">
      {adding && (
        <AddKnowledge
          key={adding.title}
          init={adding}
          onCancel={() => setAdding(null)}
          onSubmit={(k) => {
            const ws = P(k.personas[0]!).ws;
            const id = submitRequest({
              kind: "Knowledge source",
              title: `${k.title}`,
              subject: `Knowledge ${k.id}`,
              workspace: ws,
              author: me,
              assignee: reviewerFor(k.personas[0]!),
              submitted: "Just now",
              status: "Awaiting review",
              risk: "Low",
              basis: `${k.kind}: ${k.source}`,
              impact: `${k.personas.map((p) => P(p).name).join(", ")} can answer from it once ingested`,
              diff: [{ t: "+", s: `${k.id}: ${k.title}` }],
            });
            setItems((all) => [{ ...k, status: "In review", approval: id }, ...all]);
            setAdding(null);
            toast.success(`Sent for review as ${id}`);
          }}
          nextId={`KB-${300 + items.length}`}
        />
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card
          title="What personas can answer from"
          sub="Customer-facing knowledge, held in the Knowledge Fabric with its source"
          right={
            <Button size="sm" onClick={() => setAdding({ title: "", persona: "sales" })}>
              <Plus className="mr-1 h-4 w-4" /> Add knowledge
            </Button>
          }
        >
          <div className="border-b px-4 py-2.5">
            <label className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search knowledge" className="w-full bg-transparent outline-none placeholder:text-muted-foreground" />
            </label>
          </div>
          <ul className="divide-y">
            {list.map((k) => {
              const I = kIcon[k.kind];
              return (
                <li key={k.id} className="flex items-center gap-3 px-4 py-2.5">
                  <I className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{k.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      <span className="font-mono">{k.id}</span> · {k.source} · updated {k.updated}
                    </span>
                  </span>
                  <span className="hidden -space-x-1 sm:flex">
                    {k.personas.map((p) => (
                      <PersonaIcon key={p} p={P(p)} size={22} />
                    ))}
                  </span>
                  <span className="w-20 whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground">{k.used ? `${k.used.toLocaleString("en-US")} uses` : "–"}</span>
                  {k.approval ? (
                    <Link to="/control-centre/approvals" search={{ reviewId: k.approval }} className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:underline">
                      In review
                    </Link>
                  ) : (
                    <span className="rounded-full bg-teal-soft px-2 py-0.5 text-[11px] font-medium text-teal">{k.status}</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="border-t px-4 py-2 text-xs text-muted-foreground">
            Every answer cites one of these. Provenance is in{" "}
            <Link to="/agents/core/$engine" params={{ engine: "knowledge-fabric" }} className="text-primary hover:underline">
              Knowledge Fabric
            </Link>
            .
          </p>
        </Card>
        <Card title="Questions personas couldn't answer" sub="Last 7 days. Each became a handoff to a person.">
          <ul className="divide-y">
            {gaps.map((g) => (
              <li key={g.q} className="flex items-center gap-3 px-4 py-2.5">
                <PersonaIcon p={P(g.persona)} size={24} />
                <span className="min-w-0 flex-1 text-sm">
                  "{g.q}"<span className="block text-xs text-muted-foreground">Asked {g.n} times</span>
                </span>
                <Button size="sm" variant="outline" onClick={() => setAdding({ title: g.q.replace(/\?$/, ""), persona: g.persona })}>
                  Add answer
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function AddKnowledge({
  init,
  onCancel,
  onSubmit,
  nextId,
}: {
  init: { title: string; persona: PersonaId };
  onCancel: () => void;
  onSubmit: (k: Know) => void;
  nextId: string;
}) {
  const [title, setTitle] = useState(init.title);
  const [kind, setKind] = useState<Know["kind"]>("Article");
  const [personas, setPersonas] = useState<PersonaId[]>([init.persona]);
  const [body, setBody] = useState("");
  const [source, setSource] = useState("");
  const pii = useMemo(() => /\b\d{3}-\d{2}-\d{4}\b|\b\d{12,19}\b/.test(body), [body]);
  const ready = title.trim() && personas.length > 0 && (kind === "Article" ? body.trim() : source.trim()) && !pii;
  return (
    <Card title="Add knowledge" sub="Reviewed before personas can use it. The source is kept with every answer." right={<button onClick={onCancel} aria-label="Cancel" className="rounded-md p-1 hover:bg-muted"><X className="h-4 w-4" /></button>}>
      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-4">
          <Field t="Title">
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
          </Field>
          <div className="flex rounded-lg border bg-muted/50 p-0.5 text-[13px]">
            {(
              [
                ["Article", FileText, "Write it here"],
                ["Document", Upload, "Upload a file"],
                ["Web page", Globe, "Link a page"],
              ] as const
            ).map(([k, I, l]) => (
              <button key={k} onClick={() => setKind(k)} className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5", kind === k ? "bg-card font-medium shadow-sm" : "text-muted-foreground")}>
                <I className="h-4 w-4" /> {l}
              </button>
            ))}
          </div>
          {kind === "Article" ? (
            <Field t="Answer">
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder="Write the answer as the business would state it. The persona adds the tone." className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </Field>
          ) : kind === "Document" ? (
            <Field t="File">
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed p-6 text-center text-sm text-muted-foreground hover:bg-muted/40">
                <Upload className="h-5 w-5" />
                {source || "Choose a PDF or Word file (sample: nothing is uploaded)"}
                <input type="file" className="hidden" onChange={(e) => setSource(e.target.files?.[0]?.name ?? "")} />
              </label>
            </Field>
          ) : (
            <Field t="Page address">
              <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </Field>
          )}
          {kind === "Article" && (
            <Field t="Source">
              <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. Velora billing team, Dec 2026" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </Field>
          )}
          {pii && (
            <p className="flex items-center gap-2 text-sm text-red-600">
              <ShieldCheck className="h-4 w-4" /> Looks like a personal number. Knowledge must not contain customer details.
            </p>
          )}
        </div>
        <div className="space-y-4">
          <Field t="Personas that can use it">
            <div className="space-y-1.5">
              {PERSONAS.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={personas.includes(p.id as PersonaId)}
                    onChange={(e) => setPersonas(e.target.checked ? [...personas, p.id as PersonaId] : personas.filter((x) => x !== p.id))}
                    className="accent-pink-500"
                  />
                  <PersonaIcon p={p} size={20} /> {p.name}
                </label>
              ))}
            </div>
          </Field>
          <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
            After approval it is ingested into the Knowledge Fabric with its source, then personas can answer from it. Reviewer:{" "}
            {personas[0] ? reviewerFor(personas[0]) : "—"}.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              disabled={!ready}
              onClick={() =>
                onSubmit({
                  id: nextId,
                  title: title.trim(),
                  personas,
                  kind,
                  source: source.trim() || "Written in Aria",
                  updated: "Today",
                  used: 0,
                  status: "In review",
                })
              }
            >
              Send for review
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ───────────── Page tabs ───────────── */

const TABS = [
  ["overview", "Overview"],
  ["conversations", "Conversations"],
  ["scripts", "Scripts"],
  ["knowledge", "Knowledge"],
] as const;

export function AnthropomorphicPage({ overview }: { overview: ReactNode }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("overview");
  return (
    <div>
      <div className="px-8 pt-2">
        <div className="flex gap-1 border-b" role="tablist">
          {TABS.map(([k, l]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                tab === k ? "text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
              style={tab === k ? { borderColor: ACCENT } : undefined}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      {tab === "overview" ? (
        overview
      ) : (
        <div className="px-8 pb-8 pt-5">
          {tab === "conversations" ? <ConversationsTab /> : tab === "scripts" ? <ScriptsTab /> : <KnowledgeTab />}
        </div>
      )}
    </div>
  );
}
