package com.djoussetech.md;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.widget.Toast;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.Locale;

/**
 * JarvisPlugin — passerelle native de l'assistant Jarvis.
 *
 * Responsabilités :
 *  - autorisation « Afficher par-dessus les autres applications » ;
 *  - démarrage/arrêt/réglage de la bulle flottante (JarvisOverlayService) ;
 *  - reconnaissance vocale (micro ouvert uniquement sur demande) et voix ;
 *  - exécution des actions sur le téléphone via JarvisActionExecutor,
 *    jamais sans confirmation pour les actions sensibles.
 */
@CapacitorPlugin(name = "JarvisPlugin", permissions = {
        @Permission(strings = {Manifest.permission.RECORD_AUDIO}, alias = "micro"),
        @Permission(strings = {Manifest.permission.READ_CONTACTS}, alias = "contacts"),
        @Permission(strings = {Manifest.permission.WRITE_CALENDAR, Manifest.permission.READ_CALENDAR}, alias = "calendar"),
        @Permission(strings = {Manifest.permission.CALL_PHONE}, alias = "call")
})
public class JarvisPlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private JarvisActionExecutor executor;

    @Override
    public void load() {
        Holder.set(this);
        executor = new JarvisActionExecutor(getContext(), this::hasPerm);
        tts = new TextToSpeech(getContext(), status -> {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
                try { tts.setLanguage(Locale.FRENCH); } catch (Exception ignored) {}
            }
        });
    }

    private boolean hasPerm(String p) {
        return getActivity() != null &&
                androidx.core.content.ContextCompat.checkSelfPermission(getActivity(), p) == PackageManager.PERMISSION_GRANTED;
    }

    /* --------------------------- Bulle flottante ---------------------------- */

    @PluginMethod
    public void isOverlayGranted(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void requestOverlay(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(getContext())) {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void startBubble(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(getContext())) {
            call.reject("Autorisation d'affichage manquante");
            return;
        }
        Intent i = new Intent(getContext(), JarvisOverlayService.class);
        i.putExtra("logo", call.getString("logo", "djousse"));
        i.putExtra("size", call.getInt("size", 56));
        i.putExtra("opacity", call.getInt("opacity", 100));
        i.putExtra("wakeMode", call.getString("wakeMode", "push"));
        if (Build.VERSION.SDK_INT >= 26) {
            getContext().startForegroundService(i);
        } else {
            getContext().startService(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void updateBubble(PluginCall call) {
        JarvisOverlayService.updateConfig(
                call.getString("logo", null),
                call.getInt("size", -1),
                call.getInt("opacity", -1),
                call.getBoolean("hideFullscreen", null));
        call.resolve();
    }

    @PluginMethod
    public void stopBubble(PluginCall call) {
        getContext().stopService(new Intent(getContext(), JarvisOverlayService.class));
        call.resolve();
    }

    /* ------------------------------ Voix ------------------------------------ */

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String lang = call.getString("lang", "fr-FR");
        if (ttsReady && tts != null && !text.isEmpty()) {
            try {
                tts.setLanguage(lang.startsWith("en") ? Locale.ENGLISH : Locale.FRENCH);
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "jarvis");
            } catch (Exception ignored) {}
        }
        call.resolve();
    }

    @PluginMethod
    public void stopSpeak(PluginCall call) {
        if (tts != null) tts.stop();
        call.resolve();
    }

    /** L'interface renvoie la réponse du cerveau à la bulle (voix + historique). */
    @PluginMethod
    public void replyFromApp(PluginCall call) {
        JarvisOverlayService.replyFromApp(call.getString("text", ""), call.getString("lang", "fr-FR"));
        call.resolve();
    }

    /** Erreur renvoyée à la bulle (secousse + point rouge via libellé). */
    @PluginMethod
    public void bubbleError(PluginCall call) {
        JarvisOverlayService.errorFromApp(call.getString("message", "Erreur"));
        call.resolve();
    }

    /* --------------------------- Autorisations ------------------------------ */

    @PluginMethod
    public void hasPermission(PluginCall call) {
        String alias = call.getString("alias", "micro");
        String perm = mapPerm(alias);
        JSObject r = new JSObject();
        r.put("granted", hasPerm(perm));
        call.resolve(r);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        String alias = call.getString("alias", "micro");
        if (hasPerm(mapPerm(alias))) {
            JSObject r = new JSObject();
            r.put("granted", true);
            call.resolve(r);
            return;
        }
        requestPermissionForAlias(alias, call, "permCb");
    }

    @PermissionCallback
    private void permCb(PluginCall call) {
        String alias = call.getString("alias", "micro");
        JSObject r = new JSObject();
        r.put("granted", hasPerm(mapPerm(alias)));
        call.resolve(r);
    }

    private String mapPerm(String alias) {
        switch (alias) {
            case "contacts": return Manifest.permission.READ_CONTACTS;
            case "calendar": return Manifest.permission.WRITE_CALENDAR;
            case "call": return Manifest.permission.CALL_PHONE;
            default: return Manifest.permission.RECORD_AUDIO;
        }
    }

    /** Luminosité : ouvre les réglages (autorisation spéciale). */
    @PluginMethod
    public void openBrightnessSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS,
                Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /** Proposer Jarvis comme assistant par défaut (optionnel). */
    @PluginMethod
    public void requestAssistantRole(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                android.app.role.RoleManager rm = (android.app.role.RoleManager)
                        getContext().getSystemService(android.app.role.RoleManager.class);
                if (rm != null && rm.isRoleAvailable(android.app.role.RoleManager.ROLE_ASSISTANT)
                        && !rm.isRoleHeld(android.app.role.RoleManager.ROLE_ASSISTANT)) {
                    Intent i = rm.createRequestRoleIntent(android.app.role.RoleManager.ROLE_ASSISTANT);
                    getActivity().startActivityForResult(i, 4242);
                }
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Rôle indisponible");
        }
    }

    /* ---------------- Variantes play / complete ----------------------------- */

    /** Écran d'explication puis réglages du service optionnel. */
    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /**
     * État et actions du service optionnel (variante « complete » uniquement).
     * Réflexion : la classe n'existe pas dans la variante « play ».
     */
    @PluginMethod
    public void accessibility(PluginCall call) {
        JSObject out = new JSObject();
        out.put("available", false);
        out.put("ready", false);
        String cmd = call.getString("command", "status");
        try {
            Class<?> c = Class.forName("com.djoussetech.md.JarvisAccessibilityService");
            out.put("available", true);
            out.put("ready", Boolean.TRUE.equals(c.getMethod("isReady").invoke(null)));
            if ("back".equals(cmd)) out.put("done", Boolean.TRUE.equals(c.getMethod("performBack").invoke(null)));
            else if ("home".equals(cmd)) out.put("done", Boolean.TRUE.equals(c.getMethod("performHome").invoke(null)));
            else if ("tap".equals(cmd)) out.put("done", Boolean.TRUE.equals(c.getMethod("tap",
                    int.class, int.class).invoke(null, call.getInt("x", 0), call.getInt("y", 0))));
        } catch (ClassNotFoundException e) {
            // variante play : indisponible, pas d'erreur
        } catch (Exception e) {
            out.put("error", "Action impossible");
        }
        call.resolve(out);
    }

    /** Mot d'écoute hors ligne : modèle présent ? */
    @PluginMethod
    public void wakeWordStatus(PluginCall call) {
        JSObject out = new JSObject();
        out.put("available", JarvisWakeWordController.isAvailable(getContext()));
        out.put("path", JarvisWakeWordController.modelPath(getContext()));
        call.resolve(out);
    }

    /* ------------------------------ Actions --------------------------------- */

    /**
     * Exécute une action. `confirmed` doit venir d'une carte de confirmation
     * explicite de l'interface pour toute action sensible.
     */
    @PluginMethod
    public void execute(PluginCall call) {
        String action = call.getString("action", "");
        boolean confirmed = call.getBoolean("confirmed", false);
        android.util.Log.d("JarvisPlugin", "execute " + action);
        org.json.JSONObject params = new org.json.JSONObject();
        JSObject p = call.getData();
        try {
            if (p.has("params") && p.getJSObject("params") != null) {
                params = new org.json.JSONObject(p.getJSObject("params").toString());
            }
        } catch (Exception ignored) {}
        org.json.JSONObject res = executor.execute(action, params, confirmed);
        JSObject out = new JSObject();
        try {
            out.put("status", res.optString("status"));
            out.put("message", res.optString("message"));
            // Champs facultatifs (contact trouvé)
            if (res.has("name")) out.put("name", res.optString("name"));
            if (res.has("number")) out.put("number", res.optString("number"));
        } catch (Exception ignored) {}
        call.resolve(out);
    }

    /* --------------------- Événements vers l'interface ---------------------- */

    /** Le service de bulle notifie l'interface via ce point d'entrée. */
    static void emit(String event, JSObject data) {
        JarvisPlugin self = Holder.get();
        if (self != null) self.notifyListeners(event, data);
    }

    @Override
    protected void handleOnDestroy() {
        Holder.set(null);
        if (tts != null) { try { tts.shutdown(); } catch (Exception ignored) {} }
        super.handleOnDestroy();
    }

    private static class Holder {
        private static JarvisPlugin instance;
        static JarvisPlugin get() { return instance; }
        static void set(JarvisPlugin p) { instance = p; }
    }
}
