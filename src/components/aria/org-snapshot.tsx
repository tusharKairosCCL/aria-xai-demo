import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Bot, Building2, KeyRound, Plug, Users } from "lucide-react";
import { SAMPLE_WORKSPACES, TEAMMATES, type WorkspaceId } from "@/lib/aria-data";
import { cn } from "@/lib/utils";

// Illustrative sample data for the organisation snapshot. Not drawn from any real system.
type WsId = Exclude<WorkspaceId, "all">;
const USERS: Record<WsId, { role: string; n: number }[]> = {
  rcm: [
    { role: "Operators", n: 12 },
    { role: "Domain experts", n: 4 },
    { role: "Supervisors", n: 3 },
    { role: "Compliance", n: 2 },
  ],
  telecom: [
    { role: "Operators", n: 9 },
    { role: "Domain experts", n: 3 },
    { role: "Supervisors", n: 2 },
    { role: "Compliance", n: 1 },
  ],
};
const KAIROS_STAFF = 3; // Super Admin and solution engineers, across all workspaces
const ACTIVE_TODAY: Record<WsId, number> = { rcm: 17, telecom: 11 };
const INTEGRATIONS: Record<WsId, { name: string; health: "ok" | "degraded" }[]> = {
  rcm: [
    { name: "EHR (FHIR)", health: "ok" },
    { name: "Claims clearinghouse", health: "ok" },
    { name: "Payer portals (MCP)", health: "degraded" },
    { name: "Data warehouse", health: "ok" },
  ],
  telecom: [
    { name: "CRM", health: "ok" },
    { name: "Billing system (BSS)", health: "ok" },
    { name: "Network monitoring (OSS)", health: "ok" },
  ],
};
const SUPPORT_SESSIONS: Record<WsId, number> = { rcm: 0, telecom: 1 };
const LAST_RELEASE: Record<WsId, string> = { rcm: "today 07:10", telecom: "24 Nov" };
// Each bar is one hue in graded shades, so neighbouring segments separate by lightness:
// people in teal, agents in blue (darkest = furthest along the release path).
// Integrations stay neutral so the one amber "degraded" segment stands out.
const STAGE_TONE: Record<string, string> = {
  Production: "bg-sky-900 dark:bg-sky-200",
  Canary: "bg-sky-600 dark:bg-sky-400",
  Staged: "bg-sky-400 dark:bg-sky-600",
  Approved: "bg-sky-200 dark:bg-sky-800",
};
const HEALTHY = "bg-slate-300 dark:bg-slate-600";
const DEGRADED = "bg-amber-500";

export function OrgSnapshot({
  workspace,
  pendingByWs,
}: {
  workspace: WorkspaceId;
  pendingByWs: Record<WsId, number>;
}) {
  const ids = (workspace === "all" ? ["rcm", "telecom"] : [workspace]) as WsId[];
  const ws = ids.map((id) => SAMPLE_WORKSPACES.find((w) => w.id === id)!);
  const users = ids.reduce((s, id) => s + USERS[id].reduce((a, r) => a + r.n, 0), 0) + KAIROS_STAFF;
  const agents = TEAMMATES.filter((t) => ws.some((w) => w.teammateIds?.includes(t.id)));
  const live = agents.filter((t) => t.stage === "Production" || t.stage === "Canary").length;
  const integrations = ids.flatMap((id) => INTEGRATIONS[id]);
  const degraded = integrations.filter((i) => i.health === "degraded").length;
  const sessions = ids.reduce((s, id) => s + SUPPORT_SESSIONS[id], 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={<Building2 className="h-4 w-4" />}
          value={String(ids.length)}
          label={ids.length === 1 ? "Organisation" : "Organisations"}
          sub={`${ids.length} workspace${ids.length === 1 ? "" : "s"}`}
        />
        <Stat
          icon={<Users className="h-4 w-4" />}
          value={String(users)}
          label="Users"
          sub={`${KAIROS_STAFF} from Kairos`}
        />
        <Stat
          icon={<Bot className="h-4 w-4" />}
          value={String(agents.length)}
          label="Agents"
          sub={`${live} live`}
        />
        <Stat
          icon={<Plug className="h-4 w-4" />}
          value={String(integrations.length)}
          label="Integrations"
          sub={degraded ? `${degraded} degraded` : "All healthy"}
          warn={degraded > 0}
        />
      </div>

      <div className="divide-y rounded-xl border">
        {ws.map((w) => {
          const id = w.id as WsId;
          const wsAgents = agents.filter((t) => w.teammateIds?.includes(t.id));
          const roleTotal = USERS[id].reduce((a, r) => a + r.n, 0);
          const ints = INTEGRATIONS[id];
          const bad = ints.filter((i) => i.health === "degraded");
          return (
            <Link
              key={id}
              to={"/control-centre/organisation" as "/"}
              className="grid gap-4 p-4 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-muted/40 sm:grid-cols-[1.4fr_1fr_1fr_1fr]"
            >
              <div className="min-w-0">
                <div className="truncate font-semibold">{w.org}</div>
                <div className="truncate text-xs text-muted-foreground">{w.name}</div>
                <div className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                  {w.bundle}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  Released {LAST_RELEASE[id]}
                </div>
              </div>

              <Block title="People" value={roleTotal} note={`${ACTIVE_TODAY[id]} active today`}>
                <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                  {USERS[id].map((r, i) => (
                    <div
                      key={r.role}
                      className={ROLE_TONE[i]}
                      style={{ width: `${(r.n / roleTotal) * 100}%` }}
                      title={`${r.role}: ${r.n}`}
                    />
                  ))}
                </div>
              </Block>

              <Block
                title="Agents"
                value={wsAgents.length}
                note={`${pendingByWs[id]} awaiting approval`}
                warn={pendingByWs[id] > 0}
              >
                <div className="flex gap-1">
                  {wsAgents.map((t) => (
                    <span
                      key={t.id}
                      title={`${t.name} · ${t.stage}`}
                      className={cn("h-2 flex-1 rounded-full", STAGE_TONE[t.stage] ?? "bg-muted")}
                    />
                  ))}
                </div>
              </Block>

              <Block
                title="Integrations"
                value={ints.length}
                note={
                  bad.length
                    ? `${bad.length} degraded`
                    : SUPPORT_SESSIONS[id]
                      ? `${SUPPORT_SESSIONS[id]} support session`
                      : "All healthy"
                }
                warn={bad.length > 0}
                noteIcon={
                  !bad.length && SUPPORT_SESSIONS[id] ? (
                    <KeyRound className="h-3 w-3 shrink-0" />
                  ) : undefined
                }
              >
                <div className="flex gap-1">
                  {ints.map((i) => (
                    <span
                      key={i.name}
                      title={`${i.name}${i.health === "degraded" ? " · degraded" : " · healthy"}`}
                      className={cn(
                        "h-2 flex-1 rounded-full",
                        i.health === "ok" ? HEALTHY : DEGRADED,
                      )}
                    />
                  ))}
                </div>
              </Block>
            </Link>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="font-medium">People</span>
        {USERS.rcm.map((r, i) => (
          <Key key={r.role} tone={ROLE_TONE[i]!}>
            {r.role}
          </Key>
        ))}
        <span className="ml-2 font-medium">Agents</span>
        {(["Production", "Canary", "Staged", "Approved"] as const).map((st) => (
          <Key key={st} tone={STAGE_TONE[st]!}>
            {st}
          </Key>
        ))}
        <span className="ml-2 font-medium">Integrations</span>
        <Key tone={HEALTHY}>Healthy</Key>
        <Key tone={DEGRADED}>Degraded</Key>
      </div>
    </div>
  );
}

const ROLE_TONE = [
  "bg-teal-800 dark:bg-teal-300",
  "bg-teal-600 dark:bg-teal-400",
  "bg-teal-400 dark:bg-teal-600",
  "bg-teal-200 dark:bg-teal-800",
];

function Key({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn("h-1.5 w-1.5 rounded-full", tone)} />
      {children}
    </span>
  );
}

function Stat({
  icon,
  value,
  label,
  sub,
  warn,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  sub: string;
  warn?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border p-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-primary">
        {icon}
      </span>
      <div className="min-w-0 leading-tight">
        <div className="text-xl font-semibold tabular-nums">{value}</div>
        <div className="text-[13px]">{label}</div>
        <div className={cn("truncate text-[11px] text-muted-foreground", warn && "text-warning")}>
          {sub}
        </div>
      </div>
    </div>
  );
}

function Block({
  title,
  value,
  note,
  noteIcon,
  warn,
  children,
}: {
  title: string;
  value: number;
  note: string;
  noteIcon?: ReactNode;
  warn?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </span>
        <span className="text-lg font-semibold leading-none tabular-nums">{value}</span>
      </div>
      {children}
      <div
        className={cn(
          "mt-1.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground",
          warn && "text-warning",
        )}
      >
        {noteIcon}
        {note}
      </div>
    </div>
  );
}
