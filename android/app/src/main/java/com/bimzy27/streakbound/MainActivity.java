package com.bimzy27.streakbound;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUsagePlugin.class);
        registerPlugin(WidgetPlugin.class);
        registerPlugin(GoogleAccountPlugin.class);
        registerPlugin(RatingPlugin.class);
        registerPlugin(AppUpdatePlugin.class);
        registerPlugin(ReferrerPlugin.class);
        // Opened again from the list of recent apps, or brought back by Android, it still carries the link that started it. That one was dealt with long ago.
        Intent from = getIntent();
        if (from.getData() != null && (savedInstanceState != null || (from.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0)) setIntent(new Intent(Intent.ACTION_MAIN));
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
