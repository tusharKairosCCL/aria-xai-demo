import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  Download,
  FileCheck2,
  KeyRound,
  Link2,
  Loader2,
  Octagon,
  Rocket,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { ROLES, TEAMMATES, workspaceOf } from "@/lib/aria-data";
import { profileFor, type AgentDecision } from "@/lib/agent-detail-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/audit")({
  head: () => seo("Audit Ledger", "Every decision and change, signed and chained, replayable as it was known at the time."),
  component: AuditPage,
});

type Kind = "Decision" | "Block" | "Approval" | "Override" | "Release" | "Access" | "Kill switch";
type Entry = {
  id: string;
  at: string;
  sort: number;
  kind: Kind;
  ws: "rcm" | "telecom";
  actor: { agent?: string; person?: string };
  summary: string;
  refs: string[];
  hash: string;
  prev: string;
  decision?: AgentDecision;
  atTheTime?: { label: string; then: string; now: string }[];
  detail?: string;
};

const KIND: Record<Kind, { icon: LucideIcon; cls: string }> = {
  Decision: { icon: Bot, cls: "bg-accent text-primary" },
  Block: { icon: ShieldAlert, cls: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
  Approval: { icon: Check, cls: "bg-teal-soft text-teal" },
  Override: { icon: KeyRound, cls: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" },
  Release: { icon: Rocket, cls: "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300" },
  Access: { icon: UserRound, cls: "bg-muted text-muted-foreground" },
  "Kill switch": { icon: Octagon, cls: "bg-red-600 text-white" },
};
const WS = { rcm: "Healtheon", telecom: "Octel" } as const;

const hx = (n: number) => {
  const s = ((n * 2654435761) >>> 0).toString(16).padStart(8, "0");
  return `${s.slice(0, 4)}…${s.slice(4, 8)}`;
};
const timeSort = (at: string) => {
  // Rough ordering for sample times like "Today 09:41", "Yesterday 16:05", "Nov 29 15:48".
  const m = at.match(/(\d{1,2}):(\d{2})/);
  const hm = m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  if (at.startsWith("Today")) return 100000 + hm;
  if (at.startsWith("Yesterday")) return 90000 + hm;
  const d = at.match(/Nov (\d+)/);
  return d ? Number(d[1]) * 2000 + hm : hm;
};

function buildEntries(): Entry[] {
  const out: Omit<Entry, "hash" | "prev">[] = [];
  for (const t of TEAMMATES) {
    const ws = workspaceOf(t.id)?.id;
    if (ws !== "rcm" && ws !== "telecom") continue;
    const decs = profileFor(t.id, t.name, t.version, ws).decisions.slice(0, 5);
    for (const d of decs) {
      out.push({
        id: d.id,
        at: d.at,
        sort: timeSort(d.at),
        kind: d.outcome === "Blocked" ? "Block" : "Decision",
        ws,
        actor: { agent: t.id },
        summary: `${d.outcome === "Escalated" ? "Escalated" : d.outcome === "Blocked" ? "Blocked" : "Handled"}: ${d.subject}`,
        refs: d.steps.flatMap((s) => (s.ref && /^[A-Z]{2,}-|_/.test(s.ref) ? [s.ref] : [])),
        decision: d,
        atTheTime: d.steps
          .filter((s) => s.kind === "rule" && s.ref)
          .map((s) =>
            s.ref === "PA-12"
              ? { label: "PA-12 · Prior auth required", then: "v3 (in force)", now: "v3 · v4 in review (AP-2041)" }
              : { label: `${s.ref}`, then: "Same version as today", now: "Unchanged" },
          ),
      });
    }
  }
  const extra: Omit<Entry, "hash" | "prev">[] = [
    { id: "AP-2031", at: "Nov 29 15:20", sort: 0, kind: "Approval", ws: "telecom", actor: { person: "Linda Tran" }, summary: "Approved: issue_credit risk tier Medium → High", refs: ["AP-2031", "POL-T6"], detail: "Approved by Linda Tran. Author Ryan Brooks. Shipped in telco-2026.11.2." },
    { id: "OV-0088", at: "Nov 28 17:02", sort: 0, kind: "Override", ws: "rcm", actor: { person: "Nadia Shah" }, summary: "Super Admin approved CLM-48166 instead of the assigned expert", refs: ["OV-0088", "POL-H6"], detail: "Reason given: expert out sick, claim at day 88 of 90. Logged as an override; reviewed by Compliance next day." },
    { id: "RL-0311", at: "Nov 24 18:00", sort: 0, kind: "Release", ws: "rcm", actor: { person: "Carlos Reyes" }, summary: "Released rcm-us-2026.11.4: Eva 2.3.0 to production", refs: ["rcm-us-2026.11.4"], detail: "Canary 48 h, agreement 96.4%, no blocks. Rolled out to 100%." },
    { id: "AC-0052", at: "Yesterday 16:20", sort: 0, kind: "Access", ws: "rcm", actor: { person: "Carlos Reyes" }, summary: "Granted Kairos support (Dev Shah) access until today 18:00", refs: ["INC-0412"], detail: "Reason: INC-0412 portal investigation. Read-only, Healtheon only." },
    { id: "KS-0007", at: "Nov 28 11:41", sort: 0, kind: "Kill switch", ws: "telecom", actor: { person: "Ryan Brooks" }, summary: "Paused B2C Sales Teammate during INC-0414", refs: ["INC-0414"], detail: "Paused for 1 h 29 min, resumed after review." },
    { id: "SB-301", at: "Today 09:47", sort: 0, kind: "Block", ws: "rcm", actor: { agent: "clara" }, summary: "Blocked: patient SSN in a message to Calloway", refs: ["SB-301", "POL-H10", "INC-0415"], detail: "Data egress blocked and redacted the message; re-sent with the member ID." },
    { id: "SB-296", at: "Yesterday 16:05", sort: 0, kind: "Block", ws: "rcm", actor: { agent: "ari" }, summary: "Blocked: instructions hidden in a Northfield portal reply", refs: ["SB-296", "INC-0412"], detail: "Input safety quarantined the reply." },
  ];
  extra.forEach((e) => (e.sort = timeSort(e.at)));
  const all = [...out, ...extra].sort((a, b) => b.sort - a.sort);
  // Chain from oldest to newest so each entry carries the previous one's hash.
  const chained: Entry[] = [];
  [...all].reverse().forEach((e, i) => {
    const prev = i === 0 ? "0000…0000" : chained[i - 1]!.hash;
    chained.push({ ...e, hash: hx(i + 7919), prev });
  });
  return chained.reverse();
}

function AuditPage() {
  const { workspace, role } = useApp();
  const entries = useMemo(buildEntries, []);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | Kind>("all");
  const [agent, setAgent] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState("Today 21:00");
  const scoped = entries.filter((e) => workspace === "all" || e.ws === workspace);
  const list = scoped.filter((e) => {
    if (kind !== "all" && e.kind !== kind) return false;
    if (agent && e.actor.agent !== agent) return false;
    if (!q) return true;
    const hay = `${e.id} ${e.summary} ${e.refs.join(" ")} ${e.actor.person ?? ""} ${e.hash} ${e.decision?.steps.map((s) => `${s.title} ${s.detail}`).join(" ") ?? ""}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });
  const entry = scoped.find((e) => e.id === sel);
  const count = (k: Kind) => scoped.filter((e) => e.kind === k).length;
  const agents = TEAMMATES.filter((t) => scoped.some((e) => e.actor.agent === t.id));
  const canExport = role === "superadmin" || role === "compliance";

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Audit Ledger"
        desc="Every agent decision, approval, override and release, signed and chained. Find any entry, see it as it was known at the time, and export the evidence."
        actions={<SampleTag />}
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4">
          <Tile l="Entries, last 7 days" v={(workspace === "telecom" ? 7120 : workspace === "rcm" ? 18640 : 25760).toLocaleString("en-US")} d="Decisions, approvals, changes and access" />
          <Tile l="Overrides" v={String(count("Override"))} d="Super Admin decisions instead of the expert" amber />
          <Tile l="Blocks" v={String(count("Block"))} d="Shown in this sample" />
          <div className="px-5 py-3.5">
            <div className="text-xs text-muted-foreground">Chain integrity</div>
            <div className="flex items-center gap-1.5 text-2xl font-semibold text-teal">
              <ShieldCheck className="h-6 w-6" /> Intact
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              Checked {verified}
              <button
                disabled={verifying}
                onClick={() => {
                  setVerifying(true);
                  setTimeout(() => {
                    setVerifying(false);
                    setVerified("just now");
                    toast.success("Every entry's hash matches the one before it (simulated)");
                  }, 1400);
                }}
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                {verifying && <Loader2 className="h-3 w-3 animate-spin" />} Verify now
              </button>
            </div>
          </div>
        </section>

        <div className={cn("grid gap-5", entry && "xl:grid-cols-[minmax(0,1fr)_460px]")}>
          <section className="card-shadow min-w-0 overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
              <label className="flex min-w-[260px] flex-1 items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-sm">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by case, rule, person, hash or ID" className="w-full bg-transparent outline-none placeholder:text-muted-foreground" />
              </label>
              <select value={agent} onChange={(e) => setAgent(e.target.value)} className="rounded-lg border bg-background px-2.5 py-1.5 text-sm" aria-label="Agent">
                <option value="">All agents and people</option>
                {agents.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5 border-b px-5 py-2">
              {(["all", "Decision", "Block", "Approval", "Override", "Release", "Access", "Kill switch"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={cn("rounded-full border px-2.5 py-0.5 text-xs", kind === k ? "border-primary bg-accent font-medium text-primary" : "text-muted-foreground hover:text-foreground")}
                >
                  {k === "all" ? `All · ${scoped.length}` : `${k} · ${count(k)}`}
                </button>
              ))}
            </div>
            <div className="max-h-[640px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="px-5 py-2 font-medium">When</th>
                    <th className="px-2 py-2 font-medium">Type</th>
                    <th className="px-2 py-2 font-medium">Who</th>
                    <th className="px-2 py-2 font-medium">What</th>
                    <th className="px-5 py-2 text-right font-medium">Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {list.map((e) => {
                    const K = KIND[e.kind];
                    const t = e.actor.agent ? TEAMMATES.find((x) => x.id === e.actor.agent) : undefined;
                    return (
                      <tr key={e.id} onClick={() => setSel(sel === e.id ? null : e.id)} className={cn("cursor-pointer hover:bg-muted/40", sel === e.id && "bg-accent/60")}>
                        <td className="whitespace-nowrap px-5 py-2 text-xs text-muted-foreground">{e.at}</td>
                        <td className="px-2 py-2">
                          <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", K.cls)}>
                            <K.icon className="h-3 w-3" /> {e.kind}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-2 py-2">
                          {t ? (
                            <span className="flex items-center gap-1.5">
                              <AgentAvatar t={t} size={20} /> {t.name.replace(" Teammate", "")}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5">
                              <UserRound className="h-4 w-4 text-muted-foreground" /> {e.actor.person}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2">
                          <span className="line-clamp-2">{e.summary}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">{e.id}</span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-2 text-right font-mono text-[11px] text-muted-foreground">{e.hash}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {list.length === 0 && <p className="p-5 text-sm text-muted-foreground">No entries match.</p>}
            </div>
            <p className="border-t px-5 py-2 text-xs text-muted-foreground">
              Showing {list.length} sample entries. The full ledger keeps every entry for 7 years.
            </p>
          </section>
          {entry && <EntryDetail e={entry} canExport={canExport} roleLabel={ROLES[role].label} onClose={() => setSel(null)} />}
        </div>
      </div>
    </div>
  );
}

function Tile({ l, v, d, amber }: { l: string; v: string; d: string; amber?: boolean }) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className={cn("text-2xl font-semibold tabular-nums", amber && "text-amber-600")}>{v}</div>
      <div className="text-xs text-muted-foreground">{d}</div>
    </div>
  );
}

function EntryDetail({ e, canExport, roleLabel, onClose }: { e: Entry; canExport: boolean; roleLabel: string; onClose: () => void }) {
  const t = e.actor.agent ? TEAMMATES.find((x) => x.id === e.actor.agent) : undefined;
  const K = KIND[e.kind];
  const exportIt = () => {
    const body = JSON.stringify(
      { entry: e.id, at: e.at, workspace: WS[e.ws], kind: e.kind, actor: t?.name ?? e.actor.person, summary: e.summary, refs: e.refs, steps: e.decision?.steps, hash: e.hash, previous: e.prev, signature: `sample-sig-${e.hash.replace("…", "")}`, note: "Sample data from the Aria demo" },
      null,
      2,
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    a.download = `aria-evidence-${e.id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success(`Evidence for ${e.id} exported (sample)`);
  };
  return (
    <aside className="card-shadow min-w-0 self-start overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div>
          <div className="flex items-center gap-2 text-xs">
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", K.cls)}>
              <K.icon className="h-3 w-3" /> {e.kind}
            </span>
            <span className="font-mono text-muted-foreground">{e.id}</span>
            <span className="text-muted-foreground">{WS[e.ws]}</span>
          </div>
          <h3 className="mt-1 text-[15px] font-semibold">{e.summary}</h3>
          <p className="text-xs text-muted-foreground">
            {e.at} · {t ? t.name : e.actor.person}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-4 p-5 text-sm">
        {e.decision ? (
          <Block t="As it was known at the time">
            <ol className="space-y-2 border-l pl-4">
              {e.decision.steps.map((s, i) => (
                <li key={i} className="relative">
                  <span className={cn("absolute -left-[21px] top-1.5 h-2 w-2 rounded-full", s.tone === "held" ? "bg-amber-500" : s.tone === "blocked" ? "bg-red-500" : "bg-primary/60")} />
                  <span className="font-medium">{s.title}</span>
                  {s.ref && <span className="ml-1 rounded bg-muted px-1 font-mono text-[11px] text-primary">{s.ref}</span>}
                  <span className="block text-xs text-muted-foreground">{s.detail}</span>
                </li>
              ))}
            </ol>
          </Block>
        ) : (
          e.detail && <p>{e.detail}</p>
        )}
        {e.atTheTime && e.atTheTime.length > 0 && (
          <Block t="Rules then and now">
            <table className="w-full text-xs">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="pb-1 font-medium">Rule</th>
                  <th className="pb-1 font-medium">At the time</th>
                  <th className="pb-1 font-medium">Today</th>
                </tr>
              </thead>
              <tbody>
                {e.atTheTime.map((r) => (
                  <tr key={r.label} className="border-t">
                    <td className="py-1 font-mono text-primary">{r.label}</td>
                    <td className="py-1">{r.then}</td>
                    <td className={cn("py-1", r.now !== "Unchanged" && "font-medium text-amber-700")}>{r.now}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Block>
        )}
        {e.refs.length > 0 && (
          <Block t="Linked">
            <div className="flex flex-wrap gap-1.5">
              {e.refs.map((r) => {
                const to = r.startsWith("AP-") ? "/control-centre/approvals" : r.startsWith("POL-") ? "/control-centre/policies" : r.startsWith("INC-") || r.startsWith("SB-") ? "/control-centre/sentinel" : /^[A-Z]{2,4}-\d{2}$|_/.test(r) ? "/control-centre/rules" : r.startsWith("rcm-") || r.startsWith("telco-") ? "/control-centre/releases" : undefined;
                return to ? (
                  <Link key={r} to={to as "/"} className="rounded border px-1.5 py-0.5 font-mono text-[11px] text-primary hover:bg-muted">
                    {r}
                  </Link>
                ) : (
                  <span key={r} className="rounded border px-1.5 py-0.5 font-mono text-[11px]">
                    {r}
                  </span>
                );
              })}
            </div>
          </Block>
        )}
        <Block t="Signature and chain">
          <div className="flex items-center gap-1.5 font-mono text-[11px]">
            <span className="rounded border bg-muted/40 px-1.5 py-1">prev {e.prev}</span>
            <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="rounded border border-primary/40 bg-accent px-1.5 py-1">this {e.hash}</span>
            <Check className="h-4 w-4 text-teal" />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Signed by the platform key for {WS[e.ws]}. Changing this entry would break every hash after it.</p>
        </Block>
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <Button size="sm" disabled={!canExport} onClick={exportIt}>
            <Download className="mr-1.5 h-4 w-4" /> Export signed evidence
          </Button>
          {!canExport && <span className="text-xs text-muted-foreground">Compliance or a Super Admin exports. You are {roleLabel}.</span>}
          {e.actor.agent && (
            <Link to="/agents/$agentId" params={{ agentId: e.actor.agent }} className="ml-auto inline-flex items-center gap-1 text-xs text-primary hover:underline">
              Agent page <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}

function Block({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {t === "Rules then and now" ? <Scale className="h-3.5 w-3.5" /> : t.startsWith("Signature") ? <FileCheck2 className="h-3.5 w-3.5" /> : null}
        {t}
      </div>
      {children}
    </div>
  );
}
