package com.bimzy27.habitat;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.util.Log;
import android.widget.RemoteViews;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The home screen widget: the hero fighting, how far he is, and buttons for habits and food. */
public class StreakWidget extends AppWidgetProvider {

    static final String TOUCH = "com.bimzy27.habitat.TOUCH";
    static final int ROW = 60, PAD = 4, CELL = 56, WIDE = 340, HIGH = 180;
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        later(c, () -> { for (int id : ids) draw(c, m, id, true, null); });
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) {
        later(c, () -> draw(c, m, id, true, null));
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
            refresh(c, false, forward ? habit : null);
            WidgetPlugin.wake();
            if (!forward) return;
            try {
                Thread.sleep(480);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            refresh(c, false, null);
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

    /** With everything set, the fight itself is sent again too. Otherwise only the numbers and buttons change. */
    static void refresh(Context c, boolean everything, String burst) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : placed(c)) draw(c, m, id, everything, burst);
    }

    /** Width and height in dp, for a phone held upright. */
    static int[] size(AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        return new int[] { w > 60 ? w : WIDE, h > 60 ? h : HIGH };
    }

    static int perRow(int w) {
        return Math.max(2, (w - 12) / CELL);
    }

    static int rows(int w, int h, int habits) {
        return h >= 236 && habits > perRow(w) - 2 ? 2 : 1;
    }

    static int sceneHigh(int h, int rows) {
        return Math.max(40, h - rows * ROW - PAD);
    }

    private static void draw(Context c, AppWidgetManager m, int id, boolean everything, String burst) {
        int[] size = size(m, id);
        WidgetState s = WidgetStore.state(c);
        // The boss has a fight of his own, so the pictures change when he arrives and when he is beaten.
        String shows = WidgetStore.prefs(c).getString("key", "") + (s.wave % 10 == 0 ? "boss" : "") + s.dark, last = "shows" + id;
        boolean all = everything || !shows.equals(WidgetStore.prefs(c).getString(last, null));
        RemoteViews v = build(c, s, size[0], size[1], all, burst);
        if (all) m.updateAppWidget(id, v); else m.partiallyUpdateAppWidget(id, v);
        WidgetStore.prefs(c).edit().putString(last, shows).apply();
    }

    static RemoteViews build(Context c, WidgetState s, int w, int h, boolean all, String burst) {
        DisplayMetrics screen = c.getResources().getDisplayMetrics();
        float dp = screen.density;
        WidgetArt art = new WidgetArt(Typeface.createFromAsset(c.getAssets(), "widget/lilita.ttf"), dp);
        int per = perRow(w), rows = rows(w, h, s.habits.size()), cell = Math.round(ROW * dp);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);

        v.setInt(R.id.body, "setBackgroundColor", s.dark);
        v.setImageViewBitmap(R.id.hud, art.hud(Math.round(w * dp), Math.round(sceneHigh(h, rows) * dp), s.level, s.wave, s.part, s.streak, s.note()));
        v.setContentDescription(R.id.scene, "Streakblade, level " + s.level + ", wave " + s.wave + (s.streak > 0 ? ", " + s.streak + " days in a row" : "") + (s.note() == null ? "" : ". " + s.note()));
        v.setOnClickPendingIntent(R.id.scene, go(c, "home", ""));
        if (all) fight(c, v, s.wave % 10 == 0, screen);

        v.removeAllViews(R.id.bar);
        int slots = rows * per - 2, n = s.habits.size(), shown = n > slots ? slots - 1 : n, at = 0;
        for (int r = 0; r < rows; r++) {
            RemoteViews row = new RemoteViews(c.getPackageName(), R.layout.widget_row);
            if (r == 0) {
                row.addView(R.id.row, food(c, R.drawable.widget_photo, "Log food with a photo", s.ai ? "camera" : "photo"));
                row.addView(R.id.row, food(c, R.drawable.widget_voice, "Log food by voice", "listen"));
            }
            for (int i = r == 0 ? 2 : 0; i < per; i++, at++) {
                if (at >= n && r == 0) break;
                RemoteViews one = new RemoteViews(c.getPackageName(), R.layout.widget_cell);
                if (at < shown) habit(c, one, art, s.habits.get(at), burst, cell);
                else if (at == shown && n > slots) {
                    one.setImageViewBitmap(R.id.cell, art.more(n - shown, cell));
                    one.setContentDescription(R.id.cell, (n - shown) + " more habits");
                    one.setOnClickPendingIntent(R.id.cell, go(c, "home", ""));
                }
                row.addView(R.id.row, one);
            }
            v.addView(R.id.bar, row);
        }
        return v;
    }

    private static void habit(Context c, RemoteViews v, WidgetArt art, WidgetState.Habit h, String burst, int cell) {
        boolean counts = h.goal > 1, here = "tick".equals(h.act) || "add".equals(h.act);
        String so = h.done() ? "done" : counts ? short_(h.value) + " of " + short_(h.goal) : "not done yet";
        v.setImageViewBitmap(R.id.cell, art.habit(icon(c, h.icon), h.color, h.done(), counts ? (float) (h.value / h.goal) : 0, counts ? short_(h.value) + "/" + short_(h.goal) : null, h.id.equals(burst), cell));
        v.setContentDescription(R.id.cell, h.name + ", " + so);
        if (here && (!h.done() || h.ticked)) {
            Intent i = new Intent(c, StreakWidget.class).setAction(TOUCH).setData(Uri.parse("streakblade://touch/" + Uri.encode(h.id))).putExtra("habit", h.id);
            v.setOnClickPendingIntent(R.id.cell, PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        } else v.setOnClickPendingIntent(R.id.cell, here ? go(c, "home", "") : go(c, h.act, h.target));
    }

    private static String short_(double v) {
        return v >= 1000 ? (Math.floor(v / 100) / 10 + "k").replace(".0k", "k") : v == Math.rint(v) ? String.valueOf((long) v) : String.valueOf(Math.round(v * 10) / 10.0);
    }

    private static RemoteViews food(Context c, int picture, String label, String what) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_food);
        v.setImageViewResource(R.id.food, picture);
        v.setContentDescription(R.id.food, label);
        v.setOnClickPendingIntent(R.id.food, go(c, what, ""));
        return v;
    }

    private static PendingIntent go(Context c, String what, String to) {
        Intent i = new Intent(c, QuickActivity.class).setData(Uri.parse("streakblade://" + what + "/" + Uri.encode(to))).putExtra("what", what).putExtra("to", to).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Bitmap icon(Context c, String name) {
        for (String n : List.of(name, "star")) {
            try (InputStream in = c.getAssets().open("widget/" + n + ".webp")) {
                return BitmapFactory.decodeStream(in);
            } catch (IOException e) {
                // An icon from a newer version. Use the star.
            }
        }
        return null;
    }

    /** Fills the flip book. Android refuses widgets with too many pixels, so a small screen gets every second or third picture. */
    private static void fight(Context c, RemoteViews v, boolean boss, DisplayMetrics screen) {
        v.removeAllViews(R.id.frames);
        File[] files = WidgetStore.frames(c, boss);
        if (files.length == 0 && boss) files = WidgetStore.frames(c, false);
        if (files.length == 0) return;
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(files[0].getPath(), o);
        long limit = 6L * screen.widthPixels * screen.heightPixels * 45 / 100, need = 2L * Math.max(1, o.outWidth) * Math.max(1, o.outHeight) * files.length;
        int every = (int) Math.max(1, (need + limit - 1) / limit);
        o.inJustDecodeBounds = false;
        o.inPreferredConfig = Bitmap.Config.RGB_565;
        o.inScaled = false;
        for (int i = 0; i < files.length; i += every) {
            Bitmap b = BitmapFactory.decodeFile(files[i].getPath(), o);
            if (b == null) continue;
            RemoteViews one = new RemoteViews(c.getPackageName(), R.layout.widget_frame);
            one.setImageViewBitmap(R.id.frame, b);
            v.addView(R.id.frames, one);
        }
        v.setInt(R.id.frames, "setFlipInterval", files.length < 2 ? 86_400_000 : Math.max(60, WidgetStore.prefs(c).getInt("gap", 90)) * every);
    }
}
