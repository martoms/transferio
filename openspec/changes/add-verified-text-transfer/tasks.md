## 1. Review and evidence

- [ ] 1.1 Review the three capability specs with the maintainer before implementing the change
  - A later delegated review of all three capabilities is recorded in [browser defaults](../../../docs/decisions/003-browser-defaults.md). The original timing and personal sign-off remain unverified.
- [x] 1.2 Record a failing acceptance case for one scan, two confirmations and a copied message
- [x] 1.3 Document the pairing threat model and browser limits

## 2. Accessible workspace

- [x] 2.1 Create the responsive, keyboard-accessible shell and theme selector
- [ ] 2.2 Test visible focus, contrast, screen-reader announcements and reflow in both themes
  - See [browser evidence](../../../evals/verified-text-results.md). Manual screen-reader and browser zoom checks remain open.

## 3. Verified pairing

- [x] 3.1 Implement single-use QR, link and short-code admission with expiry, extension and rate limits
- [x] 3.2 Establish a direct WebRTC connection with guest confirmation, automatic host approval and mutual proofs
- [x] 3.3 Restore only the original pair after interruption and invalidate trust on disconnect
- [x] 3.4 Test races, expiry, rejection, replay, network failure and absence of payloads in signaling

## 4. Plain text

- [x] 4.1 Implement explicit send, acknowledgement, deduplication and in-memory history
- [x] 4.2 Implement copy, manual fallback, removal, clear and discard warnings
- [x] 4.3 Exercise multiline Unicode and literal markup in both directions without automatic clipboard access

## 5. Release checks

- [x] 5.1 Run the focused automated checks and record their results
- [ ] 5.2 Test a real phone and a Windows browser including interrupted internet access
  - Phone-to-desktop text delivery was observed. Real internet interruption and iPhone Safari are still outstanding.
- [x] 5.3 Review the diff independently, update contributor documentation and archive only completed behavior
  - Independent review and contributor updates are complete. No change was archived because the release checks above remain open.
