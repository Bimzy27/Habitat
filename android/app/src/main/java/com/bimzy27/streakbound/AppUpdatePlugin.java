package com.bimzy27.streakbound;

import android.app.Activity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.InstallStateUpdatedListener;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.InstallStatus;
import com.google.android.play.core.install.model.UpdateAvailability;

/**
 * Google Play's own in-app update, the flexible kind: Play's card asks, the download runs while the app goes on, and a restart installs it. Only Play knows which version it has
 * for this person (reviews and staged rollouts), so only Play is asked. When to ask is up to src/lib/upgrade.ts, which only does in the version from Google Play.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    private AppUpdateManager play;
    private AppUpdateInfo info; // good for one start
    private ActivityResultLauncher<IntentSenderRequest> card;
    private PluginCall asking;
    private final InstallStateUpdatedListener listener = state -> {
        if (state.installStatus() == InstallStatus.DOWNLOADED) notifyListeners("ready", new JSObject());
    };

    @Override
    public void load() {
        // Android wants this before the screen is there, so it cannot wait for the first call.
        card = getBridge().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result -> {
            PluginCall call = asking;
            asking = null;
            if (call != null) call.resolve(new JSObject().put("accepted", result.getResultCode() == Activity.RESULT_OK));
        });
    }

    private AppUpdateManager play() {
        if (play == null) {
            play = AppUpdateManagerFactory.create(getContext());
            play.registerListener(listener);
        }
        return play;
    }

    /** state: 'ready' when an update is downloaded and waits for a restart, 'available' when Play has one and lets it be offered here, otherwise 'none'. */
    @PluginMethod
    public void check(PluginCall call) {
        try {
            play().getAppUpdateInfo().addOnSuccessListener(found -> {
                info = null;
                String state = "none";
                int status = found.installStatus();
                if (status == InstallStatus.DOWNLOADED) state = "ready";
                else if (
                    found.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE &&
                    status != InstallStatus.PENDING && status != InstallStatus.DOWNLOADING && status != InstallStatus.INSTALLING &&
                    found.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)
                ) {
                    info = found;
                    state = "available";
                }
                call.resolve(new JSObject().put("state", state));
            }).addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage()), "unavailable"));
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()), "unavailable");
        }
    }

    /** Shows Play's card. Resolves with the answer, and the download goes on by itself. */
    @PluginMethod
    public void start(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            AppUpdateInfo found = info;
            info = null;
            if (found == null || asking != null) {
                call.reject("There is no update to start.", "unavailable");
                return;
            }
            asking = call;
            try {
                if (play().startUpdateFlowForResult(found, card, AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build())) return;
                asking = null;
                call.reject("Google Play did not show its card.", "unavailable");
            } catch (Exception e) {
                asking = null;
                call.reject(String.valueOf(e.getMessage()), "unavailable");
            }
        });
    }

    /** Installs what was downloaded. Play closes the app for it and opens the new one. */
    @PluginMethod
    public void finish(PluginCall call) {
        try {
            play().completeUpdate().addOnSuccessListener(done -> call.resolve()).addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage()), "unavailable"));
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()), "unavailable");
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (play != null) play.unregisterListener(listener);
    }
}
