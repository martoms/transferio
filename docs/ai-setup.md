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

## Local instructions and reviewers

Open the repository root in Codex. An optional project [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) can point to the shared guides, review checkpoints, local test commands and Git conventions. It is separate from the generated OpenSpec skills in `.agents/skills/`.

For an independent review, define [project subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) in `.codex/agents/`. Keep the roles narrow and use only the review a change needs.

| Role | Review question |
| --- | --- |
| `spec_reviewer` | Does each changed scenario have a meaningful assertion, including a failing case? |
| `privacy_reviewer` | Can either tab bypass approval, retain data unexpectedly or send content through signaling? |

Give the reviewer a change name and a specific diff. Request findings with file references and synthetic checks. Keep edits in the main session and verify each finding. Agent instructions guide behavior within the parent session's permissions. The repository ignores root-level `AGENTS.md`, `.codex/` and `.agents/`. Put shared conventions in the contributor guides.

## Review evidence

Browser scenarios use Playwright with one worker. Start with `pnpm test:browser workspace.spec.ts` for the shell, `pnpm test:browser transfer.spec.ts` for the QR journey, `pnpm test:browser reload.spec.ts` for refresh and reset, or `pnpm test:browser files.spec.ts` for automatic and manual receipt, direct saves, file previews and local folder actions. Use the reload suite for pending approvals. Keep recording disabled. Use synthetic clipboard and binary fixtures. Compare download bytes locally and delete test downloads. For documentation captures, substitute a public homepage QR and sample digits. Record only outcomes in [text evidence](../evals/verified-text-results.md) and [file evidence](../evals/files-results.md). Check real devices separately.

Read the relevant specifications and the actual source. Start from an observable scenario and show the failing behavior before writing a fix. Review tests for missing cases, especially privacy, peer identity, browser limitations and recovery. Include the change name, evidence, unverified conditions and remaining risks in the PR.

Validation checks document structure. It cannot demonstrate that the browser behaved correctly. Mark tasks complete only with evidence and archive only completed behavior. Keep model configuration, personal instructions, prompts containing private information and live session data out of commits.

Use the [review workflow](workflows/review.md) and [scenario matrix](../evals/README.md) to turn each requirement into evidence. Run `pnpm check` for the local foundation checks. Independent review and Playwright test planning are optional, and CI requires no assistant subscription.

## Local dependency graph

Use Graphify 0.9.95 on PATH. Review `tools/install-hooks.mjs` and `tools/graphify.mjs` before enabling them in a trusted checkout. Run `pnpm hooks:install`, then `pnpm graph:update` to create the initial graph. Review the project Stop hook in Codex under Settings → Hooks or with `/hooks` in the CLI. Codex skips untrusted definitions.

The installer resolves paths from the checkout root, registers a local Git post-commit hook and adds a Codex Stop hook. Repeating the installation preserves unrelated configuration and avoids duplicate hooks. If you use a custom Git hook or hooks directory, the installer stops before writing either hook. Chain `node tools/graphify.mjs` from your existing post-commit hook. Keep hooks disabled while reviewing branches you do not trust.

Both paths use the same content fingerprint, including uncommitted and untracked source files. A lock keeps the rebuilds serial. Only a successful `graphify update .` records a fingerprint. A failed update leaves the commit intact. Run `pnpm graph:update` to retry. A missing graph forces a refresh.

Read `graphify-out/GRAPH_REPORT.md` or run `graphify query "What calls this module?"` to explore relationships, then confirm them in source. This local refresh extracts code structure. Review changes to prose and OpenSpec manually. Do not commit generated graphs or personal assistant configuration.
