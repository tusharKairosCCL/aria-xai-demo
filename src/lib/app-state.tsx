import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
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
import { SESSION_MS, SIGNED_IN_AT_KEY, WARN_BEFORE_MS, sessionState } from "./session-timeout";

/** Simulated run state of an agent, changed by the agent controls in Agent Space. */
export type AgentRunState = "Running" | "Paused" | "Stopped";
export type AgentState = { run: AgentRunState; autonomy: Autonomy };
/** The person who signed up and confirmed their email; personas are viewed on top of this. */
export type AccountUser = { name: string; email: string; org: string };

type Ctx = {
  /** Sign-in for this browser tab; "unknown" until the browser session is read. */
  auth: "unknown" | "out" | "in";
  /** The signed-in person; null until sign-in. */
  user: AccountUser | null;
  signIn: (role: Role, user: AccountUser) => void;
  /** Ends the sign-in; "expired" when the 30-minute session ran out. */
  signOut: (reason?: "expired") => void;
  /** Why the last sign-in ended, shown on the sign-in screen; null after a manual sign-out. */
  signedOutReason: "expired" | null;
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
  /** Files a request built elsewhere (e.g. a rule change from Rules). Returns its ID. */
  submitRequest: (a: Omit<Approval, "id">) => string;
  /** Unsubmitted rule edits, by rule ID (simulated, this session only). */
  ruleDrafts: Record<string, RuleDraft>;
  setRuleDraft: (ruleId: string, draft: RuleDraft | null) => void;
};
export type RuleDraft = { yaml: string; source?: string | undefined; saved: string };
const AppCtx = createContext<Ctx | null>(null);
const AUTH_KEY = "aria-sandbox-signed-in";
const USER_KEY = "aria-sandbox-user";
const readUser = (raw: string | null): AccountUser | null => {
  try {
    const u = raw ? (JSON.parse(raw) as Partial<AccountUser>) : null;
    return u && typeof u.name === "string" && typeof u.email === "string"
      ? { name: u.name, email: u.email, org: u.org ?? "" }
      : null;
  } catch {
    return null;
  }
};

const ROLE_KEYS = Object.keys(ROLES) as Role[];
const initialAgents = () =>
  Object.fromEntries(
    TEAMMATES.map((t) => [t.id, { run: "Running", autonomy: t.autonomy } satisfies AgentState]),
  );

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>("superadmin");
  const [auth, setAuth] = useState<"unknown" | "out" | "in">("unknown");
  const [user, setUser] = useState<AccountUser | null>(null);
  const [signedInAt, setSignedInAt] = useState<number | null>(null);
  const [signedOutReason, setSignedOutReason] = useState<"expired" | null>(null);

  const clearSession = () => {
    try {
      sessionStorage.removeItem(AUTH_KEY);
      sessionStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(SIGNED_IN_AT_KEY);
    } catch {
      /* nothing stored */
    }
  };
  const signOut = (reason?: "expired") => {
    setAuth("out");
    setUser(null);
    setSignedInAt(null);
    setSignedOutReason(reason ?? null);
    toast.dismiss("session-warning");
    clearSession();
  };

  // Sign-in lasts for this browser tab only, and at most SESSION_MS from sign-in.
  useEffect(() => {
    let saved: string | null = null;
    let savedUser: AccountUser | null = null;
    let savedAt = NaN;
    try {
      saved = sessionStorage.getItem(AUTH_KEY);
      savedUser = readUser(sessionStorage.getItem(USER_KEY));
      savedAt = Number(sessionStorage.getItem(SIGNED_IN_AT_KEY));
    } catch {
      saved = null;
    }
    if (saved && saved in ROLES && savedUser) {
      if (sessionState(savedAt, Date.now()) === "expired") {
        clearSession();
        setSignedOutReason("expired");
        setAuth("out");
        return;
      }
      setRole(saved as Role);
      setUser(savedUser);
      setSignedInAt(savedAt);
      setAuth("in");
    } else setAuth("out");
  }, []);

  // Warn WARN_BEFORE_MS before the end, then sign out when the session runs out.
  useEffect(() => {
    if (auth !== "in" || signedInAt === null) return;
    const left = signedInAt + SESSION_MS - Date.now();
    const warn = setTimeout(
      () =>
        toast.warning("You'll be signed out in 2 minutes", {
          id: "session-warning",
          description: "Sessions last 30 minutes. Save anything you need; then sign in again.",
          duration: WARN_BEFORE_MS,
        }),
      Math.max(0, left - WARN_BEFORE_MS),
    );
    const end = setTimeout(() => signOut("expired"), Math.max(0, left));
    return () => {
      clearTimeout(warn);
      clearTimeout(end);
    };
    // signOut only sets state; re-running on its identity would restart the timers every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth, signedInAt]);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [workspace, setWorkspace] = useState<WorkspaceId>("rcm");
  const [agents, setAgents] = useState<Record<string, AgentState>>(initialAgents);
  const [requests, setRequests] = useState<Approval[]>([]);
  const [decisions, setDecisions] = useState<Record<string, ApprovalStatus>>({});
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, RuleDraft>>({});
  const [nextId, setNextId] = useState(2150);
  useEffect(() => {
    // Every load opens on Healtheon; ?ws=all or ?ws=telecom picks another (used for guide screenshots).
    const w = new URLSearchParams(window.location.search).get("ws");
    if (w === "all" || w === "telecom") setWorkspace(w);
    const r = localStorage.getItem("aria-role");
    if (r && (ROLE_KEYS as string[]).includes(r)) setRole(r as Role);
  }, []);
  useEffect(() => {
    // Light on every load; the toggle switches for the session only.
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  useEffect(() => localStorage.setItem("aria-role", role), [role]);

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
          next === "Autonomous"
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
        setRole: (r) => {
          setRole(r);
          try {
            if (auth === "in") sessionStorage.setItem(AUTH_KEY, r);
          } catch {
            /* not stored */
          }
        },
        theme,
        toggleTheme: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
        auth,
        user,
        signIn: (r, u) => {
          const at = Date.now();
          setRole(r);
          setUser(u);
          setSignedInAt(at);
          setSignedOutReason(null);
          setAuth("in");
          try {
            sessionStorage.setItem(AUTH_KEY, r);
            sessionStorage.setItem(USER_KEY, JSON.stringify(u));
            sessionStorage.setItem(SIGNED_IN_AT_KEY, String(at));
          } catch {
            /* private mode: stays signed in until reload */
          }
        },
        signOut,
        signedOutReason,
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
        submitRequest: (a) => {
          const id = `AP-${nextId}`;
          setNextId((n) => n + 1);
          setRequests((r) => [{ ...a, id }, ...r]);
          return id;
        },
        ruleDrafts,
        setRuleDraft: (ruleId, draft) =>
          setRuleDrafts((d) => {
            const next = { ...d };
            if (draft) next[ruleId] = draft;
            else delete next[ruleId];
            return next;
          }),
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
