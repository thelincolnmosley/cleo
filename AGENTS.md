# Cleo — Agent Instructions

## Overview
This repository contains **Cleo** — a kid-friendly AI platform (web app first, with future multi-platform expansion). Phase 1 focuses on safe AI chat guided by a cute mascot (inspired by Brilliant/Duolingo) with a blue accent theme; Phase 2 will add kid-friendly coding and an agent harness. See `docs/PROJECT_BRIEF.md` for full context.

Keep changes focused, minimal, and verified before finishing.

## Repository Map
- `docs/PROJECT_BRIEF.md` — Product vision, phased roadmap, brand direction, and principles.
- `docs/design/` — UI mockups and design files (`cleo-ui-mockup.figcraft`, plus optional exported previews in `docs/design/exports/`). Treat these as the visual source of truth when building UI; do not overwrite design files unless explicitly asked.
- `.agents/skills/` — On-demand runbooks (`SKILL.md`) for repeatable multi-step workflows.
- `.agents/hooks.json` — Lifecycle hooks for automated checks and guardrails.
- `.github/` — Issue and PR templates.

## Commands
- **Install:** `npm install`
- **Dev:** `npm run dev`
- **Build:** `npm run build`
- **Test:** `npm test` (watch mode: `npm run test:watch`)
- **Typecheck:** `npm run typecheck`
- **Lint / Format:** `npm run lint`, `npm run format:check` (auto-fix: `npm run lint:fix`, `npm run format`)
- **All checks:** `npm run check`

## Conventions & Guardrails
- Keep this file concise (always-on rules are capped at 24 KB per file). Put multi-step procedures in `.agents/skills/<name>/SKILL.md` instead of growing this file.
- For sub-apps or packages with their own stack (e.g., `apps/web/`, `apps/api/`), add a scoped `AGENTS.md` inside that directory.
- Never commit secrets, `.env` files, or `.DS_Store`.
- Do not modify files in `docs/design/` unless explicitly requested, and never place raw `.figcraft` files inside `src/` or `public/`.
- When adding a new dependency or command, update the **Commands** section above.
