package com.djoussetech.md;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.provider.AlarmClock;
import android.provider.CalendarContract;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/**
 * JarvisActionExecutor — exécuteur d'actions « sur le téléphone ».
 * Méthodes officielles et peu intrusives uniquement (intents système,
 * réglages, panneau de réglages). Aucune action sensible n'est exécutée
 * sans confirmation préalable de l'utilisateur dans l'application.
 *
 * Résultat : { status: success | denied | unavailable, message }
 */
public class JarvisActionExecutor {

    public interface PermissionCheck {
        boolean granted(String permission);
    }

    private final Context ctx;
    private final PermissionCheck perms;

    public JarvisActionExecutor(Context ctx, PermissionCheck perms) {
        this.ctx = ctx;
        this.perms = perms;
    }

    /** Registre public des actions : nom, libellé, risque, confirmation. */
    public static JSONArray registry() {
        try {
            JSONArray arr = new JSONArray();
            Object[][] defs = {
                {"lampe", "Lampe torche", "sûr", false},
                {"minuteur", "Minuteur", "sûr", false},
                {"alarme", "Alarme", "sûr", false},
                {"ouvrir_app", "Ouvrir une application", "sûr", false},
                {"site", "Ouvrir un site", "sûr", false},
                {"itineraire", "Itinéraire", "sûr", false},
                {"camera", "Ouvrir la caméra", "sûr", false},
                {"partager", "Partager du texte", "sûr", false},
                {"volume", "Volume", "sûr", false},
                {"wifi", "Réglages Wi-Fi", "sûr", false},
                {"bluetooth", "Réglages Bluetooth", "sûr", false},
                {"contact", "Chercher un contact", "sûr", false},
                {"luminosite", "Luminosité", "sûr", false},
                {"dnd", "Ne pas déranger", "sûr", false},
                {"appeler", "Appeler", "sensible", true},
                {"sms", "Préparer un message", "sensible", true},
                {"email", "Préparer un e-mail", "sensible", true},
                {"agenda", "Ajouter un rendez-vous", "sensible", true}
            };
            for (Object[] d : defs) {
                JSONObject o = new JSONObject();
                o.put("name", d[0]);
                o.put("label", d[1]);
                o.put("risk", d[2]);
                o.put("confirm", d[3]);
                arr.put(o);
            }
            return arr;
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public JSONObject execute(String action, JSONObject params, boolean confirmed) {
        JSONObject res = new JSONObject();
        try {
            if (params == null) params = new JSONObject();
            boolean sensitive = "appeler".equals(action) || "sms".equals(action)
                    || "email".equals(action) || "agenda".equals(action);
            if (sensitive && !confirmed) {
                res.put("status", "denied");
                res.put("message", "Action sensible : confirmation requise");
                return res;
            }
            switch (action) {
                case "lampe": return torch(params);
                case "minuteur": return timer(params);
                case "alarme": return alarm(params);
                case "ouvrir_app": return openApp(params);
                case "site": return openUrl(params.optString("url"));
                case "itineraire": return maps(params.optString("destination"));
                case "camera": return camera();
                case "partager": return share(params);
                case "volume": return volume(params);
                case "wifi": return panel(Settings.Panel.ACTION_INTERNET_CONNECTIVITY, "Wi-Fi");
                case "bluetooth": return panel("ACTION_BLUETOOTH", "Bluetooth");
                case "contact": return contactSearch(params);
                case "luminosite": return brightness(params);
                case "dnd": return dnd(params);
                case "appeler": return call(params);
                case "sms": return sms(params);
                case "email": return email(params);
                case "agenda": return calendarAdd(params);
                default:
                    res.put("status", "unavailable");
                    res.put("message", "Action inconnue");
                    return res;
            }
        } catch (Exception e) {
            try { res.put("status", "unavailable"); res.put("message", "Action impossible : " + e.getMessage()); } catch (Exception ignored) {}
            return res;
        }
    }

    /* ------------------------------ Intents -------------------------------- */

    private JSONObject openApp(JSONObject p) throws Exception {
        String name = p.optString("app", "").trim().toLowerCase();
        PackageManager pm = ctx.getPackageManager();
        List<ResolveInfo> apps = pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0);
        ResolveInfo best = null;
        for (ResolveInfo ri : apps) {
            String label = String.valueOf(ri.loadLabel(pm)).toLowerCase();
            if (name.isEmpty() || label.contains(name)) { best = ri; break; }
        }
        if (best == null) return status("unavailable", "Application introuvable");
        Intent i = pm.getLaunchIntentForPackage(best.activityInfo.packageName);
        if (i == null) return status("unavailable", "Application introuvable");
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
        return status("success", "Application ouverte");
    }

    private JSONObject call(JSONObject p) throws Exception {
        String who = p.optString("who", "").trim();
        String number = p.optString("number", "");
        if (number.isEmpty() && !who.matches("[0-9+\\s-]+")) {
            // Recherche dans les contacts
            JSONObject c = contactNumber(who);
            number = c.optString("number");
            if (number.isEmpty()) return status("unavailable", "Numéro introuvable pour " + who);
        }
        Uri uri = Uri.parse("tel:" + Uri.encode(number.isEmpty() ? who : number));
        Intent i;
        if (perms.granted(Manifest.permission.CALL_PHONE) && p.optBoolean("direct")) {
            i = new Intent(Intent.ACTION_CALL, uri);
        } else {
            i = new Intent(Intent.ACTION_DIAL, uri);
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
        return status("success", "Appel préparé");
    }

    private JSONObject sms(JSONObject p) throws Exception {
        String who = p.optString("who", p.optString("number", ""));
        String body = p.optString("text", p.optString("body", ""));
        Uri uri = Uri.parse("smsto:" + Uri.encode(who));
        Intent i = new Intent(Intent.ACTION_SENDTO, uri);
        i.putExtra("sms_body", body);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
        return status("success", "Message préparé : touchez Envoyer");
    }

    private JSONObject email(JSONObject p) throws Exception {
        Intent i = new Intent(Intent.ACTION_SENDTO);
        i.setData(Uri.parse("mailto:" + Uri.encode(p.optString("who", ""))));
        i.putExtra(Intent.EXTRA_SUBJECT, p.optString("subject", ""));
        i.putExtra(Intent.EXTRA_TEXT, p.optString("text", p.optString("body", "")));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(i);
        } catch (Exception e) {
            return status("unavailable", "Aucune application de messagerie");
        }
        return status("success", "E-mail préparé : touchez Envoyer");
    }

    private JSONObject alarm(JSONObject p) throws Exception {
        Intent i = new Intent(AlarmClock.ACTION_SET_ALARM);
        i.putExtra(AlarmClock.EXTRA_HOUR, p.optInt("hour", 7));
        i.putExtra(AlarmClock.EXTRA_MINUTES, p.optInt("minute", 0));
        i.putExtra(AlarmClock.EXTRA_SKIP_UI, false);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
        return status("success", "Alarme préparée");
    }

    private JSONObject timer(JSONObject p) throws Exception {
        Intent i = new Intent(AlarmClock.ACTION_SET_TIMER);
        i.putExtra(AlarmClock.EXTRA_LENGTH, p.optInt("seconds", 300));
        i.putExtra(AlarmClock.EXTRA_SKIP_UI, false);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
        return status("success", "Minuteur préparé");
    }

    private JSONObject camera() throws Exception {
        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(i);
        } catch (Exception e) {
            return status("unavailable", "Caméra indisponible");
        }
        return status("success", "Caméra ouverte");
    }

    private JSONObject maps(String destination) throws Exception {
        if (destination == null || destination.trim().isEmpty()) return status("unavailable", "Destination manquante");
        Uri uri = Uri.parse("geo:0,0?q=" + Uri.encode(destination));
        Intent i = new Intent(Intent.ACTION_VIEW, uri);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(i);
        } catch (Exception e) {
            return status("unavailable", "Application de cartes introuvable");
        }
        return status("success", "Itinéraire préparé");
    }

    private JSONObject openUrl(String url) throws Exception {
        if (url == null || url.trim().isEmpty()) return status("unavailable", "Lien manquant");
        if (!url.startsWith("http")) url = "https://" + url;
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(i);
        } catch (Exception e) {
            return status("unavailable", "Navigateur introuvable");
        }
        return status("success", "Site ouvert");
    }

    private JSONObject share(JSONObject p) throws Exception {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, p.optString("text", ""));
        Intent chooser = Intent.createChooser(i, "Partager");
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(chooser);
        return status("success", "Partage préparé");
    }

    /* --------------------------- Réglages directs --------------------------- */

    private JSONObject torch(JSONObject p) throws Exception {
        try {
            CameraManager cm = (CameraManager) ctx.getSystemService(Context.CAMERA_SERVICE);
            String id = null;
            for (String c : cm.getCameraIdList()) {
                Boolean flash = cm.getCameraCharacteristics(c).get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (Boolean.TRUE.equals(flash)) { id = c; break; }
            }
            if (id == null) return status("unavailable", "Lampe indisponible");
            boolean on = p.optBoolean("on", true);
            cm.setTorchMode(id, on);
            return status("success", on ? "Lampe allumée" : "Lampe éteinte");
        } catch (Exception e) {
            return status("denied", "Impossible d'accéder à la lampe");
        }
    }

    private JSONObject volume(JSONObject p) throws Exception {
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        String dir = p.optString("direction", "up");
        int stream = AudioManager.STREAM_MUSIC;
        if ("vibrate".equals(dir)) {
            am.setRingerMode(AudioManager.RINGER_MODE_VIBRATE);
            return status("success", "Mode vibreur");
        }
        am.adjustStreamVolume(stream, "down".equals(dir) ? AudioManager.ADJUST_LOWER : AudioManager.ADJUST_RAISE, 0);
        return status("success", "Volume ajusté");
    }

    private JSONObject panel(String panelAction, String label) throws Exception {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            Intent i = new Intent(Settings.ACTION_WIRELESS_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            return status("success", label + " : réglages ouverts");
        }
        try {
            Intent i = (Intent) Settings.Panel.class.getField(panelAction).get(null);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            return status("success", label + " : réglages ouverts");
        } catch (Exception e) {
            return status("unavailable", label + " : réglages indisponibles");
        }
    }

    /* ---------------------------- Données ----------------------------------- */

    private JSONObject contactSearch(JSONObject p) throws Exception {
        if (!perms.granted(Manifest.permission.READ_CONTACTS)) return status("denied", "Accès aux contacts non accordé");
        String who = p.optString("who", "").trim();
        JSONObject out = contactNumber(who);
        if (out.optBoolean("found")) {
            out.put("status", "success");
            out.put("message", "Contact trouvé");
        } else {
            out.put("status", "unavailable");
            out.put("message", "Contact introuvable");
        }
        return out;
    }

    private JSONObject contactNumber(String who) throws Exception {
        JSONObject out = new JSONObject();
        out.put("found", false);
        if (!perms.granted(Manifest.permission.READ_CONTACTS) || who == null || who.trim().isEmpty()) return out;
        android.database.Cursor c = ctx.getContentResolver().query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER},
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?",
                new String[]{"%" + who + "%"}, null);
        if (c != null) {
            if (c.moveToFirst()) {
                out.put("found", true);
                out.put("name", c.getString(0));
                out.put("number", c.getString(1));
            }
            c.close();
        }
        return out;
    }

    private JSONObject calendarAdd(JSONObject p) throws Exception {
        if (!perms.granted(Manifest.permission.WRITE_CALENDAR)) return status("denied", "Accès à l'agenda non accordé");
        String title = p.optString("title", "Rendez-vous");
        long when = System.currentTimeMillis() + 3600_000L;
        String whenStr = p.optString("when", "");
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d{1,2})\\s*[:h]\\s*(\\d{2})?").matcher(whenStr);
        Calendar cal = Calendar.getInstance();
        if (m.find()) {
            cal.set(Calendar.HOUR_OF_DAY, Integer.parseInt(m.group(1)));
            cal.set(Calendar.MINUTE, m.group(2) != null ? Integer.parseInt(m.group(2)) : 0);
            if (cal.getTimeInMillis() < System.currentTimeMillis()) cal.add(Calendar.DAY_OF_YEAR, 1);
            when = cal.getTimeInMillis();
        }
        android.content.ContentValues cv = new android.content.ContentValues();
        cv.put(CalendarContract.Events.CALENDAR_ID, 1);
        cv.put(CalendarContract.Events.TITLE, title);
        cv.put(CalendarContract.Events.DTSTART, when);
        cv.put(CalendarContract.Events.DTEND, when + 3600_000L);
        cv.put(CalendarContract.Events.EVENT_TIMEZONE, java.util.TimeZone.getDefault().getID());
        try {
            ctx.getContentResolver().insert(CalendarContract.Events.CONTENT_URI, cv);
        } catch (Exception e) {
            return status("denied", "Ajout refusé");
        }
        return status("success", "Rendez-vous ajouté à l'agenda");
    }

    /** Luminosité : directe si l'autorisation spéciale est accordée, sinon réglages. */
    private JSONObject brightness(JSONObject p) throws Exception {
        if (!Settings.System.canWrite(ctx)) {
            Intent i = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS,
                    Uri.parse("package:" + ctx.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            return status("denied", "Autorisation de modification des réglages demandée");
        }
        int level = p.optInt("level", -1);
        int max = 255; // maximum standard de SCREEN_BRIGHTNESS
        int cur = Settings.System.getInt(ctx.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, 128);
        int next = level >= 0 ? Math.min(level, max)
                : ("down".equals(p.optString("direction", "up")) ? Math.max(20, cur - 60) : Math.min(max, cur + 60));
        Settings.System.putInt(ctx.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, next);
        return status("success", "Luminosité réglée");
    }

    /** Ne pas déranger : panneau dédié (accès spécial demandé si absent). */
    private JSONObject dnd(JSONObject p) throws Exception {
        android.app.NotificationManager nm = (android.app.NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (!nm.isNotificationPolicyAccessGranted()) {
            Intent i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            return status("denied", "Autorisation « Ne pas déranger » demandée");
        }
        Intent i = new Intent("android.settings.ZEN_MODE_SETTINGS");
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
        return status("success", "Réglage « Ne pas déranger » ouvert");
    }

    private JSONObject status(String s, String msg) throws Exception {
        JSONObject o = new JSONObject();
        o.put("status", s);
        o.put("message", msg);
        return o;
    }
}
