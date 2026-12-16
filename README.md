# Transferio

Send text and files directly between a phone and a computer. Scan once, compare the digits and confirm on both screens. No accounts or PC camera.

## Try it locally

With Node 24 and pnpm 10.28.2, run `pnpm install --frozen-lockfile`, then `pnpm dev`. Open the same localhost URL in two browser windows. Enter the first window’s eight-digit code in the second. Compare the separate six digits and confirm on both screens. Send with the button or Ctrl+Enter. Copy anything you need before closing the tab.

Development uses in-memory signaling. A phone needs a trusted HTTPS origin. The hosted endpoint requires private Redis settings described in the [architecture guide](docs/architecture.md). Initial pairing needs signaling. A shared private network works best. Networks that block direct traffic cannot use a relay. Release verification on a physical iPhone remains open.

## Share files

Pair two current tabs, choose one or more files and review the selection. Only **Send files** sends them. Text and Ctrl+Enter work independently. A peer running the older text-only version needs to update and pair again to use files.

Each file can be up to 50 MiB. The recipient can hold 100 MiB or 100 files in a tab. **Save file** requests a local download. **Remove from Transferio** frees space and lets a paused queue continue. Save anything you need before removing it, reloading, closing the tab or pairing again.

Keep both tabs open during an interruption. An authenticated reconnect resumes from the last byte the receiver accepted. Disconnecting clears unfinished transfers. A browser may discard a background tab, especially on mobile.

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
