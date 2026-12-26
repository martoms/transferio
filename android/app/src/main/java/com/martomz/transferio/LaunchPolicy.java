package com.martomz.transferio;

/** Validate raw URLs before any normalisation or forwarding. No sorting/decoding of fragment secrets. */
final class LaunchPolicy {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    static final String HOME = ORIGIN + "/android-home.html";
    static final String ONLINE = "https://transferio.martomz.com/";
    static boolean isLocalOrigin(String raw) { return ORIGIN.equals(raw) || (ORIGIN + "/").equals(raw); }
    static boolean isOnline(String raw) {
        if (raw == null || raw.length() > 128) return false;
        if (ONLINE.equals(raw) || ONLINE.substring(0, ONLINE.length() - 1).equals(raw)) return true;
        return raw.startsWith(ONLINE + "#join=") && raw.substring((ONLINE + "#join=").length()).matches("[0-9]{8}\\.[A-Za-z0-9_-]{43}");
    }
    static boolean isLocalDocument(String raw) {
        return HOME.equals(raw) || (ORIGIN + "/#offline").equals(raw) || (ORIGIN + "/").equals(raw);
    }
}
