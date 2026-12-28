# AGENTS.md

Lanx web app: React, Vite and TypeScript, using the API in `lanx-server`.

`docs/` holds the design: start with `docs/README.md`. Features are planned in `docs/roadmap.md` and built from TRDs and tickets, with the `write-feature-trd` and `implement-ticket` skills.

## Hard rules

- Never commit on `main`; create a `<type>/<scope>/<task>` branch first.
- Never commit, push, open a PR or deploy unless the user asks.
- Never commit `docs/`, `.claude/` or `.env` files.
- Never switch off `lanx/import-boundaries`; move the code instead.
- Never write API types by hand; they are generated.
- Never store a token outside memory, or run two session refreshes at once.
- Never use floats for money; amounts are integers in minor units.
- Never regenerate `design-system/lanx/MASTER.md` with `--force`.

## Code comments

None by default. Add a comment only for a non-obvious *why*, in one short line. Before finishing, check `git add -N . && git diff -U0 | grep -E '^\+\s*(//|/\*|\*)'` and delete any that restates the code.
