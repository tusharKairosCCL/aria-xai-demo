import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Building2, Check, CircleDashed, Globe2, Layers, Lock, Plus, ShieldCheck, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { CLIENTS, TEAMMATES, workspaceOf } from "@/lib/aria-data";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/organisation")({
  head: () => seo("Organization & Workspaces", "Workspaces, the client organizations in each, and how they are set up."),
  component: OrgPage,
});

type WsKey = "rcm" | "telecom" | "legal";
const WSP: Record<WsKey, { name: string; vertical: string; color: string; bundle: string; status: string; admin: string }> = {
  rcm: { name: "Healtheon", vertical: "Healthcare revenue cycle", color: "#0d9488", bundle: "rcm-us-2026.11.4", status: "Live", admin: "Jessica Moore" },
  telecom: { name: "Octel", vertical: "Telecom sales and care", color: "#6366f1", bundle: "telco-2026.11.2", status: "Live", admin: "Ryan Brooks" },
  legal: { name: "Krysta", vertical: "Legal operations", color: "#a16207", bundle: "Not yet assigned", status: "Being set up", admin: "Kairos engineering" },
};

type Client = { id: string; ws: WsKey; name: string; kind: string; live: boolean };
type Profile = {
  legal: string;
  region: string;
  sso: string;
  channel: string;
  contract: string;
  people: { role: string; n: number }[];
  steps: { label: string; done: boolean }[];
};
const STEPS = ["Contract signed", "Single sign-on connected", "Systems connected (read-only)", "Agents tried in Sandbox", "Go-live review with Compliance"];
const PROFILES: Record<string, Profile> = {
  halden: {
    legal: "Halden Health System, Inc.", region: "US West (Oregon)", sso: "Okta · SAML", channel: "Stable", contract: "Enterprise · renews Jun 2027",
    people: [{ role: "Operators", n: 12 }, { role: "Domain experts", n: 4 }, { role: "Supervisors", n: 3 }, { role: "Compliance", n: 2 }],
    steps: STEPS.map((l) => ({ label: l, done: true })),
  },
  riverside: {
    legal: "Riverside Medical Group, LLC", region: "US West (Oregon)", sso: "Microsoft Entra · OIDC", channel: "Stable", contract: "Pilot · 90 days from Dec 1",
    people: [{ role: "Operators", n: 3 }, { role: "Domain experts", n: 1 }],
    steps: STEPS.map((l, i) => ({ label: l, done: i < 2 })),
  },
  velora: {
    legal: "Velora Mobile Ltd.", region: "US East (Virginia)", sso: "Okta · SAML", channel: "Stable", contract: "Enterprise · renews Mar 2027",
    people: [{ role: "Operators", n: 9 }, { role: "Domain experts", n: 3 }, { role: "Supervisors", n: 2 }, { role: "Compliance", n: 1 }],
    steps: STEPS.map((l) => ({ label: l, done: true })),
  },
  northwind: {
    legal: "Northwind Telecom Inc.", region: "US East (Virginia)", sso: "Not connected", channel: "Preview", contract: "Proposal sent",
    people: [],
    steps: STEPS.map((l, i) => ({ label: l, done: i < 1 })),
  },
  ashford: {
    legal: "Ashford & Vale LLP", region: "US East (Virginia)", sso: "Not connected", channel: "Preview", contract: "Design partner",
    people: [{ role: "Domain experts", n: 2 }],
    steps: STEPS.map((l, i) => ({ label: l, done: i < 1 })),
  },
  morrow: {
    legal: "Morrow Legal Partners", region: "US West (Oregon)", sso: "Not connected", channel: "Preview", contract: "In discussion",
    people: [],
    steps: STEPS.map((l) => ({ label: l, done: false })),
  },
};

function OrgPage() {
  const { workspace, role } = useApp();
  const [extra, setExtra] = useState<Client[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const wsKeys: WsKey[] = workspace === "all" ? ["rcm", "telecom", "legal"] : [workspace as WsKey];
  const all: Client[] = [
    ...(Object.keys(CLIENTS) as WsKey[]).flatMap((w) => CLIENTS[w].map((c) => ({ ...c, ws: w }))),
    ...extra,
  ];
  const clients = all.filter((c) => wsKeys.includes(c.ws));
  const agentsOf = (w: WsKey) => TEAMMATES.filter((t) => workspaceOf(t.id)?.id === w);
  const liveAgents = wsKeys.flatMap(agentsOf).filter((t) => t.stage === "Canary" || t.stage === "Production").length;
  const people = clients.reduce((s, c) => s + (PROFILES[c.id]?.people.reduce((a, p) => a + p.n, 0) ?? 0), 0);
  const client = all.find((c) => c.id === sel);
  const isSuper = role === "superadmin";

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Organization & Workspaces"
        desc="Workspaces group clients by industry. Each client is its own organization: its own people, systems and data, never shared with another client."
        actions={
          <>
            <Button size="sm" disabled={!isSuper} onClick={() => setAdding(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Add a client
            </Button>
            <SampleTag />
          </>
        }
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4">
          <Tile l="Workspaces" v={String(wsKeys.length)} d={wsKeys.map((w) => WSP[w].name).join(", ")} />
          <Tile l="Client organizations" v={String(clients.length)} d={`${clients.filter((c) => c.live).length} live, ${clients.filter((c) => !c.live).length} onboarding`} />
          <Tile l="Agents live" v={String(liveAgents)} d="In canary or production" />
          <Tile l="People" v={String(people)} d="Client staff with access" />
        </section>

        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-3">
            <h3 className="text-[15px] font-semibold">How it fits together</h3>
            <p className="text-xs text-muted-foreground">Kairos runs the platform; each workspace holds the clients of one industry. Click a client for its setup.</p>
          </div>
          <div className="overflow-x-auto p-5">
            <div className="min-w-[860px]">
              <div className="mx-auto w-fit rounded-xl bg-[#0b1726] px-5 py-2.5 text-center text-white shadow">
                <div className="text-[11px] uppercase tracking-[0.14em] opacity-70">Platform</div>
                <div className="font-semibold">Kairos · Aria</div>
              </div>
              <div className="mx-auto h-5 w-px bg-border" />
              <div className="relative grid gap-4" style={{ gridTemplateColumns: `repeat(${wsKeys.length}, minmax(0,1fr))` }}>
                {wsKeys.length > 1 && <div className="absolute -top-0 left-[16.6%] right-[16.6%] h-px bg-border" />}
                {wsKeys.map((w) => {
                  const ws = WSP[w];
                  const cl = clients.filter((c) => c.ws === w);
                  const ag = agentsOf(w);
                  return (
                    <div key={w} className="relative pt-4">
                      {wsKeys.length > 1 && <div className="absolute left-1/2 top-0 h-4 w-px bg-border" />}
                      <div className="rounded-xl border-2 p-3" style={{ borderColor: `color-mix(in oklab, ${ws.color} 45%, transparent)` }}>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 font-semibold">
                              <Layers className="h-4 w-4" style={{ color: ws.color }} /> {ws.name}
                            </div>
                            <div className="text-xs text-muted-foreground">{ws.vertical}</div>
                          </div>
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", ws.status === "Live" ? "bg-teal-soft text-teal" : "bg-muted text-muted-foreground")}>{ws.status}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                          <span className="font-mono">{ws.bundle}</span>
                          <span>Admin {ws.admin}</span>
                        </div>
                        <div className="mt-2 flex -space-x-1">
                          {ag.map((t) => (
                            <AgentAvatar key={t.id} t={t} size={20} className={cn("ring-2 ring-card", !(t.stage === "Canary" || t.stage === "Production") && "opacity-50")} />
                          ))}
                          {ag.length === 0 && <span className="text-xs text-muted-foreground">No agents yet</span>}
                        </div>
                      </div>
                      <div className="ml-5 border-l pl-4 pt-2">
                        {cl.map((c) => {
                          const p = PROFILES[c.id];
                          const done = p ? p.steps.filter((s) => s.done).length : 0;
                          return (
                            <button
                              key={c.id}
                              onClick={() => setSel(c.id)}
                              className={cn("relative mt-2 block w-full rounded-lg border bg-card p-2.5 text-left shadow-sm transition-colors hover:border-primary/50", sel === c.id && "border-primary ring-2 ring-primary/20", !c.live && "border-dashed")}
                            >
                              <span className="absolute -left-4 top-1/2 h-px w-4 bg-border" />
                              <span className="flex items-center gap-2">
                                <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-medium">{c.name}</span>
                                  <span className="text-[11px] text-muted-foreground">{c.kind}</span>
                                </span>
                                {c.live ? (
                                  <span className="rounded-full bg-teal-soft px-2 py-0.5 text-[10.5px] font-medium text-teal">Live</span>
                                ) : (
                                  <span className="text-[10.5px] text-muted-foreground">{done}/5 set up</span>
                                )}
                              </span>
                              {!c.live && (
                                <span className="mt-1.5 flex h-1 overflow-hidden rounded-full bg-muted">
                                  <span className="h-full bg-amber-500" style={{ width: `${(done / 5) * 100}%` }} />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-3">
            <h3 className="text-[15px] font-semibold">What every workspace guarantees</h3>
          </div>
          <ul className="grid gap-x-8 gap-y-3 p-5 md:grid-cols-2 xl:grid-cols-4">
            {[
              [Lock, "Clients never share data", "Each client's records, knowledge and ledger are separate, even in the same workspace."],
              [Globe2, "Data stays in its region", "Each client is pinned to a region at onboarding; nothing is copied across."],
              [ShieldCheck, "Its own kill switch", "Stopping one workspace or client leaves the others running."],
              [Users, "People sign in with their company login", "Single sign-on only; access is removed when the company removes it."],
            ].map(([I, t, d]) => {
              const Icon = I as typeof Lock;
              return (
                <li key={t as string} className="flex gap-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>
                    <span className="block text-sm font-medium">{t as string}</span>
                    <span className="text-xs text-muted-foreground">{d as string}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {client && <ClientDetail key={client.id} c={client} onClose={() => setSel(null)} />}
      {adding && (
        <AddClient
          onClose={() => setAdding(false)}
          onAdd={(c) => {
            setExtra((x) => [...x, c]);
            PROFILES[c.id] = { legal: c.name, region: "US East (Virginia)", sso: "Not connected", channel: "Preview", contract: "In discussion", people: [], steps: STEPS.map((l) => ({ label: l, done: false })) };
            setAdding(false);
            setSel(c.id);
            toast.success(`${c.name} added to ${WSP[c.ws].name} as onboarding`);
          }}
        />
      )}
    </div>
  );
}

function Tile({ l, v, d }: { l: string; v: string; d: string }) {
  return (
    <div className="px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{l}</div>
      <div className="text-2xl font-semibold tabular-nums">{v}</div>
      <div className="truncate text-xs text-muted-foreground">{d}</div>
    </div>
  );
}

function ClientDetail({ c, onClose }: { c: Client; onClose: () => void }) {
  const p = PROFILES[c.id]!;
  const ws = WSP[c.ws];
  const agents = c.live ? TEAMMATES.filter((t) => workspaceOf(t.id)?.id === c.ws) : [];
  const total = p.people.reduce((s, r) => s + r.n, 0);
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 w-[440px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div>
          <div className="text-xs text-muted-foreground">
            {ws.name} · {c.kind}
          </div>
          <h3 className="text-[16px] font-semibold">{c.name}</h3>
          <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium", c.live ? "bg-teal-soft text-teal" : "bg-amber-100 text-amber-800")}>{c.live ? "Live" : "Onboarding"}</span>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-4 p-5 text-sm">
        <dl className="grid grid-cols-2 gap-3">
          <Field k="Legal name">{p.legal}</Field>
          <Field k="Data region">{p.region}</Field>
          <Field k="Sign-in">{p.sso}</Field>
          <Field k="Release channel">{p.channel}</Field>
          <Field k="Bundle">
            <span className="font-mono text-xs">{c.live ? ws.bundle : "Sandbox only"}</span>
          </Field>
          <Field k="Contract">{p.contract}</Field>
        </dl>
        <Block t={c.live ? "Onboarding · complete" : "Onboarding"}>
          <ol className="space-y-1.5">
            {p.steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-2">
                {s.done ? <Check className="h-4 w-4 text-teal" /> : <CircleDashed className={cn("h-4 w-4", i === p.steps.findIndex((x) => !x.done) ? "text-amber-600" : "text-muted-foreground")} />}
                <span className={cn(!s.done && "text-muted-foreground")}>{s.label}</span>
                {!s.done && i === p.steps.findIndex((x) => !x.done) && <span className="ml-auto text-[11px] font-medium text-amber-700">Next</span>}
              </li>
            ))}
          </ol>
        </Block>
        <Block t={`People · ${total}`}>
          {total ? (
            <ul className="space-y-1">
              {p.people.map((r) => (
                <li key={r.role} className="flex justify-between">
                  <span>{r.role}</span>
                  <span className="tabular-nums text-muted-foreground">{r.n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">No one invited yet.</p>
          )}
          <Link to={"/control-centre/users" as "/"} className="mt-1.5 inline-block text-xs text-primary hover:underline">
            Manage in Users &amp; Access →
          </Link>
        </Block>
        <Block t="Agents">
          {agents.length ? (
            <div className="flex flex-wrap gap-2">
              {agents.map((t) => (
                <Link key={t.id} to="/agents/$agentId" params={{ agentId: t.id }} className="flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2 text-xs hover:bg-muted">
                  <AgentAvatar t={t} size={20} /> {t.name.replace(" Teammate", "")}
                  <span className="text-muted-foreground">· {t.stage}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">No agents live for this client yet.</p>
          )}
        </Block>
        <div className="flex flex-wrap gap-3 border-t pt-3 text-xs">
          <Link to="/control-centre/integrations" className="text-primary hover:underline">
            Connections →
          </Link>
          <Link to="/control-centre/sentinel" className="text-primary hover:underline">
            Kill switch →
          </Link>
          <Link to="/control-centre/audit" className="text-primary hover:underline">
            Audit Ledger →
          </Link>
        </div>
      </div>
    </aside>
  );
}

function AddClient({ onClose, onAdd }: { onClose: () => void; onAdd: (c: Client) => void }) {
  const [name, setName] = useState("");
  const [ws, setWs] = useState<WsKey>("rcm");
  const kind = ws === "rcm" ? "Healthcare provider" : ws === "telecom" ? "Telco" : "Law firm";
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 w-[440px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between border-b px-5 py-4">
        <div>
          <h3 className="text-[15px] font-semibold">Add a client</h3>
          <p className="text-xs text-muted-foreground">Starts in onboarding with no agents and no access to real systems.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-3 p-5 text-sm">
        <Field k="Organization name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lakeside Health Partners" className="mt-1 w-full rounded-md border bg-background px-3 py-1.5" />
        </Field>
        <Field k="Workspace">
          <select value={ws} onChange={(e) => setWs(e.target.value as WsKey)} className="mt-1 w-full rounded-md border bg-background px-3 py-1.5">
            {(Object.keys(WSP) as WsKey[]).map((w) => (
              <option key={w} value={w}>
                {WSP[w].name} · {WSP[w].vertical}
              </option>
            ))}
          </select>
        </Field>
        <p className="text-xs text-muted-foreground">Type: {kind}. Next steps: contract, single sign-on, read-only connections, Sandbox trial, go-live review.</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!name.trim()} onClick={() => onAdd({ id: `c-${Date.now()}`, ws, name: name.trim(), kind, live: false })}>
            Add as onboarding
          </Button>
        </div>
      </div>
    </aside>
  );
}

function Field({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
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
