package com.martomz.transferio;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.OutputStream;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** A narrow save channel. The WebView cannot choose a path/URI or write without the system picker. */
final class LocalDownloads {
    static final int SAVE=13, CHUNK=32*1024;
    private final LocalActivity activity;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private Session current;
    private boolean picker,closed;
    private static final class Session {
        final long total;
        final JavaScriptReplyProxy reply;
        long written; boolean busy; volatile boolean canceled;
        OutputStream out; // touched only on the serial I/O thread
        Session(long total,JavaScriptReplyProxy reply){this.total=total;this.reply=reply;}
        void close() throws Exception {if(out!=null)try{out.close();}finally{out=null;}}
    }
    LocalDownloads(LocalActivity a, WebView v) {
        activity=a;
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(v,"TransferioFileSave",Collections.singleton(LaunchPolicy.ORIGIN),
                (view,msg,origin,main,reply)->{
                    if(closed || !main || !LaunchPolicy.isLocalOrigin(origin.toString()) ||
                        !activity.trusted() || msg.getType()!=WebMessageCompat.TYPE_STRING) return;
                    message(msg.getData(),reply);
                });
        } else {
            v.setDownloadListener((url,ua,disp,type,size)->notice("Update Android System WebView to save files. The received file remains in History."));
        }
    }
    private void notice(String s){if(!closed)Toast.makeText(activity,s,Toast.LENGTH_LONG).show();}
    private void message(String raw,JavaScriptReplyProxy reply){
        if (raw==null || raw.length()>45000) return;
        try {
            JSONObject m=new JSONObject(raw); String type=m.getString("op");
            if("begin".equals(type)) {
                if(current!=null || picker) return;
                long n=m.getLong("size"); if(n<0 || n>8L*1024*1024*1024) throw new IllegalArgumentException();
                String name=m.getString("name").replaceAll("[\\p{Cntrl}/\\\\:]","_").trim();
                if(name.isEmpty() || ".".equals(name) || "..".equals(name)) name="received-file";
                if(name.length()>150)name=name.substring(0,150);
                current=new Session(n,reply); picker=true;
                try {activity.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,name),SAVE);}
                catch(android.content.ActivityNotFoundException e) {picker=false;fail(current);}
                return;
            }
            Session s=current;
            if(s==null || s.reply!=reply || s.busy || picker) return;
            if("abort".equals(type)) {fail(s);return;}
            if("chunk".equals(type)) {
                String b64=m.getString("data");
                if(b64.length()>4*((CHUNK+2)/3)) {fail(s);return;}
                byte[] b=Base64.decode(b64,Base64.NO_WRAP);
                if(b.length==0 || b.length>CHUNK || s.written+b.length>s.total) {fail(s);return;}
                s.busy=true;
                io.execute(()->{try {
                    if(s.canceled)return;
                    s.out.write(b);
                    activity.runOnUiThread(()->{if(current==s){s.written+=b.length;s.busy=false;s.reply.postMessage("next");}});
                } catch(Exception e){activity.runOnUiThread(()->fail(s));}});
            } else if("end".equals(type)) {
                if(s.written!=s.total){fail(s);return;}
                s.busy=true;io.execute(()->{try{
                    s.close();activity.runOnUiThread(()->{if(current==s){current=null;s.reply.postMessage("saved");notice("File saved.");}});
                }catch(Exception e){activity.runOnUiThread(()->fail(s));}});
            }
        } catch(Exception e){ if(current!=null)fail(current); }
    }
    boolean result(int code,int result, Intent data){
        if(code!=SAVE)return false;
        picker=false; final Session s=current; if(s==null)return true;
        Uri u=data==null?null:data.getData();
        if(result!=Activity.RESULT_OK || u==null || !"content".equals(u.getScheme()) || !activity.trusted()){
            s.reply.postMessage("canceled"); cancel(); return true;
        }
        s.busy=true;
        io.execute(()->{try{
            if(s.canceled)return;
            s.out=activity.getContentResolver().openOutputStream(u,"w");
            if(s.out==null)throw new java.io.IOException();
            activity.runOnUiThread(()->{if(current==s){s.busy=false;s.reply.postMessage("next");}});
        }catch(Exception e){activity.runOnUiThread(()->fail(s));}});
        return true;
    }
    private void fail(Session s){if(s==null || s!=current)return;s.reply.postMessage("failed");cancel();notice("Save did not finish. The received file remains in History.");}
    void cancel(){
        Session s=current;current=null;
        if(s!=null){s.canceled=true;io.execute(()->{try{s.close();}catch(Exception ignored){}});}
    }
    void destroy(){closed=true;cancel();io.shutdown();}
}
