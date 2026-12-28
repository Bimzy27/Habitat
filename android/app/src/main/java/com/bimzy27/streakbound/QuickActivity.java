package com.bimzy27.streakbound;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import androidx.core.content.FileProvider;
import java.io.File;
import java.util.ArrayList;

/** Stands between the widget and the app. It opens the camera or the microphone at once, before the app has started, and shows nothing itself. */
public class QuickActivity extends Activity {

    private static final int CAMERA = 1, VOICE = 2;
    private String photo;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (saved != null) {
            photo = saved.getString("photo");
            return;
        }
        String what = getIntent().getStringExtra("what"), to = getIntent().getStringExtra("to");
        if ("camera".equals(what)) camera();
        else if ("listen".equals(what)) listen();
        else if ("launch".equals(what)) launch(to);
        else open(what == null ? "home" : what, to);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("photo", photo);
    }

    @SuppressWarnings("deprecation") // The newer way needs an AppCompat activity, which cannot be see-through this cheaply.
    private void camera() {
        File dir = new File(getCacheDir(), "quick");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        dir.mkdirs();
        File file = new File(dir, System.currentTimeMillis() + ".jpg");
        photo = file.getPath();
        try {
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, uri).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", uri));
            startActivityForResult(i, CAMERA);
        } catch (ActivityNotFoundException | SecurityException | IllegalArgumentException e) {
            open("photo", "");
        }
    }

    @SuppressWarnings("deprecation")
    private void listen() {
        try {
            startActivityForResult(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_PROMPT, getString(R.string.widget_ask)).putExtra(RecognizerIntent.EXTRA_LANGUAGE, WidgetStore.state(this).locale.toLanguageTag()), VOICE);
        } catch (ActivityNotFoundException | SecurityException e) {
            open("voice", "");
        }
    }

    private void launch(String app) {
        Intent i = getPackageManager().getLaunchIntentForPackage(app);
        try {
            if (i == null) throw new ActivityNotFoundException();
            startActivity(i);
            finish();
        } catch (ActivityNotFoundException | SecurityException e) {
            open("home", "");
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result == RESULT_CANCELED) {
            finish();
        } else if (request == CAMERA) {
            boolean taken = result == RESULT_OK && photo != null && new File(photo).length() > 0;
            open("photo", taken ? photo : "");
        } else {
            ArrayList<String> heard = data == null ? null : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            open("voice", heard == null || heard.isEmpty() ? "" : heard.get(0));
        }
    }

    private void open(String what, String with) {
        WidgetStore.ask(this, what, with);
        startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        WidgetPlugin.wake();
        finish();
    }
}
