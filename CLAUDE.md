@AGENTS.md

# Bluebonnet Control Room

Demo of a governed AI workflow for a fictional CPA firm: Extract, Guardrails, Propose, Approve, Act.

- Read `notes/build-plan.md` first (local only, never committed).
- This repo is public: no secrets, keys, tokens or ledger ids in code or commits.
- Fictional data and the QuickBooks sandbox only.
- Secrets live in `.env.local`; server-only modules import `server-only`.
- The ledger write happens only after approval, enforced in code.
- Claude may write guardrail checks and tests; the repo owner reviews them.
- Commit and push only when asked.
