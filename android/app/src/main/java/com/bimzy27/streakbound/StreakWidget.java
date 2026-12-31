package com.bimzy27.streakbound;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The home screen widget: the hero fighting, how far he is, and buttons for habits and food.
 * The home screen has little memory to spare, so only what changed since last time is sent to it. What each widget shows is kept as a
 * list of short descriptions: first everything that needs a fresh start, then the numbers, the note, and each button.
 */
public class StreakWidget extends AppWidgetProvider {

    static final String TOUCH = "com.bimzy27.streakbound.TOUCH";
    static final int ROW = 60, PAD = 4, CELL = 56, WIDE = 340, HIGH = 180;
    /** The habit buttons: the first row has eight, beside the plate for food if the person logs any, the second ten. */
    private static final int[] CELLS = {
        R.id.cell0, R.id.cell1, R.id.cell2, R.id.cell3, R.id.cell4, R.id.cell5, R.id.cell6, R.id.cell7,
        R.id.cell8, R.id.cell9, R.id.cell10, R.id.cell11, R.id.cell12, R.id.cell13, R.id.cell14, R.id.cell15, R.id.cell16, R.id.cell17
    };
    private static final int FIRST = 8;
    private static final Map<String, Bitmap> ICONS = new ConcurrentHashMap<>();
    private static Typeface font;
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        later(c, () -> { for (int id : ids) draw(c, m, id, null); });
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) {
        later(c, () -> draw(c, m, id, null));
    }

    @Override
    public void onDeleted(Context c, int[] ids) {
        SharedPreferences.Editor e = WidgetStore.prefs(c).edit();
        for (int id : ids) e.remove("shows" + id);
        e.apply();
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (!TOUCH.equals(i.getAction())) {
            super.onReceive(c, i);
            return;
        }
        String habit = i.getStringExtra("habit");
        later(c, () -> {
            boolean forward = WidgetStore.touch(c, habit);
            refresh(c, forward ? habit : null);
            WidgetPlugin.wake();
            if (!forward) return;
            try {
                Thread.sleep(480);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            refresh(c, null);
        });
    }

    /** Pictures are read and drawn away from the main thread. Android keeps the app alive until finish is called. */
    private void later(Context c, Runnable work) {
        BroadcastReceiver.PendingResult result = goAsync();
        WORK.execute(() -> {
            try {
                work.run();
            } catch (RuntimeException e) {
                Log.e("StreakWidget", "The widget could not be drawn", e);
            } finally {
                if (result != null) result.finish();
            }
        });
    }

    static int[] placed(Context c) {
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, StreakWidget.class));
    }

    static void refresh(Context c, String burst) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : placed(c)) draw(c, m, id, burst);
    }

    /** Width and height in dp, for a phone held upright. */
    static int[] size(AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        return new int[] { w > 60 ? w : WIDE, h > 60 ? h : HIGH };
    }

    static int perRow(int w) {
        return Math.min(CELLS.length - FIRST, Math.max(2, (w - 12) / CELL));
    }

    /** How many habits fit in the first row. The plate for food takes the room of two. */
    static int first(int w, boolean diary) {
        return Math.min(FIRST, perRow(w) - (diary ? 2 : 0));
    }

    static int rows(int w, int h, int habits, boolean diary) {
        return h >= 236 && habits > first(w, diary) ? 2 : 1;
    }

    static int sceneHigh(int h, int rows) {
        return Math.max(40, h - rows * ROW - PAD);
    }

    /** One at a time: a tap and the app may both want this at the same moment. */
    private static synchronized void draw(Context c, AppWidgetManager m, int id, String burst) {
        long from = SystemClock.elapsedRealtime();
        int[] size = size(m, id);
        WidgetState s = WidgetStore.state(c);
        List<String> now = shows(c, s, size[0], size[1], burst);
        String was = WidgetStore.prefs(c).getString("shows" + id, null);
        List<String> old = was == null ? List.of() : List.of(was.split("\n", -1));
        if (now.equals(old)) return;
        boolean all = old.size() != now.size() || !old.get(0).equals(now.get(0));
        Built b = build(c, s, size[0], size[1], now, all ? List.of() : old, burst);
        // Adding pictures piles up in a partial update, so a new fight always starts afresh.
        if (all) m.updateAppWidget(id, b.views); else m.partiallyUpdateAppWidget(id, b.views);
        WidgetStore.prefs(c).edit().putString("shows" + id, String.join("\n", now)).apply();
        Log.i("StreakWidget", (all ? "Everything" : "Changes") + " in " + (SystemClock.elapsedRealtime() - from) + " ms, " + b.bytes / 1024 + " KB");
    }

    /** What there is to see, piece by piece. After a restart or an update of the app Android has forgotten the widget, so those start afresh too. */
    static List<String> shows(Context c, WidgetState s, int w, int h, String burst) {
        int per = perRow(w), first = first(w, s.diary), rows = rows(w, h, s.habits.size(), s.diary), slots = first + (rows - 1) * per, n = s.habits.size(), shown = n > slots ? slots - 1 : n;
        List<String> out = new ArrayList<>();
        out.add(String.join("|", String.valueOf(Settings.Global.getInt(c.getContentResolver(), Settings.Global.BOOT_COUNT, 0)), String.valueOf(updated(c)), w + "x" + h, rows + "", screen(c).densityDpi + "",
            WidgetStore.prefs(c).getString("sheet", ""), s.wave % 10 == 0 ? "boss" : "", s.dark + "", s.ai + "", s.diary + "", s.locale.toLanguageTag(), foodWord(c, s)));
        out.add(s.level + "|" + s.wave + "|" + s.part + "|" + s.streak);
        out.add(String.valueOf(note(c, s)));
        for (int i = 0; i < CELLS.length; i++) {
            int at = slot(i, first, per, rows);
            if (at < 0) out.add("");
            else if (at < shown) {
                WidgetState.Habit x = s.habits.get(at);
                out.add(String.join("|", x.id, x.name.replace('\n', ' '), x.icon, x.color + "", x.value + "", x.goal + "", x.act, x.target, x.ticked + "", x.id.equals(burst) + ""));
            } else out.add(at == shown && n > slots ? "+" + (n - shown) : i < FIRST ? "" : "empty");
        }
        return out;
    }

    /** Which habit a button is for, counted from the first. -1 when there is no such button at this size. */
    private static int slot(int cell, int first, int per, int rows) {
        if (cell < FIRST) return cell < first ? cell : -1;
        return rows > 1 && cell - FIRST < per ? first + cell - FIRST : -1;
    }

    private static long updated(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).lastUpdateTime;
        } catch (PackageManager.NameNotFoundException e) {
            return 0;
        }
    }

    private static DisplayMetrics screen(Context c) {
        return c.getResources().getDisplayMetrics();
    }

    /** The widget, or the pieces of it that changed, and how much memory its pictures take. */
    static final class Built {
        final RemoteViews views;
        long bytes;

        Built(RemoteViews views) {
            this.views = views;
        }

        void picture(int id, Bitmap b) {
            views.setImageViewBitmap(id, b);
            bytes += b.getAllocationByteCount();
        }
    }

    /** With an empty old list everything is drawn, otherwise only what differs from it. */
    static Built build(Context c, WidgetState s, int w, int h, List<String> now, List<String> old, String burst) {
        float dp = screen(c).density;
        if (font == null) font = Typeface.createFromAsset(c.getAssets(), "widget/lilita.ttf");
        WidgetArt art = new WidgetArt(font, dp);
        int per = perRow(w), first = first(w, s.diary), rows = rows(w, h, s.habits.size(), s.diary), n = s.habits.size(), slots = first + (rows - 1) * per, shown = n > slots ? slots - 1 : n, cell = Math.round(ROW * dp), wide = Math.round(w * dp);
        boolean all = old.isEmpty();
        Built b = new Built(new RemoteViews(c.getPackageName(), R.layout.widget));
        RemoteViews v = b.views;

        if (all) {
            v.setInt(R.id.body, "setBackgroundColor", s.dark);
            v.setOnClickPendingIntent(R.id.scene, go(c, "home", ""));
            v.setViewVisibility(R.id.row1, rows > 1 ? View.VISIBLE : View.GONE);
            v.setViewVisibility(R.id.food, s.diary ? View.VISIBLE : View.GONE);
            food(c, v, R.id.photo, s.say("photo", "Log food with a photo"), s.ai ? "camera" : "photo");
            food(c, v, R.id.voice, s.say("voice", "Log food by voice"), "listen");
            // Never wider than two of the narrowest buttons, so it fits however many habits stand beside it.
            b.picture(R.id.food_word, art.word(foodWord(c, s), (Math.min(106, w - 18) - 12) * dp));
            fight(c, b, s.wave % 10 == 0, wide, Math.round(sceneHigh(h, rows) * dp));
        }
        // With few habits every button gets more room. The food plate keeps its width and stands in the middle of its own.
        int beside = 0;
        for (int i = 0; i < FIRST; i++) if (!now.get(i + 3).isEmpty()) beside++;
        float room = (w - 12) * 2f / (2 + beside);
        int side = Math.round(Math.max(3, (room - 120) / 2) * dp), edge = Math.round(3 * dp);
        v.setViewPadding(R.id.food, side, edge, side, edge);
        boolean numbers = all || !old.get(1).equals(now.get(1)), waiting = all || !old.get(2).equals(now.get(2));
        if (numbers) b.picture(R.id.hud, art.hud(wide, s.level, s.wave, s.say("wave", "Wave {n}", s.wave), s.part, s.streak));
        if (numbers || waiting) v.setContentDescription(R.id.scene, "Streakbound, " + s.say("level", "Level {n}", s.level) + ", " + s.say("wave", "Wave {n}", s.wave) + (s.streak > 0 ? ", " + s.say("streak", "Streak {n}", s.streak) : "") + (note(c, s) == null ? "" : ". " + note(c, s)));
        if (waiting) {
            Bitmap note = note(c, s) == null || sceneHigh(h, rows) <= 84 ? null : art.note(note(c, s), wide);
            v.setViewVisibility(R.id.note, note == null ? View.GONE : View.VISIBLE);
            if (note != null) {
                b.picture(R.id.note, note);
                v.setViewPadding(R.id.note, 0, 0, art.narrow(wide) ? (wide - note.getWidth()) / 2 : Math.round(7 * dp), Math.round(5 * dp));
            }
        }
        for (int i = 0; i < CELLS.length; i++) {
            String what = now.get(i + 3);
            if (!all && old.get(i + 3).equals(what)) continue;
            int at = slot(i, first, per, rows);
            v.setViewVisibility(CELLS[i], what.isEmpty() ? View.GONE : what.equals("empty") ? View.INVISIBLE : View.VISIBLE);
            if (at >= 0 && at < shown) habit(c, b, CELLS[i], art, s, s.habits.get(at), burst, cell);
            else if (what.startsWith("+")) {
                b.picture(CELLS[i], art.more(n - shown, cell));
                v.setContentDescription(CELLS[i], (n - shown) + ", " + s.say("more", "More habits"));
                v.setOnClickPendingIntent(CELLS[i], go(c, "home", ""));
            }
        }
        return b;
    }

    private static String note(Context c, WidgetState s) {
        return s.ready ? s.note() : c.getString(R.string.widget_start);
    }

    /** What stands under the camera and the microphone. In the phone's language until the app was opened and has sent its own. */
    private static String foodWord(Context c, WidgetState s) {
        return s.say("food", c.getString(R.string.widget_food));
    }

    private static void habit(Context c, Built b, int id, WidgetArt art, WidgetState s, WidgetState.Habit h, String burst, int cell) {
        boolean counts = h.goal > 1, here = "tick".equals(h.act) || "add".equals(h.act);
        String so = h.done() ? s.say("done", "Done") : counts ? s.say("of", "{n} of {max}").replace("{n}", short_(h.value)).replace("{max}", short_(h.goal)) : s.say("yet", "Not done yet");
        b.picture(id, art.habit(icon(c, h.icon), h.color, h.done(), counts ? (float) (h.value / h.goal) : 0, counts ? short_(h.value) + "/" + short_(h.goal) : null, h.id.equals(burst), cell));
        b.views.setContentDescription(id, h.name + ", " + so);
        if (here && (!h.done() || h.ticked)) {
            Intent i = new Intent(c, StreakWidget.class).setAction(TOUCH).setData(Uri.parse("streakbound://touch/" + Uri.encode(h.id))).putExtra("habit", h.id);
            b.views.setOnClickPendingIntent(id, PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        } else b.views.setOnClickPendingIntent(id, here ? go(c, "home", "") : go(c, h.act, h.target));
    }

    private static String short_(double v) {
        return v >= 1000 ? (Math.floor(v / 100) / 10 + "k").replace(".0k", "k") : v == Math.rint(v) ? String.valueOf((long) v) : String.valueOf(Math.round(v * 10) / 10.0);
    }

    private static void food(Context c, RemoteViews v, int id, String label, String what) {
        v.setContentDescription(id, label);
        v.setOnClickPendingIntent(id, go(c, what, ""));
    }

    private static PendingIntent go(Context c, String what, String to) {
        Intent i = new Intent(c, QuickActivity.class).setData(Uri.parse("streakbound://" + what + "/" + Uri.encode(to))).putExtra("what", what).putExtra("to", to).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Bitmap icon(Context c, String name) {
        Bitmap known = ICONS.get(name);
        if (known != null) return known;
        for (String n : List.of(name, "star")) {
            try (InputStream in = c.getAssets().open("widget/" + n + ".webp")) {
                Bitmap b = BitmapFactory.decodeStream(in);
                if (b == null) continue;
                ICONS.put(name, b);
                return b;
            } catch (IOException e) {
                // An icon from a newer version. Use the star.
            }
        }
        return null;
    }

    /**
     * Puts up the backdrop and fills the flip book with the cut-outs that lie on it. Neither is stretched to the widget: both are centred,
     * and their density says how large they are, so they stay together even when the home screen gives the widget a slightly different size.
     */
    private static void fight(Context c, Built b, boolean boss, int wide, int high) {
        RemoteViews v = b.views;
        v.removeAllViews(R.id.frames);
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inPreferredConfig = Bitmap.Config.RGB_565;
        o.inScaled = false;
        File file = WidgetStore.sheet(c), older = WidgetStore.older(c);
        Bitmap sheet = file == null ? null : BitmapFactory.decodeFile(file.getPath(), o);
        if (sheet == null) {
            Bitmap still = older == null ? null : BitmapFactory.decodeFile(older.getPath(), o);
            if (still != null) b.picture(R.id.still, still); else v.setImageViewResource(R.id.still, R.drawable.widget_still);
            return;
        }
        try {
            JSONObject map = WidgetStore.map(c);
            JSONArray cuts = map.getJSONArray("cuts"), order = map.getJSONArray(boss ? "boss" : "normal");
            int w = map.getInt("w"), h = map.getInt("h"), dpi = screen(c).densityDpi, spare = Math.round(8 * screen(c).density);
            int density = Math.max(1, Math.round(dpi / Math.max((wide + spare) / (float) w, (high + spare) / (float) h)));
            float zoom = dpi / (float) density;
            Bitmap back = cut(sheet, 0, 0, w, h, density);
            b.picture(R.id.backdrop, back);
            v.setImageViewBitmap(R.id.still, back); // the same picture, so it takes no more room
            Map<Integer, Bitmap> made = new HashMap<>();
            for (int i = 0; i < order.length(); i++) {
                JSONArray a = cuts.getJSONArray(order.getInt(i));
                int cw = a.getInt(2), ch = a.getInt(3);
                Bitmap one = made.get(order.getInt(i));
                if (one == null) {
                    one = cut(sheet, a.getInt(0), a.getInt(1), cw, ch, density);
                    made.put(order.getInt(i), one);
                    b.bytes += one.getAllocationByteCount();
                }
                // Room on one side moves the middle by half as much.
                int x = Math.round((2 * a.getInt(4) + cw - w) * zoom), y = Math.round((2 * a.getInt(5) + ch - h) * zoom);
                RemoteViews f = new RemoteViews(c.getPackageName(), R.layout.widget_frame);
                f.setImageViewBitmap(R.id.frame, one);
                f.setViewPadding(R.id.frame, Math.max(0, x), Math.max(0, y), Math.max(0, -x), Math.max(0, -y));
                v.addView(R.id.frames, f);
            }
            v.setInt(R.id.frames, "setFlipInterval", order.length() < 2 ? 86_400_000 : Math.max(60, map.optInt("gap", 110)));
        } catch (JSONException | IllegalArgumentException e) {
            Log.w("StreakWidget", "The picture of the fight does not fit its map", e);
        } finally {
            sheet.recycle();
        }
    }

    private static Bitmap cut(Bitmap sheet, int x, int y, int w, int h, int density) {
        Bitmap b = Bitmap.createBitmap(sheet, x, y, w, h);
        b.setDensity(density);
        return b;
    }
}
