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
| `pnpm lint` | ESLint rules for JavaScript, with zero warnings |
| `pnpm format:check` | Prettier formatting for source, configuration and data |
| `pnpm typecheck` | Strict TypeScript checks on the client, configuration, server and tests |
| `pnpm test:unit` | Scenario parsing and evidence validation |
| `pnpm test:integration` | CLI behavior and hook installation in disposable directories |
| `pnpm test:regression` | Previously reproduced failures in the evidence checker and graph updater |
| `pnpm build` | Production client bundle |

Use `pnpm dev` for a local Vite server bound to all interfaces. Pair on localhost in two isolated browser contexts. Other devices need a trusted HTTPS origin. Use only a private network. Browser tests require `pnpm exec playwright install chromium --only-shell`. Run `pnpm test:browser workspace fragment pairing` for the shell and pairing checks. The transfer acceptance test becomes required when delivery is wired. Keep browser tests serial, using synthetic data and no traces or media artifacts.

Use `pnpm test` to run all three Vitest suites. For one file, run `pnpm exec vitest run tests/regression/graphify.test.mjs`. The graph tests use temporary Git repositories and a stand-in for Graphify. CI needs neither Graphify nor a Codex account.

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
