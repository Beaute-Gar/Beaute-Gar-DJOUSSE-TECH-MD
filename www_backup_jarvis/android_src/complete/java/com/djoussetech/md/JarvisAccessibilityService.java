package com.djoussetech.md;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.Intent;
import android.graphics.Path;
import android.os.Build;
import android.view.accessibility.AccessibilityEvent;

/**
 * JarvisAccessibilityService — UNIQUEMENT dans la variante « complete ».
 *
 * Fonction optionnelle, désactivée par défaut : elle n'est active que si
 * l'utilisateur l'active dans les réglages Android après un écran
 * d'explication. Elle n'agit que sur demande directe et explicite de
 * l'utilisateur (une étape à la fois, jamais en tâche de fond cachée) et
 * ne lit le contenu d'aucune autre application.
 */
public class JarvisAccessibilityService extends AccessibilityService {

    private static JarvisAccessibilityService instance;

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Aucune lecture : le service n'observe pas le contenu des applications.
    }

    @Override
    public void onInterrupt() { }

    @Override
    public boolean onUnbind(Intent intent) {
        instance = null;
        return super.onUnbind(intent);
    }

    public static boolean isReady() { return instance != null; }

    /** Action explicitement demandée : retour (étape visible par l'utilisateur). */
    public static boolean performBack() {
        if (instance == null) return false;
        instance.performGlobalAction(GLOBAL_ACTION_BACK);
        return true;
    }

    /** Action explicitement demandée : accueil. */
    public static boolean performHome() {
        if (instance == null) return false;
        instance.performGlobalAction(GLOBAL_ACTION_HOME);
        return true;
    }

    /**
     * Appui à des coordonnées précises, envoyé uniquement par l'application
     * après une demande explicite de l'utilisateur (étape visible).
     */
    public static boolean tap(int x, int y) {
        if (instance == null || Build.VERSION.SDK_INT < 24) return false;
        Path p = new Path();
        p.moveTo(x, y);
        GestureDescription.Builder b = new GestureDescription.Builder();
        b.addStroke(new GestureDescription.StrokeDescription(p, 0, 60));
        return instance.dispatchGesture(b.build(), null, null);
    }
}
