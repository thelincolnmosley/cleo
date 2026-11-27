# Cleo

A kid-friendly AI platform for chatting and, eventually, coding and building with a guided agent harness.

- **Platform:** Web app first, with future multi-platform expansion in mind.
- **Theme:** Blue accent palette with a friendly mascot (inspired by Brilliant and Duolingo) guiding kids along.
- **Current Stage:** Project setup & design — see [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md) for vision, phases, and open stack decisions.

## Repository Layout

- `src/app/` — Next.js App Router pages, layout, styles, and colocated tests.
- `docs/PROJECT_BRIEF.md` — Product vision, phased roadmap, brand direction, and open decisions.
- `docs/design/` — UI mockups and design assets (`cleo-ui-mockup.figcraft`).
- `AGENTS.md` — Always-on instructions and conventions for AI coding agents.
- `.agents/` — Shared agent skills (`skills/`) and lifecycle hooks (`hooks.json`).
- `.github/` — Issue and pull request templates.

## Getting Started

Prerequisites:
- Node.js (v20+ recommended) and Git
- Copy `.env.example` to `.env.local` once environment variables are defined.

```bash
npm install
npm run dev
```

### Quality Checks

```bash
npm run typecheck     # TypeScript check (tsc --noEmit)
npm run lint          # ESLint
npm run format:check  # Prettier formatting check
npm test              # Vitest + React Testing Library
npm run check         # Run all checks above
npm run build         # Production Next.js build
```
