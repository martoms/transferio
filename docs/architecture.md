# Architecture

## Repository

The pnpm workspace owns the pinned OpenSpec CLI and shared verification commands. Proposed behavior lives under `openspec/changes`. Accepted capability specifications live under `openspec/specs`. An empty accepted directory means the first change is still in progress.

Contributor tooling lives in `tools`. The `check-evidence.mjs` CLI reads OpenSpec and `evals/verified-text.json`. The validator in `evidence.mjs` compares scenario names and checks for missing, stale or duplicate entries. An optional local graph updater handles Git and Codex events.

The workspace runs ESLint, Prettier and three Vitest suites through [the same ordered checks](../CONTRIBUTING.md#run-checks) locally and in CI. Tests use synthetic inputs and temporary repositories. These tools run independently of the browser data flow.

## Browser workspace

Vite builds the root `index.html`. The React entry point is `src/main.tsx`. The shared workspace renders help, a live status region and theme controls. Only the theme preference belongs in local storage. The Vite configuration disables automatic environment file loading. Run `pnpm dev` for development and `pnpm build` for the static client.

## Planned connection

The Vite client and Node functions will deploy together on Vercel. The client owns the interface, peer connection, consent and session history. Signaling exchanges short-lived setup messages through Redis. A successful introduction must never authorize content on its own.

1. A host issues a single-use invitation. A guest claims it once.
2. Exchange connection information and compare the separate authentication string on both devices.
3. Unlock an ordered, encrypted data channel only after mutual approval.
4. Acknowledge messages in the receiving tab. Keep the transcript in memory.
5. Recover only when both tabs prove possession of the approved session. Re-pair after a reload.

See the [design](../openspec/changes/add-verified-text-transfer/design.md), [pairing decision](decisions/001-direct-transfer.md) and [threat model](decisions/002-pairing.md).

## Boundaries

- No content, names of transferred files, invitation secrets or credentials in server logs or analytics.
- Restrict service-worker caching to application assets. Signaling and received content must never be cached.
- A connection code authenticates a request, not physical proximity. Users must compare both displays.
- A real iPhone is required to check Safari suspension, clipboard access and mobile file saving.
- Revisit local transport security in a dedicated Windows change before offering completely offline pairing.
