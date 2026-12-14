package com.houseland.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.auth.api.signin.GoogleSignInStatusCodes;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.tasks.Task;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {
    // Web OAuth Client ID (same Google Cloud project 93973793216 as Android Client 93973793216-ajl4tejo3j6vqhoji4c56lq40t3dtgdm)
    private static final String DEFAULT_WEB_CLIENT_ID =
        "93973793216-5e8m441difv3141tj42dlko7qr49oumo.apps.googleusercontent.com";

    private GoogleSignInClient buildClient(String serverClientId) {
        String webClientId = (serverClientId != null && !serverClientId.trim().isEmpty())
            ? serverClientId.trim()
            : DEFAULT_WEB_CLIENT_ID;

        GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestEmail()
            .requestProfile()
            .requestIdToken(webClientId)
            .build();

        return GoogleSignIn.getClient(getActivity(), gso);
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }
        String serverClientId = call.getString("serverClientId", DEFAULT_WEB_CLIENT_ID);
        GoogleSignInClient client = buildClient(serverClientId);
        Intent signInIntent = client.getSignInIntent();
        startActivityForResult(call, signInIntent, "handleSignInResult");
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.trim().isEmpty()) {
            call.reject("Missing url");
            return;
        }
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to open URL: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void handleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        Intent data = result.getData();
        if (data == null && result.getResultCode() == Activity.RESULT_CANCELED) {
            call.reject("User canceled sign-in", "CANCELED");
            return;
        }

        try {
            Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
            GoogleSignInAccount account = task.getResult(ApiException.class);
            String idToken = account != null ? account.getIdToken() : null;
            if (idToken == null || idToken.isEmpty()) {
                call.reject("No ID token returned from Google Sign-In", "NO_ID_TOKEN");
                return;
            }

            JSObject ret = new JSObject();
            ret.put("idToken", idToken);
            ret.put("email", account.getEmail());
            ret.put("displayName", account.getDisplayName());
            call.resolve(ret);
        } catch (ApiException e) {
            int code = e.getStatusCode();
            // IMPORTANT: Do NOT check result.getResultCode() == Activity.RESULT_CANCELED here!
            // Play Services returns RESULT_CANCELED for real errors like 10 (DEVELOPER_ERROR)
            // and 12500 (SIGN_IN_FAILED). Only explicit status codes 12501 / 16 mean user canceled.
            if (code == GoogleSignInStatusCodes.SIGN_IN_CANCELLED || code == CommonStatusCodes.CANCELED) {
                call.reject("User canceled sign-in", "CANCELED");
            } else {
                call.reject("Google Sign-In failed (" + code + "): " + e.getMessage(), String.valueOf(code));
            }
        } catch (Exception e) {
            call.reject("Google Sign-In error: " + e.getMessage(), "UNKNOWN");
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        String serverClientId = call.getString("serverClientId", DEFAULT_WEB_CLIENT_ID);
        buildClient(serverClientId)
            .signOut()
            .addOnCompleteListener(task -> call.resolve());
    }
}
