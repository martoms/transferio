# Changelog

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
