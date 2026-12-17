# 003. Browser transfer defaults for follow-up

These working choices reflect the delegated review of pairing, accessibility and plain-text sharing, plus the new file scenarios. Revisit them after hands-on use. The original pre-implementation review remains historical and incomplete.

## Pairing and availability

- Review the [admission model](002-pairing.md). QR and link joins use a 256-bit secret in the fragment. Confirm on the joining device. The host responds automatically. Manual joins use a separate security label and one-time PIN after the eight-digit lookup.
- A connected tab attempts a two-minute, single-use handoff on reload. Review the 200 MiB temporary encrypted cache budget per tab, storage failure messaging and the distinction between Disconnect and Start over on a shared computer.
- Warn once per expiry window at 30 seconds. Allow ten two-minute extensions to the same unused invitation. With the original two minutes, that permits up to 22 minutes. Show when extensions run out.
- Keep approved tabs connected without a session timer. Use host candidates only. This avoids an external address discovery service and limits connectivity on isolated networks. Pairing and fresh negotiation still need signaling. Offline pairing belongs to the Windows companion.

## Delivery and retention

- Keep each text message within 60,000 UTF-16 code units and 60 KiB including JSON encoding. Leave larger drafts editable. A future change could define chunking if needed.
- Keep only receipt IDs for removed incoming items until trust ends. An outstanding retry can then receive an acknowledgment without restoring removed content.
- Send on selection or drop. Auto-accept files in a verified tab unless the receiver opts out. Preserve pending manual decisions through reload. A direct save receipt follows stream close. Fallback receipts confirm assembly and the browser handles download requests.
- Limit small buffered downloads to 100 MiB per tab. Above 50 MiB use disk storage and skip reload caching. Cap received entries and queued files at 100 each. Retain the latest 100 outgoing results. These counts also bound lists of empty files. Test mobile memory pressure before raising limits.
- Use 32 KiB chunks with up to eight in flight in each direction. This trades throughput for predictable buffering and room for messages. Resume at a receiver-confirmed offset in the same approved session only. See the [file design](../../openspec/changes/add-resumable-files/design.md).

## Follow-up

Review [text evidence](../../evals/verified-text-results.md) and [file evidence](../../evals/files-results.md) before archiving either change. Confirm accessibility, real network loss and phone download behavior independently.
