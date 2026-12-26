package com.martomz.transferio;

import org.junit.Test;
import static org.junit.Assert.*;

public class LaunchPolicyTest {
    private final String key="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopq";
    @Test public void routes_only_canonical_destinations() {
        String ok=LaunchPolicy.ONLINE+"#join=01234567."+key;
        assertTrue(LaunchPolicy.isOnline(ok));
        assertTrue(LaunchPolicy.isOnline(LaunchPolicy.ONLINE));
        for(String bad:new String[]{null,"",ok+"?x",ok+"\n",ok.replace("https:","http:"),ok.replace(".com/",".com.evil/"),
            ok.replace(".com/",".com@evil/"),ok.replace(".com/",".com:443/"),ok.replace("/#","/admin#"),
            ok.replace("01234567","1234567"),ok.replace(key,key+"A"),LaunchPolicy.HOME,"TIO1.invalid"})
            assertFalse(LaunchPolicy.isOnline(bad));
    }
    @Test public void offline_origin_and_routes_are_not_online_fallbacks() {
        assertTrue(LaunchPolicy.isLocalDocument(LaunchPolicy.HOME));
        assertTrue(LaunchPolicy.isLocalDocument(LaunchPolicy.ORIGIN+"/#offline"));
        assertFalse(LaunchPolicy.isLocalDocument(LaunchPolicy.ONLINE));
        assertFalse(LaunchPolicy.isLocalDocument(LaunchPolicy.ORIGIN+"/redirect"));
        assertFalse(LaunchPolicy.isLocalDocument(LaunchPolicy.HOME+"?go=https://example.org"));
        assertTrue(LaunchPolicy.isLocalOrigin(LaunchPolicy.ORIGIN));
        assertTrue(LaunchPolicy.isLocalOrigin(LaunchPolicy.ORIGIN+"/"));
        assertFalse(LaunchPolicy.isLocalOrigin(LaunchPolicy.ORIGIN+":443/"));
        assertFalse(LaunchPolicy.isLocalOrigin(LaunchPolicy.ORIGIN+".other/"));
    }
}
