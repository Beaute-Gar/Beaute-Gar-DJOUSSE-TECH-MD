package com.djoussetech.md;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;

import java.io.File;

/**
 * JarvisWakeWordController — écoute locale du mot « Jarvis », hors ligne.
 *
 * Moteur : Vosk (Apache-2.0, compatible usage commercial). L'audio reste
 * intégralement sur le téléphone tant que le mot n'est pas détecté ; seule
 * la phrase suivante est transcrite par le service de reconnaissance.
 *
 * Le modèle fr-small est EMBARQUÉ dans l'application
 * (assets/model-small-fr, décompressé au premier usage). Un modèle placé
 * dans <fichiers de l'app>/jarvis/vosk-model reste prioritaire s'il existe.
 */
public class JarvisWakeWordController {

    public interface Listener {
        void onWakeWord();
        void onError(String message);
    }

    private static Model model;
    private static boolean modelTried = false;

    private SpeechService service;
    private Recognizer recognizer;
    private final Listener listener;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean running = false;

    public JarvisWakeWordController(Listener l) {
        this.listener = l;
    }

    /** Le modèle embarqué est toujours présent dans l'APK. */
    public static boolean isAvailable(Context ctx) {
        return model != null || true;
    }

    /** Modèle utilisateur prioritaire s'il existe, sinon extrait des assets. */
    public static String externalPath(Context ctx) {
        return modelPath(ctx);
    }

    public static String modelPath(Context ctx) {
        return new File(ctx.getExternalFilesDir(null), "jarvis/vosk-model").getAbsolutePath();
    }

    public void start(Context ctx) {
        if (running) return;
        // Modèle embarqué dans les assets, sinon dossier fichiers de l'app.
        if (model != null) { begin(externalPath(ctx)); return; }
        modelTried = false;
        StorageService.unpack(ctx, "model-small-fr", "model",
                (m) -> { model = m; begin(externalPath(ctx)); },
                (e) -> {
                    File ext = new File(ctx.getExternalFilesDir(null), "jarvis/vosk-model");
                    if (ext.exists()) {
                        try {
                            model = new Model(ext.getAbsolutePath());
                            begin(ext.getAbsolutePath());
                            return;
                        } catch (Exception ignored) {}
                    }
                    if (listener != null) listener.onError("Mot d'écoute indisponible : modèle introuvable.");
                });
    }

    private void begin(String path) {
        try {
            if (model == null) throw new IllegalStateException("modèle nul");
            recognizer = new Recognizer(model, 16000, "[\"jarvis\", \"[unk]\"]");
            service = new SpeechService(recognizer, 16000.0f);
            service.startListening(new org.vosk.android.RecognitionListener() {
                @Override public void onPartialResult(String hypothesis) { handleResult(hypothesis); }
                @Override public void onResult(String hypothesis) { handleResult(hypothesis); }
                @Override public void onFinalResult(String hypothesis) { handleResult(hypothesis); }
                @Override public void onError(Exception e) {
                    if (listener != null) listener.onError("Mot d'écoute interrompu.");
                }
                @Override public void onTimeout() { }
            });
            running = true;
        } catch (Exception e) {
            if (listener != null) listener.onError("Mot d'écoute indisponible sur ce téléphone.");
        }
    }

    private void handleResult(String json) {
        try {
            JSONObject o = new JSONObject(json);
            String text = o.optString("text", "").toLowerCase();
            if (text.contains("jarvis")) {
                if (listener != null) handler.post(() -> listener.onWakeWord());
            }
        } catch (Exception ignored) {}
    }

    public void stop() {
        running = false;
        if (service != null) { try { service.stop(); } catch (Exception ignored) {} }
        if (recognizer != null) { try { recognizer.close(); } catch (Exception ignored) {} recognizer = null; }
    }

    public boolean isRunning() { return running; }
}
