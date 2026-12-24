@AGENTS.md

# Bluebonnet Control Room

Demo of a governed AI workflow for a fictional CPA firm: Extract, Guardrails, Propose, Approve, Act.

- Read `notes/build-plan.md` first (local only, never committed).
- This repo is public: no secrets, keys, tokens or ledger ids in code or commits.
- Fictional data and the QuickBooks sandbox only.
- Secrets live in `.env.local`; server-only modules import `server-only`.
- The ledger write happens only after approval, enforced in code.
- The guardrail checks and their tests are written by the repo owner; review, don't write them.
- Commit and push only when asked.
