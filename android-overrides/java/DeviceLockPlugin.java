package com.djoussetech.md;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.bouncycastle.crypto.params.Ed25519PublicKeyParameters;
import org.bouncycastle.crypto.signers.Ed25519Signer;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * DeviceLock — verrou d'activation par appareil (Ed25519).
 *
 * L'identifiant d'appareil (DTM-XXXX-XXXX) est dérivé de l'Android ID de
 * cette application (unique par appareil et par signature d'application) :
 * calcul inchangé (sel "DTM-SALT-2025", alphabet sans 0/1/I/L/O).
 *
 * Le code d'activation est une signature Ed25519 (base64url sans padding,
 * 86 caractères) du message UTF-8 "DTM1|" + identifiant, produite hors ligne
 * par le vendeur (generateur.js + clé privée hors projet). La vérification
 * se fait uniquement ici, en Java ; JavaScript ne reçoit que le résultat.
 * Le code accepté est stocké et sa signature est revérifiée à chaque
 * lancement. Clé publique : seuls les 32 octets bruts de public.pem sont
 * embarqués ci-dessous.
 */
@CapacitorPlugin(name = "DeviceLock")
public class DeviceLockPlugin extends Plugin {

    // 32 octets bruts de la clé publique Ed25519 (extraction de public.pem).
    private static final byte[] PUBKEY = {
        (byte)0x18,(byte)0xc5,(byte)0x99,(byte)0xcd,(byte)0x30,(byte)0x64,(byte)0x6f,(byte)0xd8,
        (byte)0xc4,(byte)0x3b,(byte)0x97,(byte)0x8d,(byte)0x65,(byte)0xc2,(byte)0x75,(byte)0x54,
        (byte)0x42,(byte)0xfd,(byte)0x7e,(byte)0xd4,(byte)0x6b,(byte)0x02,(byte)0x2d,(byte)0x53,
        (byte)0x1b,(byte)0xac,(byte)0x89,(byte)0x55,(byte)0x56,(byte)0x96,(byte)0xaf,(byte)0xef
    };

    // Empreinte SHA-256 du certificat de signature release officiel.
    private static final String RELEASE_CERT_SHA256 =
        "E9BE425E86B948E2F1161AA8DA0DE2AA0E6984582C655928DBB968B27EE98D5A";

    private static final String PREFS = "device_lock";
    private static final String KEY_CODE = "activation_code_v2";
    // Anciennes clés HMAC (nettoyées à la migration).
    private static final String KEY_OK_LEGACY = "activated";
    private static final String KEY_TOKEN_LEGACY = "activation_token";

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

    private static final char[] ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ".toCharArray();

    /** Identifiant affiché à l'utilisateur, dérivé de l'Android ID. (Inchangé.) */
    static String displayId(Context ctx) {
        String aid = android.provider.Settings.Secure.getString(
                ctx.getContentResolver(), android.provider.Settings.Secure.ANDROID_ID);
        if (aid == null || aid.isEmpty()) aid = Build.FINGERPRINT;
        String h = sha256Hex("DTM-SALT-2025:" + aid).toUpperCase();
        StringBuilder sb = new StringBuilder("DTM-");
        for (int i = 0; i < 12; i++) {
            sb.append(ALPHABET[Character.digit(h.charAt(i), 16) % ALPHABET.length]);
            if (i == 3 || i == 7) sb.append('-');
        }
        return sb.toString();
    }

    /** Retire tous les espaces (dont retours à la ligne) ; casse, "-" et "_" conservés. */
    static String normalizeCode(String s) {
        if (s == null) return "";
        StringBuilder sb = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (!Character.isWhitespace(c)) sb.append(c);
        }
        return sb.toString();
    }

    /** Décode base64url sans padding (tolère l'absence de padding). null si invalide. */
    static byte[] b64urlDecode(String s) {
        try {
            String t = normalizeCode(s);
            int rem = t.length() % 4;
            if (rem == 2) t += "==";
            else if (rem == 3) t += "=";
            else if (rem == 1) return null;
            return android.util.Base64.decode(t, android.util.Base64.URL_SAFE);
        } catch (Exception e) {
            return null;
        }
    }

    static boolean ed25519Verify(byte[] msg, byte[] sig) {
        if (sig == null || sig.length != 64) return false;
        try {
            Ed25519Signer verifier = new Ed25519Signer();
            verifier.init(false, new Ed25519PublicKeyParameters(PUBKEY, 0));
            verifier.update(msg, 0, msg.length);
            return verifier.verifySignature(sig);
        } catch (Exception e) {
            return false;
        }
    }

    /** Vrai si le code (déjà normalisé) est une signature Ed25519 valide pour ce DTM. */
    static boolean verifyActivationCode(String normalizedCode, String displayId) {
        if (normalizedCode == null || normalizedCode.isEmpty()) return false;
        byte[] sig = b64urlDecode(normalizedCode);
        if (sig == null || sig.length != 64) return false;
        byte[] msg = ("DTM1|" + displayId.trim().toUpperCase()).getBytes(StandardCharsets.UTF_8);
        return ed25519Verify(msg, sig);
    }

    static boolean isActivated(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        // Migration : ancien jeton/booléen HMAC supprimés (invalides avec Ed25519).
        if (sp.contains(KEY_OK_LEGACY) || sp.contains(KEY_TOKEN_LEGACY)) {
            sp.edit().remove(KEY_OK_LEGACY).remove(KEY_TOKEN_LEGACY).apply();
        }
        String code = sp.getString(KEY_CODE, null);
        if (code == null || code.isEmpty()) return false;
        return verifyActivationCode(code, displayId(ctx));
    }

    static void setActivated(Context ctx, String normalizedCode) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_CODE, normalizedCode)
            .remove(KEY_OK_LEGACY)
            .remove(KEY_TOKEN_LEGACY)
            .apply();
    }

    static void clearActivation(Context ctx) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .remove(KEY_CODE)
            .remove(KEY_OK_LEGACY)
            .remove(KEY_TOKEN_LEGACY)
            .apply();
    }

    /** Environnement piégé : émulateur ou outils d'injection connus. */
    static boolean suspiciousEnvironment() {
        try {
            String f = Build.FINGERPRINT == null ? "" : Build.FINGERPRINT.toLowerCase();
            String m = Build.MODEL == null ? "" : Build.MODEL.toLowerCase();
            String p = Build.PRODUCT == null ? "" : Build.PRODUCT.toLowerCase();
            String b = Build.BRAND == null ? "" : Build.BRAND.toLowerCase();
            String d = Build.DEVICE == null ? "" : Build.DEVICE.toLowerCase();
            String h = Build.HARDWARE == null ? "" : Build.HARDWARE.toLowerCase();

            if (f.contains("generic") || f.contains("emulator") || f.contains("sdk_gphone") || f.contains("test-keys"))
                return true;
            if (m.contains("emulator") || m.contains("sdk_gphone") || m.contains("android sdk built for x86"))
                return true;
            if (p.contains("sdk") || p.contains("emulator") || p.contains("simulator")) return true;
            if (b.contains("generic") && d.contains("generic")) return true;
            if (h.contains("goldfish") || h.contains("ranchu")) return true;

            // Root/su indicators (heuristique, defense en profondeur)
            String[] suPaths = {
                "/system/bin/su", "/system/xbin/su", "/sbin/su", "/system/su", "/system/bin/.ext/.su",
                "/system/usr/we-need-root/su", "/system/app/Superuser.apk", "/system/app/MagiskManager.apk",
                "/data/local/xbin/su", "/data/local/bin/su"
            };
            for (String sp : suPaths) {
                if (new File(sp).exists()) return true;
            }

            // Debugger attach? (signal fort d'instrumentation).
            if (android.os.Debug.isDebuggerConnected() || android.os.Debug.waitingForDebugger()) return true;
        } catch (Exception ignored) {
            // Ne pas ouvrir davantage en cas d'anomalie.
            return true;
        }
        return false;
    }

    /** Empreinte SHA-256 du (premier) certificat de signature de l'APK, ou null. */
    static String signerCertSha256Hex(Context ctx) {
        try {
            PackageManager pm = ctx.getPackageManager();
            PackageInfo pi;
            Signature[] sigs;
            if (Build.VERSION.SDK_INT >= 28) {
                pi = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                sigs = (pi.signingInfo != null) ? pi.signingInfo.getApkContentsSigners() : null;
            } else {
                pi = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNATURES);
                sigs = pi.signatures;
            }
            if (sigs == null || sigs.length == 0) return null;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return bytesToHex(md.digest(sigs[0].toByteArray()));
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Signature officielle stricte en release (empreinte du certificat release,
     * schéma v2 disponible dès API 24 via getApkContentsSigners/GET_SIGNATURES),
     * exemptée pour les builds debug (FLAG_DEBUGGABLE).
     */
    static boolean signatureOk(Context ctx) {
        try {
            // Exemption builds debug (FLAG_DEBUGGABLE), strict sinon.
            if ((ctx.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) return true;
            String fp = signerCertSha256Hex(ctx);
            return fp != null && RELEASE_CERT_SHA256.equalsIgnoreCase(fp);
        } catch (Exception e) {
            return false;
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
        String normalized = normalizeCode(call.getString("code", ""));
        JSObject r = new JSObject();
        boolean ok = !suspiciousEnvironment() && signatureOk(a)
                && verifyActivationCode(normalized, displayId(a));
        if (ok) setActivated(a, normalized);
        r.put("ok", ok);
        call.resolve(r);
    }

    /**
     * Vérifie la signature Ed25519 de la liste de blocage (activation.json exact).
     * Le JS ne reçoit que le verdict. N'accepte la liste que si la signature est valide.
     */
    @PluginMethod
    public void verifyBlocklistSignature(PluginCall call) {
        JSObject r = new JSObject();
        boolean valid = false;
        try {
            String json = call.getString("json", "");
            String sigStr = call.getString("sig", "");
            byte[] sig = b64urlDecode(sigStr);
            if (sig != null && sig.length == 64 && json != null && !json.isEmpty()) {
                valid = ed25519Verify(json.getBytes(StandardCharsets.UTF_8), sig);
            }
        } catch (Exception ignored) {
            valid = false;
        }
        r.put("valid", valid);
        call.resolve(r);
    }

    @PluginMethod
    public void getActivationCode(PluginCall call) {
        JSObject r = new JSObject();
        String code = "";
        try {
            Activity a = getActivity();
            if (a != null) {
                SharedPreferences sp = a.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                String stored = sp.getString(KEY_CODE, "");
                // Ne jamais exposer un code invalide pour cet appareil (ex. ancien format HMAC).
                if (stored != null && !stored.isEmpty() && verifyActivationCode(stored, displayId(a))) {
                    code = stored;
                }
            }
        } catch (Exception ignored) {
            code = "";
        }
        r.put("code", code);
        call.resolve(r);
    }

    @PluginMethod
    public void deactivate(PluginCall call) {
        Activity a = getActivity();
        if (a != null) clearActivation(a);
        call.resolve();
    }
}
