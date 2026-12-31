package com.bimzy27.streakbound;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.atomic.AtomicBoolean;

/** Asks Google Play which link led to this copy of the app, so that an invite survives the way through the store. What is in it is read in src/lib/invite.ts. */
@CapacitorPlugin(name = "Referrer")
public class ReferrerPlugin extends Plugin {

    @PluginMethod
    public void read(PluginCall call) {
        AtomicBoolean answered = new AtomicBoolean();
        try {
            InstallReferrerClient play = InstallReferrerClient.newBuilder(getContext()).build();
            play.startConnection(new InstallReferrerStateListener() {
                @Override
                public void onInstallReferrerSetupFinished(int code) {
                    if (!answered.compareAndSet(false, true)) return;
                    try {
                        if (code != InstallReferrerClient.InstallReferrerResponse.OK) {
                            call.reject("Google Play does not say.", "unavailable");
                            return;
                        }
                        JSObject out = new JSObject();
                        String from = play.getInstallReferrer().getInstallReferrer();
                        out.put("referrer", from == null ? "" : from);
                        call.resolve(out);
                    } catch (Exception e) {
                        call.reject(String.valueOf(e.getMessage()), "unavailable");
                    } finally {
                        play.endConnection();
                    }
                }

                @Override
                public void onInstallReferrerServiceDisconnected() {
                    if (answered.compareAndSet(false, true)) call.reject("Google Play went away.", "unavailable");
                }
            });
        } catch (Exception e) {
            if (answered.compareAndSet(false, true)) call.reject(String.valueOf(e.getMessage()), "unavailable");
        }
    }
}
