# Transferio

Send text and files directly between two browsers. Scan the QR code with your phone, compare the six digits and tap **Codes match** on your phone. The computer connects automatically. No account, installation or computer camera required.

## Screenshots

**Pair your devices.** Scan, copy an invite link or enter a code. The example QR opens the [Transferio home page](https://transferio.martomz.com/). The numbers in these screenshots are examples.

![Transferio's dark desktop home screen with its text and file sharing headline, QR code and manual pairing controls](docs/screenshots/pairing.png)

**Confirm and share.** Verify the connection on your phone, check message receipts and choose how to receive files.

<p>
  <a href="docs/screenshots/verify.png"><img width="32%" src="docs/screenshots/verify.png" alt="Compare six digits and confirm on the phone" /></a>
  <a href="docs/screenshots/messages.png"><img width="32%" src="docs/screenshots/messages.png" alt="A delivered message in the Text tab of Transfer history" /></a>
  <a href="docs/screenshots/review.png"><img width="32%" src="docs/screenshots/review.png" alt="Choose files to send immediately and adjust automatic acceptance" /></a>
</p>

**Receive and save.** History opens when a file or message arrives. Click a filename to view the file or the folder icon to locate it.

![Transfer history showing received files, an image thumbnail and separate file and text counts](docs/screenshots/transfers.png)

## Install on a phone

On the phone, tap **Scan QR** to connect to the invitation shown by another device. The browser asks for camera access only after you tap; if unavailable, enter the code instead. No scan frames are uploaded or stored.

Open Transferio over HTTPS, then use the browser's **Install app** or **Add to Home Screen** option. On iPhone, use Safari's Share menu. The first visit requires internet. After a successful online visit, the app can reopen offline; online invitations need the signaling service, but you can select Pair offline instead on the same private network. The service worker caches only the public application shell, never messages, files, pairing links or API responses. An update waits until existing app windows close before replacing the shell.

Android developers can also build an APK or AAB from the [Android launcher project](android/README.md). The Android app bundles the shared offline workspace, so its first launch can be offline. Online pairing opens the hosted app.
## Offline pairing

Select **Pair offline instead** on both devices. The already-loaded app can exchange an invitation and reply over an accessible private LAN without a signaling service. See [offline pairing](docs/offline-pairing.md) for the two-device steps and current limitations.

## Try it locally

With Node 24 or a later supported LTS release (required for the dense QR reader dependency) and pnpm 10.28.2, run `pnpm install --frozen-lockfile`, then `pnpm dev`. Open the same localhost URL in two browser windows. Paste the first window’s invite link in the second and confirm the matching digits there. If you use the eight-digit pairing code instead, compare the security labels. When they match, enter the first window’s six-digit PIN in the second. Send text with **Send** or Ctrl+Enter.

Development uses in-memory signaling. A phone needs a trusted HTTPS origin. The hosted endpoint requires private Redis settings described in the [architecture guide](docs/architecture.md). Online pairing needs signaling. A shared private network works best. Networks that block direct traffic cannot use a relay. Release verification on a physical iPhone remains open.

## Share files

Use two current tabs. **Files** opens first. Choose or drop files to send them immediately. Switch to **Text** to write a message. History opens on the first new arrival and stays on your selected tab if already open.

**Auto-accept transfers** starts checked. You can turn it off during verification or while connected. Automatic receipt requests a browser download. Check your browser’s Downloads if the file isn’t visible. History keeps received items for previews and removal, with no extra download action. With automatic receipt off, choose **Accept and save** for a direct write, **Accept and download** in browsers without a save picker, or **Decline**. Enabling automatic receipt leaves a pending manual decision intact, even across a same-tab refresh.

Click a filename or thumbnail to preview supported media and text locally. Use the PDF viewer link for PDFs. Other formats need a compatible app. The folder icon opens a browser file picker near the chosen destination or Downloads when supported. Browser settings can change the actual download location. For sent items or direct saves after refresh, locate the file manually. File picker selections here stay local. Removing an entry leaves saved copies on disk.

There is no fixed transfer size limit. Free space and browser quotas apply. Keep both tabs open. Files over 50 MiB skip refresh recovery and large browser downloads need temporary local disk space. Each tab can hold 100 received entries and buffer up to 100 MiB of small downloads. Remove an entry to release space.

## Reconnect or start over

- Keep both tabs open during network interruptions. Transfers resume from the last byte the receiver accepted.
- Refreshing a connected tab tries to restore messages, drafts, queued files and downloads. The browsers verify the original connection again before sending. Refreshing the receiving tab can restart an unfinished file from the beginning.
- **Disconnect** ends the session and discards unfinished transfers. You can still copy messages and save completed files until you leave.
- **Start over** asks before disconnecting and clearing this tab. It creates a new invitation. Copies saved to disk and the other device’s completed items stay there.

Recovery uses temporary browser storage. Closing a tab, blocked storage, a full cache or refreshing before a file finishes caching can lose data. Save important files and copy text you need to keep.

See the [pairing and text scenarios](openspec/changes/add-verified-text-transfer/specs) and [file scenarios](openspec/changes/add-resumable-files/specs/file-transfer/spec.md). The [Windows desktop companion](https://github.com/martoms/transferio-desktop) is developed in a separate repository.

See the [changelog](CHANGELOG.md) for release notes and known limitations.

## Contribute

Use Node.js 24 and pnpm 10.28.2. Start from `develop`.

```sh
pnpm install --frozen-lockfile
pnpm spec:status
pnpm check
```

New here? [Start with your first pull request](CONTRIBUTING.md#your-first-pull-request), or [report a bug or suggest a feature](https://github.com/martoms/transferio/issues/new/choose). Read the [architecture](docs/architecture.md), [interface guide](docs/styleguide.md) and [OpenSpec workflow](docs/ai-setup.md) before changing a capability.

The [verification matrix](evals/README.md) maps scenarios to planned evidence. See [checks](CONTRIBUTING.md#run-checks) for the local browser workflow and [pairing decisions](docs/decisions/002-pairing.md) for the security assumptions under review. GitHub Actions queues changes and stops a run at its first failed step.

Please use synthetic text and files in examples and issue reports. See [security reporting](SECURITY.md) for private disclosure.

[MIT license](LICENSE)
