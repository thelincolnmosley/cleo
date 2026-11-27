---
name: ship-change
description: >-
  Use this skill when the user asks to prepare, verify, or commit a change
  in the Cleo repo (e.g., before creating a commit or opening a PR).
---

# Ship Change Checklist

Follow these steps before committing or opening a pull request:

1. **Inspect the diff**
   - Run `git status` and `git diff` to ensure only intended files are modified and no secrets, `.env`, or `.DS_Store` files are staged.
2. **Run project checks**
   - Run the test, lint, and typecheck commands listed in `AGENTS.md` (skip only if none are configured yet).
3. **Update docs if needed**
   - If you added a new top-level directory, command, or architectural convention, update `AGENTS.md` or `README.md`.
4. **Summarize clearly**
   - Report what changed, how it was verified, and any follow-ups.
