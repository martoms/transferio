# Contributing

Use Node.js 24 and pnpm 10.28.2. Install with `pnpm install --frozen-lockfile` and validate with `pnpm spec:check`. See [AI setup](docs/ai-setup.md) for the optional Codex integration.

## Propose and test

Start behavior changes in OpenSpec. Include the outcome, non-goals, trust boundaries and observable examples. A bug report should give a small reproduction with dummy data and the browser version. Keep defects and security-sensitive details out of public examples if they could expose someone else's data.

## Run checks

Start with the narrowest relevant command. Run `pnpm check` before submitting a layer. It runs the following checks in order and stops on the first failure.

| Command | What it checks |
| --- | --- |
| `pnpm spec:check` | OpenSpec structure and rules |
| `pnpm run eval` | One verification method for each scenario |
| `pnpm lint` | ESLint rules for JavaScript and TypeScript, with zero warnings |
| `pnpm format:check` | Prettier formatting for source, configuration and data |
| `pnpm typecheck` | Strict TypeScript checks on the client, configuration, server and tests |
| `pnpm test:unit` | Evidence validation, encrypted setup, message state, file limits and invalid records |
| `pnpm test:integration` | CLI behavior, hooks, admission, approvals, recovery and direct delivery |
| `pnpm test:regression` | Reproductions for tooling, pairing, file and message-history defects |
| `pnpm build` | Production client bundle |

Use `pnpm dev` for a local Vite server bound to all interfaces. Pair on localhost in two isolated browser contexts. Other devices need a trusted HTTPS origin. Use only a private network. Browser tests require `pnpm exec playwright install chromium --only-shell`. Run `pnpm test:browser` after `pnpm check` for the same browser coverage as CI. Keep browser tests serial, using synthetic data and no traces or media artifacts.

Use `pnpm test:browser files.spec.ts` for file delivery and `pnpm test:browser invitation.spec.ts` for invitation timing and reflow. On the Vite acceptance server only, these suites use separate loopback identities. File tests also isolate guest traffic from host traffic to model two devices during rapid pairing. All groups keep the same request limits. Compare synthetic bytes in memory. Delete test downloads and retain no page snapshots, invitation data or transfer content.

Use `pnpm test` to run all three Vitest suites. For one file, run `pnpm exec vitest run tests/regression/graphify.test.mjs`. The graph tests use temporary Git repositories and a stand-in for Graphify. CI needs neither Graphify nor a Codex account.

Before archiving, review the [browser defaults](docs/decisions/003-browser-defaults.md) and separate [text checks](evals/verified-text-results.md) from [file checks](evals/files-results.md). Verify both themes with keyboard, actual browser zoom and screen readers. Record physical phone and Windows results separately from Playwright runs.

Keep focused logic tests under `tests/unit` and boundary tests under `tests/integration`. For a defect, reproduce it in `tests/regression` before fixing it. When a change implements a product scenario, cite its ID and the observed result. Browser and device checks are separate from the current tooling tests.

## Submit a change

Branch from `develop` using `feature/<topic>`. Write focused Conventional Commits. Stage named paths and review the staged diff to keep credentials and local assistant configuration private.

Fork contributors can open ordinary PRs into `develop`. Maintainers with same-repository branches can use the local GitHub CLI extension for dependent layers.

```sh
gh stack init --base develop feature/my-change
# Commit and verify the first layer before adding another.
gh stack add feature/my-followup
# Commit and verify the follow-up.
gh stack view --json
gh stack submit --auto --open
```

The bottom PR targets `develop`. Every higher layer targets its predecessor. Describe each diff and its verification separately. Production releases use a separate PR from `develop` to `master`.
