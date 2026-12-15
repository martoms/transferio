# Architecture

## Repository

The pnpm workspace owns the pinned OpenSpec CLI and shared verification commands. Proposed behavior lives under `openspec/changes`. Accepted capability specifications live under `openspec/specs`. An empty accepted directory means the first change is still in progress.

Contributor tooling lives in `tools`. The `check-evidence.mjs` CLI reads OpenSpec and `evals/verified-text.json`. The validator in `evidence.mjs` compares scenario names and checks for missing, stale or duplicate entries. An optional local graph updater handles Git and Codex events.

The workspace runs ESLint, Prettier and three Vitest suites through [the same ordered checks](../CONTRIBUTING.md#run-checks) locally and in CI. Tests use synthetic inputs and temporary repositories. These tools run independently of the browser data flow.

## Browser workspace

Vite builds the root `index.html`. The React entry point is `src/main.tsx`. The shared workspace renders help, a live status region and theme controls. Only the theme preference belongs in local storage. The Vite configuration disables automatic environment file loading. Run `pnpm dev` for development and `pnpm build` for the static client.

## Verified connection

The Vite client owns pairing and consent. The Node endpoint at `api/signal.ts` is designed for Vercel. In development, Vite serves the same handler using an isolated in-memory store. The production endpoint requires `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` from the hosting secret store and fails closed without them. Redis compare-and-set and rate counters use atomic scripts in `server/store.ts`. The endpoint trusts Vercel's client IP header in production. Do not expose it behind an untrusted forwarding proxy.

`src/pairing/session.ts` manages one active pair per tab. Setup and recovery use POST-only, non-cached signaling. The client sends a digest of the short code, per-role temporary authorization, public keys and encrypted SDP. The service never gets the fragment key or recovery secret. The current WebRTC configuration uses host candidates only. Start on a shared private network. There is no TURN relay or external STUN service.

1. A host issues a single-use invitation. A guest claims it once.
2. Exchange connection information and compare the separate authentication string on both devices.
3. Exchange approval contributions and verify mutual possession of the derived key before unlocking the ordered data channel. If a proof is lost after both approvals, use the provisional key only to reauthenticate a fresh channel.
4. Keep content and receipts on the direct channel.
5. Recover only when both tabs prove possession of the approved session. Re-pair after a reload.

See the [design](../openspec/changes/add-verified-text-transfer/design.md), [pairing decision](decisions/001-direct-transfer.md) and [threat model](decisions/002-pairing.md).

## Text and lifecycle

`src/text/history.ts` holds the draft, transcript and received ID set in this tab. The direct channel accepts versioned text and receipt records only after verification. Send or Ctrl+Enter emits one record. Each message is limited to 60,000 characters and 60 KiB including JSON encoding to stay within a conservative data-channel frame size. Keep a rejected draft editable. Retry uses the original ID. A receipt confirms acceptance by a tab, never a clipboard write.

Local removal and clearing erase the text but leave receipt IDs until disconnect. Replacing a session asks before discarding local items or a draft. Disconnect leaves completed items available. Page teardown drops all application state except theme preference. Clipboard writes are gesture-only and fall back to selectable text.

## Boundaries

- No content, names of transferred files, invitation secrets or credentials in server logs or analytics.
- Restrict service-worker caching to application assets. Signaling and received content must never be cached.
- A connection code authenticates a request, not physical proximity. Users must compare both displays.
- A real iPhone is required to check Safari suspension, clipboard access and mobile file saving.
- Revisit local transport security in a dedicated Windows change before offering completely offline pairing.
