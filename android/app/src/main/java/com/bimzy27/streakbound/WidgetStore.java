package com.bimzy27.streakbound;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Everything the widget and the app leave for each other: the app's outlook, the pictures of the fight, and what was tapped. */
final class WidgetStore {

    private static final Object LOCK = new Object();
    private static final long OPEN_FOR = 5 * 60_000;
    private static int serial;

    private WidgetStore() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("widget", Context.MODE_PRIVATE);
    }

    static JSONObject snapshot(Context c) {
        try {
            String s = prefs(c).getString("snap", null);
            return s == null ? null : new JSONObject(s);
        } catch (JSONException e) {
            return null;
        }
    }

    static JSONArray queue(Context c) {
        try {
            return new JSONArray(prefs(c).getString("queue", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static WidgetState state(Context c) {
        return WidgetState.at(snapshot(c), queue(c), System.currentTimeMillis());
    }

    /** Saves the app's outlook and lets go of the taps it already contains, in one go, so nothing is counted twice or lost. */
    static void save(Context c, String snap, JSONArray taken) throws JSONException {
        synchronized (LOCK) {
            Set<String> gone = new HashSet<>();
            for (int i = 0; i < taken.length(); i++) gone.add(taken.getString(i));
            JSONArray old = queue(c), left = new JSONArray();
            for (int i = 0; i < old.length(); i++) if (!gone.contains(old.getJSONObject(i).optString("n"))) left.put(old.get(i));
            prefs(c).edit().putString("snap", snap).putString("queue", left.toString()).commit();
        }
    }

    /** A habit was tapped. Ticks it, counts one step, or takes back a tick the app has not seen yet. Says whether it moved forward. */
    static boolean touch(Context c, String id) {
        synchronized (LOCK) {
            WidgetState s = state(c);
            WidgetState.Habit h = s.find(id);
            if (h == null) return false;
            String today = WidgetState.day(System.currentTimeMillis()).toString();
            JSONArray q = queue(c);
            boolean forward = false;
            try {
                if (h.ticked) {
                    JSONArray left = new JSONArray();
                    for (int i = 0; i < q.length(); i++) {
                        JSONObject o = q.getJSONObject(i);
                        if (!(id.equals(o.optString("id")) && today.equals(o.optString("d")) && !o.has("add"))) left.put(o);
                    }
                    q = left;
                } else if (!h.done()) {
                    JSONObject o = new JSONObject().put("n", Long.toString(System.currentTimeMillis(), 36) + "-" + ++serial).put("id", id).put("d", today);
                    if ("add".equals(h.act)) o.put("add", h.step);
                    q.put(o);
                    forward = true;
                }
            } catch (JSONException e) {
                return false;
            }
            prefs(c).edit().putString("queue", q.toString()).commit();
            return forward;
        }
    }

    /** Leaves word for the app about what to show first. It goes stale, so an old wish never pops up later. */
    static void ask(Context c, String what, String with) {
        prefs(c).edit().putString("open", what).putString("with", with).putLong("asked", System.currentTimeMillis()).commit();
    }

    static JSONObject asked(Context c) throws JSONException {
        SharedPreferences p = prefs(c);
        String what = p.getString("open", null), with = p.getString("with", null);
        if (what == null) return null;
        p.edit().remove("open").remove("with").commit();
        if (Math.abs(System.currentTimeMillis() - p.getLong("asked", 0)) > OPEN_FOR) return null;
        return new JSONObject().put("what", what).put("with", with == null ? "" : with);
    }

    // ---- the picture of the fight
    private static File dir(Context c) {
        return new File(c.getFilesDir(), "widget");
    }

    /** One picture that holds the backdrop and every cut-out. Null until the app has drawn it. */
    static File sheet(Context c) {
        String name = prefs(c).getString("sheet", null);
        File f = name == null ? null : new File(dir(c), name);
        return f != null && f.isFile() ? f : null;
    }

    /** Where everything is on that picture (SceneMap in src/widget/scene.d.ts). */
    static JSONObject map(Context c) {
        try {
            return new JSONObject(prefs(c).getString("map", "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    /** From versions up to 1.9, which saved every picture on its own. Stands in until the app has been opened once. */
    static File older(Context c) {
        File f = new File(dir(c), "n0.jpg");
        return f.isFile() ? f : null;
    }

    /** A new name each time, so a widget that is being drawn right now never mixes an old picture with a new map. */
    static void saveScene(Context c, String key, String sheet, String map) throws IOException {
        File d = dir(c), to = new File(d, "scene-" + System.currentTimeMillis() + ".jpg");
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException("No room for the picture");
        try (FileOutputStream f = new FileOutputStream(to)) {
            f.write(Base64.decode(sheet, Base64.DEFAULT));
        }
        String was = prefs(c).getString("sheet", "");
        prefs(c).edit().putString("key", key).putString("sheet", to.getName()).putString("map", map).remove("gap").remove("normals").remove("bosses").commit();
        File[] all = d.listFiles();
        if (all != null) for (File f : all) if (!f.getName().equals(to.getName()) && !f.getName().equals(was)) f.delete();
    }
}
