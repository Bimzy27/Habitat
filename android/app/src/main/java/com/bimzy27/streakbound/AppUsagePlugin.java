package com.bimzy27.streakbound;

import android.app.AppOpsManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Process;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.json.JSONException;

/** Lets the web layer see how long the apps someone linked to a habit were open each day. */
@CapacitorPlugin(name = "AppUsage")
public class AppUsagePlugin extends Plugin {

    private boolean granted() {
        AppOpsManager ops = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
        int mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getContext().getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    @PluginMethod
    public void hasAccess(PluginCall call) {
        call.resolve(new JSObject().put("granted", granted()));
    }

    @PluginMethod
    public void openAccessSettings(PluginCall call) {
        Intent direct = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, packageUri());
        if (!open(direct) && !open(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))) {
            call.reject("Usage access settings are not available on this phone.");
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void openAppInfo(PluginCall call) {
        open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri()));
        call.resolve();
    }

    @PluginMethod
    public void isInstalled(PluginCall call) {
        String pkg = call.getString("packageName", "");
        call.resolve(new JSObject().put("installed", getContext().getPackageManager().getLaunchIntentForPackage(pkg) != null));
    }

    @PluginMethod
    public void launch(PluginCall call) {
        Intent intent = getContext().getPackageManager().getLaunchIntentForPackage(call.getString("packageName", ""));
        call.resolve(new JSObject().put("opened", intent != null && open(intent)));
    }

    @PluginMethod
    public void listApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        TreeMap<String, JSObject> sorted = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        for (ResolveInfo r : pm.queryIntentActivities(launcher, 0)) {
            String pkg = r.activityInfo.packageName;
            if (pkg.equals(getContext().getPackageName())) continue;
            String name = String.valueOf(r.loadLabel(pm));
            sorted.put(name + "\n" + pkg, new JSObject().put("name", name).put("packageName", pkg));
        }
        JSArray apps = new JSArray();
        for (JSObject app : sorted.values()) apps.put(app);
        call.resolve(new JSObject().put("apps", apps));
    }

    @PluginMethod
    public void dailyMinutes(PluginCall call) {
        if (!granted()) {
            call.reject("Usage access is off.");
            return;
        }
        try {
            List<String> names = call.getArray("packageNames", new JSArray()).toList();
            JSObject usage = new JSObject();
            for (Map.Entry<String, Map<String, Double>> app : UsageReader.dailyMinutes(getContext(), names, call.getInt("days", 7)).entrySet()) {
                JSObject days = new JSObject();
                for (Map.Entry<String, Double> day : app.getValue().entrySet()) days.put(day.getKey(), day.getValue().doubleValue());
                usage.put(app.getKey(), days);
            }
            call.resolve(new JSObject().put("usage", usage));
        } catch (JSONException e) {
            call.reject("The list of apps could not be read.", e);
        }
    }

    private Uri packageUri() {
        return Uri.fromParts("package", getContext().getPackageName(), null);
    }

    private boolean open(Intent intent) {
        try {
            getContext().startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }
}
