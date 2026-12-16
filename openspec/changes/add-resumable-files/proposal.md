# Proposal

## Why

Moving a photo or a PDF between a phone and a PC should use the same verified connection as sending a link. A brief outage should not mean starting the file over.

## What Changes

- Select multiple files, review them locally and send deliberately in either direction.
- Accept files on the verified tab, show progress and allow explicit local saving and removal.
- Bound memory, pause when full and resume from the receiver's confirmed position after reconnection.

## Capabilities

### New Capabilities

- `file-transfer`: Direct delivery, queue limits, recovery and local file controls.

### Modified Capabilities

None. Keep pairing, text and clipboard behavior independent.

## Impact

Use the existing encrypted channel. Support a short, tab-local handoff across reload. No server payloads, persistent inbox, automatic downloads or directory sharing. Offline pairing via a Windows helper needs a separate trust and distribution design.
