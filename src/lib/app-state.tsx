import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  AUTONOMY,
  ROLES,
  TEAMMATES,
  workspaceOf,
  type Approval,
  type ApprovalStatus,
  type Autonomy,
  type Role,
  type WorkspaceId,
} from "./aria-data";

/** Simulated run state of an agent, changed by the agent controls in Agent Space. */
export type AgentRunState = "Running" | "Paused" | "Stopped";
export type AgentState = { run: AgentRunState; autonomy: Autonomy };

type Ctx = {
  role: Role;
  setRole: (r: Role) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  workspace: WorkspaceId;
  setWorkspace: (workspace: WorkspaceId) => void;
  /** Agent controls (simulated, kept for this browser session only). */
  agents: Record<string, AgentState>;
  setRun: (agentId: string, run: AgentRunState) => void;
  lowerAutonomy: (agentId: string) => void;
  /** Applies an approved autonomy change. */
  setAutonomy: (agentId: string, autonomy: Autonomy) => void;
  /** Raising autonomy is never instant: it files an approval request. Returns its ID. */
  requestRaise: (agentId: string) => string | undefined;
  /** Approval requests filed in this session, shown alongside the sample approvals. */
  requests: Approval[];
  /** Decisions made in Approvals this session, by approval ID. */
  decisions: Record<string, ApprovalStatus>;
  recordDecision: (approvalId: string, status: ApprovalStatus) => void;
};
const AppCtx = createContext<Ctx | null>(null);

const ROLE_KEYS = Object.keys(ROLES) as Role[];
const initialAgents = () =>
  Object.fromEntries(
    TEAMMATES.map((t) => [t.id, { run: "Running", autonomy: t.autonomy } satisfies AgentState]),
  );

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>("superadmin");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [workspace, setWorkspace] = useState<WorkspaceId>("all");
  const [agents, setAgents] = useState<Record<string, AgentState>>(initialAgents);
  const [requests, setRequests] = useState<Approval[]>([]);
  const [decisions, setDecisions] = useState<Record<string, ApprovalStatus>>({});
  useEffect(() => {
    const t = localStorage.getItem("aria-theme");
    if (t === "dark" || t === "light") setTheme(t);
    const w = localStorage.getItem("aria-workspace");
    if (w === "all" || w === "rcm" || w === "telecom") setWorkspace(w);
    const r = localStorage.getItem("aria-role");
    if (r && (ROLE_KEYS as string[]).includes(r)) setRole(r as Role);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("aria-theme", theme);
  }, [theme]);
  useEffect(() => localStorage.setItem("aria-role", role), [role]);
  useEffect(() => localStorage.setItem("aria-workspace", workspace), [workspace]);

  const update = (id: string, patch: Partial<AgentState>) =>
    setAgents((a) => ({ ...a, [id]: { ...a[id]!, ...patch } }));

  const requestRaise = (agentId: string) => {
    const agent = TEAMMATES.find((t) => t.id === agentId);
    const current = agents[agentId]?.autonomy;
    if (!agent || !current) return undefined;
    const next = AUTONOMY[AUTONOMY.indexOf(current) + 1];
    if (!next) return undefined;
    const id = `AP-${2100 + requests.length}`;
    const me = ROLES[role].person;
    setRequests((r) => [
      {
        id,
        kind: "Autonomy change",
        title: `${agent.name} · ${current} → ${next}`,
        subject: agent.name,
        workspace: workspaceOf(agentId)?.id === "telecom" ? "telecom" : "rcm",
        author: me,
        assignee: ROLES.reviewer.person,
        submitted: "Just now",
        status: "Awaiting review",
        risk: "High",
        basis: `Requested by ${me} from Agent Space`,
        impact:
          next === "Bounded Autopilot"
            ? "Acts on its own when every check passes; escalates otherwise"
            : `Agent moves to ${next}`,
        diff: [
          { t: "-", s: `autonomy: ${current}` },
          { t: "+", s: `autonomy: ${next}` },
        ],
      },
      ...r,
    ]);
    return id;
  };

  return (
    <AppCtx.Provider
      value={{
        role,
        setRole,
        theme,
        toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
        workspace,
        setWorkspace,
        agents,
        setRun: (id, run) => update(id, { run }),
        lowerAutonomy: (id) => {
          const current = agents[id]?.autonomy;
          const lower = current ? AUTONOMY[AUTONOMY.indexOf(current) - 1] : undefined;
          if (lower) update(id, { autonomy: lower });
        },
        setAutonomy: (id, autonomy) => update(id, { autonomy }),
        requestRaise,
        requests,
        decisions,
        recordDecision: (approvalId, status) =>
          setDecisions((d) => ({ ...d, [approvalId]: status })),
      }}
    >
      {children}
    </AppCtx.Provider>
  );
}
export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}
