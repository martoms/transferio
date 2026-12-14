# Verified text evidence

Use [the scenario matrix](verified-text.json) to distinguish planned checks from the observations below.

## Acceptance baseline

On Windows with Node 24, before client implementation, `pnpm exec playwright test tests/browser/transfer.spec.ts` reached the empty Vite page in Chromium. The first assertion timed out waiting for an image named “Invitation QR code”. The remaining steps were not reached. The test decodes a rendered QR in memory, opens it in another browser context, compares the digits, requires both approvals, sends text and checks a manual write to a synthetic clipboard. This exercises PAIR-001, PAIR-004, TEXT-001 and TEXT-004 without a physical scan.
