# Direct offline pairing (development)

The offline entry is `/#offline`. It chooses the local flow before starting the normal network mailbox; the fragment itself carries no credentials. Both clients must already have the web client available over a secure origin (e.g. an installed/cached PWA or a desktop-bundled client). On a fresh phone with no internet or locally trusted web app, a QR cannot fetch the application. The devices need a mutually reachable network and compatible WebRTC browsers. There are no STUN, TURN, external signaling or relay servers in this mode. Do not turn off a firewall or change trust settings to bypass a blocked route.

## In-person exchange

1. Open **Pair offline** on both devices. Select **Create offline invitation** on one and **Join offline invitation** on the other.
2. On the second device, tap **Scan QR** and scan the first screen. It generates a **reply**; tap **Scan QR** on the first device and scan the reply. Either direction also accepts full manual codes. An invitation alone cannot convey the second device's network candidates. The short online locator is not an offline address. A client without a usable camera needs a separate trusted way to import the full text. Extremely large codes fall back to text rather than an unreadable QR.
3. Compare the six digits on both screens. Both people must approve before text or files are enabled. Decline mismatches. Keep both tabs open; this offline flow has no cloud recovery after a refresh.

The `TIO1` text is an application exchange, **not** a navigable URL. It contains transient network addresses and ICE setup data, so keep it private. Do not post it, include it in support logs or save screenshots of real invitations. Sharing the code is deliberate; camera frames never need a server. The session identifier and five-minute expiry match the offer and answer. Codes use complete, one-media-section WebRTC data descriptions; the browser negotiates DTLS and SCTP. Shared Transferio handshake, per-transfer decisions, UI, and text/file protocol are unchanged. This is not network discovery or a new encryption scheme.

## Engineering verification

`pnpm install --frozen-lockfile && pnpm build && pnpm test:offline` starts a **loopback-only** production-mode preview. The test creates separate browser contexts, reports offline status, forbids server signaling/external requests, checks there are no configured ICE servers, exchanges and decodes real offer/answer QR images when they fit, verifies that one approval cannot share content, then compares a downloaded file byte-for-byte and sends text back. A second test launches the cached app with browser networking disabled, then restores a usable LAN while blocking all uncached HTTP. It feeds both displayed QRs as synthetic video through the actual scanner, verifies the cameras stop, confirms both devices, and receives text. These tests do not substitute for a physical WAN-disconnected handset test. Never upload artifacts containing invitation data.

Physical release checks: Android Chrome/PWA and Android app browser, Windows WebView2, iOS Safari/PWA; scan both directions on real cameras; retry/permission-denied/manual text; home LAN without WAN, phone hotspot, and blocked guest Wi-Fi; native packaging first launch and cached-web offline launch; phone-to-phone and phone-to-desktop transfer. Browser mDNS policies, wireless isolation, firewalls or missing LAN address candidates may prevent a direct path. This conservative implementation accepts private/link-local IPs and scoped mDNS hostnames and deliberately excludes public, relayed and server-reflexive candidates. Don't interpret same Wi-Fi as proof of reachability.

Reference: [WebRTC specification](https://www.w3.org/TR/webrtc/).
