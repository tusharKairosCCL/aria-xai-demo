import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BookOpenText,
  Bell,
  ChevronDown,
  ChevronRight,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
  X,
  Monitor,
  LogOut,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { SignIn } from "@/components/aria/sign-in";
import { useApp } from "@/lib/app-state";
import { AriaMark } from "@/components/aria/logo";
import { Tip } from "@/components/aria/tip";
import { consumeMenuNav, markMenuNav } from "@/lib/nav-origin";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  APPROVALS,
  ENGINES,
  ROLES,
  SAMPLE_WORKSPACES,
  CLIENTS,
  workspaceOf,
  TEAMMATES,
  type Role,
  type WorkspaceId,
} from "@/lib/aria-data";
import { AgentAvatar } from "@/components/aria/agent-avatar";
import { agentHealth } from "@/lib/agent-health";
import { EXPERIENCES, experienceForPath, type ExperienceId, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";

function isInWorkspace(workspace: WorkspaceId, teammateId: string) {
  if (workspace === "all") return true;
  return !!SAMPLE_WORKSPACES.find((item) => item.id === workspace)?.teammateIds?.includes(
    teammateId,
  );
}
/** The annotated walkthrough, shipped with the app (public/demo-guide). */
const DEMO_GUIDE_URL = `${import.meta.env.BASE_URL}demo-guide/index.html`;
/** Screens that have had their design pass; every other screen shows an Under review tag. */
const MOBILE_PATHS = ["/control-centre"];
const REVISED = [
  "/control-centre",
  "/control-centre/approvals","/control-centre/rules","/control-centre/policies","/control-centre/sentinel","/control-centre/audit","/control-centre/releases","/control-centre/integrations","/control-centre/organisation","/control-centre/users","/control-centre/deployment","/control-centre/analytics","/control-centre/settings",
  "/agents",
  "/agents/core/cognitive-core",
  "/agents/core/motivation-engine",
  "/agents/core/knowledge-fabric",
  "/agents/core/swarm-orchestrator",
  "/agents/core/governance-sentinel",
  "/agents/core/anthropomorphic-interface",
];

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [backTo, setBackTo] = useState<{ path: string; label: string } | null>(null);
  const prevPath = useRef<string | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [peek, setPeek] = useState<ExperienceId | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const { auth, user, signOut, role, setRole, theme, toggleTheme, workspace, setWorkspace, requests, decisions, agents: agentState } =
    useApp();
  const navigate = useNavigate();
  const router = useRouter();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isMobileHome = MOBILE_PATHS.includes(path.replace(/\/$/, "") || "/");
  useEffect(() => {
    const fromMenu = consumeMenuNav();
    setPeek(null);
    const prev = prevPath.current;
    prevPath.current = path;
    // The site root only redirects to the Overview, so it is never a page to go back to.
    if (!prev || prev === path || prev === "/") return;
    // No back button on the Overview: it is the home page.
    if (
      fromMenu ||
      !path.startsWith("/control-centre") ||
      path.replace(/\/$/, "") === "/control-centre"
    ) {
      setBackTo(null);
      return;
    }
    const all = Object.values(EXPERIENCES).flatMap((e) => e.groups.flatMap((g) => g.items));
    const label =
      all.find((it) => it.to === prev)?.label ??
      (prev.startsWith("/agents/core/")
        ? ENGINES.find((e) => prev.endsWith(e.slug))?.name
        : prev.startsWith("/agents/")
          ? TEAMMATES.find((t) => prev.endsWith(t.id))?.name
          : undefined) ??
      "previous page";
    setBackTo({ path: prev, label });
  }, [path]);
  // Keep the current page in view in the one long menu.
  useEffect(() => {
    const t = setTimeout(() => document.querySelector('nav[aria-label="Aria"] [aria-current="page"]')?.scrollIntoView({ block: "nearest" }), 50);
    return () => clearTimeout(t);
  }, [path]);
  const experience: ExperienceId = experienceForPath(path);
  const exp = EXPERIENCES[experience];
  const homes = Object.values(EXPERIENCES).map((e) => e.home);
  const active = (to: string) => {
    if (to === "/agents") return path.replace(/\/$/, "") === "/agents";
    return homes.includes(to)
      ? path === to || path === `${to}/`
      : path === to || path.startsWith(`${to}/`);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const pendingReviews = [...requests, ...APPROVALS].filter(
    (review) =>
      (decisions[review.id] ?? review.status) === "Awaiting review" &&
      (role === "superadmin" ||
        review.assignee === ROLES[role].person ||
        review.author === ROLES[role].person) &&
      (workspace === "all" || review.workspace === workspace),
  );
  const pendingCount = pendingReviews.length;
  const searchItems = useMemo(
    () => [
      ...TEAMMATES.filter((x) => isInWorkspace(workspace, x.id)).map((x) => ({
        label: x.name,
        detail: `Agent · ${x.stage} · ${x.id}`,
        to: `/agents/${x.id}`,
        keywords: `${x.name} ${x.id} ${x.outcome}`,
      })),
      ...ENGINES.map((x) => ({
        label: x.name,
        detail: `Aria Synapse · ${x.short}`,
        to: `/agents/core/${x.slug}`,
        keywords: `${x.name} ${x.short}`,
      })),
      ...APPROVALS.filter((x) => workspace === "all" || x.workspace === workspace).map((x) => ({
        label: `${x.id} · ${x.title}`,
        detail: `${x.kind} · ${x.status}`,
        to: "/control-centre/approvals",
        keywords: `${x.id} ${x.title} ${x.subject} ${x.author} ${x.kind}`,
      })),
      ...Object.values(EXPERIENCES).flatMap((e) =>
        e.groups.flatMap((g) =>
          g.items.map((it) => ({
            label: it.label,
            detail: e.label,
            to: it.to,
            keywords: `${it.label} ${it.purpose}`,
          })),
        ),
      ),
    ],
    [workspace],
  );
  const r = ROLES[role];
  // The signed-in person; the persona they are viewing as is shown beside it.
  const me = user?.name ?? r.person;
  const myInitials =
    me
      .split(/\s+/)
      .filter((w) => /^[A-Za-z]/.test(w))
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || r.initials;
  const settingsOn = path.startsWith("/control-centre/settings");
  const panelHidden = collapsed;
  const [legal, setLegal] = useState(false);
  const [client, setClient] = useState("all");
  const wsKey = legal ? "legal" : workspace === "all" ? null : workspace;
  const clients = wsKey ? CLIENTS[wsKey] : [];
  const chosenClient = clients.find((c) => c.id === client);
  const notLive = legal || (chosenClient !== undefined && !chosenClient.live);
  const current = exp.groups.flatMap((g) => g.items).find((it) => active(it.to));
  const ws = SAMPLE_WORKSPACES.find((w) => w.id === workspace);
  const chromeField =
    "h-10 text-[15px] border-shell-line bg-shell-active/60 text-shell-foreground hover:bg-shell-active [&_svg]:text-shell-muted";
  const chromeBtn =
    "grid h-10 w-10 place-items-center rounded-lg border border-shell-line text-shell-muted transition-colors hover:bg-shell-active hover:text-shell-foreground";

  const renderLink = (it: NavItem, closeMobile = false, mini = false) => {
    const on = active(it.to);
    const badge = it.to === "/control-centre/approvals" && pendingCount > 0 ? pendingCount : null;
    return (
      <Tip key={`${it.label}-${it.to}`} label={it.label} desc={it.purpose}>
        <Link
          to={it.to as "/"}
          onClick={() => {
            markMenuNav();
            if (closeMobile) setMobileNav(false);
          }}
          aria-current={on ? "page" : undefined}
          aria-label={mini ? it.label : undefined}
          className={cn(
            "group relative flex items-center gap-3 rounded-lg py-2 text-[15px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
            mini ? "justify-center px-0" : "px-3",
            on
              ? "bg-panel-active font-medium text-shell-foreground shadow-sm"
              : "text-shell-muted hover:bg-panel-active/60 hover:text-shell-foreground",
          )}
        >
          {on && (
            <span
              className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-primary"
              style={it.color ? { background: it.color } : undefined}
            />
          )}
          {it.color ? (
            <span
              className="grid h-6 w-6 shrink-0 place-items-center rounded-md"
              style={{ background: `color-mix(in oklab, ${it.color} ${on ? 30 : 18}%, transparent)`, color: it.color }}
            >
              <it.icon className="h-[15px] w-[15px]" />
            </span>
          ) : (
            <it.icon className={cn("h-[18px] w-[18px] shrink-0", on && "text-primary")} />
          )}
          {!mini && <span className="flex-1 truncate">{it.label}</span>}
          {mini && badge !== null && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary" />}
          {!mini && badge !== null && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
              {badge}
            </span>
          )}
          {!mini && it.num && badge === null && (
            <span
              className="font-mono text-xs text-shell-foreground/60"
              style={it.color && on ? { color: it.color } : undefined}
            >
              {it.num}
            </span>
          )}
        </Link>
      </Tip>
    );
  };

  const onAgentPage = /^\/agents\/(?!core\/)[^/]+\/?$/.test(path);
  const [agentsOpen, setAgentsOpen] = useState<boolean | null>(null);
  const showAgents = agentsOpen ?? onAgentPage;
  const pageAgent = onAgentPage ? TEAMMATES.find((t) => path.replace(/\/$/, "").endsWith(`/${t.id}`)) : undefined;
  const pageLabel = pageAgent ? `Active agents › ${pageAgent.name}` : (current?.label ?? exp.label);
  const agentList = legal
    ? []
    : TEAMMATES.filter((t) => workspace === "all" || workspaceOf(t.id)?.id === workspace);

  const renderItem = (it: NavItem, closeMobile = false, mini = false) => {
    if (mini || it.to !== "/agents") return renderLink(it, closeMobile, mini);
    return (
      <div key="agents-group">
        <div className="relative">
          {renderLink(it, closeMobile)}
          <Tip label={showAgents ? "Hide agents" : "Show agents"} desc="Jump straight to one agent">
            <button
              onClick={() => setAgentsOpen(!showAgents)}
              aria-expanded={showAgents}
              aria-label={showAgents ? "Hide agent list" : "Show agent list"}
              className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-shell-muted transition-colors hover:bg-white/10 hover:text-shell-foreground"
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform", !showAgents && "-rotate-90")} />
            </button>
          </Tip>
        </div>
        {showAgents && (
          <ul className="ml-[22px] mt-0.5 space-y-0.5 border-l border-white/10 pl-2">
            {agentList.length === 0 && <li className="px-2 py-1.5 text-xs text-shell-muted">No agents in this workspace</li>}
            {agentList.map((t) => {
              const live = t.stage === "Canary" || t.stage === "Production";
              const run = agentState[t.id]?.run ?? "Running";
              const h = agentHealth(t, run).health;
              const dot = !live
                ? "bg-shell-muted/50"
                : h === "Healthy"
                  ? "bg-emerald-400"
                  : h === "Watch"
                    ? "bg-amber-400"
                    : "bg-red-400";
              const here = path.replace(/\/$/, "") === `/agents/${t.id}`;
              return (
                <li key={t.id}>
                  <Tip label={`${t.name} · ${t.role ?? ""}`} desc={live ? `${h} · ${t.stage} · ${agentState[t.id]?.autonomy ?? t.autonomy}` : `Not live yet · ${t.stage}`}>
                    <Link
                      to="/agents/$agentId"
                      params={{ agentId: t.id }}
                      onClick={() => {
                        markMenuNav();
                        if (closeMobile) setMobileNav(false);
                      }}
                      aria-current={here ? "page" : undefined}
                      className={cn(
                        "relative flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors",
                        here ? "bg-panel-active text-shell-foreground" : "text-shell-muted hover:bg-panel-active/60 hover:text-shell-foreground",
                        !live && "opacity-60",
                      )}
                    >
                      {here && <span className="absolute -left-[9px] inset-y-1.5 w-[2px] rounded bg-primary" />}
                      <AgentAvatar t={t} size={22} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className={cn("block truncate text-[13.5px]", here && "font-medium")}>{t.name.replace(" Teammate", "")}</span>
                        <span className="block truncate text-[11.5px] text-shell-muted">{t.role}</span>
                      </span>
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dot)} />
                    </Link>
                  </Tip>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  // One menu for the whole app: Agent Space and Control Tower as headed sections, Settings at the foot.
  // Collapsed, it keeps icons only so every page stays one click away.
  const sidebar = (mobile = false) => {
    const mini = !mobile && collapsed;
    const section = (id: ExperienceId) => {
      const e = EXPERIENCES[id];
      const here = id === experience && !settingsOn;
      // One experience open at a time: the one you are in, unless you open the other.
      const open = (peek ?? (settingsOn ? null : experience)) === id;
      if (mini && !here)
        return (
          <div key={id}>
            <div className="mx-auto my-2 h-px w-8 bg-white/10" aria-hidden />
            <Tip label={e.label} desc={e.blurb}>
              <Link
                to={e.home as "/"}
                onClick={markMenuNav}
                aria-label={e.label}
                className="flex justify-center rounded-lg py-2 text-shell-muted hover:bg-panel-active/60 hover:text-shell-foreground"
              >
                <e.icon className="h-[18px] w-[18px]" />
              </Link>
            </Tip>
          </div>
        );
      return (
        <div key={id}>
          {mini ? (
            <div className="mx-auto my-2 h-px w-8 bg-white/10" aria-hidden />
          ) : (
            <button
              onClick={() => !open && setPeek(id)}
              aria-expanded={open}
              disabled={open}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors",
                !open && "border border-white/10 bg-white/[0.03] hover:bg-white/[0.07]",
              )}
            >
              <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md", here ? "bg-primary text-primary-foreground" : open ? "bg-primary/25 text-primary" : "bg-white/10 text-shell-muted")}>
                <e.icon className="h-3.5 w-3.5" />
              </span>
              <span className={cn("flex-1 text-[14px] font-semibold", open ? "text-shell-foreground" : "text-shell-muted")}>{e.label}</span>
              {!open && <ChevronDown className="h-4 w-4 -rotate-90 text-shell-muted" />}
            </button>
          )}
          {open && (
            <div className={cn("space-y-3", !mini && "mt-2")}>
              {e.groups.map((g, gi) => {
                const items = g.items.filter((i) => !i.railOnly);
                if (!items.length) return null;
                return (
                  <div key={g.label ?? gi}>
                    {g.label && !mini && (
                      <div className="flex items-center gap-2 px-3 pb-1.5 pt-1">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-primary">{g.label}</span>
                        <span className="h-px flex-1 bg-primary/25" />
                      </div>
                    )}
                    {g.label && mini && <div className="mx-auto mb-1 h-px w-5 bg-primary/40" aria-hidden />}
                    <div className="space-y-0.5">{items.map((i) => renderItem(i, mobile, mini))}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    };
    const footLink = (
      <Tip label="Settings" desc="Your preferences and platform settings">
        <Link
          to={"/control-centre/settings" as "/"}
          onClick={() => {
            markMenuNav();
            if (mobile) setMobileNav(false);
          }}
          aria-current={settingsOn ? "page" : undefined}
          aria-label={mini ? "Settings" : undefined}
          className={cn(
            "relative flex items-center gap-3 rounded-lg py-2 text-[15px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
            mini ? "justify-center" : "px-3",
            settingsOn ? "bg-panel-active font-medium text-shell-foreground" : "text-shell-muted hover:bg-panel-active/60 hover:text-shell-foreground",
          )}
        >
          {settingsOn && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-primary" />}
          <Settings className={cn("h-[18px] w-[18px] shrink-0", settingsOn && "text-primary")} />
          {!mini && "Settings"}
        </Link>
      </Tip>
    );
    return (
      <aside
        className={cn(
          "relative z-10 flex shrink-0 flex-col border-r border-white/5 bg-panel text-shell-foreground shadow-[6px_0_18px_-6px_rgba(0,0,0,0.35)] transition-[width] duration-200",
          mini ? "w-[68px]" : "w-[272px]",
          !mobile && "sticky top-0 hidden h-screen md:flex",
          mobile && "h-full",
        )}
      >
        <div className={cn("flex h-16 shrink-0 items-center gap-3 border-b border-white/5", mini ? "justify-center" : "px-3")}>
          <Tip label="ARIA" desc="Back to the Control Tower Overview">
            <Link
              to="/control-centre"
              aria-label="Aria home"
              onClick={markMenuNav}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#efeadf] text-[#0b0b0b] ring-1 ring-black/10 shadow-lg shadow-black/30"
            >
              <AriaMark className="h-7 w-7" />
            </Link>
          </Tip>
          {!mini && (
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-shell-muted">ARIA · {exp.label}</div>
              <div className="flex items-center gap-1 truncate text-[15.5px] font-semibold">
                <ChevronRight className="h-4 w-4 shrink-0 text-shell-muted" />
                <span className="truncate">{settingsOn ? "Settings" : pageLabel}</span>
              </div>
            </div>
          )}
          {mobile && (
            <button onClick={() => setMobileNav(false)} className="rounded p-1 text-shell-muted" aria-label="Close navigation">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className={cn("pt-3", mini ? "px-2.5" : "px-3")}>
          <Tip label="Search  ⌘K" desc="Find agents, subsystems, approvals and sections">
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className={cn(
                "flex h-9 w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 text-sm text-shell-muted transition-colors hover:bg-white/10 hover:text-shell-foreground",
                mini ? "justify-center" : "px-3",
              )}
            >
              <Search className="h-4 w-4 shrink-0" />
              {!mini && (
                <>
                  <span className="flex-1 text-left">Search</span>
                  <kbd className="rounded border border-white/15 px-1.5 font-mono text-[10.5px]">⌘K</kbd>
                </>
              )}
            </button>
          </Tip>
        </div>
        <nav
          className={cn("flex-1 space-y-5 overflow-y-auto py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", mini ? "px-2.5" : "px-3")}
          aria-label="Aria"
        >
          {section("agents")}
          {section("control")}
        </nav>
        <div className={cn("space-y-2 border-t border-white/5 py-3", mini ? "px-2.5" : "px-3")}>
          {footLink}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`${me}, account menu`}
              className={cn(
                "w-full outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                mini ? "grid place-items-center rounded-full" : "rounded-xl",
              )}
            >
              {mini ? (
                <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/20 text-[11px] font-semibold text-primary ring-2 ring-shell-line hover:ring-primary/50">
                  {myInitials}
                </span>
              ) : (
                <span className="flex items-center gap-2.5 rounded-xl border border-white/5 bg-panel-active/60 p-2.5 text-left text-xs transition-colors hover:bg-panel-active">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/20 text-[11px] font-semibold text-primary">{myInitials}</span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px] font-medium">{me}</span>
                    <span className="flex items-center gap-1.5 truncate text-shell-muted">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                      Sandbox · {ws?.name ?? "All workspaces"}
                    </span>
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 -rotate-180 text-shell-muted" />
                </span>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent side={mini ? "right" : "top"} align={mini ? "end" : "start"} className="w-60">
              <DropdownMenuLabel className="font-normal">
                <div className="text-sm font-medium">{me}</div>
                {user?.email && <div className="truncate text-xs text-muted-foreground">{user.email}</div>}
                <div className="text-xs text-muted-foreground">
                  Viewing as {r.label} · Sandbox
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to={"/control-centre/settings" as "/"} onClick={() => mobile && setMobileNav(false)}>
                  <UserRound className="mr-2 h-4 w-4" /> Profile and preferences
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  setMobileNav(false);
                  signOut();
                  toast.success("Signed out");
                }}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>
    );
  };

  if (auth !== "in") return auth === "out" ? <SignIn /> : <div className="min-h-screen bg-background" />;

  return (
    <TooltipProvider delayDuration={250} skipDelayDuration={150}>
      <div className="flex min-h-screen w-full bg-background">
        {sidebar()}
        {mobileNav && (
          <div
            className="fixed inset-0 z-50 bg-black/50 md:hidden"
            onClick={() => setMobileNav(false)}
          >
            <div className="flex h-full w-fit" onClick={(e) => e.stopPropagation()}>
              {sidebar(true)}
            </div>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-2 border-b border-shell-line bg-shell px-3 py-2 text-shell-foreground sm:px-5">
            <button
              className={cn(chromeBtn, "md:hidden")}
              onClick={() => setMobileNav(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Tip
              side="bottom"
              label={panelHidden ? "Expand menu" : "Collapse menu"}
              desc="Collapsed, the menu shows icons only"
            >
              <button
                className={cn(chromeBtn, "hidden md:grid")}
                onClick={() => setCollapsed((c) => !c)}
                aria-label={panelHidden ? "Expand menu" : "Collapse menu"}
              >
                {panelHidden ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </Tip>
            <div className={cn("hidden items-center gap-1.5 text-[15px]", panelHidden && "lg:flex")}>
              <span className="text-shell-muted">{exp.label}</span>
              {(pageAgent || (current && current.to !== exp.home)) && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-shell-muted" />
                  <span className="font-medium">{pageLabel}</span>
                </>
              )}
            </div>
            <div className={cn("flex items-center gap-2", panelHidden && "lg:ml-4")}>
              <Select value="sandbox">
                <Tip
                  side="bottom"
                  label="Environment"
                  desc="Sandbox runs on sample data. Staging and Production are not available in this demo."
                >
                  <SelectTrigger className={cn(chromeField, "hidden w-[128px] sm:flex")} aria-label="Environment">
                    <span className="mr-1 h-2 w-2 rounded-full bg-cyan-400" />
                    <SelectValue />
                  </SelectTrigger>
                </Tip>
                <SelectContent>
                  <SelectItem value="sandbox">Sandbox</SelectItem>
                  <SelectItem value="staging" disabled>
                    Staging · unavailable
                  </SelectItem>
                  <SelectItem value="production" disabled>
                    Production · unavailable
                  </SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={legal ? "legal" : workspace}
                onValueChange={(v) => {
                  setClient("all");
                  if (v === "legal") setLegal(true);
                  else {
                    setLegal(false);
                    setWorkspace(v as typeof workspace);
                  }
                }}
              >
                <Tip side="bottom" label="Workspace" desc="Healtheon for healthcare, Octel for telecom, Krysta for legal">
                  <SelectTrigger className={cn(chromeField, "w-[170px] max-sm:w-[140px]")} aria-label="Workspace">
                    <span className="truncate">
                      {legal ? "Krysta" : workspace === "rcm" ? "Healtheon" : workspace === "telecom" ? "Octel" : "All workspaces"}
                    </span>
                  </SelectTrigger>
                </Tip>
                <SelectContent>
                  {[
                    ["all", "All workspaces", ""],
                    ["rcm", "Healtheon", "Healthcare"],
                    ["telecom", "Octel", "Telecom"],
                    ["legal", "Krysta", "Legal"],
                  ].map(([v, l, d]) => (
                    <SelectItem key={v} value={v!}>
                      {l}
                      {d && <span className="ml-1.5 text-xs text-muted-foreground">{d}</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={wsKey ? client : "all"} onValueChange={setClient} disabled={!wsKey}>
                <Tip
                  side="bottom"
                  label="Client"
                  desc={wsKey ? "Narrow the workspace to one client" : "Pick a workspace to choose a client"}
                >
                  <SelectTrigger className={cn(chromeField, "hidden w-[200px] md:flex")} aria-label="Client">
                    <span className="truncate">
                      {chosenClient?.name ??
                        (wsKey === "rcm" ? "All providers" : wsKey === "telecom" ? "All telcos" : wsKey === "legal" ? "All law firms" : "All clients")}
                    </span>
                  </SelectTrigger>
                </Tip>
                <SelectContent>
                  <SelectItem value="all">
                    {wsKey === "rcm" ? "All providers" : wsKey === "telecom" ? "All telcos" : wsKey === "legal" ? "All law firms" : "All clients"}
                  </SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                      {!c.live && <span className="ml-1.5 text-xs text-muted-foreground">Onboarding</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <Tip side="bottom" label={theme === "dark" ? "Light mode" : "Dark mode"}>
                <button aria-label="Toggle theme" onClick={toggleTheme} className={cn(chromeBtn, "hidden sm:grid")}>
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              </Tip>
              <Popover>
                <Tip
                  side="bottom"
                  label="Notifications"
                  desc={
                    pendingCount
                      ? `${pendingCount} approval${pendingCount === 1 ? "" : "s"} waiting`
                      : "Nothing waiting"
                  }
                >
                  <PopoverTrigger asChild>
                    <button
                      aria-label={`Notifications${pendingCount ? `, ${pendingCount} items` : ""}`}
                      className={cn(chromeBtn, "relative")}
                    >
                      <Bell className="h-4 w-4" />
                      {pendingCount > 0 && (
                        <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] font-semibold text-white">
                          {pendingCount}
                        </span>
                      )}
                    </button>
                  </PopoverTrigger>
                </Tip>
                <PopoverContent align="end" className="w-80">
                  <div className="mb-2 flex items-center justify-between">
                    <strong className="text-sm">Notifications</strong>
                    <span className="text-[10px] text-muted-foreground">Sample workspace</span>
                  </div>
                  <div className="space-y-2">
                    {pendingReviews.map((review) => (
                      <Link
                        key={review.id}
                        className="block rounded-md border p-2 text-sm hover:bg-muted"
                        to="/control-centre/approvals"
                        search={{ reviewId: review.id }}
                      >
                        <span className="font-medium">
                          {review.id} ·{" "}
                          {review.assignee === ROLES[role].person
                            ? "waiting for your decision"
                            : "waiting for review"}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {review.title} · Open Approvals
                        </span>
                      </Link>
                    ))}
                    {pendingCount === 0 && (
                      <p className="py-3 text-sm text-muted-foreground">No sample notifications.</p>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
              <Tip
                side="bottom"
                label="Guide"
                desc="Annotated walkthrough of every screen. Opens in a new tab."
              >
                <a
                  href={DEMO_GUIDE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="hidden h-10 items-center gap-2 rounded-lg border border-primary/50 bg-primary/15 px-3 text-sm font-medium text-shell-foreground transition-colors hover:bg-primary/25 sm:inline-flex"
                >
                  <BookOpenText className="h-4 w-4 text-primary" />
                  <span className="hidden lg:inline xl:hidden">Guide</span>
                  <span className="hidden xl:inline">Guide</span>
                </a>
              </Tip>
              <DropdownMenu>
                <Tip
                  side="bottom"
                  label="Switch persona"
                  desc="View the demo as another role. What you can approve or control changes with it."
                >
                  <DropdownMenuTrigger
                    className="flex items-center gap-2 rounded-lg border border-shell-line px-2 py-1 hover:bg-shell-active"
                    aria-label="Switch role"
                  >
                    <div className="grid h-7 w-7 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                      {myInitials}
                    </div>
                    <div className="hidden text-left leading-tight md:block">
                      <div className="max-w-[170px] truncate text-sm font-medium">{me}</div>
                      <div className="max-w-[170px] truncate text-xs text-shell-muted">
                        Viewing as {r.label}
                      </div>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-shell-muted" />
                  </DropdownMenuTrigger>
                </Tip>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuLabel className="font-normal">
                    <div className="text-sm font-medium">View as (sample persona)</div>
                    <div className="text-xs text-muted-foreground">Signed in as {me}. Switch any time.</div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {(Object.keys(ROLES) as Role[]).map((k) => (
                    <DropdownMenuItem
                      key={k}
                      onClick={() => setRole(k)}
                      className={cn("flex-col items-start gap-0", role === k && "bg-accent")}
                    >
                      <span className="text-sm font-medium">
                        {ROLES[k].label} · {ROLES[k].person}
                      </span>
                      <span className="text-xs text-muted-foreground">{ROLES[k].blurb}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main className="min-w-0 flex-1">
            <div className="border-b border-primary/20 bg-accent px-4 py-2.5 text-[13px] leading-snug text-accent-foreground md:hidden">
              <span className="mr-1.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                <Monitor className="h-3 w-3" /> Desktop recommended
              </span>
              Aria is built for desktop. On mobile you see alerts and key figures only.
            </div>
            {!isMobileHome && (
              <div className="px-4 py-10 text-center md:hidden">
                <Monitor className="mx-auto h-10 w-10 text-muted-foreground" />
                <h1 className="mt-3 text-lg font-semibold">Open this screen on a desktop</h1>
                <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
                  This screen needs a larger display. On mobile, the Overview shows what needs attention and the key figures.
                </p>
                <Link
                  to="/control-centre"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  Go to alerts and figures
                </Link>
              </div>
            )}
            {notLive && (
              <div className="px-8 py-16 text-center">
                <div className="mx-auto max-w-md rounded-xl border bg-card p-8 shadow-sm">
                  <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                    {legal ? "Krysta · Legal" : wsKey === "rcm" ? "Healtheon · Healthcare" : "Octel · Telecom"}
                  </div>
                  <h1 className="mt-2 text-xl font-semibold">
                    {chosenClient ? `${chosenClient.name} is onboarding` : "Krysta is being set up"}
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {chosenClient
                      ? "No agents are live for this client yet, so there is nothing to show here. Sample data in this demo covers Halden Health System and Velora Mobile."
                      : "Legal agents for law firms are in design. Sample data in this demo covers Healtheon and Octel."}
                  </p>
                  <button
                    onClick={() => {
                      setLegal(false);
                      setClient("all");
                      setWorkspace("rcm");
                    }}
                    className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                  >
                    Go to Healtheon
                  </button>
                </div>
              </div>
            )}
            <div className={cn(!isMobileHome && "hidden md:block", notLive && "hidden md:hidden")}>
            {!REVISED.includes(path.replace(/\/$/, "") || "/") && !/^\/agents\/[^/]+$/.test(path) && (
              <div className="px-8 pt-5">
                <span className="inline-flex items-center gap-2 rounded-full border border-warning/40 bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" />
                  Under review · this screen has not been redesigned yet
                </span>
              </div>
            )}
            {children}
            </div>
          </main>
          {backTo && (
            <button
              onClick={() => router.history.back()}
              className="fixed bottom-6 left-1/2 z-40 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#0b1726] px-4 py-2.5 text-sm font-medium text-white shadow-xl ring-1 ring-white/10 transition hover:bg-[#13233a] md:left-auto md:right-8 md:translate-x-0"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to {backTo.label}
            </button>
          )}
        </div>
        <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
          <Command>
            <CommandInput placeholder="Search agents, subsystems, approvals, sections…" />
            <CommandList>
              <CommandEmpty>No matching records found.</CommandEmpty>
              {searchItems.map((item) => (
                <CommandItem
                  key={`${item.label}-${item.to}`}
                  value={`${item.label} ${item.detail} ${item.keywords}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    markMenuNav();
                    void navigate({ to: item.to as "/" });
                  }}
                >
                  <Search className="h-4 w-4 text-muted-foreground" />
                  <span>{item.label}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{item.detail}</span>
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </CommandDialog>
      </div>
    </TooltipProvider>
  );
}
