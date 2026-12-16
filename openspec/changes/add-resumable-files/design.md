# Design

## Context

Use one approved ordered WebRTC channel with the existing proof and recovery handshake. Only the two original tabs own transient state. Treat all peer data as untrusted, including filenames and lengths.

## Goals / Non-Goals

Keep text available during transfers. No upload service, permanent inbox, automatic opening, or access to the recipient's save location.

## Decisions

- Advertise file support after verification. Older clients ignore unknown envelopes and keep text. Use a queue in each direction and one outstanding chunk per direction. A receiver asks for the next offset only after accepting a whole chunk. Use 32 KiB slices in bounded JSON frames to fit the current channel. This favors predictable memory and room for text over peak throughput.
- Reserve the full offered size against 100 MiB of received data before requesting any bytes. Skip files above 50 MiB. Cap each list at 100 entries so even empty files cost a slot. At capacity hold one offer until removal. Saving never frees space. Received files use a download gesture and a safe basename.
- After authenticated recovery, repeat the active offer. Only resume matching metadata and the exact receiver offset. Retain completed incoming IDs for this session so removal survives a repeated offer. Invalidate pending reads and discard partial transfers at end of trust. Never send metadata to signaling.

## Refresh

Use a bounded, encrypted browser cache for selected, queued and completed bytes with keys scoped to the original tab. Restore only on a recent reload of a verified session. Remove copies on removal, reset or disconnect. Explicitly surface unavailable copies. A receiver without its partial bytes requests a restart from zero only after authenticated reconnection. Keep the original IDs for receipt reconciliation.

## Risks / Trade-offs

Blob construction and encoding need extra memory beyond the payload limit. Browser eviction ends recovery. Test foregrounding, download behavior and upper bounds in Safari before raising limits. A delivery receipt means the other tab has the file in memory. It cannot prove a save.

## Migration Plan

Deploy both clients together when ready. Roll back to text-only clients by refreshing both tabs after saving wanted files. No migration or server changes.
