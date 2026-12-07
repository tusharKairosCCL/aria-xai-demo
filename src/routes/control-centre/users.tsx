import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Check, Clock, KeyRound, Mail, Minus, Plus, Search, ShieldCheck, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/aria/tip";
import { PageHeader, SampleTag } from "@/components/aria/ui";
import { useApp } from "@/lib/app-state";
import { APPROVER_POOL } from "@/lib/policies-data";
import { RoleBuilder, type CustomRole } from "@/components/aria/role-builder";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/control-centre/users")({
  head: () => seo("Users & Access", "People, their roles, and audited, time-limited Kairos support access."),
  component: UsersPage,
});

type RoleName = "Super Admin" | "Agent Supervisor" | "Platform Operator" | "Domain Expert" | "Compliance Officer" | "Solution Engineer" | "Queue worker";
const ROLE_ORDER: RoleName[] = ["Super Admin", "Solution Engineer", "Agent Supervisor", "Platform Operator", "Domain Expert", "Compliance Officer", "Queue worker"];
const ROLE_NOTE: Record<RoleName, string> = {
  "Super Admin": "Kairos platform owner; overrides are logged",
  "Solution Engineer": "Kairos; builds agents, proposes rule and policy changes",
  "Agent Supervisor": "Watches live agents; pauses or lowers autonomy",
  "Platform Operator": "Promotes releases, runs health checks, rolls back",
  "Domain Expert": "Reviews and approves changes in their field",
  "Compliance Officer": "Owns policies, incidents and audit",
  "Queue worker": "Decides held actions in the Operate app",
};
type Cap = { label: string; who: Partial<Record<RoleName, "yes" | "override">> };
const CAPS: Cap[] = [
  { label: "See agents, figures and the ledger", who: Object.fromEntries(ROLE_ORDER.map((r) => [r, "yes"])) },
  { label: "Decide held actions (Operate app)", who: { "Queue worker": "yes", "Domain Expert": "yes", "Super Admin": "override" } },
  { label: "Pause an agent or lower its autonomy", who: { "Agent Supervisor": "yes", "Platform Operator": "yes", "Compliance Officer": "yes", "Super Admin": "yes" } },
  { label: "Stop with the kill switch", who: { "Agent Supervisor": "yes", "Platform Operator": "yes", "Compliance Officer": "yes", "Super Admin": "yes" } },
  { label: "Propose rule and policy changes", who: { "Solution Engineer": "yes", "Super Admin": "override" } },
  { label: "Approve rule, policy and autonomy changes", who: { "Domain Expert": "yes", "Compliance Officer": "yes", "Super Admin": "override" } },
  { label: "Promote and roll back releases", who: { "Platform Operator": "yes", "Super Admin": "yes" } },
  { label: "Resolve incidents, export evidence", who: { "Compliance Officer": "yes", "Super Admin": "yes" } },
  { label: "Manage people, clients and connections", who: { "Super Admin": "yes" } },
];

type Person = {
  id: string;
  name: string;
  email: string;
  org: string;
  ws: "rcm" | "telecom" | "kairos";
  role: RoleName;
  last: string;
  lastDays: number;
  status: "Active" | "Invited" | "Suspended";
  mfa: boolean;
};

const FIRST = ["Priya", "Tom", "Grace", "Owen", "Maria", "Dev", "Hannah", "Sam", "Rita", "Jon", "Ana", "Ben", "Lena", "Kofi", "Ivy", "Nora", "Raj", "Eli", "Zoe", "Leo", "Mia", "Ravi", "Sofia", "Omar", "Jade", "Luis", "Emma", "Noah", "Aisha", "Theo"];
const LAST = ["Nair", "Alvarez", "Kim", "Price", "Lopez", "Patel", "Cole", "Okafor", "Feld", "Mercer", "Silva", "Ortiz", "Fox", "Mensah", "Chen", "Hale", "Iyer", "Moss", "Grant", "Park", "Lund", "Rao", "Costa", "Haddad", "Wells", "Ruiz", "Shaw", "Bell", "Khan", "Ward"];

function buildPeople(): Person[] {
  const named: Person[] = [
    { id: "nadia", name: "Nadia Shah", email: "nadia@kairos.example", org: "Kairos", ws: "kairos", role: "Super Admin", last: "Now", lastDays: 0, status: "Active", mfa: true },
    { id: "jessica", name: "Jessica Moore", email: "jessica@kairos.example", org: "Kairos", ws: "kairos", role: "Solution Engineer", last: "Today 10:40", lastDays: 0, status: "Active", mfa: true },
    { id: "dev-shah-k", name: "Mia Lund", email: "mia@kairos.example", org: "Kairos", ws: "kairos", role: "Solution Engineer", last: "Nov 29", lastDays: 8, status: "Active", mfa: true },
    { id: "carlos", name: "Carlos Reyes", email: "carlos.reyes@halden.example", org: "Halden Health System", ws: "rcm", role: "Agent Supervisor", last: "Today 09:55", lastDays: 0, status: "Active", mfa: true },
    { id: "grant", name: "Dr. Michael Grant", email: "m.grant@halden.example", org: "Halden Health System", ws: "rcm", role: "Domain Expert", last: "Today 08:12", lastDays: 0, status: "Active", mfa: true },
    { id: "ryan", name: "Ryan Brooks", email: "ryan.brooks@velora.example", org: "Velora Mobile", ws: "telecom", role: "Platform Operator", last: "Yesterday", lastDays: 1, status: "Active", mfa: true },
    { id: "linda", name: "Linda Tran", email: "linda.tran@velora.example", org: "Velora Mobile", ws: "telecom", role: "Compliance Officer", last: "Today 07:30", lastDays: 0, status: "Active", mfa: true },
  ];
  // Fill to the counts on the Overview: Halden 21, Velora 15.
  const mix: [string, "rcm" | "telecom", RoleName, number][] = [
    ["Halden Health System", "rcm", "Queue worker", 12],
    ["Halden Health System", "rcm", "Domain Expert", 3],
    ["Halden Health System", "rcm", "Agent Supervisor", 2],
    ["Halden Health System", "rcm", "Compliance Officer", 2],
    ["Velora Mobile", "telecom", "Queue worker", 8],
    ["Velora Mobile", "telecom", "Domain Expert", 3],
    ["Velora Mobile", "telecom", "Agent Supervisor", 2],
  ];
  let k = 0;
  const out = [...named];
  for (const [org, ws, role, n] of mix) {
    for (let i = 0; i < n; i++) {
      const f = FIRST[k % FIRST.length]!;
      const l = LAST[(k * 7) % LAST.length]!;
      const days = k % 11 === 5 ? 41 + k : k % 6 === 0 ? 2 : k % 4;
      out.push({
        id: `p${k}`,
        name: `${f} ${l}`,
        email: `${f.toLowerCase()}.${l.toLowerCase()}@${ws === "rcm" ? "halden" : "velora"}.example`,
        org,
        ws,
        role,
        last: days === 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`,
        lastDays: days,
        status: k === 7 ? "Invited" : "Active",
        mfa: k % 13 !== 9,
      });
      k++;
    }
  }
  return out;
}

const SUPPORT: { who: string; ws: "rcm" | "telecom"; why: string; until: string; by: string; active: boolean }[] = [
  { who: "Dev Shah · Kairos support", ws: "rcm", why: "INC-0412 portal investigation", until: "Today 18:00", by: "Carlos Reyes", active: true },
  { who: "Mia Lund · Kairos support", ws: "telecom", why: "Canary release check", until: "Nov 29 17:00", by: "Ryan Brooks", active: false },
];

function UsersPage() {
  const { workspace, role, submitRequest, decisions } = useApp();
  const base = useMemo(buildPeople, []);
  const [custom, setCustom] = useState<CustomRole[]>([]);
  const [building, setBuilding] = useState(false);
  const [viewRole, setViewRole] = useState<string | null>(null);
  const roleStatus = (r: CustomRole) => {
    const d = decisions[r.approval];
    return d === "Approved" || d === "Approved for canary" ? "Active" : d === "Rejected" || d === "Changes requested" ? "Sent back" : "In review";
  };
  const [people, setPeople] = useState(base);
  const [q, setQ] = useState("");
  const [roleF, setRoleF] = useState<"all" | RoleName>("all");
  const [sel, setSel] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [support, setSupport] = useState(SUPPORT);
  const [granting, setGranting] = useState(false);
  const isSuper = role === "superadmin";
  const inWs = (p: Person) => workspace === "all" || p.ws === workspace || p.ws === "kairos";
  const scoped = people.filter(inWs);
  const list = scoped.filter((p) => (roleF === "all" || p.role === roleF) && (!q || `${p.name} ${p.email} ${p.org} ${p.role}`.toLowerCase().includes(q.toLowerCase())));
  const stale = scoped.filter((p) => p.lastDays > 30 && p.status === "Active");
  const noMfa = scoped.filter((p) => !p.mfa && p.status === "Active");
  const person = people.find((p) => p.id === sel);

  return (
    <div>
      <PageHeader
        eyebrow="Control Center"
        title="Users & Access"
        desc="Who can do what. People sign in with their company login; roles decide what they can see, approve and control. Kairos support access is time-limited and logged."
        actions={
          <>
            <Button size="sm" disabled={!isSuper} onClick={() => setInviting(true)}>
              <UserPlus className="mr-1.5 h-4 w-4" /> Invite someone
            </Button>
            <SampleTag />
          </>
        }
      />
      <div className="space-y-5 px-8 pb-8 pt-4">
        <section className="card-shadow grid grid-cols-2 divide-x overflow-hidden rounded-xl border bg-card md:grid-cols-4">
          <Tile l="People" v={String(scoped.length)} d={`${scoped.filter((p) => p.ws === "kairos").length} from Kairos`} />
          <Tile l="Active today" v={String(scoped.filter((p) => p.lastDays === 0).length)} d={`${scoped.filter((p) => p.status === "Invited").length} invite waiting`} />
          <Tile l="Access review" v={String(stale.length + noMfa.length)} d={`${stale.length} inactive 30+ days, ${noMfa.length} without MFA`} amber={stale.length + noMfa.length > 0} />
          <Tile l="Kairos support access" v={String(support.filter((s) => s.active && (workspace === "all" || s.ws === workspace)).length)} d="Active now, time-limited" />
        </section>

        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b px-5 py-3">
            <div>
              <h3 className="text-[15px] font-semibold">What each role can do</h3>
              <p className="text-xs text-muted-foreground">The same everywhere in Aria. Nobody approves their own change.</p>
            </div>
            <Tip label="Add a new role" desc={isSuper ? "Build a role from these capabilities; Compliance approves it" : "Only a Super Admin adds roles"}>
              <span>
                <Button size="sm" variant="outline" disabled={!isSuper} onClick={() => setBuilding(true)}>
                  <Plus className="mr-1.5 h-4 w-4" /> Add new role
                </Button>
              </span>
            </Tip>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="px-5 py-2 text-left font-medium" />
                  {ROLE_ORDER.map((r) => (
                    <th key={r} className="px-2 py-2 text-center font-medium">
                      <Tip label={r} desc={ROLE_NOTE[r]}>
                        <span className="cursor-help">{r}</span>
                      </Tip>
                      <span className="block text-[10.5px] font-normal tabular-nums">{scoped.filter((p) => p.role === r).length} people</span>
                    </th>
                  ))}
                  {custom.map((r) => {
                    const st = roleStatus(r);
                    return (
                      <th key={r.name} className="bg-violet-50/60 px-2 py-2 text-center font-medium dark:bg-violet-950/20">
                        <button onClick={() => setViewRole(r.name)} className="text-violet-700 hover:underline dark:text-violet-300">
                          {r.name}
                        </button>
                        <span className={cn("mx-auto mt-0.5 block w-fit rounded-full px-1.5 text-[10px] font-semibold", st === "Active" ? "bg-teal-soft text-teal" : st === "Sent back" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800")}>
                          {st}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y">
                {CAPS.map((c) => (
                  <tr key={c.label}>
                    <td className="px-5 py-2">{c.label}</td>
                    {ROLE_ORDER.map((r) => (
                      <td key={r} className="px-2 py-2 text-center">
                        {c.who[r] === "yes" ? (
                          <Check className="mx-auto h-4 w-4 text-teal" />
                        ) : c.who[r] === "override" ? (
                          <Tip label="Override" desc="Allowed, logged as an override in the Audit Ledger">
                            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800">override</span>
                          </Tip>
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-muted-foreground/40" />
                        )}
                      </td>
                    ))}
                    {custom.map((r) => (
                      <td key={r.name} className="bg-violet-50/40 px-2 py-2 text-center dark:bg-violet-950/10">
                        {r.caps.includes(c.label) ? <Check className="mx-auto h-4 w-4 text-violet-600" /> : <Minus className="mx-auto h-4 w-4 text-muted-foreground/40" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card-shadow overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
            <h3 className="mr-auto text-[15px] font-semibold">People</h3>
            <select value={roleF} onChange={(e) => setRoleF(e.target.value as typeof roleF)} className="rounded-lg border bg-background px-2.5 py-1.5 text-sm" aria-label="Role">
              <option value="all">All roles</option>
              {ROLE_ORDER.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <label className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5 text-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" className="w-44 bg-transparent outline-none placeholder:text-muted-foreground" />
            </label>
          </div>
          <div className="max-h-[520px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="px-5 py-2 font-medium">Person</th>
                  <th className="px-2 py-2 font-medium">Organization</th>
                  <th className="px-2 py-2 font-medium">Role</th>
                  <th className="px-2 py-2 font-medium">Sign-in</th>
                  <th className="px-5 py-2 font-medium">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {list.map((p) => (
                  <tr key={p.id} onClick={() => setSel(p.id)} className={cn("cursor-pointer hover:bg-muted/40", sel === p.id && "bg-accent/60", p.status === "Suspended" && "opacity-50")}>
                    <td className="px-5 py-2">
                      <span className="flex items-center gap-2.5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-semibold">
                          {p.name.replace("Dr. ", "").split(" ").map((x) => x[0]).join("").slice(0, 2)}
                        </span>
                        <span>
                          <span className="block font-medium">{p.name}</span>
                          <span className="text-xs text-muted-foreground">{p.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-2 py-2 text-xs">{p.org}</td>
                    <td className="px-2 py-2">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", p.role === "Super Admin" ? "bg-primary text-primary-foreground" : "bg-muted")}>{p.role}</span>
                    </td>
                    <td className="px-2 py-2 text-xs">
                      {p.status === "Invited" ? (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <Mail className="h-3.5 w-3.5" /> Invited
                        </span>
                      ) : p.mfa ? (
                        <span className="inline-flex items-center gap-1 text-teal">
                          <ShieldCheck className="h-3.5 w-3.5" /> SSO + MFA
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" /> SSO, no MFA
                        </span>
                      )}
                    </td>
                    <td className={cn("px-5 py-2 text-xs", p.lastDays > 30 ? "font-medium text-amber-700" : "text-muted-foreground")}>{p.status === "Invited" ? "–" : p.last}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="card-shadow overflow-hidden rounded-xl border bg-card">
            <div className="flex items-start justify-between gap-2 border-b px-5 py-3">
              <div>
                <h3 className="text-[15px] font-semibold">Kairos support access</h3>
                <p className="text-xs text-muted-foreground">Read-only, one workspace, for a stated reason and a set time. Every grant is in the Audit Ledger.</p>
              </div>
              <Button size="sm" variant="outline" disabled={!["superadmin", "supervisor", "operator", "compliance"].includes(role)} onClick={() => setGranting(true)}>
                <KeyRound className="mr-1.5 h-4 w-4" /> Grant
              </Button>
            </div>
            {granting && (
              <GrantForm
                onCancel={() => setGranting(false)}
                onGrant={(g) => {
                  setSupport((s) => [{ ...g, active: true }, ...s]);
                  setGranting(false);
                  toast.success(`Access granted to ${g.who} until ${g.until} (logged)`);
                }}
              />
            )}
            <ul className="divide-y">
              {support
                .filter((s) => workspace === "all" || s.ws === workspace)
                .map((s, i) => (
                  <li key={s.who + i} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      {s.who}
                      <span className="block text-xs text-muted-foreground">
                        {s.ws === "rcm" ? "Healtheon" : "Octel"} · {s.why} · granted by {s.by}
                      </span>
                    </span>
                    {s.active ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                          <Clock className="h-3.5 w-3.5" /> Until {s.until}
                        </span>
                        <Button size="sm" variant="ghost" onClick={() => { setSupport((all) => all.map((x, j) => (j === i ? { ...x, active: false, until: "just now" } : x))); toast("Access revoked (logged)"); }}>
                          Revoke
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">Ended {s.until}</span>
                    )}
                  </li>
                ))}
            </ul>
          </section>

          <section className="card-shadow overflow-hidden rounded-xl border bg-card">
            <div className="border-b px-5 py-3">
              <h3 className="text-[15px] font-semibold">Access review · due Dec 31</h3>
              <p className="text-xs text-muted-foreground">Quarterly check that everyone still needs their access.</p>
            </div>
            <ul className="divide-y">
              {[...stale.map((p) => ({ p, why: `Inactive ${p.lastDays} days` })), ...noMfa.map((p) => ({ p, why: "No multi-factor sign-in" }))].map(({ p, why }) => (
                <li key={p.id + why} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span className="min-w-0 flex-1">
                    {p.name}
                    <span className="block text-xs text-muted-foreground">
                      {p.role} · {p.org} · {why}
                    </span>
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setSel(p.id)}>
                    Review
                  </Button>
                </li>
              ))}
            </ul>
            <p className="border-t px-5 py-2 text-xs text-muted-foreground">Approver roles are covered on the Policies page.</p>
          </section>
        </div>
      </div>
      {person && (
        <PersonDetail
          key={person.id}
          p={person}
          canEdit={isSuper}
          customRoles={custom.filter((r) => roleStatus(r) === "Active")}
          onClose={() => setSel(null)}
          onChange={(patch, msg) => {
            setPeople((all) => all.map((x) => (x.id === person.id ? { ...x, ...patch } : x)));
            toast.success(`${msg} (logged)`);
          }}
        />
      )}
      {building && (
        <RoleBuilder
          caps={CAPS.map((c) => ({ label: c.label, who: c.who as Record<string, "yes" | "override" | undefined> }))}
          templates={ROLE_ORDER.filter((r) => r !== "Super Admin")}
          taken={[...ROLE_ORDER, ...custom.map((c) => c.name)]}
          onClose={() => setBuilding(false)}
          onSubmit={(r, note) => {
            const id = submitRequest({
              kind: "Role change",
              title: `New role · ${r.name}`,
              subject: `Role ${r.name}`,
              workspace: r.ws[0] ?? "rcm",
              author: "Nadia Shah",
              assignee: "Linda Tran",
              submitted: "Just now",
              status: "Awaiting review",
              risk: r.caps.length > 4 ? "High" : "Medium",
              basis: note,
              impact: `${r.caps.length} capabilities in ${r.ws.map((w) => (w === "rcm" ? "Healtheon" : "Octel")).join(" and ")}`,
              diff: r.caps.map((c) => ({ t: "+" as const, s: c })),
            });
            setCustom((all) => [...all, { ...r, approval: id }]);
            return id;
          }}
        />
      )}
      {viewRole && (() => {
        const r = custom.find((x) => x.name === viewRole);
        if (!r) return null;
        const st = roleStatus(r);
        return (
          <aside className="fixed bottom-0 right-0 top-16 z-40 w-[420px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
              <div>
                <div className="text-xs text-violet-700">Custom role</div>
                <h3 className="text-[16px] font-semibold">{r.name}</h3>
                <p className="text-xs text-muted-foreground">{r.desc || "No description"}</p>
              </div>
              <button onClick={() => setViewRole(null)} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-sm">
              <p className={cn("rounded-lg px-3 py-2 text-xs", st === "Active" ? "bg-teal-soft text-teal" : st === "Sent back" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800")}>
                {st === "Active" ? "Approved. You can now give this role to people." : st === "Sent back" ? "Sent back by Compliance. Change it and submit again." : "Waiting for Linda Tran (Compliance). It can't be given to anyone yet."}{" "}
                <Link to="/control-centre/approvals" search={{ reviewId: r.approval }} className="font-medium underline">
                  {r.approval}
                </Link>
              </p>
              <Block t="Can do">
                <ul className="space-y-1">
                  {r.caps.map((c) => (
                    <li key={c} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-violet-600" /> {c}
                    </li>
                  ))}
                </ul>
              </Block>
              <Block t="Workspaces">{r.ws.map((w) => (w === "rcm" ? "Healtheon" : "Octel")).join(", ")}</Block>
              <Block t="People">{st === "Active" ? `${people.filter((x) => x.role === (r.name as RoleName)).length} people. Assign it from a person’s page.` : "None until approved."}</Block>
            </div>
          </aside>
        );
      })()}
      {inviting && (
        <Invite
          onClose={() => setInviting(false)}
          onInvite={(p) => {
            setPeople((all) => [p, ...all]);
            setInviting(false);
            toast.success(`Invite prepared for ${p.email} (sample, nothing is sent)`);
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

function PersonDetail({
  p,
  canEdit,
  onClose,
  onChange,
  customRoles,
}: {
  p: Person;
  canEdit: boolean;
  onClose: () => void;
  onChange: (patch: Partial<Person>, msg: string) => void;
  customRoles: { name: string; caps: string[] }[];
}) {
  const duties = APPROVER_POOL.filter((a) => a.people.includes(p.name));
  const [role, setRole] = useState<string>(p.role);
  const customOf = (r: string) => customRoles.find((c) => c.name === r);
  const capsFor = (r: string) => (customOf(r) ? CAPS.filter((c) => customOf(r)!.caps.includes(c.label)) : CAPS.filter((c) => c.who[r as RoleName]));
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 w-[420px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between gap-2 border-b px-5 py-4">
        <div>
          <h3 className="text-[16px] font-semibold">{p.name}</h3>
          <p className="text-xs text-muted-foreground">
            {p.email} · {p.org}
          </p>
          <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium", p.status === "Active" ? "bg-teal-soft text-teal" : p.status === "Invited" ? "bg-amber-100 text-amber-800" : "bg-muted")}>{p.status}</span>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-4 p-5 text-sm">
        <Block t="Role">
          <select value={role} disabled={!canEdit || p.role === "Super Admin"} onChange={(e) => setRole(e.target.value)} className="w-full rounded-md border bg-background px-3 py-1.5">
            {ROLE_ORDER.filter((r) => (p.ws === "kairos" ? r === "Super Admin" || r === "Solution Engineer" : r !== "Super Admin" && r !== "Solution Engineer")).map((r) => (
              <option key={r}>{r}</option>
            ))}
            {p.ws !== "kairos" && customRoles.length > 0 && (
              <optgroup label="Custom roles">
                {customRoles.map((c) => (
                  <option key={c.name}>{c.name}</option>
                ))}
              </optgroup>
            )}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">{ROLE_NOTE[role as RoleName] ?? "Custom role"}</p>
          {role !== p.role && (
            <Button size="sm" className="mt-2" onClick={() => onChange({ role: role as RoleName }, `${p.name} is now ${role}`)}>
              Save role
            </Button>
          )}
        </Block>
        <Block t="Can do">
          <ul className="space-y-1">
            {capsFor(p.role).map((c) => (
              <li key={c.label} className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-teal" /> {c.label}
                {!customOf(p.role) && c.who[p.role] === "override" && <span className="text-[10.5px] text-amber-700">override</span>}
              </li>
            ))}
          </ul>
        </Block>
        {duties.length > 0 && (
          <Block t="Approves">
            <ul className="space-y-1">
              {duties.map((d) => (
                <li key={d.role}>
                  {d.role}
                  <span className="text-xs text-muted-foreground"> · {d.on.join(", ")}</span>
                  {d.people.length === 1 && <span className="ml-1 text-[11px] font-medium text-amber-700">only approver</span>}
                </li>
              ))}
            </ul>
            <Link to="/control-centre/policies" className="mt-1 inline-block text-xs text-primary hover:underline">
              See Policies →
            </Link>
          </Block>
        )}
        <Block t="Sign-in">
          <p>{p.ws === "kairos" ? "Kairos Google Workspace" : p.org === "Velora Mobile" ? "Okta · SAML" : "Okta · SAML"}</p>
          <p className={cn("text-xs", p.mfa ? "text-teal" : "text-amber-700")}>{p.mfa ? "Multi-factor sign-in on" : "Multi-factor sign-in off: ask their IT team to turn it on"}</p>
          <p className="text-xs text-muted-foreground">Last active {p.last}</p>
        </Block>
        {canEdit && p.role !== "Super Admin" && (
          <div className="flex gap-2 border-t pt-4">
            {p.status === "Suspended" ? (
              <Button size="sm" variant="outline" onClick={() => onChange({ status: "Active" }, `${p.name} restored`)}>
                Restore access
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => onChange({ status: "Suspended" }, `${p.name} suspended`)}>
                Suspend access
              </Button>
            )}
          </div>
        )}
        {!canEdit && <p className="text-xs text-muted-foreground">Only a Super Admin changes roles and access.</p>}
      </div>
    </aside>
  );
}

function Invite({ onClose, onInvite }: { onClose: () => void; onInvite: (p: Person) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [org, setOrg] = useState("Halden Health System");
  const [role, setRole] = useState<RoleName>("Queue worker");
  const ok = name.trim() && /.+@.+\..+/.test(email);
  return (
    <aside className="fixed bottom-0 right-0 top-16 z-40 w-[420px] max-w-full overflow-y-auto border-l bg-card shadow-2xl">
      <div className="flex items-start justify-between border-b px-5 py-4">
        <div>
          <h3 className="text-[15px] font-semibold">Invite someone</h3>
          <p className="text-xs text-muted-foreground">They sign in with their company login. Sample only: nothing is sent.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-3 p-5 text-sm">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="w-full rounded-md border bg-background px-3 py-1.5" />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Work email" className="w-full rounded-md border bg-background px-3 py-1.5" />
        <select value={org} onChange={(e) => setOrg(e.target.value)} className="w-full rounded-md border bg-background px-3 py-1.5">
          <option>Halden Health System</option>
          <option>Velora Mobile</option>
        </select>
        <select value={role} onChange={(e) => setRole(e.target.value as RoleName)} className="w-full rounded-md border bg-background px-3 py-1.5">
          {ROLE_ORDER.filter((r) => r !== "Super Admin" && r !== "Solution Engineer").map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">{ROLE_NOTE[role]}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!ok}
            onClick={() =>
              onInvite({ id: `inv-${Date.now()}`, name: name.trim(), email: email.trim(), org, ws: org === "Velora Mobile" ? "telecom" : "rcm", role, last: "–", lastDays: 0, status: "Invited", mfa: false })
            }
          >
            Prepare invite
          </Button>
        </div>
      </div>
    </aside>
  );
}

function GrantForm({ onCancel, onGrant }: { onCancel: () => void; onGrant: (g: { who: string; ws: "rcm" | "telecom"; why: string; until: string; by: string }) => void }) {
  const { role } = useApp();
  const [ws, setWs] = useState<"rcm" | "telecom">("rcm");
  const [why, setWhy] = useState("");
  const [hours, setHours] = useState("4");
  return (
    <div className="space-y-2 border-b bg-muted/30 px-5 py-3 text-sm">
      <div className="grid grid-cols-3 gap-2">
        <select value={ws} onChange={(e) => setWs(e.target.value as "rcm" | "telecom")} className="rounded-md border bg-background px-2 py-1.5">
          <option value="rcm">Healtheon</option>
          <option value="telecom">Octel</option>
        </select>
        <select value={hours} onChange={(e) => setHours(e.target.value)} className="rounded-md border bg-background px-2 py-1.5">
          {["2", "4", "8", "24"].map((h) => (
            <option key={h} value={h}>
              For {h} h
            </option>
          ))}
        </select>
        <span className="self-center text-xs text-muted-foreground">Read-only</span>
      </div>
      <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Reason, e.g. an incident ID" className="w-full rounded-md border bg-background px-3 py-1.5" />
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" disabled={!why.trim()} onClick={() => onGrant({ who: "Kairos support (on call)", ws, why: why.trim(), until: `in ${hours} h`, by: role === "superadmin" ? "Nadia Shah" : "you" })}>
          Grant access
        </Button>
      </div>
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
