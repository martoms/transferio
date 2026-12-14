# OpenSpec and AI-assisted changes

The repository uses OpenSpec 2.4.1 with the spec-driven schema. The CLI is a pinned development dependency. Contributors can edit the same Markdown and run verification with or without an AI assistant.

## Start a change

Install dependencies with `pnpm install --frozen-lockfile`. Run `pnpm spec:init` if you want project-local Codex skills, then reopen your session. The generated assistant files belong to your local checkout. Commit the shared OpenSpec config and change artifacts only.

| Intent | Codex skill | Review artifact |
| --- | --- | --- |
| Explore tradeoffs | `$openspec-explore` | Constraints and open questions |
| Propose a change | `$openspec-propose` | Proposal, requirements, design and tasks |
| Revise the proposal | `$openspec-update-change` | Updated scope and scenarios |
| Implement | `$openspec-apply-change` | Diff and verification evidence |
| Reconcile capabilities | `$openspec-sync-specs` | Current capability requirements |
| Archive | `$openspec-archive-change` | Completed change history |

Start without an assistant using `pnpm exec openspec new change <name>`. Use `pnpm exec openspec status --change <name>` to inspect artifact progress and `pnpm spec:check` for strict validation.

## Review evidence

Read the relevant specifications and the actual source. Start from an observable scenario and show the failing behavior before writing a fix. Review tests for missing cases, especially privacy, peer identity, browser limitations and recovery. Include the change name, evidence, unverified conditions and remaining risks in the PR.

Validation checks document structure. It cannot demonstrate that the browser behaved correctly. Mark tasks complete only with evidence and archive only completed behavior. Keep model configuration, personal instructions, prompts containing private information and live session data out of commits.

Use the [review workflow](workflows/review.md) and [scenario matrix](../evals/README.md) to turn each requirement into evidence. Run `pnpm check` for the local foundation checks. Independent review and Playwright test planning are optional, and CI requires no assistant subscription.

## Local dependency graph

Use Graphify 0.9.95 on PATH. Review `tools/install-hooks.mjs` and `tools/graphify.mjs` before enabling them in a trusted checkout. Run `pnpm hooks:install`, then `pnpm graph:update` to create the initial graph. Review the project Stop hook in Codex under Settings → Hooks or with `/hooks` in the CLI. Codex skips untrusted definitions.

The installer registers a local Git post-commit hook and a Codex Stop hook. It preserves unrelated configuration and refuses to replace a custom Git hook. If you already have one, chain `node tools/graphify.mjs` at the end of it. Keep hooks disabled while reviewing branches you do not trust.

Both paths use the same content fingerprint, including uncommitted and untracked source files. A lock keeps the rebuilds serial. Only a successful `graphify update .` records a fingerprint. A failed update leaves the commit intact. Run `pnpm graph:update` to retry. A missing graph forces a refresh.

Read `graphify-out/GRAPH_REPORT.md` or run `graphify query "What calls this module?"` to explore relationships, then confirm them in source. This local refresh extracts code structure. Review changes to prose and OpenSpec manually. Do not commit generated graphs or personal assistant configuration.
