# Transferio for Android

This small Trusted Web Activity (TWA) opens the existing hosted Transferio app in a compatible browser. It does not fork the UI, embed a development server, grant native network/file/camera access, or act as an offline companion. A first launch needs internet. The PWA shell becomes available offline after an online visit and successful service-worker installation in that browser. **A new web pairing still requires the signaling service.** Tap **Scan QR** in the mobile workspace and grant the browser camera access, or use the phone camera or manual code. Scanned frames never leave the device. The wrapper delegates camera permission to its supporting browser.

## Build without publishing

Install JDK 17+ and Android SDK platform 36. Set ANDROID_HOME and JAVA_HOME, then from this directory run:

- Windows: `gradlew.bat :app:assembleDebug` (APK) or `gradlew.bat :app:bundleRelease` (unsigned release AAB).
- macOS/Linux: `./gradlew :app:assembleDebug` or `./gradlew :app:bundleRelease`.
- Outputs: `app/build/outputs/apk/debug/app-debug.apk` and `app/build/outputs/bundle/release/app-release.aab`.
- Debug has the separate package `com.martomz.transferio.debug`. The Android toolchain uses a local development signing certificate by default. No production key is created or stored by this repo. There is no automatic Android publish step.

## GitHub debug builds

The **Transferio Android Debug** workflow only builds `refs/heads/develop`. Dispatch it for develop, or (while the workflow has not yet reached the default branch) push an intentional develop commit whose message includes `[android-debug]`. Other pushes do not build Android. The downloadable artifact contains the APK, its SHA-256 and the source commit for three days. The runner uses its local debug signer; do not treat it as a release signer.

## Before distributing

1. Deploy the PWA to the intended HTTPS web origin through the normal reviewed web release. This launcher intentionally opens **https://transferio.martomz.com/**, not a PR preview. Confirm the app works in Chrome, can be installed from the browser menu and can reopen offline after an online visit.
2. Confirm the release application ID, version and Play requirements. Sign the release bundle with your upload key via your usual secure release process. Never commit keys or passwords.
3. Publish `https://transferio.martomz.com/.well-known/assetlinks.json` over HTTPS (200, JSON, no redirect). Start with the example in this directory and supply the SHA-256 from **Play Console > App signing key certificate** for the Play-delivered app, not the upload key. Grant the real release package only. Use a separate staging origin and matching package/certificate to validate a debug app rather than trusting debug signers on the production website.
4. Confirm the installed Play test release opens fullscreen with a supported browser, then test opening an actual invitation and transferring text/files. Without matching Digital Asset Links, the browser shows a **Custom Tab with an address bar** instead; the website itself remains usable. The browser manages its own permissions and storage.

No production association file is generated here. The Android manifest does not grant cleartext transport, storage or camera access. To support first-use offline QR pairing with the desktop in the future, use an explicitly reviewed native companion or a Capacitor app with a native LAN transport and authenticated pairing; wrapping a web origin does not bypass browser TLS or OS network protections.

Official references: [Trusted Web Activities](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start), [Digital Asset Links](https://developer.android.com/training/app-links/configure-assetlinks), [Capacitor Android](https://capacitorjs.com/docs/android).
