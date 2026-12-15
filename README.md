# Transferio

Send files and text between a phone and a computer. The goal is one scan, two confirmations and a direct connection between browsers.

**Status** · The first change covers verified pairing and text sharing. See the [active proposal](openspec/changes/add-verified-text-transfer/proposal.md) for scope and [acceptance scenarios](openspec/changes/add-verified-text-transfer/specs). Resumable files and an offline Windows companion follow separately.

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
