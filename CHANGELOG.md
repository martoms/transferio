# Changelog

## [1.1.2] - 2026-12-30

Web maintenance and security patch.

### Added

- A Source on GitHub link in the workspace footer for users and contributors.
- Contributor onboarding, private vulnerability reporting guidance, and a documented production release checklist.

### Security and maintenance

- Automated source scanning on pull requests and weekly dependency inventory audits.
- Updated compatible development-tool dependencies and made Graphify source-file validation more robust.
- Kept the release scoped to the production web branch.

### Known limitations

- This release does not publish a new Android app or Windows installer.

## [1.1.1] - 2026-12-17

Received files still download automatically. History keeps them for previews and removal without another download action.

### Changed

- Removed the redundant **Save file** action from received-file History. Automatic browser downloads still start when files arrive; History keeps previews and removal controls.
- Updated the screenshot and download guidance. If a browser blocks a download, check its Downloads view or permission settings.

### Known limitations

- Browser policies may block or prompt for downloads. Large automatic downloads use temporary browser storage and depend on available quota.
- Preview support depends on the browser and file format. Other files need a compatible app. Files over 50 MiB skip refresh recovery. Keep both tabs open until transfers finish.

## [1.1.0] - 2026-12-17

Choose or drop files to send them immediately. The receiving browser requests a download automatically, and History opens when a file or message arrives.

### Added

- **Auto-accept transfers** starts checked. Turn it off before pairing or while connected to review new files and choose where to save them.
- Click a filename or thumbnail in **History** to view supported files locally. Use the folder icon to browse for the file without sending it.
- Keep a file awaiting manual approval pending through a same-tab refresh, even if automatic acceptance was turned back on for future files.

### Changed

- Removed the extra **Send files** step. Text still uses **Send** or Ctrl+Enter.
- Closed History opens on the incoming file or message. An open panel keeps its current tab.
- Refreshed the screenshots and guide for pairing, sending and reviewing transfers.

### Known limitations

- Browsers may ask for download permission or block multiple downloads. Check Downloads or use **Save file** in History. Large automatic downloads use temporary browser storage and depend on available quota.
- A website can suggest a folder in a supported file picker. It cannot reveal a specific download in Explorer or Finder. Sent files and direct saves after refresh may need manual location.
- Preview support depends on the browser and file format. Other files need a compatible app. Files over 50 MiB skip refresh recovery. Keep both tabs open until transfers finish.

## [1.0.0] - 2026-12-17

Transferio now asks you to accept each file before the transfer begins. Choose where to save it and the browser writes it as it arrives.

### Added

- Open **Files** by default. Drop files or choose them, review your selection and send. Switch to **Text** without losing a draft or a selection.
- Accept or decline each incoming file. Browsers with a save picker can write directly to a chosen destination. Other browsers request a download after acceptance and keep a manual save option in **History**.
- Open the right-hand **History** panel for file and message counts, delivery results, media previews and file-type icons. Hover over or focus a filename to see it in full.
- Share a public homepage preview with Transferio’s logo and device illustration. The homepage now includes search metadata, structured data and a sitemap.

### Changed

- Removed the fixed 50 MiB transfer limit. Send up to eight chunks per request to reduce network round trips. Interrupted connections can resume within a batch.
- Updated the screenshot guide for sending, accepting and reviewing transfers.

### Known limitations

- Use the new version on both devices for file sharing. Keep both tabs open and stay on a network that permits direct communication. Initial pairing and reconnection still need signaling.
- Free disk space, browser storage quotas and download permissions apply. Files over 50 MiB skip refresh recovery. Large fallback downloads use temporary browser storage. Check that the download finished before removing it from History.
- History retains up to 100 received entries. Buffered smaller downloads share a 100 MiB budget. Removing an entry leaves separately saved files on disk.
- Media previews depend on browser format support. After refresh, direct saves keep their history details without retaining access to the saved file.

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
