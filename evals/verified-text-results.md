# Verified text evidence

## Pairing and workspace

On Windows, seven Chromium checks passed across the workspace, fragment and pairing suites. These included typed and pasted entry, rejection, a simulated blocked connection, explicit disconnect and closing the live RTCDataChannel. The last case renegotiated between the original tabs without asking for approval again. These checks used the development memory store. Test production Redis, browser suspension and physical network loss separately.

Chromium exposed a clipped toolbar at 320 CSS pixels and 200% text. The first button started 41 pixels off screen. The regression now checks each keyboard stop and its bounds. Browser automation also checks theme changes, retained preferences, focus restoration and automated accessibility rules.

Focused Vitest cases cover competing claims (PAIR-003), attempt limits (PAIR-006), ten extensions and expiry (A11Y-002), both approval orders and early frames (PAIR-004), encrypted setup and replay or substitution during recovery (NET-003 and NET-004). Regressions first reproduced an accepted link downgrade and a connected state after a lost final approval. Chromium reproduced an uncleared link fragment on same-document navigation.

Use [the scenario matrix](verified-text.json) to distinguish planned checks from the observations below.

## Acceptance baseline

On Windows with Node 24, before client implementation, `pnpm exec playwright test tests/browser/transfer.spec.ts` reached the empty Vite page in Chromium. The first assertion timed out waiting for an image named “Invitation QR code”. The remaining steps were not reached. The test decodes a rendered QR in memory, opens it in another browser context, compares the digits, requires both approvals, sends text and checks a manual write to a synthetic clipboard. This exercises PAIR-001, PAIR-004, TEXT-001 and TEXT-004 without a physical scan.
