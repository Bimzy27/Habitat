package com.bimzy27.streakbound;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.app.Instrumentation;
import android.content.Context;
import android.os.ParcelFileDescriptor;
import android.provider.Settings;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Map;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Opens another app for a while and checks that Streakbound sees the time, which is how Bend is tracked. */
@RunWith(AndroidJUnit4.class)
public class UsageReaderTest {

    private final Instrumentation in = InstrumentationRegistry.getInstrumentation();

    private String shell(String command) throws Exception {
        try (ParcelFileDescriptor fd = in.getUiAutomation().executeShellCommand(command); FileInputStream s = new FileInputStream(fd.getFileDescriptor())) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[1024];
            for (int n; (n = s.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toString();
        }
    }

    private static double minutes(Context context, String app) {
        return UsageReader.dailyMinutes(context, Arrays.asList(app), 1).get(app).getOrDefault(LocalDate.now().toString(), 0.0);
    }

    @Test
    public void seesTimeSpentInAnotherApp() throws Exception {
        Context context = in.getTargetContext();
        shell("appops set " + context.getPackageName() + " GET_USAGE_STATS allow");
        String other = "com.android.settings", said = "";
        double seconds = 0;
        // A phone that has only just started can swallow the first launch. Then there is no use to see, so it is opened again.
        // Any time that is seen has to be right at once.
        for (int i = 0; i < 3 && seconds == 0; i++) {
            double before = minutes(context, other);
            said += shell("am start -W -a " + Settings.ACTION_SETTINGS);
            Thread.sleep(12000);
            for (String line : shell("dumpsys activity activities").split("\n")) if (line.contains("ResumedActivity")) said += line.trim() + "\n";
            shell("input keyevent " + android.view.KeyEvent.KEYCODE_HOME);
            Thread.sleep(3000);
            seconds = (minutes(context, other) - before) * 60;
        }

        Map<String, Map<String, Double>> usage = UsageReader.dailyMinutes(context, Arrays.asList(other, "not.installed"), 1);
        assertTrue("Expected about 12 seconds, saw " + seconds + ". Android said: " + said, seconds > 9 && seconds < 40);
        assertEquals(0, usage.get("not.installed").size());
    }
}
