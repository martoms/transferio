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
    @Test public void webview_only_allows_immutable_packaged_assets() {
        String origin="appassets.androidplatform.net";
        for(String path:new String[]{"/","/index.html","/android-home.html","/assets/index-A1.js","/icons/icon.png","/manifest.webmanifest"})
            assertTrue(path,LaunchPolicy.isPackagedAsset("GET","https",origin,path,null));
        for(String path:new String[]{null,"/private","/assets/..","/assets/../index.html","/assets/%2e%2e","/assets/file%2fsecret","/assets//app.js","/assets/.hidden/secret","/https://example.org/"})
            assertFalse(path,LaunchPolicy.isPackagedAsset("GET","https",origin,path,null));
        assertFalse(LaunchPolicy.isPackagedAsset("POST","https",origin,"/index.html",null));
        assertFalse(LaunchPolicy.isPackagedAsset("GET","http",origin,"/index.html",null));
        assertFalse(LaunchPolicy.isPackagedAsset("GET","https",origin+".invalid","/index.html",null));
        assertFalse(LaunchPolicy.isPackagedAsset("GET","https",origin+":443","/index.html",null));
        assertFalse(LaunchPolicy.isPackagedAsset("GET","https",origin,"/index.html","redirect"));
    }
}
