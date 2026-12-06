package com.djoussetech.md;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // Bouton Retour Android : intercepte via le dispatcher officiel (contourne
    // l'onBackPressed legacy que Capacitor court-circuite). Delegue a l'historique
    // de navigation de l'interface (window.DJNavBack) ; sinon, comportement par defaut.
    private void registerBackHandler() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                try {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        WebView wv = getBridge().getWebView();
                        wv.evaluateJavascript("(function(){try{return !!(window.DJNavBack && window.DJNavBack());}catch(e){return 'ERR:'+e.message;}})()", result -> {
                            if (!"true".equals(result)) {
                                runOnUiThread(() -> finish());
                            }
                        });
                        return;
                    }
                } catch (Exception ignored) { }
                finish();
            }
        });
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BotServicePlugin.class);
        registerPlugin(BillingPlugin.class);
        super.onCreate(savedInstanceState);
        registerBackHandler();

        try {
            getWindow().setStatusBarColor(Color.parseColor("#0B1220"));
            getWindow().setNavigationBarColor(Color.parseColor("#0D1626"));
            WindowInsetsControllerCompat controller =
                    new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView());
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        } catch (Exception ignored) { }

        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(Color.parseColor("#0B1220"));
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView wv = getBridge().getWebView();
                wv.setBackgroundColor(Color.parseColor("#0B1220"));
                WebSettings ws = wv.getSettings();
                ws.setDomStorageEnabled(true);
                ws.setDatabaseEnabled(true);
            }
        } catch (Exception ignored) { }
    }
}
