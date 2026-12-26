package com.martomz.transferio;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

public final class EntryActivity extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri data = getIntent().getData();
        if (Intent.ACTION_VIEW.equals(getIntent().getAction()) && data != null && LaunchPolicy.isOnline(data.toString())) {
            startActivity(new Intent(this, LauncherActivity.class).setAction(Intent.ACTION_VIEW).setData(data));
        } else {
            startActivity(new Intent(this, LocalActivity.class));
        }
        finish();
    }
}
