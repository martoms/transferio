# Transferio

Send text and files directly between two browsers. Scan the QR code with your phone, compare the six digits and tap **Codes match** on your phone. The computer connects automatically. No account, installation or computer camera required.

## Screenshots

**Pair your devices.** Scan, copy an invite link or enter a code. The example QR opens the [Transferio home page](https://transferio.martomz.com/). The numbers in these screenshots are examples.

![Transferio's dark desktop home screen with its text and file sharing headline, QR code and manual pairing controls](docs/screenshots/pairing.png)

**Confirm, send and review.** Verify the connection on your phone, send a message and check its receipt, or review selected files before sending.

<p>
  <a href="docs/screenshots/verify.png"><img width="32%" src="docs/screenshots/verify.png" alt="Compare six digits and confirm on the phone" /></a>
  <a href="docs/screenshots/messages.png"><img width="32%" src="docs/screenshots/messages.png" alt="A delivered message in the Text tab of Transfer history" /></a>
  <a href="docs/screenshots/review.png"><img width="32%" src="docs/screenshots/review.png" alt="Review file names and sizes and remove an item before sending" /></a>
</p>

**Receive and save.** Accept an incoming file and choose where to save it. Open History to see saved files and copy messages.

![Transfer history showing saved files, an image thumbnail and separate file and text counts](docs/screenshots/transfers.png)

## Try it locally

With Node 24 and pnpm 10.28.2, run `pnpm install --frozen-lockfile`, then `pnpm dev`. Open the same localhost URL in two browser windows. Paste the first window’s invite link in the second and confirm the matching digits there. If you use the eight-digit pairing code instead, compare the security labels. When they match, enter the first window’s six-digit PIN in the second. Send text with **Send** or Ctrl+Enter.

Development uses in-memory signaling. A phone needs a trusted HTTPS origin. The hosted endpoint requires private Redis settings described in the [architecture guide](docs/architecture.md). Initial pairing needs signaling. A shared private network works best. Networks that block direct traffic cannot use a relay. Release verification on a physical iPhone remains open.

## Share files

Use two current tabs. **Files** opens first. Drop files or choose them, review the list and select **Send files**. Switch to **Text** without losing your selection. Open **History** for file results and messages. Update older tabs to enable file sharing.

Choose **Accept and save** and pick a destination for each incoming file. Transferio writes as it receives. **Decline** skips to the next offer. In browsers without a save picker, **Accept and download** requests a download after receipt. Check your browser’s downloads and use **Save file** in History if needed. Removing a history entry leaves saved copies on disk.

There is no fixed transfer size limit. Free space and browser quotas apply. Keep both tabs open. Files over 50 MiB skip refresh recovery and large browser downloads need temporary local disk space. Each tab can hold 100 received entries and buffer up to 100 MiB of small downloads. Remove an entry to release space.

## Reconnect or start over

- Keep both tabs open during network interruptions. Transfers resume from the last byte the receiver accepted.
- Refreshing a connected tab tries to restore messages, drafts, selections and downloads. The browsers verify the original connection again before sending. Refreshing the receiving tab can restart an unfinished file from the beginning.
- **Disconnect** ends the session and discards unfinished transfers. You can still copy messages and save completed files until you leave.
- **Start over** asks before disconnecting and clearing this tab. It creates a new invitation. Copies saved to disk and the other device’s completed items stay there.

Recovery uses temporary browser storage. Closing a tab, blocked storage, a full cache or refreshing before a file finishes caching can lose data. Save important files and copy text you need to keep.

See the [pairing and text scenarios](openspec/changes/add-verified-text-transfer/specs) and [file scenarios](openspec/changes/add-resumable-files/specs/file-transfer/spec.md). The offline Windows companion is planned separately.

See the [changelog](CHANGELOG.md) for release notes and known limitations.

## Contribute

Use Node.js 24 and pnpm 10.28.2. Start from `develop`.

```sh
pnpm install --frozen-lockfile
pnpm spec:status
pnpm check
```

[Contributing](CONTRIBUTING.md) explains the Git workflow. Read the [architecture](docs/architecture.md), [interface guide](docs/styleguide.md) and [OpenSpec workflow](docs/ai-setup.md) before changing a capability.

The [verification matrix](evals/README.md) maps scenarios to planned evidence. See [checks](CONTRIBUTING.md#run-checks) for the local browser workflow and [pairing decisions](docs/decisions/002-pairing.md) for the security assumptions under review. GitHub Actions queues changes and stops a run at its first failed step.

Please use synthetic text and files in examples and issue reports. See [security reporting](SECURITY.md) for private disclosure.

[MIT license](LICENSE)
