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
