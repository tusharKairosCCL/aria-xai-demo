import { useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, Check, CircleCheck, Lock, ShieldAlert, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Builds a custom role from the same capabilities the built-in roles use.
// A new role never takes effect directly: it goes to Approvals as a "Role change".

export type CapMeta = { label: string; who: Record<string, "yes" | "override" | undefined> };
export type CustomRole = {
  name: string;
  desc: string;
  caps: string[];
  ws: ("rcm" | "telecom")[];
  approval: string;
};

/** Capabilities that change what agents do or who can do what: flagged in the builder. */
const SENSITIVE: Record<string, string> = {
  "Stop with the kill switch": "Can stop every agent in a workspace",
  "Approve rule, policy and autonomy changes": "Changes what agents are allowed to do",
  "Promote and roll back releases": "Changes which version runs on real work",
  "Resolve incidents, export evidence": "Closes incidents and takes evidence out of Aria",
};
const LOCKED: Record<string, string> = {
  "Manage people, clients and connections": "Only the Super Admin role can manage people, clients and connections",
};

export function RoleBuilder({
  caps,
  templates,
  taken,
  onClose,
  onSubmit,
}: {
  caps: CapMeta[];
  templates: string[];
  taken: string[];
  onClose: () => void;
  onSubmit: (r: Omit<CustomRole, "approval">, note: string) => string;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [from, setFrom] = useState("");
  const [picked, setPicked] = useState<string[]>([caps[0]!.label]);
  const [ws, setWs] = useState<("rcm" | "telecom")[]>(["rcm"]);
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const has = (l: string) => picked.includes(l);
  const toggle = (l: string) => setPicked(has(l) ? picked.filter((x) => x !== l) : [...picked, l]);
  const startFrom = (t: string) => {
    setFrom(t);
    if (!t) return;
    setPicked(caps.filter((c) => c.who[t] === "yes" && !LOCKED[c.label]).map((c) => c.label));
  };

  const errors = [
    !name.trim() && "Give the role a name",
    taken.map((x) => x.toLowerCase()).includes(name.trim().toLowerCase()) && "A role with this name already exists",
    has("Propose rule and policy changes") && has("Approve rule, policy and autonomy changes") && "A role can't both propose and approve changes",
    ws.length === 0 && "Choose at least one workspace",
  ].filter(Boolean) as string[];
  const warnings = [
    has("Promote and roll back releases") && has("Approve rule, policy and autonomy changes") && "This role could approve a change and release it. Consider splitting it.",
    picked.filter((p) => SENSITIVE[p]).length >= 3 && "Three or more sensitive capabilities: Compliance will look closely at this role.",
  ].filter(Boolean) as string[];
  const closest = templates
    .map((t) => ({ t, d: caps.filter((c) => (c.who[t] === "yes") !== has(c.label)).length }))
    .sort((a, b) => a.d - b.d)[0];

  if (done)
    return (
      <Shell onClose={onClose} title="Role sent for approval" sub="">
        <div className="p-8 text-center">
          <CircleCheck className="mx-auto h-10 w-10 text-teal" />
          <h3 className="mt-3 text-lg font-semibold">"{name}" is waiting as {done}</h3>
          <p className="mt-1 text-sm text-muted-foreground">Linda Tran (Compliance) decides. The role shows as "In review" and can't be given to anyone until it's approved.</p>
          <div className="mt-5 flex justify-center gap-2">
            <Button asChild>
              <Link to="/control-centre/approvals" search={{ reviewId: done }}>
                Open {done} <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" onClick={onClose}>
              Back to Users &amp; Access
            </Button>
          </div>
        </div>
      </Shell>
    );

  const STEPS = ["Basics", "Capabilities", "Scope", "Review"];
  return (
    <Shell onClose={onClose} title="Add a new role" sub="Built from the same capabilities as the standard roles. Goes to Compliance before anyone can have it.">
      <ol className="flex items-center gap-1.5 border-b px-5 py-2.5">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-1.5">
            {i > 0 && <span className={cn("h-px w-4", i <= step ? "bg-primary" : "bg-border")} />}
            <button
              disabled={i > step}
              onClick={() => setStep(i)}
              className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", i < step ? "bg-accent text-primary" : i === step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}
            >
              {i < step ? <Check className="mr-0.5 inline h-3 w-3" /> : `${i + 1} `}
              {s}
            </button>
          </li>
        ))}
      </ol>
      <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
        {step === 0 && (
          <>
            <Field t="Role name">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Billing Lead" className="w-full rounded-md border bg-background px-3 py-1.5" />
            </Field>
            <Field t="What it's for">
              <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="e.g. Reviews claims above $5,000 and can pause Clara" className="w-full rounded-md border bg-background px-3 py-1.5" />
            </Field>
            <Field t="Start from (optional)">
              <select value={from} onChange={(e) => startFrom(e.target.value)} className="w-full rounded-md border bg-background px-3 py-1.5">
                <option value="">Start from scratch</option>
                {templates.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">Copies that role's capabilities; you can change them next.</p>
            </Field>
          </>
        )}
        {step === 1 && (
          <ul className="space-y-2">
            {caps.map((c, i) => {
              const locked = LOCKED[c.label];
              const base = i === 0;
              return (
                <li key={c.label}>
                  <label className={cn("flex items-start gap-3 rounded-lg border p-3", has(c.label) && "border-primary bg-accent/40", (locked || base) && "opacity-70")}>
                    <input type="checkbox" checked={has(c.label)} disabled={!!locked || base} onChange={() => toggle(c.label)} className="mt-0.5" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{c.label}</span>
                      {locked && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Lock className="h-3 w-3" /> {locked}
                        </span>
                      )}
                      {base && <span className="text-xs text-muted-foreground">Every role has this</span>}
                      {SENSITIVE[c.label] && (
                        <span className="flex items-center gap-1 text-xs text-amber-700">
                          <ShieldAlert className="h-3 w-3" /> {SENSITIVE[c.label]}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {step === 2 && (
          <>
            <Field t="Workspaces">
              <div className="space-y-2">
                {(
                  [
                    ["rcm", "Healtheon", "Healthcare revenue cycle"],
                    ["telecom", "Octel", "Telecom sales and care"],
                  ] as const
                ).map(([k, l, d]) => (
                  <label key={k} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3", ws.includes(k) && "border-primary bg-accent/40")}>
                    <input type="checkbox" checked={ws.includes(k)} onChange={() => setWs(ws.includes(k) ? ws.filter((x) => x !== k) : [...ws, k])} className="mt-0.5" />
                    <span>
                      <span className="block font-medium">{l}</span>
                      <span className="text-xs text-muted-foreground">{d}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Field>
            <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
              People with this role only see clients in these workspaces. Krysta isn't available until it's set up.
            </p>
          </>
        )}
        {step === 3 && (
          <>
            <div className="rounded-lg border p-3">
              <div className="font-semibold">{name || "Untitled role"}</div>
              <div className="text-xs text-muted-foreground">{desc || "No description"}</div>
              <ul className="mt-2 space-y-1">
                {picked.map((p) => (
                  <li key={p} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-teal" /> {p}
                    {SENSITIVE[p] && <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                  </li>
                ))}
              </ul>
              <div className="mt-2 text-xs text-muted-foreground">
                Workspaces: {ws.map((w) => (w === "rcm" ? "Healtheon" : "Octel")).join(", ") || "none"}
                {closest && <> · closest standard role: {closest.t}{closest.d ? ` (${closest.d} difference${closest.d === 1 ? "" : "s"})` : " (identical)"}</>}
              </div>
            </div>
            {closest && closest.d === 0 && <p className="text-xs text-amber-700">This matches {closest.t} exactly. You may not need a new role.</p>}
            <Field t="Note for Compliance">
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why this role is needed" className="w-full rounded-md border bg-background px-3 py-1.5" />
            </Field>
            <p className="text-xs text-muted-foreground">Decided by Linda Tran (Compliance). Nobody approves a role they asked for.</p>
          </>
        )}
        {(step >= 1 || name) && errors.length > 0 && (
          <ul className="space-y-1">
            {errors.map((e) => (
              <li key={e} className="flex items-center gap-2 text-xs text-red-600">
                <AlertTriangle className="h-3.5 w-3.5" /> {e}
              </li>
            ))}
          </ul>
        )}
        {warnings.map((w) => (
          <p key={w} className="flex items-center gap-2 text-xs text-amber-700">
            <ShieldAlert className="h-3.5 w-3.5" /> {w}
          </p>
        ))}
      </div>
      <div className="flex justify-between border-t px-5 py-3">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {step < 3 ? (
          <Button disabled={(step === 0 && (!name.trim() || errors.includes("A role with this name already exists"))) || (step === 1 && errors.some((e) => e.startsWith("A role can't"))) || (step === 2 && ws.length === 0)} onClick={() => setStep(step + 1)}>
            Next: {STEPS[step + 1]} <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        ) : (
          <Button disabled={errors.length > 0 || !note.trim()} onClick={() => setDone(onSubmit({ name: name.trim(), desc: desc.trim(), caps: picked, ws }, note.trim()))}>
            Send for approval
          </Button>
        )}
      </div>
    </Shell>
  );
}

function Shell({ title, sub, onClose, children }: { title: string; sub: string; onClose: () => void; children: ReactNode }) {
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 flex w-[520px] max-w-full flex-col border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div>
          <h3 className="text-[15px] font-semibold">{title}</h3>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </aside>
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
