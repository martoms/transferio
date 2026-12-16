# Verified text evidence

Use [the scenario matrix](verified-text.json) to distinguish planned checks from observations. All local examples used synthetic inputs.

## Phone confirmation and refresh

The updated Chromium QR test first failed with a second confirmation button still present on the host. After the change, QR and pasted links connected with one confirmation on the guest. In the refresh test, both roles reconnected in turn, the draft remained unsent, messages and file selection returned, and Start over supported cancellation and a fresh invitation. These checks used separate local Chromium contexts.

## Earlier text and recovery checks

On Windows with Node 24, `pnpm check` passed strict validation, 24 scenario mappings, lint, formatting, TypeScript, 14 unit tests, 12 integration tests, 10 regression tests and the production client build. These checks do not run the browser suite. CI runs Chromium afterward in the same job.

The Chromium QR journey passed on Windows after implementation. Two isolated contexts compared digits, waited for the first approval to reach the other tab and required both confirmations. Blocking the signaling endpoint after setup still allowed bidirectional multiline text, emoji and literal markup. This checks independence from signaling, not a physical WAN outage.

The browser checks cover Send, Ctrl+Enter, receipt state, clipboard writes on explicit action, selection after denial, clearing, individual removal, cancellation and empty history on reload. Focused Vitest cases cover ID reuse across directions and lost receipts before removal or clear. A duplicate gets a fresh receipt without repopulating the receiver’s history. Recovery tests also cover a lost final proof after both approvals.

Keyboard regression checks first reproduced lost focus after Retry and Remove and an empty selection after clipboard denial. A live-region mutation check covers consecutive copies. Confirm actual announcements separately with Narrator and VoiceOver.

## Follow-up review

Independent review covered the three original capabilities, the file extension and the serial CI checks. See [browser defaults](../docs/decisions/003-browser-defaults.md) for the decisions to revisit. A later delegated review cannot establish that the original review happened before implementation.

The supplied phone and desktop captures show matching digits and a text message received on the desktop. This is evidence of a live text transfer. It does not establish the phone model, scanning method, network outage behavior or file support.

On Windows, Chromium reproduced focus loss when confirming first, requesting an extension and entering a different device’s code as the local invitation expired. The regression checks now preserve focus, including through the last permitted extension. A controlled clock verified the 30-second warning once per expiry window and unchanged code, link and QR. In both themes, the rendered invitation and file controls passed automated accessibility checks at 320 CSS pixels with 200% text.

The combined Windows run passed `pnpm check` (34 scenario mappings, 19 unit, 15 integration and 11 regression tests plus a production build) and all 18 serial Chromium cases in `pnpm test:browser`. After expiry, the focused field retained the partial code and accepted the rest through verification.

## Still open

Verify the hosted Redis path, HTTPS pairing on a physical iPhone and Windows PC, camera scan, clipboard behavior, real network isolation and WAN interruption, Safari backgrounding, screen readers and 400% zoom before release. Keep this change active pending those checks and maintainer review.

## Pairing and workspace

On Windows, seven Chromium checks passed across the workspace, fragment and pairing suites. These included typed and pasted entry, rejection, a simulated blocked connection, explicit disconnect and closing the live RTCDataChannel. The last case renegotiated between the original tabs without asking for approval again. These checks used the development memory store. Test production Redis, browser suspension and physical network loss separately.

Chromium exposed a clipped toolbar at 320 CSS pixels and 200% text. The first button started 41 pixels off screen. The regression now checks each keyboard stop and its bounds. Browser automation also checks theme changes, retained preferences, focus restoration and automated accessibility rules.

Focused Vitest cases cover competing claims (PAIR-003), attempt limits (PAIR-006), ten extensions and expiry (A11Y-002), both approval orders and early frames (PAIR-004), encrypted setup and replay or substitution during recovery (NET-003 and NET-004). Regressions first reproduced an accepted link downgrade and a connected state after a lost final approval. Chromium reproduced an uncleared link fragment on same-document navigation.

## Acceptance baseline

On Windows with Node 24, before client implementation, `pnpm exec playwright test tests/browser/transfer.spec.ts` reached the empty Vite page in Chromium. The first assertion timed out waiting for an image named “Invitation QR code”. The remaining steps were not reached. The test decodes a rendered QR in memory, opens it in another browser context, compares the digits, requires both approvals, sends text and checks a manual write to a synthetic clipboard. This exercises PAIR-001, PAIR-004, TEXT-001 and TEXT-004 without a physical scan.
