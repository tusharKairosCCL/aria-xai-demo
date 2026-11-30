# aria-build-studio

ARIA XAI platform UI: a clickable demo for sales and investors, wired to a real backend later. React + TanStack Start + Vite + Tailwind/shadcn, seeded sample data in `src/lib/aria-data.ts`.

- Repository: `AalapHarathi/aria-build-studio` (branch `main`). Owned by Aalap and connected to Lovable: never force-push, rebase, amend or squash pushed commits; keep `main` working. Read `AGENTS.md` (Lovable rules) and `ARIA_XAI_CODEX_HANDOFF.md` (status as of 27 Nov 2026).
- Design decisions: Kairos project doc `claude/aria-ui-decisions.md` and `docs/aria/` in Kairos Worx.

## Run, test, build

Use bun (the lockfile is `bun.lock`). With npm 10, `npm install` fails on the `overrides` block ("Cannot read properties of null (reading 'edgesOut')").

```bash
bun install
bun run dev -- --host 0.0.0.0 --port 8080   # http://localhost:8080
bun run test                                  # vitest, 7 tests
bun run build
```

## Key files

- `src/routes/` — one file per screen (`index.tsx` = Studio Overview, `control-centre.tsx`, `core.$engine.tsx`, `releases.tsx`, `reviews.tsx`, `testing.tsx`, …)
- `src/components/aria/app-shell.tsx` — top bar, sidebar, workspace/environment/role/theme controls
- `src/components/aria/ui.tsx` — shared panels
- `src/lib/aria-data.ts`, `src/lib/app-state.tsx` — seeded data and persisted UI state

## Direction (30 Nov 2026)

No agent building in this UI. Two experiences: **Control Centre** (default home: Overview, Approvals, Rules, Policies, Releases, Governance Sentinel, Audit Ledger, Integrations & MCP, Organisation & Workspaces, Users & Access, Deployment, Analytics, Settings) and **Agent Space** (active agents, agent detail, basic controls, read-only views of the six subsystems 01–06). Operate is a separate app. The current Build Studio screens are to be reworked to this.

## Rules

- All data is illustrative. Never add real customer, patient, payer or operator data. Show "unavailable" rather than inventing live values.
- Wait for Tushar's visual approval before moving to the next major screen.
- Don't push to GitHub without asking Tushar first.
