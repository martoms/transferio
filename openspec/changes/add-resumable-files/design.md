# Design

## Context

Use one approved ordered WebRTC channel with the existing proof and recovery handshake. Only the original two tabs negotiate transient state. Require version 2 readiness for file acceptance and decline. Treat all peer data as untrusted, including filenames and lengths.

## Goals / Non-Goals

Keep text available during transfers. No upload service, permanent inbox, automatic opening, or access to the recipient's save location.

## Decisions

- Advertise file support after verification. Older clients ignore unknown envelopes and keep text. Use a queue in each direction and one outstanding batch per direction. Each batch contains up to eight chunks. Request the next batch after accepting or writing the previous batch. Use 32 KiB slices in bounded JSON frames to fit the current channel. This favors predictable memory and room for text over peak throughput.
- Reserve the full offered size against 100 MiB of received data before requesting any bytes. Use safe integer offsets with no product size ceiling. For larger fallback downloads, stage on browser-managed disk, subject to available quota. Cap each list at 100 entries so even empty files cost a slot. At capacity hold one offer until removal. Saving never frees space. Only buffered downloads count toward the byte limit. All results use safe basenames.
- After authenticated recovery, repeat the active offer. Only resume matching metadata and the exact receiver offset. Retain completed incoming IDs for this session so removal survives a repeated offer. Invalidate pending reads and discard partial transfers at end of trust. Never send metadata to signaling.

## Accept and save

Automatically accept new offers from the verified tab as browser downloads. Keep the checkbox preference through same-tab recovery. When unchecked, hold each new offer until the recipient chooses a destination or accepts a download. Changing the setting does not override a pending decision. Decline or a failed write ends that offer and releases the queue. A canceled picker leaves the choice open. Wait for each batch write before requesting more data. Only acknowledge a disk save after close. Keep just its display metadata. Abort unfinished writes on teardown. A tab reload requires a new destination for any unfinished transfer. For browsers without a picker, request one download on completion. History retains its buffered copy for previews and removal without offering a second download action.

## Workspace

Choosing or dropping files sends them immediately. Never send unsent selections from an earlier client on reload. A new completed incoming file or message opens closed History on its own tab. Keep an already open tab stable. Opening a file requires a gesture. Use typed media, literal text or PDF previews and keep untrusted active content inert. Use a local file picker to browse the destination where supported. No access to OS paths, automatic launching, or persistence of handles.

## Refresh

Use a bounded, encrypted browser cache for queued and completed bytes with keys scoped to the original tab. Restore only on a recent reload of a verified session. Remove copies on removal, reset or disconnect. Explicitly surface unavailable copies. A receiver without its partial bytes requests a restart from zero only after authenticated reconnection. Keep the original IDs for receipt reconciliation.

## Risks / Trade-offs

Blob construction and encoding need extra memory beyond the payload limit. Browser eviction ends recovery. Test foregrounding, download behavior and upper bounds in Safari before raising limits. A buffered delivery receipt cannot prove a save.

## Migration Plan

Deploy both clients together when ready. Roll back to text-only clients by refreshing both tabs after saving wanted files. No migration or server changes.
