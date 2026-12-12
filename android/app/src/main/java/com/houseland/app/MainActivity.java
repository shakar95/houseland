package com.houseland.app;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeGoogleAuthPlugin.class);
        super.onCreate(savedInstanceState);

        // Consistent dark royal-blue system bars & light icons across Android 7-16.
        // Note: Capacitor 8's built-in SystemBars plugin already applies systemBars,
        // displayCutout, and IME (keyboard) insets on DecorView. Adding a second
        // WindowInsets listener on android.R.id.content causes double IME padding
        // that shrinks the WebView to a tiny strip when the keyboard opens.
        try {
            int bgColor = Color.parseColor("#060d1f");
            getWindow().setStatusBarColor(bgColor);
            getWindow().setNavigationBarColor(bgColor);
            getWindow().getDecorView().setBackgroundColor(bgColor);

            View contentView = findViewById(android.R.id.content);
            if (contentView != null) {
                contentView.setBackgroundColor(bgColor);
            }

            WindowInsetsControllerCompat insetsController =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            if (insetsController != null) {
                insetsController.setAppearanceLightStatusBars(false);
                insetsController.setAppearanceLightNavigationBars(false);
            }
        } catch (Exception ignored) {}

        // Clean WebView scrollbars & overscroll
        try {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.setVerticalScrollBarEnabled(false);
                webView.setHorizontalScrollBarEnabled(false);
                webView.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
                webView.setBackgroundColor(Color.parseColor("#060d1f"));
            }
        } catch (Exception ignored) {}
    }
}
