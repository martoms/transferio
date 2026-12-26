package com.martomz.transferio;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Only packaged, immutable web assets can execute in this WebView. Online runs in a browser. */
public final class LocalActivity extends Activity {
    private static final int CAMERA = 11, OPEN = 12;
    private WebView view;
    private WebViewAssetLoader assets;
    private PermissionRequest camera;
    private boolean cameraPromptInFlight, resumed;
    private ValueCallback<Uri[]> choosing;
    private LocalDownloads downloads;
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        assets = new WebViewAssetLoader.Builder().addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        view = new WebView(this);
        view.setOnApplyWindowInsetsListener((v,i) -> {
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom()); return i;
        });
        setContentView(view);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (android.os.Build.VERSION.SDK_INT >= 26) settings.setSafeBrowsingEnabled(true);
        downloads = new LocalDownloads(this,view);
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u=req.getUrl();
                if (!"GET".equals(req.getMethod()) || !"https".equals(u.getScheme()) ||
                    !WebViewAssetLoader.DEFAULT_DOMAIN.equals(u.getEncodedAuthority()) || u.getQuery()!=null)
                    return blocked();
                String path=u.getEncodedPath();
                if ("/".equals(path)) u=Uri.parse(LaunchPolicy.ORIGIN+"/index.html");
                else if(path==null || !path.matches("/(?:android-home\\.html|index\\.html|assets/[A-Za-z0-9._-]+|icons/[A-Za-z0-9._-]+|favicon\\.svg|manifest\\.webmanifest)")) return blocked();
                WebResourceResponse r=assets.shouldInterceptRequest(u);
                if(r==null || r.getData()==null) return blocked();
                Map<String,String> h=new HashMap<>();
                h.put("Cache-Control","no-store"); h.put("X-Content-Type-Options","nosniff");
                h.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' blob:; frame-src 'none'; frame-ancestors 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
                h.put("Permissions-Policy","microphone=(), geolocation=()");
                r.setResponseHeaders(h);
                // AssetManager URLConnection MIME guesses vary between Android versions.
                String p=u.getPath();
                if (p.endsWith(".js")) r.setMimeType("application/javascript");
                if (p.endsWith(".css")) r.setMimeType("text/css");
                if (p.endsWith(".woff2")) r.setMimeType("font/woff2");
                return r;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req) {
                if (!req.isForMainFrame()) return true;
                String raw=req.getUrl().toString();
                if ((LaunchPolicy.ORIGIN+"/").equals(raw) && !LaunchPolicy.HOME.equals(v.getUrl())) { v.loadUrl(LaunchPolicy.HOME); return true; }
                if (LaunchPolicy.isOnline(raw) && LaunchPolicy.HOME.equals(v.getUrl()) && resumed) {
                    startActivity(new Intent(LocalActivity.this,LauncherActivity.class).setAction(Intent.ACTION_VIEW).setData(req.getUrl())); return true;
                }
                return !LaunchPolicy.isLocalDocument(raw);
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,android.net.http.SslError e){handler.cancel();}
            @Override public void onPageStarted(WebView v,String u,android.graphics.Bitmap icon) {
                denyCamera(); if (downloads!=null) downloads.cancel();
                super.onPageStarted(v,u,icon);
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest p) {
                String[] r=p.getResources();
                if(!resumed || !trusted() || !LaunchPolicy.isLocalOrigin(p.getOrigin().toString()) || cameraPromptInFlight ||
                    r.length!=1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r[0])) { p.deny(); return; }
                if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED) p.grant(r);
                else { camera=p; cameraPromptInFlight=true; requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA); }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest p) { if (camera==p) camera=null; }
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p) {
                if (!trusted() || !resumed || choosing!=null || (p.getMode()!=FileChooserParams.MODE_OPEN && p.getMode()!=FileChooserParams.MODE_OPEN_MULTIPLE)) { cb.onReceiveValue(null); return true; }
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                choosing=cb;
                try { startActivityForResult(pick,OPEN); }
                catch(ActivityNotFoundException e){ choosing=null; cb.onReceiveValue(null); }
                return true;
            }
        });
        view.loadUrl(LaunchPolicy.HOME);
    }
    boolean trusted(){ return view!=null && LaunchPolicy.isLocalDocument(view.getUrl()); }
    private static WebResourceResponse blocked(){return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",java.util.Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    private void denyCamera(){ if(camera!=null) {camera.deny();camera=null;} }
    @Override protected void onResume(){super.onResume();resumed=true; if (view!=null) view.onResume();}
    @Override protected void onPause(){resumed=false;if(view!=null)view.onPause();super.onPause();}
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants) {
        super.onRequestPermissionsResult(code,names,grants);
        if(code!=CAMERA) return;
        cameraPromptInFlight=false;
        PermissionRequest p=camera; camera=null;
        if(p==null) return;
        if(trusted() && names.length==1 && Manifest.permission.CAMERA.equals(names[0]) && grants.length==1 && grants[0]==PackageManager.PERMISSION_GRANTED)
            p.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else p.deny();
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(downloads!=null && downloads.result(code,result,data)) return;
        if(code!=OPEN || choosing==null)return;
        List<Uri> uris=new ArrayList<>();
        if(result==RESULT_OK && data!=null && trusted()) {
            if(data.getClipData()!=null) {
                int n=data.getClipData().getItemCount();
                if(n<=100) for(int i=0;i<n;i++) collect(uris,data.getClipData().getItemAt(i).getUri());
            } else collect(uris,data.getData());
        }
        ValueCallback<Uri[]> cb=choosing; choosing=null; cb.onReceiveValue(uris.isEmpty()?null:uris.toArray(new Uri[0]));
    }
    private void collect(List<Uri> uris,Uri u){ if(u!=null && "content".equals(u.getScheme()) && u.getAuthority()!=null && !getPackageName().equals(u.getAuthority()) &&
        checkUriPermission(u,android.os.Process.myPid(),android.os.Process.myUid(),Intent.FLAG_GRANT_READ_URI_PERMISSION)==PackageManager.PERMISSION_GRANTED) uris.add(u); }
    @Override public void onBackPressed(){
        if(view!=null && !LaunchPolicy.HOME.equals(view.getUrl())){
            new AlertDialog.Builder(this).setMessage("Leave the offline workspace and disconnect?").setNegativeButton("Stay",null)
                .setPositiveButton("Leave",(d,w)->view.loadUrl(LaunchPolicy.HOME)).show();
        }else super.onBackPressed();
    }
    @Override protected void onDestroy() {
        denyCamera(); if(choosing!=null){choosing.onReceiveValue(null);choosing=null;}
        if(downloads!=null) downloads.destroy();
        if(view!=null){view.stopLoading(); view.destroy(); view=null;}
        super.onDestroy();
    }
}
