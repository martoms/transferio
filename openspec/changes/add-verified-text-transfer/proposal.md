## Why

Moving a link, an address or a snippet from an iPhone to a Windows PC should take one scan. Neither device needs an account. A PC without a webcam must work. Owners should know exactly which other device is receiving their text.

## What Changes

- Create a one-use invitation on the computer and let the phone join by QR, link or short code.
- Explain text and file transfer beside the QR. Confirm the connection on the joining device and finish automatically on the host.
- Send text explicitly over a direct, encrypted connection. Copy received text from the dashboard.
- Support a keyboard and screen reader throughout, including the no-camera path.
- Recover the verified session across interruptions and same-tab refreshes. Allow a deliberate reset.

## Capabilities

### New Capabilities

- `device-pairing`: Invitation, mutual verification, direct connection and recovery.
- `text-transfer`: Plain-text messages, receipt, copy, removal and lifecycle.
- `accessibility`: Accessible pairing, controls, themes and status changes.

### Modified Capabilities

None. This is the first product change.

## Impact

The browser needs HTTPS and a temporary signaling service. The service can observe request timing and network addresses. File bytes, messages, filenames and session secrets stay off that service. No TURN, account, cloud inbox or durable transcript is introduced.

File transfer and the Windows companion are separate changes. A live network is required for initial pairing and may be needed for reconnection.
