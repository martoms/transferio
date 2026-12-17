# Proposal

## Why

Moving a photo or a PDF between a phone and a PC should use the same verified connection as sending a link. A brief outage should not mean starting the file over.

## What Changes

- Select multiple files, review them locally and send deliberately in either direction.
- Require per-file acceptance. Stream to a chosen destination or request a browser download, then show results in history.
- Bound memory, pause when full and resume from the receiver's confirmed position after reconnection.

## Capabilities

### New Capabilities

- `file-transfer`: Direct delivery, queue limits, recovery and local file controls.

### Modified Capabilities

None. Keep pairing, text and clipboard behavior independent.

## Impact

Use the existing encrypted channel. Support a short, tab-local handoff across reload. No server payloads, persistent inbox, unsolicited downloads or directory sharing. Offline pairing via a Windows helper needs a separate trust and distribution design.
