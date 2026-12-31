package com.bimzy27.streakbound;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.lang.ref.WeakReference;
import org.json.JSONException;
import org.json.JSONObject;

/** The app's side of the home screen widget. */
@CapacitorPlugin(name = "Widget")
public class WidgetPlugin extends Plugin {

    private static WeakReference<WidgetPlugin> live = new WeakReference<>(null);

    @Override
    public void load() {
        live = new WeakReference<>(this);
    }

    @Override
    protected void handleOnResume() {
        notifyListeners("wake", new JSObject());
    }

    /** Tells a running app that something was tapped on the widget. */
    static void wake() {
        WidgetPlugin p = live.get();
        if (p != null) p.notifyListeners("wake", new JSObject());
    }

    /** How big the fight is on screen, so it can be drawn to fit, and which pictures are already there. */
    @PluginMethod
    public void info(PluginCall call) {
        Context c = getContext();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = StreakWidget.placed(c), size = { StreakWidget.WIDE, StreakWidget.HIGH };
        for (int i = 0; i < ids.length; i++) {
            int[] s = StreakWidget.size(m, ids[i]);
            if (i == 0 || s[0] * s[1] > size[0] * size[1]) size = s;
        }
        WidgetState s = WidgetStore.state(c);
        int rows = StreakWidget.rows(size[0], size[1], s.habits.size(), s.diary);
        call.resolve(new JSObject().put("placed", ids.length).put("canAdd", m.isRequestPinAppWidgetSupported()).put("width", size[0]).put("height", StreakWidget.sceneHigh(size[1], rows))
            .put("density", (double) c.getResources().getDisplayMetrics().density).put("key", WidgetStore.prefs(c).getString("key", "")));
    }

    @PluginMethod
    public void take(PluginCall call) {
        try {
            JSObject out = new JSObject().put("queue", WidgetStore.queue(getContext()));
            JSONObject open = WidgetStore.asked(getContext());
            if (open != null) out.put("open", open);
            call.resolve(out);
        } catch (JSONException e) {
            call.reject("The widget's taps could not be read.", e);
        }
    }

    @PluginMethod
    public void save(PluginCall call) {
        try {
            WidgetStore.save(getContext(), call.getString("snap", "{}"), call.getArray("taken", new JSArray()));
            StreakWidget.refresh(getContext(), null);
            call.resolve();
        } catch (JSONException | RuntimeException e) {
            call.reject("The widget could not be updated.", new Exception(e));
        }
    }

    @PluginMethod
    public void scene(PluginCall call) {
        try {
            android.util.Log.i("StreakWidget", "New pictures, drawn in " + call.getInt("took", 0) + " ms");
            WidgetStore.saveScene(getContext(), call.getString("key", ""), call.getString("sheet", ""), call.getString("map", "{}"));
            StreakWidget.refresh(getContext(), null);
            call.resolve();
        } catch (IOException | RuntimeException e) {
            call.reject("The fight could not be saved for the widget.", new Exception(e));
        }
    }

    /** Android asks the person where to put it. */
    @PluginMethod
    public void add(PluginCall call) {
        Context c = getContext();
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        call.resolve(new JSObject().put("asked", m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(c, StreakWidget.class), null, null)));
    }
}
