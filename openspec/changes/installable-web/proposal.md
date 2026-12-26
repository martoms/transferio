## Why
Let people install the existing Transferio website and reopen its interface without a connection. Keep transfers and their contents out of the public application cache.
## What Changes
- Installable branded web manifest, a versioned app shell and a clear offline start state.
- A thin Android Trusted Web Activity build target; no Play release or new mobile transport.
## Capabilities
### New Capabilities
- `installed-workspace`: installation, static shell caching and Android packaging.
## Impact
Web build and launch; desktop WebView2 and normal browser sessions continue to use existing pairing.
