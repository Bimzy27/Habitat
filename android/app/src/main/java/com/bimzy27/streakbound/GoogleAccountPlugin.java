package com.bimzy27.streakbound;

import android.os.CancellationSignal;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/** Shows the Google accounts on this phone and hands over a proof of the chosen one. The web layer signs in with it, or opens the browser when this fails. */
@CapacitorPlugin(name = "GoogleAccount")
public class GoogleAccountPlugin extends Plugin {

    @PluginMethod
    public void choose(PluginCall call) {
        String client = call.getString("client", ""), nonce = call.getString("nonce", "");
        if (client.isEmpty() || nonce.isEmpty()) {
            call.reject("A client and a nonce are needed.", "unavailable");
            return;
        }
        try {
            GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(client).setNonce(nonce).build())
                .build();
            CredentialManager.create(getContext()).getCredentialAsync(getActivity(), request, new CancellationSignal(), ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse result) {
                        finish(call, result.getCredential());
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException e) {
                        // Google also reports a copy of the app it does not know as cancelled. "Reauth" is how that one can be told apart.
                        String says = String.valueOf(e.getMessage());
                        boolean left = e instanceof GetCredentialCancellationException && !says.toLowerCase().contains("reauth");
                        call.reject(says, left ? "cancelled" : "unavailable");
                    }
                });
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()), "unavailable");
        }
    }

    private void finish(PluginCall call, Credential c) {
        try {
            if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                call.resolve(new JSObject().put("token", GoogleIdTokenCredential.createFrom(c.getData()).getIdToken()));
                return;
            }
        } catch (Exception e) {
            // Falls through to the browser.
        }
        call.reject("Google sent something else than an account.", "unavailable");
    }
}
