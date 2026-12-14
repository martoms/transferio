# Contributing

Use Node.js 24 and pnpm 10.28.2. Install with `pnpm install --frozen-lockfile` and validate with `pnpm spec:check`. See [AI setup](docs/ai-setup.md) for the optional Codex integration.

## Propose and test

Start behavior changes in OpenSpec. Include the outcome, non-goals, trust boundaries and observable examples. A bug report should give a small reproduction with dummy data and the browser version. Keep defects and security-sensitive details out of public examples if they could expose someone else's data.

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
