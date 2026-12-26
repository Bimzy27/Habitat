package com.bimzy27.habitat;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.app.Instrumentation;
import android.content.Context;
import android.os.ParcelFileDescriptor;
import android.provider.Settings;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.FileInputStream;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Map;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Opens another app for a while and checks that Habitat sees the time, which is how Bend is tracked. */
@RunWith(AndroidJUnit4.class)
public class UsageReaderTest {

    private final Instrumentation in = InstrumentationRegistry.getInstrumentation();

    private void shell(String command) throws Exception {
        try (ParcelFileDescriptor fd = in.getUiAutomation().executeShellCommand(command); FileInputStream s = new FileInputStream(fd.getFileDescriptor())) {
            byte[] buffer = new byte[1024];
            while (s.read(buffer) > 0) {}
        }
    }

    @Test
    public void seesTimeSpentInAnotherApp() throws Exception {
        Context context = in.getTargetContext();
        shell("appops set " + context.getPackageName() + " GET_USAGE_STATS allow");
        String other = "com.android.settings", today = LocalDate.now().toString();
        double before = UsageReader.dailyMinutes(context, Arrays.asList(other), 1).get(other).getOrDefault(today, 0.0);

        shell("am start -W -a " + Settings.ACTION_SETTINGS);
        Thread.sleep(12000);
        shell("input keyevent " + android.view.KeyEvent.KEYCODE_HOME);
        Thread.sleep(3000);

        Map<String, Map<String, Double>> usage = UsageReader.dailyMinutes(context, Arrays.asList(other, "not.installed"), 1);
        double seconds = (usage.get(other).getOrDefault(today, 0.0) - before) * 60;
        assertTrue("Expected about 12 seconds, saw " + seconds, seconds > 9 && seconds < 40);
        assertEquals(0, usage.get("not.installed").size());
    }
}
