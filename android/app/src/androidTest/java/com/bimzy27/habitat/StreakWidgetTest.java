package com.bimzy27.habitat;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.graphics.Bitmap;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.ZoneId;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

/** The widget has to work while the app is closed: it moves on by itself, counts taps, and hands them over once. */
@RunWith(AndroidJUnit4.class)
public class StreakWidgetTest {

    private final Context c = InstrumentationRegistry.getInstrumentation().getTargetContext();
    private final LocalDate today = LocalDate.now();

    private static JSONObject habit(String id, String act, double v, double goal) throws Exception {
        return new JSONObject().put("id", id).put("name", "Habit " + id).put("icon", "gym").put("color", 0xFF2F86FFL).put("v", v).put("goal", goal).put("step", 1).put("act", act).put("to", "");
    }

    private JSONObject day(LocalDate d, int streak, double water) throws Exception {
        return new JSONObject().put("d", d.toString()).put("streak", streak).put("habits", new JSONArray().put(habit("read", "tick", 0, 1)).put(habit("water", "add", water, 8)).put(habit("gym", "workout", 0, 1)));
    }

    private JSONObject snap(long now) throws Exception {
        JSONArray waves = new JSONArray().put(new JSONArray().put(now - 1000).put(66).put(.5)).put(new JSONArray().put(now + 3600_000).put(70).put(.1));
        return new JSONObject().put("level", 3).put("dark", 0xFF0C2423L).put("chests", 2).put("waves", waves).put("days", new JSONArray().put(day(today, 5, 7)).put(day(today.plusDays(1), 5, 0)));
    }

    @Before
    @After
    public void clean() {
        WidgetStore.prefs(c).edit().clear().commit();
    }

    @Test
    public void movesOnWhileTheAppIsClosed() throws Exception {
        long now = System.currentTimeMillis(), tomorrow = today.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 60_000;
        WidgetState s = WidgetState.at(snap(now), new JSONArray(), now);
        assertEquals(66, s.wave);
        assertEquals(5, s.streak);
        assertEquals("2 chests to open", s.note());
        assertEquals(70, WidgetState.at(snap(now), new JSONArray(), now + 3700_000).wave);
        assertEquals(0, WidgetState.at(snap(now), new JSONArray(), tomorrow).find("water").value, 0);
        assertFalse(WidgetState.at(null, new JSONArray(), now).ready);
    }

    @Test
    public void countsTapsAndHandsThemOverOnce() throws Exception {
        WidgetStore.save(c, snap(System.currentTimeMillis()).toString(), new JSONArray());
        assertTrue(WidgetStore.touch(c, "read"));
        assertTrue(WidgetStore.state(c).find("read").done());
        assertFalse("A second tap takes it back", WidgetStore.touch(c, "read"));
        assertFalse(WidgetStore.state(c).find("read").done());
        assertTrue(WidgetStore.touch(c, "read"));
        assertTrue(WidgetStore.touch(c, "water"));
        assertFalse("Never past the goal", WidgetStore.touch(c, "water"));
        assertEquals("Tap to unleash 2 habits", WidgetStore.state(c).note());

        JSONArray q = WidgetStore.queue(c);
        assertEquals(2, q.length());
        assertEquals(today.toString(), q.getJSONObject(0).getString("d"));
        WidgetStore.save(c, snap(System.currentTimeMillis()).toString(), new JSONArray().put(q.getJSONObject(0).getString("n")));
        assertEquals("Only what the app took is gone", 1, WidgetStore.queue(c).length());
    }

    @Test
    public void asksTheAppOnlyOnce() throws Exception {
        WidgetStore.ask(c, "voice", "two eggs");
        assertEquals("two eggs", WidgetStore.asked(c).getString("with"));
        assertNull(WidgetStore.asked(c));
    }

    @Test
    public void canBeShownAtEverySize() throws Exception {
        ByteArrayOutputStream jpg = new ByteArrayOutputStream();
        Bitmap.createBitmap(680, 240, Bitmap.Config.ARGB_8888).compress(Bitmap.CompressFormat.JPEG, 80, jpg);
        String one = Base64.encodeToString(jpg.toByteArray(), Base64.NO_WRAP);
        WidgetStore.saveFrames(c, "k", 90, new JSONArray().put(one).put(one).put(one), new JSONArray().put(one));
        WidgetStore.save(c, snap(System.currentTimeMillis()).toString(), new JSONArray());
        int[][] sizes = { { 110, 110 }, { 170, 190 }, { 340, 180 }, { 372, 280 }, { 600, 420 } };
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            for (int[] s : sizes) {
                View v = StreakWidget.build(c, WidgetStore.state(c), s[0], s[1], true, "read").apply(c, new FrameLayout(c));
                assertEquals(3, ((ViewGroup) v.findViewById(R.id.frames)).getChildCount());
                ViewGroup row = (ViewGroup) ((ViewGroup) v.findViewById(R.id.bar)).getChildAt(0);
                assertEquals(Math.min(5, StreakWidget.perRow(s[0])), row.getChildCount());
                assertNotNull(row.getChildAt(0).findViewById(R.id.food).getContentDescription());
            }
        });
    }
}
