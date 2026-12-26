## Why
Android users need a visible scanner before the website deploys, and a local workspace that can start without downloading a page.

## What Changes
- Package the web UI at build time and serve it from the app's HTTPS asset origin. Keep online transfers on the canonical site in the user's browser via the trusted activity.
- Allow scanning only on demand, restrict local file access to system pickers, and require confirmation before replacing an active workspace.
- Expose the direct offline mode only in builds containing the shared offline offer/answer implementation.

## Capabilities

### New Capabilities
- `android-local-workspace`: Trusted packaged launcher and local file and camera handling.

### Modified Capabilities
- None.

## Impact
Android app and its build inputs only; no hosting configuration, backend or production changes.
