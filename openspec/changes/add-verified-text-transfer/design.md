## Context

Two people holding a phone and a PC, or one person using both, should be able to confirm they have the intended peer. An invitation is a way to ask to connect. The circles of trust are the two running tabs. Anyone who photographs the QR can request access, and network location cannot establish identity.

## Goals / Non-Goals

- One phone scan, mutual verification, explicit plain-text sending and manual copying.
- Prioritize a shared network. Make no promise of proving proximity.
- Avoid accounts, content relays, cross-tab identity, durable messages and PC camera access.
- Keep resumable files and the Windows companion for subsequent proposals.

## Decisions

### Pairing and verification

Serve a React and TypeScript workspace from Vercel. Use short-lived Node functions backed by Redis to create, claim and exchange signaling messages. Keep the high-entropy invitation in a URL fragment. Consume it locally and remove it from browser history. Resolve a separate short code through throttled lookups. Enforce one atomic claim across all entry points. Default invitation lifetime is two minutes, with accessible extensions. Delete claimed setup state after connection or expiration.

Use browser cryptography to protect setup messages. Compare a short authentication string bound to both negotiated WebRTC certificate fingerprints, in host and guest order, before allowing content. Neither side may bypass the peer's explicit confirmation. Rate-limit claims and lookups, bound request sizes and keep credentials server-side. Use no camera API on the computer.

### Implementation decisions for review

An eight-digit code locates a room. All entry paths use the same digest of the code. Brute force can recover a short number, so it conveys no trust. A QR or link additionally carries a random 256-bit key in its fragment. Both browsers exchange ephemeral P-256 public keys. Derive an AES-GCM key from ECDH using HKDF, mixing in the link key for link joins. A typed code uses no link key. Encrypt both descriptions with direction-specific associated data. See the [threat model](../../../docs/decisions/002-pairing.md) for the limits of this approach.

Warn once when 30 seconds remain. Each of ten extensions adds 120 seconds to the same unclaimed invitation. Never extend the claim window after it closes. A claim starts a separate setup deadline. An approved connection has no expiry.

After local removal or clear, retain only received IDs for the live pair. A retry gets another receipt without another entry. Forget IDs and recovery material together when trust ends.

### Live session

Use an ordered, reliable WebRTC data channel. Restrict signaling to connection setup and recovery. Payloads, filenames, secrets and invitations must stay out of diagnostics, web caches and service analytics. Prefer local candidates, allow direct connectivity assisted by STUN, and configure no TURN servers. An invitation timeout must never expire a verified channel.

Exchange an ephemeral recovery secret within the verified channel. If both tabs survive, retry transient connectivity loss first. When renegotiation is necessary use fresh short-lived signaling state, prove continuity with the shared secret and a fresh challenge, and fail closed on mismatch. Forget credentials on explicit disconnect and page teardown. A hard tab close may only be detectable as a network loss by the peer.

### Messages

Use versioned envelopes and validate every incoming message. Carry text, identifiers and acknowledgements in the data channel. Deduplicate retries. Treat message strings as untrusted plain text. Require a user gesture for clipboard writes. No transcript in IndexedDB or local storage. Warn before discarding completed items in the app. Browsers may skip close warnings on mobile.

## Risks / Trade-offs

- A guest network can block peers. Explain how to retry on a shared private network.
- Safari can suspend or discard a tab. A discarded tab must pair again.
- A blocked clipboard API requires manual selection. Keep the original text visible.
- An attacker with an invitation could race the intended guest. Reject or regenerate if the codes do not match.

## Migration Plan

No existing users or stored data. Verify against a preview with synthetic content before a release PR. Roll back the client and signaling endpoints together if protocol compatibility breaks.
