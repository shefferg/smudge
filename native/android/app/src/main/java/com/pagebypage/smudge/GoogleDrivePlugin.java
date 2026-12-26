package com.pagebypage.smudge;

import android.app.Activity;
import android.app.PendingIntent;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

// Asks Android for permission to use Smudge's own hidden folder in the user's Google Drive, and nothing else there.
// The app is recognized by its package name and signing certificate, so no key or client ID is kept here.
@CapacitorPlugin(name = "GoogleDrive")
public class GoogleDrivePlugin extends Plugin {

    private static final String SCOPE = "https://www.googleapis.com/auth/drive.appdata";
    private ActivityResultLauncher<IntentSenderRequest> launcher;
    private PluginCall waiting;

    @Override
    public void load() {
        launcher = getBridge().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), (result) -> {
            PluginCall call = waiting;
            waiting = null;
            if (call == null) return;
            if (result.getResultCode() != Activity.RESULT_OK) {
                call.reject("cancelled", "cancelled");
                return;
            }
            try {
                answer(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(result.getData()));
            } catch (ApiException e) {
                call.reject("google " + e.getStatusCode(), "auth");
            }
        });
    }

    // { ask: true } may show Google's own window; without it the answer comes only if permission was already given.
    @PluginMethod
    public void authorize(PluginCall call) {
        AuthorizationRequest request = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(SCOPE))).build();
        Identity.getAuthorizationClient(getActivity())
            .authorize(request)
            .addOnSuccessListener((result) -> {
                if (!result.hasResolution()) {
                    answer(call, result);
                    return;
                }
                PendingIntent window = result.getPendingIntent();
                if (window == null || !Boolean.TRUE.equals(call.getBoolean("ask", false))) {
                    call.reject("permission needed", "auth");
                    return;
                }
                if (waiting != null) waiting.reject("cancelled", "cancelled");
                waiting = call;
                launcher.launch(new IntentSenderRequest.Builder(window.getIntentSender()).build());
            })
            .addOnFailureListener((e) -> call.reject(String.valueOf(e.getMessage()), "auth"));
    }

    // Drop a token that no longer works, so the next one is new.
    @PluginMethod
    public void forget(PluginCall call) {
        String token = call.getString("token");
        if (token == null) {
            call.resolve();
            return;
        }
        Identity.getAuthorizationClient(getActivity()).clearToken(ClearTokenRequest.builder().setToken(token).build()).addOnCompleteListener((task) -> call.resolve());
    }

    private void answer(PluginCall call, AuthorizationResult result) {
        if (result.getAccessToken() == null) {
            call.reject("no token", "auth");
            return;
        }
        JSObject out = new JSObject();
        out.put("token", result.getAccessToken());
        call.resolve(out);
    }
}
