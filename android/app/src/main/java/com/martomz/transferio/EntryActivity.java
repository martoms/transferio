package com.martomz.transferio;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Only pass canonical Transferio links to the browser; never forward external intent extras. */
public final class EntryActivity extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri home = Uri.parse("https://transferio.martomz.com/");
        Uri url = getIntent().getData();
        // Only preserve the invitation fragment. Do not log, persist or translate it.
        if (Intent.ACTION_VIEW.equals(getIntent().getAction()) && url != null
                && "https".equals(url.getScheme()) && home.getEncodedAuthority().equals(url.getEncodedAuthority())
                && ("/".equals(url.getEncodedPath()) || "".equals(url.getEncodedPath()))
                && url.getEncodedQuery() == null && url.getEncodedFragment() != null) {
            home = home.buildUpon().encodedFragment(url.getEncodedFragment()).build();
        }
        startActivity(new Intent(this, LauncherActivity.class).setAction(Intent.ACTION_VIEW).setData(home));
        finish();
    }
}
