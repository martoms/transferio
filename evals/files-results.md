# Direct file transfer evidence

See the [scenarios](../openspec/changes/add-resumable-files/specs/file-transfer/spec.md) and [mapping](files.json). Use only synthetic files. Do not retain download paths, file names, pairing details, page captures or clipboard data.

## Automatic transfers

Local Chromium received a new message and opened Text. Choosing files sent them immediately. A pending manual offer stayed pending after enabling automatic acceptance and refreshing the receiver. Declining it released the next file for automatic download. The downloaded bytes matched. Clicking an image opened the local viewer and Escape returned focus to the file. Synthetic captures in the README show the verification option, composer and both history tabs.

The hosted run exposed two timing issues. Rapid file pairing exhausted a shared loopback invitation budget, so the acceptance server now distinguishes file guests. Closing a folder preview immediately could also leave the next arrival on the wrong tab. FILE-014 checks the folder button regains focus and Files remains selected before and after another message.

## Earlier accept and save checks

Local Chromium verified automatic fallback downloads, matching bytes, recovery after a partial batch, and a direct write via a substituted picker that returns a real browser file handle. A separate browser storage check preserved a locked file while deleting an orphan. Image and video previews rendered with synthetic data. No native Windows picker, physical phone or multi-gigabyte transfer was exercised.

## Earlier same-tab refresh

In local Chromium, an approved device refreshed with a completed download and a staged file. The selection returned and the downloaded synthetic bytes matched. Reset removed both from that tab. Browser storage and mobile eviction remain device-dependent.

## Earlier local checks

- Before the workspace change, the first two-tab Chromium case failed because a verified tab had no Choose files action.
- The protocol suites exercise the size and count boundaries with synthetic metadata, malformed frames, exact offsets, interrupted reads, stale completions and replay after removal. The size boundary fixture avoids a 100 MiB allocation.
- Local Chromium verified staging without disclosure, text independent of Send files, bidirectional binary and empty downloads, canceling a new pairing, download after disconnect and cleanup on reload. The established channel worked while signaling requests were blocked.
- A forced channel closure resumed at byte 32,768. The downloaded bytes matched the source. A failed read followed by a failed stop write recovered and delivered the next file.

- The first full-tab run did not reach 100 entries within the assertion window. After avoiding repeated renders of completed rows, the 100-entry run passed. Text and saving remained available while paused. Removing one download resumed the waiting transfer. Removing the last download after disconnect returned keyboard focus to New invitation.
- Suppressing capability advertisement on one peer preserved bidirectional text and receipts. The other peer hid Choose files.
- The workspace passed `pnpm check` on Windows with 19 unit, 15 integration and 11 regression tests. Independent reviews covered the scenario matrix, recovery after failed control writes, local Blob lifetimes and keyboard focus.

## Keyboard and layout

FILE-010 passed in Chromium. Keyboard input opened the chooser, sent a reviewed selection and downloaded the same bytes. The long name and controls fit at 320 CSS pixels with doubled text. Both themes passed the automated accessibility scan in the selection and download states. Live status and visible focus assertions passed. Actual speech output remains unverified.

The first hosted run of FILE-010 reported a color contrast failure that the full local run missed. Holding button fades partway through the switch to Dark reproduced the same rule violation locally. Buttons now change color with the canvas. The file, invitation and workspace audits passed locally with the regression check in place.

## Open checks

Use a trusted HTTPS endpoint and a real iPhone with a Windows browser. Compare saved bytes in both directions, test large files and browser memory pressure, suspend and resume Safari, interrupt internet access while the local network stays up, and exercise VoiceOver and Narrator. Browser automation cannot establish those results. Keep the change open until verified.
