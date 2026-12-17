# Architecture

## Repository

The pnpm workspace owns the pinned OpenSpec CLI and shared verification commands. Proposed behavior lives under `openspec/changes`. Accepted capability specifications live under `openspec/specs`. An empty accepted directory means the first change is still in progress.

Contributor tooling lives in `tools`. The `check-evidence.mjs` CLI checks OpenSpec against `evals/verified-text.json` and `evals/files.json` in turn. The validator in `evidence.mjs` compares scenario names and checks for missing, stale or duplicate entries. An optional local graph updater handles Git and Codex events.

The workspace runs ESLint, Prettier and three Vitest suites through [the same ordered checks](../CONTRIBUTING.md#run-checks) locally and in CI. Tests use synthetic inputs and temporary repositories. These tools run independently of the browser data flow.

## Browser workspace

Vite builds the root `index.html`. Its canonical URL, WebApplication data and social metadata use the public homepage. Keep `public/sitemap.xml`, `robots.txt` and `transferio-preview.png` free of pairing data. The React entry point is `src/main.tsx`. The shared workspace renders help, a live status region and theme controls. Only the theme preference belongs in local storage. The Vite configuration disables automatic environment file loading. Run `pnpm dev` for development and `pnpm build` for the static client.

## Verified connection

The Vite client owns pairing and consent. The Node endpoint at `api/signal.ts` is designed for Vercel. In development, Vite serves the same handler using an isolated in-memory store. The production endpoint requires `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` from the hosting secret store and fails closed without them. Redis compare-and-set and rate counters use atomic scripts in `server/store.ts`. The endpoint trusts Vercel's client IP header in production. Do not expose it behind an untrusted forwarding proxy.

`src/pairing/session.ts` manages one active pair per tab. Setup and recovery use POST-only, non-cached signaling. The client sends a digest of the short code, per-role temporary authorization, public keys and encrypted SDP. The service never gets the fragment key or recovery secret. The current WebRTC configuration uses host candidates only. Start on a shared private network. There is no TURN relay or external STUN service.

1. A host issues a single-use invitation. A guest claims it once.
2. For QR and link joins, compare the authentication string and approve on the guest. For typed joins, enter an independent host challenge on the guest. The host automatically responds to a valid guest approval.
3. Exchange approval contributions and verify mutual possession of the derived key before unlocking the ordered data channel. If a proof is lost after both approvals, use the provisional key only to reauthenticate a fresh channel.
4. Keep content and receipts on the direct channel.
5. Recover only when both tabs prove possession of the approved session, including after a same-tab refresh.

On page exit, `src/pairing/reload.ts` uses session storage for a one-use handoff of an approved tab’s role, recovery material, local text state and file references. A normal visit discards the record. A reload consumes it within two minutes and restores the workspace while the peers reauthenticate. Explicit disconnect revokes recovery. Start over also clears local content after confirmation.

`src/files/checkpoint.ts` associates file references with encrypted copies in IndexedDB. `cache.ts` uses an independent random AES-GCM key per tab, random record IDs and a 200 MiB cache budget. It drops removed copies and cleans up old ciphertext on later use. Closing a tab can leave unreadable records. These are best-effort copies subject to eviction. Only the active page and the brief reload handoff hold the key. A receiver refresh discards partial bytes and may request a restart at zero during renegotiation.

See the [design](../openspec/changes/add-verified-text-transfer/design.md), [pairing decision](decisions/001-direct-transfer.md) and [threat model](decisions/002-pairing.md).

## Text and lifecycle

`src/text/history.ts` holds the draft, transcript and received ID set in this tab. The direct channel accepts versioned text and receipt records only after verification. Send or Ctrl+Enter emits one record. Each message is limited to 60,000 characters and 60 KiB including JSON encoding to stay within a conservative data-channel frame size. Keep a rejected draft editable. Retry uses the original ID. A receipt confirms acceptance by a tab, never a clipboard write.

Local removal and clearing erase the text but leave receipt IDs until disconnect. Replacing a session asks before discarding local items or a draft. Disconnect leaves completed items available until the tab closes or reloads. Clipboard writes are gesture-only and fall back to selectable text.

## File protocol

The [file change](../openspec/changes/add-resumable-files/design.md) adds a transfer engine under `src/files`. The session connects it only after mutual verification and suspends it before replacing a channel. A peer that never advertises support can still exchange text. A failed file write triggers authenticated recovery. The active ID in the new capability exchange lets the receiver drop an abandoned partial transfer even if the old channel lost a stop record.

- `transfer.ts` dispatches validated records by direction. `outbox.ts` queues picker and drop selections immediately. Only the active offer exposes a name and size to the peer. Each request reads up to eight 32 KiB slices in a batch. Send bounded base64 JSON records and resume from the validated offset within that batch. No file bytes enter the server API.
- `inbox.ts` auto-accepts new offers by default. Manual mode waits for an explicit choice. The reload handoff includes the checkbox and the pending manual offer ID. Restore them before connecting, so checking the box cannot automatically authorize a pending offer. Legacy snapshots default to manual and unsent selections are discarded. The version 2 capability gates both directions. Disk saves write one batch at a time and confirm after close. Track only saved metadata across reload. The live tab can show a local preview. Buffered downloads count against 100 MiB, with 100 total received entries.
- A recovered peer repeats the outstanding offer. A repeated completed ID gets a receipt even after removal. Ending trust invalidates outstanding reads, drops partial files, queued items and IDs, and retains finished items. Reset also drops the finished items. The limits apply to file payloads, not total browser memory.

`Picker.tsx` sends picker and drop input. Active offers remain in the workspace. `HistorySheet.tsx` combines the transcript and file results using Radix tabs and a dialog. Only fresh inbound completions open a closed sheet. The automatic path requests one browser download on completion. History keeps buffered files for previews and removal, with no repeat-download action. Files above 50 MiB skip encrypted reload caching. For large browser downloads, `temporary.ts` writes to a private browser file with a random name. This staging area is separate from the encrypted reload cache. Removal or reset requests deletion. App startup checks for orphaned files using Web Locks.

`FileAccess.tsx` opens live local file references and bounded literal text previews on request. Saved handles and sent file references stay out of snapshots. The folder button uses a local picker with a location hint where available. A file selected for viewing never enters the sending queue.

## Boundaries

- No content, names of transferred files, invitation secrets or credentials in server logs or analytics.
- Restrict service-worker caching to application assets. Signaling and received content must never be cached.
- A connection code authenticates a request, not physical proximity. Users must compare both displays.
- A real iPhone is required to check Safari suspension, clipboard access and mobile file saving.
- Revisit local transport security in a dedicated Windows change before offering completely offline pairing.
