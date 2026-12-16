# Changelog

## [0.2.0] - Pre-Release - 2026-12-17

Transferio now sends files alongside text and reconnects verified devices after a browser refresh.

### Added

- Pair from the home screen with a QR code, invite link or eight-digit code. The new headline, illustration and favicon show what Transferio does.
- Confirm matching digits on your phone after scanning or opening a link. The computer connects automatically. For manual pairing, compare the security labels and enter the computer’s one-time PIN on the joining device.
- Choose several files, review the selection and select **Send files**. Track progress and delivery while continuing to exchange messages.
- Resume interrupted transfers from the last confirmed byte when both tabs stay open. Use **Save file** to download a copy or **Remove from Transferio** to free space and resume a waiting transfer.
- Refresh a connected tab to reconnect and recover messages, drafts and available files. **Start over** clears the local workspace after confirmation and creates a new invitation.
- Keep keyboard focus when extending an invitation and finish entering the other device’s code even if your invitation expires.
- Follow the pairing, messaging and file transfer steps in the README screenshot guide.

### Known limitations

- Use the current version on both devices for manual pairing, refresh recovery and file transfer. Keep invite links and QR codes private. Anyone with a valid link can confirm on the joining device.
- Files are limited to 50 MiB each. A tab can hold up to 100 MiB or 100 received files and up to 100 selected or queued files.
- Refresh recovery depends on temporary browser storage. A receiving tab may restart an unfinished file from the beginning. Save important files before closing a tab, disconnecting or starting over.
- Pairing and reconnection require signaling. A shared private network works best. There is no relay fallback or offline Windows companion.
- Physical iPhone and Windows file transfers, Safari suspension, memory pressure, real network interruptions, screen readers and 400% zoom still need hands-on verification.

## [0.1.0] - Pre-Release - 2026-12-15

The first Transferio pre-release connects two browser tabs for direct plain-text sharing.

### Added

- Pair devices using a QR code, invite link or eight-digit code. Compare the separate six-digit verification code and approve on both screens before sending.
- Use single-use invitations that expire after two minutes and can be extended when more time is needed.
- Send Unicode text in either direction over an encrypted direct connection. See delivery receipts and retry unconfirmed messages.
- Copy messages on request, select text manually when clipboard access is unavailable, and remove individual messages or clear local history.
- Attempt to reconnect an approved session after an interruption while both original tabs remain open.
- Use a responsive workspace with keyboard-accessible pairing, status feedback, and Light, Dark and System appearance settings.

### Known limitations

- Initial pairing requires a signaling service. A hosted setup requires HTTPS and Redis. Direct connections work best on a shared private network; networks that block them have no relay fallback.
- Messages are held in memory in each tab and are lost when that tab is reloaded or closed. Copy anything you need to keep.
- Messages are limited to 60,000 UTF-16 code units and 60 KiB including the encoded message envelope. Some text may reach the byte limit sooner.
- This release supports text only. File transfer and the offline Windows companion are planned separately.
- Physical iPhone and Windows testing, the hosted Redis path, real network interruptions, screen readers and 400% zoom remain to be verified before release.
