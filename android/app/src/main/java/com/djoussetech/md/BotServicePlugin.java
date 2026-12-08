package com.djoussetech.md;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;

/** Plugin natif appelé depuis la WebView : Capacitor.Plugins.BotService */
@CapacitorPlugin(
        name = "BotService",
        permissions = {
                @Permission(
                        strings = { Manifest.permission.POST_NOTIFICATIONS },
                        alias = "notifications"
                )
        }
)
public class BotServicePlugin extends Plugin {
    private BroadcastReceiver stateReceiver;

    @Override
    public void load() {
        super.load();
        stateReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null || !BotService.ACTION_STATE_CHANGED.equals(intent.getAction())) return;
                JSObject data = new JSObject();
                data.put("running", intent.getBooleanExtra(BotService.EXTRA_RUNNING, BotService.isRunning()));
                data.put("reason", intent.getStringExtra(BotService.EXTRA_REASON));
                notifyListeners("serviceStateChanged", data);
            }
        };
        IntentFilter filter = new IntentFilter(BotService.ACTION_STATE_CHANGED);
        if (Build.VERSION.SDK_INT >= 33) {
            getContext().registerReceiver(stateReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(stateReceiver, filter);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (stateReceiver != null) {
            try { getContext().unregisterReceiver(stateReceiver); } catch (Exception ignored) { }
            stateReceiver = null;
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(c, BotService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
            JSObject r = new JSObject();
            r.put("running", true);
            call.resolve(r);
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), BotService.class));
        JSObject r = new JSObject();
        r.put("running", false);
        call.resolve(r);
    }

    @PluginMethod
    public void isRunning(PluginCall call) {
        JSObject r = new JSObject();
        r.put("running", BotService.isRunning());
        call.resolve(r);
    }

    /** Ping périodique depuis la WebView pour le health-check batterie / survie. */
    @PluginMethod
    public void healthPing(PluginCall call) {
        try {
            getContext().getSharedPreferences("djousse", Context.MODE_PRIVATE)
                    .edit()
                    .putLong("bot_last_health_ping", System.currentTimeMillis())
                    .apply();
            JSObject r = new JSObject();
            r.put("ok", true);
            r.put("serviceRunning", BotService.isRunning());
            call.resolve(r);
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    private boolean hasNotificationAccess() {
        boolean channelEnabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT >= 33) {
            return channelEnabled && ContextCompat.checkSelfPermission(
                    getContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }
        return channelEnabled;
    }

    @PluginMethod
    public void areNotificationsEnabled(PluginCall call) {
        JSObject r = new JSObject();
        r.put("enabled", hasNotificationAccess());
        r.put("systemEnabled", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(r);
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
            return;
        }
        JSObject r = new JSObject();
        r.put("granted", hasNotificationAccess());
        call.resolve(r);
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", hasNotificationAccess());
        call.resolve(r);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            Intent i;
            if (Build.VERSION.SDK_INT >= 26) {
                i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            } else {
                i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(Uri.parse("package:" + getContext().getPackageName()));
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void isBatteryExempt(PluginCall call) {
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        JSObject r = new JSObject();
        r.put("exempt", pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName()));
        call.resolve(r);
    }

    @PluginMethod
    public void requestBatteryExemption(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            i.setData(Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void openAutoStartSettings(PluginCall call) {
        String[][] targets = {
                {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
                {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
                {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
                {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
                {"com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"}
        };
        for (String[] t : targets) {
            try {
                Intent i = new Intent();
                i.setComponent(new ComponentName(t[0], t[1]));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                JSObject r = new JSObject(); r.put("opened", "oem"); call.resolve(r);
                return;
            } catch (Exception ignored) { }
        }
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            i.setData(Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            JSObject r = new JSObject(); r.put("opened", "details"); call.resolve(r);
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void setPaired(PluginCall call) {
        SharedPreferences sp = getContext().getSharedPreferences("djousse", Context.MODE_PRIVATE);
        sp.edit().putBoolean("paired", Boolean.TRUE.equals(call.getBoolean("paired", false))).apply();
        call.resolve();
    }

    @PluginMethod
    public void setBarTheme(PluginCall call) {
        Boolean light = call.getBoolean("light");
        try {
            android.app.Activity act = getActivity();
            if (act != null && light != null) {
                final boolean isLight = light;
                act.runOnUiThread(() -> {
                    if (isLight) {
                        act.getWindow().setStatusBarColor(android.graphics.Color.parseColor("#29B6F6"));
                        act.getWindow().setNavigationBarColor(android.graphics.Color.parseColor("#FFFFFF"));
                    } else {
                        act.getWindow().setStatusBarColor(android.graphics.Color.parseColor("#29B6F6"));
                        act.getWindow().setNavigationBarColor(android.graphics.Color.parseColor("#121212"));
                    }
                    androidx.core.view.WindowInsetsControllerCompat c =
                            new androidx.core.view.WindowInsetsControllerCompat(act.getWindow(), act.getWindow().getDecorView());
                    c.setAppearanceLightStatusBars(isLight);
                    c.setAppearanceLightNavigationBars(isLight);
                });
            }
        } catch (Exception ignored) { }
        call.resolve();
    }

    @PluginMethod
    public void deviceInfo(PluginCall call) {
        JSObject r = new JSObject();
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        SharedPreferences sp = getContext().getSharedPreferences("djousse", Context.MODE_PRIVATE);
        String versionName = "5.4.0";
        long versionCode = 54;
        try {
            PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            versionName = pi.versionName;
            versionCode = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
        } catch (Exception ignored) { }
        r.put("manufacturer", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase());
        r.put("model", Build.MODEL);
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("appVersion", versionName);
        r.put("versionCode", versionCode);
        r.put("batteryExempt", pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName()));
        r.put("notificationsEnabled", hasNotificationAccess());
        r.put("serviceRunning", BotService.isRunning());
        r.put("paired", sp.getBoolean("paired", false));
        r.put("canInstallApk", Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(r);
    }

    /** Ouvre le réglage « Installer des applications inconnues » si nécessaire. */
    private boolean ensureInstallPermission() {
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= 26 && !c.getPackageManager().canRequestPackageInstalls()) {
            try {
                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + c.getPackageName()));
                s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(s);
            } catch (Exception ignored) { }
            return false;
        }
        return true;
    }

    /** Installe un APK déjà téléchargé dans le stockage interne de l'application. */
    @PluginMethod
    public void installApk(PluginCall call) {
        String apkPath = call.getString("path");
        if (apkPath == null || apkPath.isEmpty()) { call.reject("Chemin de l'APK manquant."); return; }
        File file = new File(apkPath);
        if (!file.exists()) { call.reject("Fichier APK introuvable."); return; }
        if (!ensureInstallPermission()) {
            call.reject("Autorisez « Installer des applications inconnues » pour DJOUSSE TECH MD, puis réessayez.");
            return;
        }
        try {
            Context c = getContext();
            Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", file);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    /** Laisse l'utilisateur choisir un APK sur le téléphone puis lance l'installateur. */
    @PluginMethod
    public void pickAndInstallApk(PluginCall call) {
        if (!ensureInstallPermission()) {
            call.reject("Autorisez « Installer des applications inconnues » pour DJOUSSE TECH MD, puis réessayez.");
            return;
        }
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/vnd.android.package-archive");
        startActivityForResult(call, i, "apkPicked");
    }

    @ActivityCallback
    private void apkPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result == null || result.getResultCode() != android.app.Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Aucun APK sélectionné.");
            return;
        }
        try {
            Uri uri = result.getData().getData();
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            JSObject r = new JSObject();
            r.put("uri", uri.toString());
            call.resolve(r);
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    /** Relance l'appli (au mieux) : après réinitialisation de session. */
    @PluginMethod
    public void restartApp(PluginCall call) {
        Context c = getContext();
        try {
            Intent li = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
            if (li != null) {
                li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
                PendingIntent pi = PendingIntent.getActivity(c, 0, li, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_CANCEL_CURRENT);
                AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
                if (am != null) am.set(AlarmManager.RTC, System.currentTimeMillis() + 600, pi);
            }
            c.stopService(new Intent(c, BotService.class));
            call.resolve();
            new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                @Override public void run() { System.exit(0); }
            }, 300);
        } catch (Exception e) { call.reject(e.getMessage()); }
    }
}
