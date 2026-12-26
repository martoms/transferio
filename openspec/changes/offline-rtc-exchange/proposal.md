## Why
People on a private LAN should not need an internet signaling service to pair two already-loaded Transferio clients.

## What Changes
Add an explicit offline session route with a manual offer and return answer, transport codes represented as QR or pasted text, direct WebRTC, and mutual confirmation. Never treat a cached app shell or one scanned code as proof that a connection exists.

## Impact
A separate transport bootstrap in the existing web project. Online signaling, hosting, Android signing and operating system trust remain unchanged.
