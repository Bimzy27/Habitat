package com.bimzy27.streakbound;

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
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
