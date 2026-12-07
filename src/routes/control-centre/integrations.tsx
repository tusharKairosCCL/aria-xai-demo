import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  Database,
  FileText,
  KeyRound,
  Loader2,
  MessageSquare,
  Network,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { Tip } from "@/components/aria/tip";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { ROLES, TEAMMATES } from "@/lib/aria-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/integrations")({
  head: () => seo("Integrations & MCP", "Connections to systems of record, their least-privilege scopes and health."),
  component: IntegrationsPage,
});

type Ws = "rcm" | "telecom";
type Health = "Healthy" | "Degraded" | "Down" | "Not live";
type Cat = "System of record" | "Payer and partner" | "Data feed" | "Channel";
type Conn = {
  id: string;
  ws: Ws;
  name: string;
  cat: Cat;
  via: "MCP server" | "REST API" | "EDI" | "Document feed" | "FHIR";
  health: Health;
  p50: number;
  target: number;
  calls: number;
  errors: number;
  agents: string[];
  scopes: { scope: string; access: "read" | "write" }[];
  unused?: string[];
  creds: { method: string; rotated: string; expires: string; due?: boolean };
  tools?: string[];
  latency: number[];
  note?: string;
};

const WS = { rcm: "Healtheon", telecom: "Octel" } as const;
const CAT_ICON: Record<Cat, LucideIcon> = { "System of record": Database, "Payer and partner": Network, "Data feed": FileText, Channel: MessageSquare };
const lat = (base: number, spike = 0) => Array.from({ length: 24 }, (_, i) => Math.round(base * (1 + 0.12 * Math.sin(i / 2)) + (i >= 9 && i <= 14 ? spike * (1 - Math.abs(i - 11) / 4) : 0)));

const CONNS: Conn[] = [
  { id: "ehr-fhir", ws: "rcm", name: "Halden EHR", cat: "System of record", via: "FHIR", health: "Healthy", p50: 180, target: 500, calls: 14200, errors: 0.1, agents: ["eva", "cody"], scopes: [{ scope: "Patient, Coverage, Encounter", access: "read" }, { scope: "DocumentReference (visit notes)", access: "read" }], creds: { method: "OAuth client credentials", rotated: "Nov 2", expires: "Feb 2" }, latency: lat(180) },
  { id: "payer-portals", ws: "rcm", name: "Payer portals (Calloway, Northfield)", cat: "Payer and partner", via: "REST API", health: "Degraded", p50: 2460, target: 900, calls: 10080, errors: 6.1, agents: ["eva", "ari"], scopes: [{ scope: "Eligibility inquiry", access: "read" }, { scope: "Prior auth request", access: "write" }], creds: { method: "Per-payer API keys in the vault", rotated: "Oct 15", expires: "Jan 15" }, latency: lat(900, 3600), note: "Slow since 09:10. Agents retry automatically; INC-0410 is monitoring." },
  { id: "elig-270", ws: "rcm", name: "Eligibility 270/271", cat: "Payer and partner", via: "EDI", health: "Healthy", p50: 1200, target: 3000, calls: 2140, errors: 0.4, agents: ["eva"], scopes: [{ scope: "270 inquiry, 271 response", access: "read" }], creds: { method: "Clearinghouse mTLS certificate", rotated: "Sep 1", expires: "Dec 15", due: true }, latency: lat(1200) },
  { id: "clearinghouse", ws: "rcm", name: "Claims clearinghouse", cat: "Payer and partner", via: "EDI", health: "Healthy", p50: 650, target: 2000, calls: 4752, errors: 0.2, agents: ["clara", "victor", "remy"], scopes: [{ scope: "837 claim submit", access: "write" }, { scope: "835 remittance", access: "read" }], unused: ["277 claim status"], creds: { method: "Clearinghouse mTLS certificate", rotated: "Sep 1", expires: "Dec 15", due: true }, latency: lat(650) },
  { id: "code-sets", ws: "rcm", name: "CPT and ICD-10 code sets", cat: "Data feed", via: "Document feed", health: "Healthy", p50: 0, target: 0, calls: 0, errors: 0, agents: ["cody", "clara"], scopes: [{ scope: "Code tables, quarterly", access: "read" }], creds: { method: "Licensed download", rotated: "Oct 1", expires: "Sep 30, 2027" }, latency: lat(0), note: "2026 Q4 update ingested Oct 6." },
  { id: "bulletins", ws: "rcm", name: "Payer bulletins", cat: "Data feed", via: "Document feed", health: "Healthy", p50: 0, target: 0, calls: 0, errors: 0, agents: ["ari", "clara"], scopes: [{ scope: "Calloway and Medica bulletins", access: "read" }], creds: { method: "Mailbox rule, read only", rotated: "Aug 20", expires: "None" }, latency: lat(0), note: "Bulletin 2026-31 ingested today 09:12 (AP-2041)." },
  { id: "patient-portal", ws: "rcm", name: "Patient portal messaging", cat: "Channel", via: "MCP server", health: "Healthy", p50: 240, target: 800, calls: 1400, errors: 0.3, agents: ["eva", "clara"], scopes: [{ scope: "Send and read patient messages", access: "write" }], creds: { method: "MCP OAuth", rotated: "Nov 12", expires: "Feb 12" }, tools: ["messages.send", "messages.thread", "patients.lookup_self"], latency: lat(240) },
  { id: "velora-crm", ws: "telecom", name: "Velora CRM", cat: "System of record", via: "MCP server", health: "Healthy", p50: 140, target: 500, calls: 18900, errors: 0.2, agents: ["tm-sales", "tm-billing"], scopes: [{ scope: "Customer and orders", access: "read" }, { scope: "Create order", access: "write" }], unused: ["Delete customer"], creds: { method: "MCP OAuth", rotated: "Nov 20", expires: "Feb 20" }, tools: ["customers.get", "orders.create", "orders.get", "offers.quote"], latency: lat(140) },
  { id: "billing", ws: "telecom", name: "Velora billing system", cat: "System of record", via: "REST API", health: "Healthy", p50: 310, target: 800, calls: 2340, errors: 0.5, agents: ["tm-billing"], scopes: [{ scope: "Invoices and usage", access: "read" }, { scope: "Apply credit", access: "write" }], creds: { method: "OAuth client credentials", rotated: "Nov 1", expires: "Feb 1" }, latency: lat(310) },
  { id: "credit", ws: "telecom", name: "Credit bureau", cat: "Payer and partner", via: "REST API", health: "Healthy", p50: 900, target: 2000, calls: 2100, errors: 0.1, agents: ["tm-sales"], scopes: [{ scope: "Soft credit check", access: "read" }], creds: { method: "API key in the vault", rotated: "Oct 5", expires: "Jan 5" }, latency: lat(900) },
  { id: "oss", ws: "telecom", name: "Network OSS alarms", cat: "System of record", via: "MCP server", health: "Not live", p50: 0, target: 600, calls: 0, errors: 0, agents: ["tm-fault"], scopes: [{ scope: "Alarms and fault tickets", access: "read" }], creds: { method: "MCP OAuth", rotated: "Dec 2", expires: "Mar 2" }, tools: ["alarms.list", "tickets.create"], latency: lat(0), note: "Configured; goes live with Network Fault Triage." },
  { id: "voice", ws: "telecom", name: "Contact center voice", cat: "Channel", via: "REST API", health: "Healthy", p50: 380, target: 700, calls: 2268, errors: 0.4, agents: ["tm-sales", "tm-billing"], scopes: [{ scope: "Inbound calls, transfer to a person", access: "write" }], creds: { method: "SIP credentials in the vault", rotated: "Nov 15", expires: "Feb 15" }, latency: lat(380) },
];

const CATALOG: { name: string; via: string; ws: Ws; what: string }[] = [
  { name: "Medica payer portal", via: "REST API", ws: "rcm", what: "Eligibility and prior auth for Medica" },
  { name: "Brightline payer portal", via: "REST API", ws: "rcm", what: "Eligibility and prior auth for Brightline" },
  { name: "Document management (DMS)", via: "MCP server", ws: "rcm", what: "Read clinical attachments for appeals" },
  { name: "Retail store inventory", via: "MCP server", ws: "telecom", what: "Device stock for in-store orders" },
];

const HEALTH: Record<Health, string> = {
  Healthy: "bg-teal-soft text-teal",
  Degraded: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  Down: "bg-red-100 text-red-700",
  "Not live": "bg-muted text-muted-foreground",
};
const DOT: Record<Health, string> = { Healthy: "bg-emerald-500", Degraded: "bg-amber-500", Down: "bg-red-500", "Not live": "bg-slate-400" };
const ms = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${v} ms`);

function IntegrationsPage() {
  const { workspace, role, submitRequest } = useApp();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const list = CONNS.filter((c) => (workspace === "all" || c.ws === workspace) && (!q || `${c.name} ${c.via} ${c.scopes.map((s) => s.scope).join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  const conn = CONNS.find((c) => c.id === sel);
  const live = list.filter((c) => c.health !== "Not live");
  const canAdmin = role === "superadmin" || role === "operator";
  const dueSoon = list.filter((c) => c.creds.due).length;

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Integrations & MCP"
        desc="Every system agents can reach, with the narrowest access that does the job. Health, credentials and which agents use each one."
        actions={
          <>
            <Button size="sm" onClick={() => setAdding(true)} disabled={!canAdmin}>
              <Plus className="mr-1.5 h-4 w-4" /> Request a connection
            </Button>
            <SampleTag />
          </>
        }
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4">
          <Tile l="Connections" v={String(list.length)} d={`${list.filter((c) => c.via === "MCP server").length} through MCP servers`} />
          <Tile l="Healthy" v={`${live.filter((c) => c.health === "Healthy").length} of ${live.length}`} d={live.some((c) => c.health === "Degraded") ? "Payer portals degraded" : "All within targets"} amber={live.some((c) => c.health !== "Healthy")} />
          <Tile l="Calls, last 7 days" v={live.reduce((s, c) => s + c.calls, 0).toLocaleString("en-US")} d="From agents to these systems" />
          <Tile l="Credentials due" v={String(dueSoon)} d={dueSoon ? "Clearinghouse certificate expires Dec 15" : "None in the next 30 days"} amber={dueSoon > 0} />
        </section>

        <ConnectionMap conns={list} sel={sel} setSel={setSel} />

        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
            <h3 className="text-[15px] font-semibold">All connections</h3>
            <label className="ml-auto flex items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5 text-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search systems or scopes" className="w-48 bg-transparent outline-none placeholder:text-muted-foreground" />
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="px-5 py-2 font-medium">System</th>
                  <th className="px-2 py-2 font-medium">Health</th>
                  <th className="px-2 py-2 font-medium">Median response</th>
                  <th className="px-2 py-2 text-right font-medium">Calls, 7 days</th>
                  <th className="px-2 py-2 font-medium">Access</th>
                  <th className="px-2 py-2 font-medium">Used by</th>
                  <th className="px-5 py-2 font-medium">Credentials</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {list.map((c) => {
                  const I = CAT_ICON[c.cat];
                  return (
                    <tr key={c.id} onClick={() => setSel(c.id)} className={cn("cursor-pointer hover:bg-muted/40", sel === c.id && "bg-accent/60")}>
                      <td className="px-5 py-2.5">
                        <span className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted">
                            <I className="h-4 w-4 text-muted-foreground" />
                          </span>
                          <span>
                            <span className="block font-medium">{c.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {c.via} · {c.cat} · {WS[c.ws]}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="px-2 py-2.5">
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", HEALTH[c.health])}>{c.health}</span>
                      </td>
                      <td className="px-2 py-2.5">
                        {c.p50 ? (
                          <span className="flex items-center gap-2">
                            <Spark v={c.latency} bad={c.p50 > c.target} />
                            <span className={cn("tabular-nums", c.p50 > c.target && "font-medium text-amber-700")}>{ms(c.p50)}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">{c.health === "Not live" ? "–" : "Batch feed"}</span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{c.calls ? c.calls.toLocaleString("en-US") : "–"}</td>
                      <td className="px-2 py-2.5">
                        <span className="flex flex-wrap gap-1">
                          {c.scopes.map((s) => (
                            <span key={s.scope} className={cn("rounded px-1.5 py-0.5 text-[11px]", s.access === "write" ? "bg-amber-50 text-amber-800 dark:bg-amber-950/30" : "bg-muted")}>
                              {s.access}
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className="px-2 py-2.5">
                        <span className="flex -space-x-1">
                          {c.agents.map((a) => {
                            const t = TEAMMATES.find((x) => x.id === a);
                            return t ? <AgentAvatar key={a} t={t} size={20} className="ring-2 ring-card" /> : null;
                          })}
                        </span>
                      </td>
                      <td className={cn("px-5 py-2.5 text-xs", c.creds.due ? "font-medium text-amber-700" : "text-muted-foreground")}>
                        {c.creds.due && <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />}Expires {c.creds.expires}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {conn && <ConnDetail key={conn.id} c={conn} canAdmin={canAdmin} onClose={() => setSel(null)} />}
      {adding && (
        <Catalog
          ws={workspace}
          onClose={() => setAdding(false)}
          onRequest={(item, why) => {
            const id = submitRequest({
              kind: "Integration",
              title: `Connect ${item.name}`,
              subject: `Integration ${item.name}`,
              workspace: item.ws,
              author: ROLES[role].person,
              assignee: "Linda Tran",
              submitted: "Just now",
              status: "Awaiting review",
              risk: "Medium",
              basis: why,
              impact: `${item.what}. Read-only until scopes are approved.`,
              diff: [{ t: "+", s: `connection: ${item.name} (${item.via})` }],
            });
            setAdding(false);
            toast.success(`Connection request sent to Approvals as ${id}`);
          }}
        />
      )}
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

function Spark({ v, bad }: { v: number[]; bad?: boolean }) {
  const max = Math.max(...v, 1);
  const pts = v.map((x, i) => `${(i * 60) / (v.length - 1)},${18 - (x / max) * 16}`).join(" ");
  return (
    <svg viewBox="0 0 60 20" className="h-5 w-[60px]" aria-hidden>
      <polyline points={pts} fill="none" stroke={bad ? "#d97706" : "var(--primary)"} strokeWidth="1.5" />
    </svg>
  );
}

/** Aria in the middle; systems grouped by kind around it; line color is health. */
function ConnectionMap({ conns, sel, setSel }: { conns: Conn[]; sel: string | null; setSel: (s: string) => void }) {
  const cats: Cat[] = ["System of record", "Payer and partner", "Data feed", "Channel"];
  const cols = cats.map((c) => conns.filter((x) => x.cat === c));
  const leftCats = [0, 2];
  const rightCats = [1, 3];
  const H = 360;
  const side = (idx: number[]) => idx.flatMap((ci) => cols[ci]!.map((c) => ({ c, ci })));
  const left = side(leftCats);
  const right = side(rightCats);
  const y = (i: number, n: number) => ((i + 1) * H) / (n + 1);
  const line = (c: Conn) => (c.health === "Healthy" ? "var(--primary)" : c.health === "Degraded" ? "#d97706" : c.health === "Down" ? "#dc2626" : "#94a3b8");
  const node = (x: { c: Conn; ci: number }, i: number, n: number, align: "left" | "right") => {
    const I = CAT_ICON[x.c.cat];
    return (
      <button
        key={x.c.id}
        onClick={() => setSel(x.c.id)}
        className={cn(
          "absolute flex w-[230px] -translate-y-1/2 items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-left shadow-sm transition-colors hover:border-primary/50",
          align === "left" ? "left-0" : "right-0",
          sel === x.c.id && "border-primary ring-2 ring-primary/20",
          x.c.health === "Not live" && "border-dashed opacity-70",
        )}
        style={{ top: y(i, n) }}
      >
        <I className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{x.c.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {x.c.cat} · {x.c.via}
          </span>
        </span>
        <span className={cn("h-2 w-2 shrink-0 rounded-full", DOT[x.c.health])} />
      </button>
    );
  };
  return (
    <section className="card-shadow overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
        <div>
          <h3 className="text-[15px] font-semibold">Connection map</h3>
          <p className="text-xs text-muted-foreground">Systems of record and feeds on the left, payers, partners and channels on the right. Line color is health.</p>
        </div>
        <span className="flex gap-3 text-xs text-muted-foreground">
          {(["Healthy", "Degraded", "Not live"] as Health[]).map((h) => (
            <span key={h} className="flex items-center gap-1">
              <span className={cn("h-2 w-2 rounded-full", DOT[h])} /> {h}
            </span>
          ))}
        </span>
      </div>
      <div className="overflow-x-auto p-4">
        <div className="relative mx-auto min-w-[760px] max-w-[1000px]" style={{ height: H }}>
          <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" aria-hidden>
            {left.map((x, i) => (
              <path key={x.c.id} d={`M230,${y(i, left.length)} C380,${y(i, left.length)} 380,${H / 2} 440,${H / 2}`} fill="none" stroke={line(x.c)} strokeOpacity={sel && sel !== x.c.id ? 0.2 : 0.7} strokeWidth={x.c.calls > 10000 ? 3 : 1.8} strokeDasharray={x.c.health === "Not live" ? "5 4" : undefined} vectorEffect="non-scaling-stroke" />
            ))}
            {right.map((x, i) => (
              <path key={x.c.id} d={`M770,${y(i, right.length)} C620,${y(i, right.length)} 620,${H / 2} 560,${H / 2}`} fill="none" stroke={line(x.c)} strokeOpacity={sel && sel !== x.c.id ? 0.2 : 0.7} strokeWidth={x.c.calls > 10000 ? 3 : 1.8} strokeDasharray={x.c.health === "Not live" ? "5 4" : undefined} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {left.map((x, i) => node(x, i, left.length, "left"))}
          {right.map((x, i) => node(x, i, right.length, "right"))}
          <div className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl bg-primary px-5 py-3 text-center text-primary-foreground shadow-lg">
            <Plug className="h-5 w-5" />
            <span className="mt-1 text-sm font-semibold">Aria agents</span>
            <span className="text-[11px] opacity-80">through the Sentinel</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function ConnDetail({ c, canAdmin, onClose }: { c: Conn; canAdmin: boolean; onClose: () => void }) {
  const [testing, setTesting] = useState(false);
  const [tested, setTested] = useState<string | null>(null);
  const I = CAT_ICON[c.cat];
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 w-[440px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div className="flex gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted">
            <I className="h-5 w-5 text-muted-foreground" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold">{c.name}</h3>
            <p className="text-xs text-muted-foreground">
              {c.via} · {c.cat} · {WS[c.ws]}
            </p>
            <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium", HEALTH[c.health])}>{c.health}</span>
          </div>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-4 p-5 text-sm">
        {c.note && <p className={cn("rounded-lg px-3 py-2 text-xs", c.health === "Degraded" ? "bg-amber-50 text-amber-800 dark:bg-amber-950/30" : "bg-muted/60")}>{c.note}</p>}
        {c.p50 > 0 && (
          <Block t="Response time, last 24 hours">
            <LatencyChart v={c.latency} target={c.target} />
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>
                Median {ms(c.p50)} · target {ms(c.target)}
              </span>
              <span>{c.errors}% errors</span>
            </div>
          </Block>
        )}
        <Block t="Access granted · least privilege">
          <ul className="space-y-1.5">
            {c.scopes.map((s) => (
              <li key={s.scope} className="flex items-center gap-2">
                <span className={cn("w-12 rounded px-1.5 py-0.5 text-center text-[11px] font-medium", s.access === "write" ? "bg-amber-100 text-amber-800" : "bg-muted")}>{s.access}</span>
                {s.scope}
              </li>
            ))}
            {c.unused?.map((u) => (
              <li key={u} className="flex items-center gap-2 text-muted-foreground line-through">
                <span className="w-12 rounded px-1.5 py-0.5 text-center text-[11px] no-underline">off</span>
                {u}
              </li>
            ))}
          </ul>
          {c.unused && <p className="mt-1 text-xs text-muted-foreground">Offered by the system but not granted: no agent needs it.</p>}
        </Block>
        {c.tools && (
          <Block t="MCP tools exposed">
            <div className="flex flex-wrap gap-1.5">
              {c.tools.map((t) => (
                <span key={t} className="rounded border px-1.5 py-0.5 font-mono text-[11px]">
                  {t}
                </span>
              ))}
            </div>
          </Block>
        )}
        <Block t="Used by">
          <div className="flex flex-wrap gap-3">
            {c.agents.map((a) => {
              const t = TEAMMATES.find((x) => x.id === a);
              return t ? (
                <Link key={a} to="/agents/$agentId" params={{ agentId: a }} className="flex items-center gap-1.5 hover:underline">
                  <AgentAvatar t={t} size={22} /> {t.name.replace(" Teammate", "")}
                </Link>
              ) : null;
            })}
          </div>
        </Block>
        <Block t="Credentials">
          <div className="flex items-start gap-2">
            <KeyRound className="mt-0.5 h-4 w-4 text-muted-foreground" />
            <div>
              {c.creds.method}
              <span className={cn("block text-xs", c.creds.due ? "font-medium text-amber-700" : "text-muted-foreground")}>
                Rotated {c.creds.rotated} · expires {c.creds.expires}
              </span>
            </div>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" /> Stored in the vault; never shown to agents or people.
          </p>
        </Block>
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <Button
            size="sm"
            variant="outline"
            disabled={testing || c.health === "Not live"}
            onClick={() => {
              setTesting(true);
              setTimeout(() => {
                setTesting(false);
                setTested(c.health === "Degraded" ? `Reached in ${ms(c.p50)}: slower than target` : `Reached in ${ms(Math.round(c.p50 * 0.9) || 120)}`);
              }, 1000);
            }}
          >
            {testing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Server className="mr-1.5 h-4 w-4" />} Test connection
          </Button>
          <Tip label="Rotate credentials" desc={canAdmin ? "Issues new credentials and retires the old ones" : "Platform Operators or a Super Admin"}>
            <span>
              <Button size="sm" variant="outline" disabled={!canAdmin} onClick={() => toast.success(`${c.name}: credentials rotated (simulated)`)}>
                <RefreshCw className="mr-1.5 h-4 w-4" /> Rotate credentials
              </Button>
            </span>
          </Tip>
        </div>
        {tested && (
          <p className={cn("flex items-center gap-1.5 text-xs", c.health === "Degraded" ? "text-amber-700" : "text-teal")}>
            {c.health === "Degraded" ? <AlertTriangle className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />} {tested} (simulated)
          </p>
        )}
        <p className="text-xs text-muted-foreground">Changing access goes through Approvals; agents never get more than their tools need.</p>
      </div>
    </aside>
  );
}

function LatencyChart({ v, target }: { v: number[]; target: number }) {
  const max = Math.max(...v, target) * 1.1;
  const W = 400;
  const H = 70;
  const y = (x: number) => H - (x / max) * H;
  const pts = v.map((x, i) => `${(i * W) / (v.length - 1)},${y(x)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[70px] w-full" preserveAspectRatio="none" aria-hidden>
      <line x1="0" x2={W} y1={y(target)} y2={y(target)} stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeOpacity=".6" vectorEffect="non-scaling-stroke" />
      <polyline points={pts} fill="none" stroke={v.some((x) => x > target) ? "#d97706" : "var(--primary)"} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Catalog({ ws, onClose, onRequest }: { ws: string; onClose: () => void; onRequest: (item: (typeof CATALOG)[number], why: string) => void }) {
  const items = CATALOG.filter((c) => ws === "all" || c.ws === ws);
  const [pick, setPick] = useState<string | null>(null);
  const [why, setWhy] = useState("");
  const item = items.find((i) => i.name === pick);
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 w-[440px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between border-b px-5 py-4">
        <div>
          <h3 className="text-[15px] font-semibold">Request a connection</h3>
          <p className="text-xs text-muted-foreground">Starts read-only. Compliance approves before any agent can use it.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-3 p-5 text-sm">
        {items.map((i) => (
          <label key={i.name} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3", pick === i.name && "border-primary bg-accent/60")}>
            <input type="radio" name="cat" checked={pick === i.name} onChange={() => setPick(i.name)} className="mt-1" />
            <span>
              <span className="block font-medium">{i.name}</span>
              <span className="text-xs text-muted-foreground">
                {i.via} · {WS[i.ws]} · {i.what}
              </span>
            </span>
          </label>
        ))}
        <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={3} placeholder="Why it's needed, and which agents will use it" className="w-full rounded-md border bg-background px-3 py-2" />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!item || !why.trim()} onClick={() => item && onRequest(item, why.trim())}>
            Send for approval
          </Button>
        </div>
      </div>
    </aside>
  );
}

function Block({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t}</div>
      {children}
    </div>
  );
}
