package com.djoussetech.md;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import androidx.core.app.NotificationCompat;

/**
 * Service au premier plan DJOUSSE TECH (FGS - Special Use).
 * Assure le fonctionnement continu du moteur local et permet l'arrêt manuel immédiat.
 * WakeLock renouvelé par fenêtres courtes pour limiter la consommation batterie.
 */
public class BotService extends Service {
    public static final String CHANNEL_ID = "djousse_bot_channel";
    public static final String CHANNEL_ALERT = "djousse_bot_alert";
    public static final String ACTION_STOP_SERVICE = "com.djoussetech.md.ACTION_STOP_SERVICE";
    public static final String ACTION_STATE_CHANGED = "com.djoussetech.md.BOT_SERVICE_STATE";
    public static final String ACTION_HEALTH_PING = "com.djoussetech.md.ACTION_HEALTH_PING";
    public static final String ACTION_HEALTH_CHECK = "com.djoussetech.md.ACTION_HEALTH_CHECK";
    public static final String EXTRA_RUNNING = "running";
    public static final String EXTRA_REASON = "reason";

    private static final int NOTIF_ID = 1001;
    private static final int NOTIF_ALERT_ID = 1003;
    private static final long WAKE_LOCK_WINDOW_MS = 10 * 60 * 1000L;
    private static final long HEALTH_INTERVAL_MS = 15 * 60 * 1000L;
    private static final String PREFS = "djousse";
    private static final String KEY_LAST_PING = "bot_last_health_ping";

    private static volatile boolean running = false;
    private PowerManager.WakeLock wakeLock;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable renewWakeLock = new Runnable() {
        @Override public void run() {
            if (!running) return;
            acquireWakeLockWindow();
            mainHandler.postDelayed(this, WAKE_LOCK_WINDOW_MS - 30_000L);
        }
    };

    public static boolean isRunning() {
        return running;
    }

    private void notifyState(boolean isRunning, String reason) {
        running = isRunning;
        try {
            Intent b = new Intent(ACTION_STATE_CHANGED);
            b.setPackage(getPackageName());
            b.putExtra(EXTRA_RUNNING, isRunning);
            b.putExtra(EXTRA_REASON, reason);
            sendBroadcast(b);
        } catch (Exception ignored) { }
    }

    private void ensureChannels() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "DJOUSSE TECH - Service Actif",
                NotificationManager.IMPORTANCE_LOW
        );
        ch.setDescription("Maintient le moteur DJOUSSE TECH actif en arrière-plan");
        nm.createNotificationChannel(ch);

        NotificationChannel alert = new NotificationChannel(
                CHANNEL_ALERT,
                "DJOUSSE TECH - Alertes",
                NotificationManager.IMPORTANCE_HIGH
        );
        alert.setDescription("Préviens si le bot s'est arrêté de façon inattendue");
        nm.createNotificationChannel(alert);
    }

    private void acquireWakeLockWindow() {
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm == null) return;
        if (wakeLock == null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "djoussetech:service");
            wakeLock.setReferenceCounted(false);
        }
        try {
            if (wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) { }
        try {
            wakeLock.acquire(WAKE_LOCK_WINDOW_MS);
        } catch (Exception ignored) { }
    }

    private void releaseWakeLock() {
        mainHandler.removeCallbacks(renewWakeLock);
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) { }
        wakeLock = null;
    }

    private void markHealthPing() {
        getSharedPreferences(PREFS, MODE_PRIVATE)
                .edit()
                .putLong(KEY_LAST_PING, System.currentTimeMillis())
                .apply();
    }

    private void scheduleHealthAlarm() {
        try {
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(this, BotService.class).setAction(ACTION_HEALTH_CHECK);
            PendingIntent pi = PendingIntent.getService(
                    this, 42, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );
            long trigger = SystemClock.elapsedRealtime() + HEALTH_INTERVAL_MS;
            if (Build.VERSION.SDK_INT >= 23) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, trigger, pi);
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, trigger, pi);
            }
        } catch (Exception ignored) { }
    }

    private void cancelHealthAlarm() {
        try {
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(this, BotService.class).setAction(ACTION_HEALTH_CHECK);
            PendingIntent pi = PendingIntent.getService(
                    this, 42, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );
            am.cancel(pi);
        } catch (Exception ignored) { }
    }

    private void maybeAlertStopped() {
        SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (!sp.getBoolean("paired", false)) return;
        long last = sp.getLong(KEY_LAST_PING, 0L);
        if (last <= 0L) return;
        if (System.currentTimeMillis() - last < HEALTH_INTERVAL_MS + 60_000L) return;
        try {
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent piOpen = PendingIntent.getActivity(
                    this, 3, openIntent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );
            Notification n = new NotificationCompat.Builder(this, CHANNEL_ALERT)
                    .setContentTitle("Bot arrêté")
                    .setContentText("Touchez pour relancer DJOUSSE TECH MD")
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentIntent(piOpen)
                    .setAutoCancel(true)
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .build();
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIF_ALERT_ID, n);
        } catch (Exception ignored) { }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannels();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;

        if (ACTION_STOP_SERVICE.equals(action)) {
            cancelHealthAlarm();
            releaseWakeLock();
            notifyState(false, "notification");
            if (Build.VERSION.SDK_INT >= 24) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_HEALTH_CHECK.equals(action)) {
            if (!running) {
                maybeAlertStopped();
            } else {
                markHealthPing();
                scheduleHealthAlarm();
            }
            return running ? START_STICKY : START_NOT_STICKY;
        }

        if (ACTION_HEALTH_PING.equals(action)) {
            markHealthPing();
            if (running) scheduleHealthAlarm();
            return START_STICKY;
        }

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent piOpen = PendingIntent.getActivity(
                this, 0, openIntent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );

        Intent stopIntent = new Intent(this, BotService.class);
        stopIntent.setAction(ACTION_STOP_SERVICE);
        PendingIntent piStop = PendingIntent.getService(
                this, 1, stopIntent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("DJOUSSE TECH - Service Actif")
                .setContentText("Le moteur d'automatisation tourne localement")
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentIntent(piOpen)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Arrêter le service", piStop);

        Notification notification = builder.build();

        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIF_ID, notification);
        }

        acquireWakeLockWindow();
        mainHandler.removeCallbacks(renewWakeLock);
        mainHandler.postDelayed(renewWakeLock, WAKE_LOCK_WINDOW_MS - 30_000L);
        markHealthPing();
        scheduleHealthAlarm();

        notifyState(true, "started");
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        cancelHealthAlarm();
        releaseWakeLock();
        notifyState(false, "destroyed");
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
