package com.djoussetech.md;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

/**
 * Service au premier plan DJOUSSE TECH (FGS - Special Use).
 * Assure le fonctionnement continu du moteur local et permet l'arrêt manuel immédiat.
 */
public class BotService extends Service {
    public static final String CHANNEL_ID = "djousse_bot_channel";
    public static final String ACTION_STOP_SERVICE = "com.djoussetech.md.ACTION_STOP_SERVICE";
    public static final String ACTION_STATE_CHANGED = "com.djoussetech.md.BOT_SERVICE_STATE";
    public static final String EXTRA_RUNNING = "running";
    public static final String EXTRA_REASON = "reason";

    private static final int NOTIF_ID = 1001;
    private static volatile boolean running = false;
    private PowerManager.WakeLock wakeLock;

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

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "DJOUSSE TECH - Service Actif",
                    NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Maintient le moteur DJOUSSE TECH actif en arrière-plan");
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP_SERVICE.equals(intent.getAction())) {
            notifyState(false, "notification");
            if (Build.VERSION.SDK_INT >= 24) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
            stopSelf();
            return START_NOT_STICKY;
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

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && wakeLock == null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "djoussetech:service");
            wakeLock.setReferenceCounted(false);
        }
        if (wakeLock != null && !wakeLock.isHeld()) {
            wakeLock.acquire();
        }

        notifyState(true, "started");
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        notifyState(false, "destroyed");
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) { }
        wakeLock = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
