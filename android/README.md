# Transferio for Android

Transferio opens a small **packaged** start screen. It runs on the first launch without an internet connection.

- **Scan QR** scans an online Transferio invitation. The app validates the complete official HTTPS origin, path, and invitation format before handing it to the hosted workspace in a browser. An unrelated QR is not opened.
- **Online workspace** opens the existing hosted app using a Trusted Web Activity (TWA) or a browser Custom Tab. This path needs internet signaling for new connections.
- **Pair offline** loads the exact same offline web UI and WebRTC protocol from the installed APK, not a remote URL. On one device create an invitation. On the other choose Join and scan the invitation. Scan the returned reply on the first device, compare digits, and confirm on both screens. No cloud lookup or certificate installation. A shared, reachable Wi-Fi/Ethernet LAN or hotspot is still necessary; isolated guests cannot connect. The peer must have the same offline protocol in its app or already-cached PWA. Two devices with no network path cannot exchange files from a code alone.

## Security and storage

The bundled page runs at Android's isolated HTTPS app-assets origin. Its renderer serves only allowlisted packaged assets; it cannot navigate to external sites, inherit browser cookies or use cleartext HTTP. Service workers are unnecessary in this renderer. The camera is optional and requested only when scanning. Only the video resource on the bundled origin is granted; microphone is not requested. Manual codes remain available when the camera is denied. Online browser permissions and local WebView permissions are separate.

Uploads use Android's system file picker. Downloads use Android's Create document dialog with bounded, flow-controlled chunks rather than copying an entire file across the bridge. No broad storage permissions, custom certificates or firewall changes are necessary. If a save is canceled/interrupted, retry the received item in History; a provider may leave a partially written file at a destination the user explicitly chose. Keep the app foregrounded during transfers. No sensitive cookies, codes, received content or signing credentials belong in logs.

## Build and verify

Install the repo-pinned pnpm and a supported Node version, JDK 17+ and Android SDK platform 36. Set ANDROID_HOME and JAVA_HOME. At the repository root run `pnpm install --frozen-lockfile`. The Gradle variant task builds and packages local web assets with their notices automatically; there is no Vite server inside the APK.

- `android/gradlew -p android :app:bundleRelease` (Windows: `android\gradlew.bat -p android :app:bundleRelease`) produces an unsigned release bundle. Do not add signing keys or passwords to source control.
- `node tools/build-android-web.mjs` and `node tools/test-android-web.mjs` check cold packaged start, scan controls, offline pairing, text and byte-checked file transfer using two isolated Chromium contexts (one on the app-assets origin). Install the Playwright Chromium version matching the lockfile before the test. This is not a physical Android camera, WebView permission, or system document-picker test.
- Produce the distributable debug APK via GitHub Actions **from develop only**. Do not trust the debug package/certificate on the production website.

## GitHub debug builds

The **Transferio Android Debug** workflow only builds `refs/heads/develop`. Dispatch it for develop, or (while the workflow has not yet reached the default branch) push an intentional develop commit whose message includes `[android-debug]`. Other pushes do not build Android. The downloadable artifact contains the APK, its SHA-256 and the source commit for three days. The runner uses its local debug signer; do not treat it as a release signer.

## Distribution and device checklist

Verify the release app ID and version. After signing, use the Play app-signing certificate SHA-256 (not the upload key) in the production origin's Digital Asset Links for the release package only. Without this association, supported browsers open a Custom Tab with the address bar; that is not an offline pairing error. No production association file or signing credentials are provided here.

On a real Android handset: (1) cold launch with WAN off but Wi-Fi/hotspot still on; (2) create and join from each platform in turn; (3) scan the invitation and reply, confirm both displays, send and save a file in both directions and compare bytes; (4) deny camera and use the manual route, cancel the file picker, retry from History, then leave and reenter; (5) repeat online with a real hosted invitation. No connected handset or configured emulator is implied by a passing desktop-browser or Gradle test.

References: [Local assets in WebViews](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content), [Android system document picker](https://developer.android.com/training/data-storage/shared/documents-files), [Trusted Web Activities](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start), [Digital Asset Links](https://developer.android.com/training/app-links/configure-assetlinks).
