package com.houseland.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import java.security.MessageDigest;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {
    // Web OAuth Client ID (project 93973793216) — used as serverClientId to mint ID token for Supabase GoTrue
    private static final String DEFAULT_WEB_CLIENT_ID =
        "93973793216-5e8m441difv3141tj42dlko7qr49oumo.apps.googleusercontent.com";

    private String getRuntimeSha1(Activity activity) {
        try {
            PackageManager pm = activity.getPackageManager();
            Signature[] sigs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageInfo(activity.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                sigs = info.signingInfo != null ? info.signingInfo.getApkContentsSigners() : null;
            } else {
                PackageInfo info = pm.getPackageInfo(activity.getPackageName(), PackageManager.GET_SIGNATURES);
                sigs = info.signatures;
            }
            if (sigs == null || sigs.length == 0) return "NONE";
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(sigs[0].toByteArray());
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < digest.length; i++) {
                if (i > 0) sb.append(':');
                sb.append(String.format("%02X", digest[i]));
            }
            return sb.toString();
        } catch (Exception e) {
            return "ERR:" + e.getMessage();
        }
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable", "NO_ACTIVITY");
            return;
        }

        String rawClientId = call.getString("serverClientId", DEFAULT_WEB_CLIENT_ID);
        String webClientId = (rawClientId != null && !rawClientId.trim().isEmpty())
            ? rawClientId.trim()
            : DEFAULT_WEB_CLIENT_ID;

        activity.runOnUiThread(() -> {
            try {
                CredentialManager credentialManager = CredentialManager.create(activity);
                GetSignInWithGoogleOption signInWithGoogleOption =
                    new GetSignInWithGoogleOption.Builder(webClientId).build();

                GetCredentialRequest request = new GetCredentialRequest.Builder()
                    .addCredentialOption(signInWithGoogleOption)
                    .build();

                credentialManager.getCredentialAsync(
                    activity,
                    request,
                    new CancellationSignal(),
                    ContextCompat.getMainExecutor(activity),
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse result) {
                            Credential credential = result.getCredential();
                            if (credential instanceof CustomCredential
                                && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                try {
                                    GoogleIdTokenCredential googleCred =
                                        GoogleIdTokenCredential.createFrom(credential.getData());
                                    String idToken = googleCred.getIdToken();
                                    if (idToken == null || idToken.isEmpty()) {
                                        call.reject("No ID token returned from Google Sign-In", "NO_ID_TOKEN");
                                        return;
                                    }
                                    JSObject ret = new JSObject();
                                    ret.put("idToken", idToken);
                                    ret.put("email", googleCred.getId());
                                    ret.put("displayName", googleCred.getDisplayName());
                                    call.resolve(ret);
                                } catch (Exception e) {
                                    call.reject("Failed to parse Google ID token: " + e.getMessage(), "PARSE_ERROR");
                                }
                            } else {
                                call.reject("Unexpected credential type: " + credential.getType(), "UNEXPECTED_CREDENTIAL");
                            }
                        }

                        @Override
                        public void onError(@NonNull GetCredentialException e) {
                            String msg = e.getMessage() != null ? e.getMessage() : "";
                            String lower = msg.toLowerCase();
                            boolean genuineUserCancel = (e instanceof GetCredentialCancellationException)
                                && !lower.contains("reauth")
                                && !lower.contains("developer")
                                && !lower.contains("28444")
                                && !lower.contains("28436")
                                && !lower.contains("16]")
                                && !lower.contains("failed");

                            if (genuineUserCancel) {
                                call.reject("User canceled sign-in", "CANCELED");
                            } else {
                                String sha1 = getRuntimeSha1(activity);
                                call.reject(
                                    "Google Sign-In (" + e.getClass().getSimpleName() + "): " + msg + " | SHA1: " + sha1,
                                    e.getType()
                                );
                            }
                        }
                    }
                );
            } catch (Exception e) {
                call.reject("Google Sign-In error: " + e.getMessage(), "UNKNOWN");
            }
        });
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

    @PluginMethod
    public void signOut(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                CredentialManager credentialManager = CredentialManager.create(activity);
                credentialManager.clearCredentialStateAsync(
                    new ClearCredentialStateRequest(),
                    new CancellationSignal(),
                    ContextCompat.getMainExecutor(activity),
                    new CredentialManagerCallback<Void, ClearCredentialException>() {
                        @Override
                        public void onResult(Void result) {
                            call.resolve();
                        }

                        @Override
                        public void onError(@NonNull ClearCredentialException e) {
                            call.resolve();
                        }
                    }
                );
            } catch (Exception e) {
                call.resolve();
            }
        });
    }
}
