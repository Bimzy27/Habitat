package com.bimzy27.streakbound;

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
import android.widget.ImageView;
import android.widget.ViewFlipper;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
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

    /** A backdrop of 300 by 100 and two cut-outs of 100 by 60, the first on the left, the second on the right. */
    private void scene() throws Exception {
        ByteArrayOutputStream jpg = new ByteArrayOutputStream();
        Bitmap.createBitmap(304, 192, Bitmap.Config.ARGB_8888).compress(Bitmap.CompressFormat.JPEG, 80, jpg);
        WidgetStore.saveScene(c, "k", Base64.encodeToString(jpg.toByteArray(), Base64.NO_WRAP), "{\"w\":300,\"h\":100,\"gap\":110,\"cuts\":[[0,112,100,60,20,30],[112,112,100,60,180,30]],\"normal\":[0,0,1],\"boss\":[1]}");
    }

    private StreakWidget.Built all(int w, int h) {
        WidgetState s = WidgetStore.state(c);
        return StreakWidget.build(c, s, w, h, StreakWidget.shows(c, s, w, h, null), List.of(), null);
    }

    private static int visible(ViewGroup row) {
        int n = 0;
        for (int i = 0; i < row.getChildCount(); i++) if (row.getChildAt(i).getVisibility() == View.VISIBLE) n++;
        return n;
    }

    @Test
    public void canBeShownAtEverySize() throws Exception {
        scene();
        WidgetStore.save(c, snap(System.currentTimeMillis()).toString(), new JSONArray());
        int[][] sizes = { { 110, 110 }, { 170, 190 }, { 340, 180 }, { 372, 280 }, { 600, 420 }, { 900, 420 } };
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            for (int[] s : sizes) {
                View v = all(s[0], s[1]).views.apply(c, new FrameLayout(c));
                assertEquals(3, ((ViewGroup) v.findViewById(R.id.frames)).getChildCount());
                int per = StreakWidget.perRow(s[0]), rows = StreakWidget.rows(s[0], s[1], 3, true);
                assertEquals("The food plate holds two of them", Math.min(5, per) - 1, visible(v.findViewById(R.id.row0)));
                assertEquals(rows > 1 ? View.VISIBLE : View.GONE, v.findViewById(R.id.row1).getVisibility());
                assertNotNull(v.findViewById(R.id.photo).getContentDescription());
                assertNotNull("The plate says what it is for", ((ImageView) v.findViewById(R.id.food_word)).getDrawable());
            }
        });
    }

    /** Whoever does not log food sees no plate for it, and has its room for habits. */
    @Test
    public void leavesOutFoodForWhoDoesNotLogIt() throws Exception {
        scene();
        WidgetStore.save(c, snap(System.currentTimeMillis()).put("diary", false).toString(), new JSONArray());
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            for (int[] s : new int[][] { { 110, 110 }, { 170, 190 }, { 340, 180 }, { 900, 420 } }) {
                View v = all(s[0], s[1]).views.apply(c, new FrameLayout(c));
                assertEquals(View.GONE, v.findViewById(R.id.food).getVisibility());
                assertEquals(Math.min(3, StreakWidget.first(s[0], false)), visible(v.findViewById(R.id.row0)));
            }
        });
    }

    /** The cut-outs have to lie exactly on the backdrop, also when the home screen gives the widget another size than it said. */
    @Test
    public void cutOutsLieOnTheBackdrop() throws Exception {
        scene();
        WidgetStore.save(c, snap(System.currentTimeMillis()).toString(), new JSONArray());
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            float dp = c.getResources().getDisplayMetrics().density;
            for (int off : new int[] { 0, 7, -31, 40 }) {
                View v = all(340, 180).views.apply(c, new FrameLayout(c));
                int w = Math.round(340 * dp) + off, h = Math.round(180 * dp) - off;
                ImageView back = v.findViewById(R.id.backdrop);
                ViewFlipper frames = v.findViewById(R.id.frames);
                v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
                v.layout(0, 0, w, h);
                float zoom = back.getDrawable().getIntrinsicWidth() / 300f;
                int[] x = { 20, 20, 180 };
                for (int i = 0; i < 3; i++) {
                    // Only the picture that is showing gets a place.
                    frames.setDisplayedChild(i);
                    v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
                    v.layout(0, 0, w, h);
                    ImageView one = (ImageView) frames.getChildAt(i);
                    assertEquals(x[i] * zoom, left(one) - left(back), 1.5f);
                    assertEquals(30 * zoom, top(one) - top(back), 1.5f);
                }
            }
        });
    }

    private static float left(ImageView v) {
        float[] m = new float[9];
        v.getImageMatrix().getValues(m);
        return m[2] + v.getPaddingLeft();
    }

    private static float top(ImageView v) {
        float[] m = new float[9];
        v.getImageMatrix().getValues(m);
        return m[5] + v.getPaddingTop();
    }

    /** The home screen is only sent what changed: after a tap that is one button and the numbers, a small part of the whole. */
    @Test
    public void aTapSendsLittle() throws Exception {
        scene();
        WidgetStore.save(c, snap(System.currentTimeMillis()).toString(), new JSONArray());
        WidgetState s = WidgetStore.state(c);
        List<String> old = StreakWidget.shows(c, s, 340, 180, null);
        assertEquals(old, StreakWidget.shows(c, WidgetStore.state(c), 340, 180, null));
        WidgetStore.touch(c, "read");
        s = WidgetStore.state(c);
        List<String> now = StreakWidget.shows(c, s, 340, 180, null);
        int changed = 0;
        for (int i = 0; i < now.size(); i++) if (!now.get(i).equals(old.get(i))) changed++;
        assertEquals("The note and one button", 2, changed);
        float dp = c.getResources().getDisplayMetrics().density;
        assertTrue(StreakWidget.build(c, s, 340, 180, now, old, null).bytes < 45_000 * dp * dp);
    }
}
