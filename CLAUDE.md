# aria-build-studio

Aria platform UI: a clickable demo for sales and investors, wired to a real backend later. React + TanStack Start + Vite + Tailwind/shadcn, seeded sample data in `src/lib/aria-data.ts`.

- Repository: Tushar's own repo under `tusharKairosCCL` (remote `origin`, to be created). Started from `AalapHarathi/aria-build-studio` (remote `upstream`, Lovable-connected): never push to `upstream`. `AGENTS.md` (Lovable rules) and `ARIA_XAI_CODEX_HANDOFF.md` describe the original Build Studio version.
- Design decisions: Kairos project doc `claude/aria-ui-decisions.md` and `docs/aria/` in Kairos Worx.

## Run, test, build

Use bun (the lockfile is `bun.lock`). With npm 10, `npm install` fails on the `overrides` block ("Cannot read properties of null (reading 'edgesOut')").

```bash
bun install
bun run dev -- --host 0.0.0.0 --port 8080   # http://localhost:8080
bun run test                                  # vitest
bun run build
```

## Key files

- `src/lib/nav.ts` — the two experiences (Control Centre, Agent Space), their sidebar sections and what each placeholder section is planned to hold
- `src/components/aria/app-shell.tsx` — top bar (experience switch, environment, workspace, search, notifications, persona), sidebar
- `src/routes/control-centre/` — `index.tsx` Overview, `approvals.tsx`, `releases.tsx`, `$section.tsx` for sections not designed yet
- `src/routes/agents/` — `index.tsx` Active agents, `$agentId.tsx` agent detail, `core/$engine.tsx` the six subsystems (read-only)
- `src/components/aria/ui.tsx` — shared page header, panels, pills, `PlannedSection`
- `src/lib/aria-data.ts`, `src/lib/app-state.tsx` — seeded data, personas and persisted UI state
- `parked/` — Build Studio screens from the first version; not routed or built
- `server/` — access service (bun): access requests, review links, invitations, email sign-in codes; accounts in SQLite (`server/db.ts`). Run `bun run otp-server` next to `bun run dev`; manage accounts with `bun run accounts`. Settings in `.env.local` (see `.env.example`); server setup in `deploy/README.md`
- Sign-in links: `/kairos` (where `/` goes), `/sridhar` and `/chad`; each link's owner gives the customer a code from their authenticator app. The email sign-in is kept in code but not shown on any link (`server/links.ts`, `server/totp.ts`, `src/lib/partner-link.ts`). Make links with `bun run accounts link add <slug> "<owner>"` (needs `OTP_SECRET`)
- `src/components/aria/sign-in.tsx` — sign in with a link's authenticator code (the email sign-in is kept but unused); `src/lib/session-timeout.ts` — sessions end 30 minutes after sign-in

## Direction (30 Nov 2026)

No agent building in this UI. Two experiences: **Control Centre** (default home: Overview, Approvals, Rules, Policies, Releases, Governance Sentinel, Audit Ledger, Integrations & MCP, Organisation & Workspaces, Users & Access, Deployment, Analytics, Settings) and **Agent Space** (active agents, agent detail, basic controls, read-only views of the six subsystems 01–06). Operate is a separate app. Personas: Super Admin (Kairos platform owner, default for the demo; may override separation of duties, always logged), Agent Supervisor, Platform Operator, Domain Expert / Reviewer, Compliance Officer, Solution Engineer. The current Build Studio screens are to be reworked to this.

## Rules

- All data is illustrative. Never add real customer, patient, payer or operator data. Show "unavailable" rather than inventing live values.
- Wait for Tushar's visual approval before moving to the next major screen.
- Don't push to GitHub without asking Tushar first.
