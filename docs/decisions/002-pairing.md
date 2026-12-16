# 002. Trust in a two-tab session

**Status** · Working defaults for review before release. See the [active design](../../openspec/changes/add-verified-text-transfer/design.md).

## What each party knows

- A trusted HTTPS origin supplies both browser clients. An attacker controlling that origin, browser extensions, the OS or either endpoint can read data. The app cannot prevent a recipient from saving, photographing or copying it.
- A phone camera opens a link containing a room code and 32 random bytes after the fragment marker. Strip the fragment immediately. Pasted links must use this origin. Links can escape via camera history or an intentional copy. Never forward them to analytics.
- A guest with only the eight-digit code sends the same SHA-256 room locator as a link guest, plus a fresh public key. The locator is enumerable. An attacker who guesses it can race a legitimate claim or occupy a room. Throttle requests per source and accept only one claim atomically. Cancel and create a new invitation after an unexpected claim.
- The signaling service sees network metadata, hashed room locators, rate counters, temporary mailbox authorizations, public keys and encrypted setup envelopes. Redis holds temporary state. Client private keys, the fragment key, recovery key and transferred content stay out. No request bodies in diagnostics. Use a trusted proxy for source addresses.
- Derive an ephemeral setup key with [Web Crypto ECDH](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey) and HKDF. Mix the fragment secret into link joins. A numbered join has no pre-shared secret. A malicious signaling service could substitute public keys and learn connection details in that mode. It can always deny service.
- Establish an ordered [WebRTC data channel](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels). Bind the comparison to the two DTLS fingerprints in host-first order and fresh random contributions committed before reveal. Abort on mismatch or protocol errors. Manually comparing six digits reduces substitution risk but human error and chance remain. Neither code proves proximity. Review the [SDP identity risks](https://www.rfc-editor.org/rfc/rfc8844.html) before release.

## Lifetime and recovery

An unused invitation lasts two minutes. A single action adds two minutes, up to ten times, without changing the QR, code or link. Warn at 30 seconds and keep the action available earlier for [adjustable timing](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html). Expiry, cancellation and a winning claim close admission. Cleanup is best effort on tab exit, backed by expiry.

Derive the recovery key after both approval records. Reuse a surviving channel first. Otherwise derive a private rendezvous locator and authenticate a fresh negotiation with that key and fresh challenges. Never accept a replay as proof of continuity. On disconnect or replacement forget the key, channel and receipt IDs. A peer can mistake abrupt closure for network loss. A suspended browser can miss a warning. A discarded tab may need to pair again.

Text and receipts travel directly. A receipt means acceptance by the other tab. A removed entry leaves only its ID until that session ends. Completed items survive disconnect in memory. The app asks before clearing or replacing history. Clipboard access requires an explicit action and can fail. Allow selection instead.

Only a verified tab can write the one-use recovery record on page exit. The next page consumes it and restores only on reload within two minutes. Session storage holds the recovery key, draft, transcript, receipt IDs, file metadata and a separate key for encrypted file copies. A browser can preserve session data beyond tab closure. The time check limits reuse by the app and cannot guarantee physical erasure. Use Start over before leaving a shared computer. Blocked storage, eviction or an unfinished cache write can prevent recovery. Standard navigation and new invitations start fresh.

## Verification limits

For QR and pasted links, compare the six digits and confirm on the guest. Anyone with the link can act as the guest and authorize the connection. Keep the QR private and cancel unexpected requests. The host responds automatically after a valid guest approval. It never sends files or messages without a separate user action.

For manual joins, compare the transcript-derived security label on both devices before entering the independent host PIN on the guest. The guest binds its answer to the transcript. The host permits one attempt in two minutes. Include the PIN in the key derivation. A short PIN alone cannot protect against offline guessing by an active intermediary. The independent label comparison matters. Prefer QR or a private link. Use the current version on both sides for manual pairing.

Both roles exchange a role-bound HMAC over the fresh transcript before enabling content. Loss of the last proof permits only a fresh authenticated handshake with that provisional key. A guest rejects a changed join mode. Navigation to a new fragment clears it from the current address immediately and asks before replacing the pairing.

Use synthetic text. Check Windows and a physical iPhone on a private network over HTTPS. Verify loss of internet on an established LAN path, isolated guest networks, Safari suspension, VoiceOver, Narrator and clipboard denial. No TURN fallback. A working LAN path can survive a WAN outage, while new setup or recovery may require internet. A local automated test cannot establish device support or guarantee a secure deployment.
