package com.djoussetech.md;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.content.res.Resources;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;

import com.getcapacitor.JSObject;

import java.util.ArrayList;
import java.util.Locale;

/**
 * JarvisOverlayService — bulle flottante de l'assistant.
 *
 * Un simple cercle. Toucher : l'assistant écoute, puis répond à voix haute.
 * Appui long : pause / reprise (vibration). Déplaçable au doigt, aimantée
 * au bord, position mémorisée. Aucun texte, aucune zone de saisie.
 * Micro : ouvert UNIQUEMENT au toucher — jamais en cachette.
 */
public class JarvisOverlayService extends Service {

    private static final String CH = "jarvis_overlay";
    private static final int NOTIF_ID = 4242;
    private static final String PREFS = "jarvis_bubble";

    private static String cfgLogo;
    private static int cfgSize = -1, cfgOpacity = -1;

    private WindowManager wm;
    private View bubble;
    private FrameLayout bubbleRoot;
    private SpeechRecognizer recognizer;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private boolean paused = false;

    private static JarvisOverlayService instance;

    /* --------------------------- Config à chaud ----------------------------- */

    public static void updateConfig(String logo, Integer size, Integer opacity, Boolean hideFullscreen) {
        if (logo != null) cfgLogo = logo;
        if (size != null && size > 0) cfgSize = size;
        if (opacity != null && opacity >= 0) cfgOpacity = opacity;
        if (instance != null) instance.applyConfig();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        startForegroundWithNotification();
        buildBubble();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            cfgLogo = intent.getStringExtra("logo");
            cfgSize = intent.getIntExtra("size", 56);
            cfgOpacity = intent.getIntExtra("opacity", 100);
        }
        applyConfig();
        return START_STICKY;
    }

    private void applyConfig() {
        if (bubble == null) return;
        int size = px(cfgSize > 0 ? cfgSize : 56);
        ViewGroup.LayoutParams lp = bubble.getLayoutParams();
        if (lp != null) {
            lp.width = size;
            lp.height = size;
            bubble.setLayoutParams(lp);
        }
        bubble.setAlpha(Math.max(0.4f, Math.min(1f, (cfgOpacity <= 0 ? 100 : cfgOpacity) / 100f)));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF29B6F6, 0xFF4FC3F7});
        bg.setShape(GradientDrawable.OVAL);
        bubble.setBackground(bg);
        bubbleRoot.removeAllViews();
        TextView letter = new TextView(this);
        letter.setText("jarvis".equals(cfgLogo) ? "J" : "DT");
        letter.setTextColor(Color.WHITE);
        letter.setTypeface(Typeface.DEFAULT_BOLD);
        letter.setTextSize(px(56) / 4.2f / getResources().getDisplayMetrics().density);
        letter.setGravity(Gravity.CENTER);
        FrameLayout.LayoutParams flp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        bubbleRoot.addView(letter, flp);
    }

    /* ------------------------------ Bulle ------------------------------------ */

    private void buildBubble() {
        bubbleRoot = new FrameLayout(this);
        bubble = bubbleRoot;
        applyConfig();

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
                PixelFormat.TRANSLUCENT);
        int[] pos = loadPosition();
        lp.x = pos[0];
        lp.y = pos[1];
        lp.gravity = Gravity.TOP | Gravity.START;
        try {
            wm.addView(bubble, lp);
        } catch (Exception e) {
            stopSelf();
            return;
        }
        attachDragBehaviour(bubble, lp);
    }

    private void attachDragBehaviour(View v, WindowManager.LayoutParams lp) {
        final float[] down = new float[2];
        final boolean[] moved = {false};
        final long[] downAt = {0};
        v.setOnTouchListener((view, ev) -> {
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    down[0] = ev.getRawX();
                    down[1] = ev.getRawY();
                    downAt[0] = System.currentTimeMillis();
                    moved[0] = false;
                    return false;
                case MotionEvent.ACTION_MOVE: {
                    float dx = ev.getRawX() - down[0], dy = ev.getRawY() - down[1];
                    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) moved[0] = true;
                    lp.x += (int) dx;
                    lp.y += (int) dy;
                    down[0] = ev.getRawX();
                    down[1] = ev.getRawY();
                    try { wm.updateViewLayout(v, lp); } catch (Exception ignored) {}
                    return true;
                }
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL: {
                    if (!moved[0] && System.currentTimeMillis() - downAt[0] < 500) {
                        toggleListen();
                        return true;
                    }
                    snapToEdge(v, lp);
                    return true;
                }
            }
            return false;
        });
        v.setOnLongClickListener(view -> {
            paused = !paused;
            vibrate();
            if (paused) stopListening();
            return true;
        });
    }

    private void snapToEdge(View v, WindowManager.LayoutParams lp) {
        int screenW = getResources().getDisplayMetrics().widthPixels;
        int w = v.getWidth() > 0 ? v.getWidth() : px(56);
        boolean leftEdge = lp.x + w / 2f < screenW / 2f;
        lp.x = leftEdge ? 0 : screenW - w;
        if (lp.y < px(40)) lp.y = px(40);
        try { wm.updateViewLayout(v, lp); } catch (Exception ignored) {}
        prefs.edit().putInt("x", lp.x).putInt("y", lp.y).apply();
    }

    private int[] loadPosition() {
        int x = prefs.getInt("x", -1);
        int y = prefs.getInt("y", px(220));
        int screenW = getResources().getDisplayMetrics().widthPixels;
        if (x < 0 || x > screenW) x = screenW - px(56);
        return new int[]{x, y};
    }

    /* ------------------------------ Écoute ----------------------------------- */

    private void toggleListen() {
        if (paused) { paused = false; return; }
        startListening();
    }

    private void startListening() {
        if (androidx.core.content.ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            JSObject d = new JSObject();
            d.put("type", "permission");
            d.put("alias", "micro");
            JarvisPlugin.emit("jarvisBubble", d);
            return;
        }
        if (recognizer == null) recognizer = SpeechRecognizer.createSpeechRecognizer(this);
        recognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(android.os.Bundle params) { vibrateShort(); }
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float rmsdB) {}
            @Override public void onBufferReceived(byte[] buffer) {}
            @Override public void onEndOfSpeech() {}
            @Override public void onError(int error) {
                if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                    JSObject d = new JSObject();
                    d.put("type", "listenRetry");
                    JarvisPlugin.emit("jarvisBubble", d);
                }
            }
            @Override public void onResults(android.os.Bundle results) {
                ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (list != null && !list.isEmpty() && !list.get(0).trim().isEmpty()) {
                    askJarvis(list.get(0).trim());
                }
            }
            @Override public void onPartialResults(android.os.Bundle partialResults) {}
            @Override public void onEvent(int eventType, android.os.Bundle params) {}
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, cfgLang());
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, cfgLang());
        recognizer.startListening(i);
    }

    private String cfgLang() {
        return prefs.getString("lang", "fr-FR");
    }

    private void stopListening() {
        if (recognizer != null) {
            try { recognizer.stopListening(); } catch (Exception ignored) {}
        }
    }

    /* --------------------------- Cerveau (pont) ------------------------------ */

    /** La phrase reconnue est envoyée au cerveau, dans l'application. */
    private void askJarvis(String text) {
        JSObject d = new JSObject();
        d.put("type", "speech");
        d.put("text", text);
        d.put("lang", cfgLang());
        JarvisPlugin.emit("jarvisBubble", d);
        vibrate();
    }

    /** Réponse renvoyée par l'application (via JarvisPlugin.replyFromApp). */
    public static void replyFromApp(String text, String lang) {
        if (instance == null) return;
        instance.handler.post(() -> instance.speakOut(text, lang));
    }

    public static void errorFromApp(String message) { /* silencieux : cercle sans texte */ }

    private void speakOut(String text, String lang) {
        JSObject d = new JSObject();
        d.put("type", "reply");
        d.put("text", text);
        JarvisPlugin.emit("jarvisBubble", d);
    }

    private void vibrate() {
        try {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v != null && Build.VERSION.SDK_INT >= 26) {
                v.vibrate(VibrationEffect.createOneShot(30, VibrationEffect.DEFAULT_AMPLITUDE));
            }
        } catch (Exception ignored) {}
    }

    private void vibrateShort() {
        try {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v != null && Build.VERSION.SDK_INT >= 26) {
                v.vibrate(VibrationEffect.createOneShot(15, 80));
            }
        } catch (Exception ignored) {}
    }

    /* -------------------------- Notification --------------------------------- */

    private void startForegroundWithNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        NotificationChannel ch = new NotificationChannel(CH, "Assistant Jarvis",
                NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Assistant actif en arrière-plan");
        nm.createNotificationChannel(ch);

        Intent open = new Intent(this, com.djoussetech.md.MainActivity.class);
        PendingIntent pOpen = PendingIntent.getActivity(this, 1, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CH)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Jarvis est actif")
                .setContentText("Touchez la bulle et parlez · Appui long pour mettre en pause")
                .setContentIntent(pOpen)
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            } catch (Exception e) {
                // Micro pas encore accordé ou démarrage hors éligibilité :
                // on démarre en service de premier plan simple.
                startForeground(NOTIF_ID, n);
            }
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    /* ----------------------------- Arrêt ------------------------------------- */

    @Override
    public void onDestroy() {
        instance = null;
        if (bubble != null) { try { wm.removeView(bubble); } catch (Exception ignored) {} bubble = null; }
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        JSObject d = new JSObject();
        d.put("type", "stopped");
        JarvisPlugin.emit("jarvisBubble", d);
        super.onDestroy();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // La bulle reste active en arrière-plan, sauf pause demandée.
        if (paused) stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    /* ---------------------------- Utilitaires -------------------------------- */

    private int px(int dp) {
        return Math.round(dp * Resources.getSystem().getDisplayMetrics().density);
    }
}
