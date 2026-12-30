package com.bimzy27.streakbound;

import android.app.Activity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/** Lets Google Play show its own card for a rating. Play decides whether it does, and never says so. When to ask is up to src/lib/rating.ts, which only does in the version from Google Play. */
@CapacitorPlugin(name = "Rating")
public class RatingPlugin extends Plugin {

    @PluginMethod
    public void ask(PluginCall call) {
        try {
            ReviewManager play = ReviewManagerFactory.create(getContext());
            play.requestReviewFlow().addOnCompleteListener(ready -> {
                Activity on = getActivity();
                if (!ready.isSuccessful() || on == null || on.isFinishing()) {
                    call.reject("Google Play cannot ask right now.", "unavailable");
                    return;
                }
                play.launchReviewFlow(on, ready.getResult()).addOnCompleteListener(done -> call.resolve());
            });
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()), "unavailable");
        }
    }
}
