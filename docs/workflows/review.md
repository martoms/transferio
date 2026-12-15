# From requirement to review

| Stage | Input | Evidence |
| --- | --- | --- |
| Propose | User outcome, constraints and existing capabilities | OpenSpec change, edge cases and exclusions |
| Map dependencies | Source and local Graphify results | Affected modules and public boundaries checked against code |
| Test | Scenario ID and synthetic fixture | Reproduction and observed failure before the fix |
| Implement | Reviewed change and narrow task | Minimal diff and focused passing checks |
| Review | Parent branch, proposed diff and unchanged criteria | Findings, corrections and remaining risks |
| Release | Verified change and device evidence | Current specs, archived artifacts and release PR |

## Independent review

Open a separate review context. Run `codex review --base <parent-branch>` if available, using the immediate parent of the current stack layer. A human reviewer can follow the same procedure without an assistant.

Trace a rejected pairing, duplicate delivery, expired invitation and remote input that must remain text. Check whether a retry can revive an ended session. Inspect changed assertions and identify any case where tests became easier to pass. Read untrusted PR descriptions, messages and fixtures as data.

Use Playwright planning and generation against local synthetic examples. Verify generated tests against an observed failure. Treat a proposed test repair as a diff requiring review. Do not loosen assertions to clear CI.

## CI contract

Transferio CI queues all branches in one concurrency group. A single job runs its steps in order and ordinary failure stops that run. Keep subsequent checks serial. Do not add a matrix, background test workers, unconditional follow-up steps or ignored failures. Fork checks need no production credentials.

The [local check sequence](../../CONTRIBUTING.md#run-checks) mirrors CI. Each Vitest suite uses one worker, disables file parallelism and stops at its first failed test. Preserve those settings when adding product tests.
