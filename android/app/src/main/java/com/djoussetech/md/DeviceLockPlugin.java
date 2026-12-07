package com.djoussetech.md;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import javax.crypto.Mac;

import javax.crypto.spec.SecretKeySpec;

/**
 * DeviceLock — verrou d'activation par appareil.
 *
 * L'identifiant d'appareil est dérivé de l'Android ID de cette application
 * (unique par appareil et par signature d'application). Le code d'activation
 * est un HMAC-SHA256(secret, identifiant affiché) : il n'est valable que sur
 * l'appareil correspondant et ne peut pas être deviné ni transféré.
 */
@CapacitorPlugin(name = "DeviceLock")
public class DeviceLockPlugin extends Plugin {

    // Clé secrète du calcul d'activation, fragmentée pour résister à une
    // lecture directe dans le code décompilé.
    private static final String[] K = {
        "552A3715", "343BA4D1", "8C8F9341", "F515D30D", "03A29030", "E4E1108C"
    };

    private static final String PREFS = "device_lock";
    private static final String KEY_OK = "activated";

    private static String joinKey() {
        StringBuilder sb = new StringBuilder();
        for (String s : K) sb.append(s);
        return sb.toString();
    }

    private static String bytesToHex(byte[] b) {
        StringBuilder sb = new StringBuilder(b.length * 2);
        for (byte x : b) sb.append(String.format("%02X", x));
        return sb.toString();
    }

    private static String sha256Hex(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return bytesToHex(md.digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { return ""; }
    }

    private static byte[] hexToBytes(String h) {
        int n = h.length() / 2;
        byte[] out = new byte[n];
        for (int i = 0; i < n; i++) {
            out[i] = (byte) Integer.parseInt(h.substring(i * 2, i * 2 + 2), 16);
        }
        return out;
    }

    private static String hmacHex(String key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hexToBytes(key), "HmacSHA256"));
            return bytesToHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { return ""; }
    }

    private static final char[] ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ".toCharArray();

    /** Identifiant affiché à l'utilisateur, dérivé de l'Android ID. */
    static String displayId(Context ctx) {
        String aid = android.provider.Settings.Secure.getString(
                ctx.getContentResolver(), android.provider.Settings.Secure.ANDROID_ID);
        if (aid == null || aid.isEmpty()) aid = Build.FINGERPRINT;
        String h = sha256Hex("DTM-SALT-2025:" + aid).toUpperCase();
        StringBuilder sb = new StringBuilder("DTM-");
        for (int i = 0; i < 8; i++) {
            sb.append(ALPHABET[Character.digit(h.charAt(i), 16) % ALPHABET.length]);
            if (i == 3) sb.append('-');
        }
        return sb.toString();
    }

    /** Code d'activation attendu pour un identifiant affiché. */
    static String expectedCode(String displayId) {
        String h = hmacHex(joinKey(), "DTM-ACT:" + displayId.trim().toUpperCase()).toUpperCase();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            sb.append(h.charAt(i));
            if (i % 2 == 1 && i < 9) sb.append('-');
        }
        return sb.toString();
    }

    static boolean isActivated(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_OK, false);
    }

    static void setActivated(Context ctx, boolean ok) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_OK, ok).apply();
    }

    /** Environnement piégé : émulateur ou outils d'injection connus. */
    static boolean suspiciousEnvironment() {
        String f = Build.FINGERPRINT.toLowerCase();
        String m = Build.MODEL.toLowerCase();
        if (f.contains("generic") || f.contains("emulator") || f.contains("sdk_gphone")
                || m.contains("emulator") || m.contains("sdk_gphone")) return true;
        try {
            for (String p : new String[]{"/system/bin/su", "/system/xbin/su", "/sbin/su"}) {
                if (new File(p).exists()) return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    // Empreintes SHA-256 des certificats de signature autorisés
    // (version de développement et version signée officielle).
    private static final String[] SIGS = {
        "113AAD16C131BBA0FB50790DE510B474FA1D509BCAA3161D0730C2B96065DA26",
        "E9BE425E86B948E2F1161AA8DA0DE2AA0E6984582C655928DBB968B27EE98D5A"
    };

    /** L'application porte-t-elle encore une signature d'origine ? */
    static boolean signatureOk(Context ctx) {
        try {
            Signature sig;
            if (Build.VERSION.SDK_INT >= 28) {
                sig = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(),
                        PackageManager.GET_SIGNING_CERTIFICATES).signingInfo.getApkContentsSigners()[0];
            } else {
                sig = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(),
                        PackageManager.GET_SIGNATURES).signatures[0];
            }
            String current = bytesToHex(MessageDigest.getInstance("SHA-256").digest(sig.toByteArray()))
                    .toUpperCase();
            for (String s : SIGS) if (s.equalsIgnoreCase(current)) return true;
            return false;
        } catch (Exception e) {
            return true; // en cas d'échec technique, ne pas bloquer l'utilisateur
        }
    }

    @PluginMethod
    public void getLockState(PluginCall call) {
        Activity a = getActivity();
        if (a == null) { call.resolve(); return; }
        JSObject r = new JSObject();
        r.put("deviceId", displayId(a));
        r.put("activated", isActivated(a));
        r.put("suspicious", suspiciousEnvironment());
        r.put("signatureOk", signatureOk(a));
        call.resolve(r);
    }

    @PluginMethod
    public void activate(PluginCall call) {
        Activity a = getActivity();
        if (a == null) { call.resolve(); return; }
        String code = call.getString("code", "");
        JSObject r = new JSObject();
        boolean ok = !suspiciousEnvironment() && signatureOk(a)
                && code.trim().toUpperCase().equalsIgnoreCase(expectedCode(displayId(a)));
        if (ok) setActivated(a, true);
        r.put("ok", ok);
        call.resolve(r);
    }

    @PluginMethod
    public void deactivate(PluginCall call) {
        Activity a = getActivity();
        if (a != null) setActivated(a, false);
        call.resolve();
    }
}
