# Add project specific ProGuard rules here.
# R8/ProGuard (release) - durcissement.

# --- Capacitor : pont JS natif par reflexion ---
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.PluginMethod <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
}
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepnames @com.getcapacitor.annotation.CapacitorPlugin class *
-dontwarn com.getcapacitor.**

# Keep plugin classes referenced by name/reflection.
-keep class com.djoussetech.md.** extends com.getcapacitor.Plugin { *; }

# FFmpegKit bridge (called via reflection/Node bridge by class name)
-keep class com.djoussetech.md.FfmpegBridge { public static *; }

# Android framework components referenced by manifest
-keep public class * extends android.app.Activity
-keep public class * extends android.app.Service
-keep public class * extends android.content.BroadcastReceiver
-keep public class * extends androidx.core.content.FileProvider

# Remove debug logging in release (no sensitive info in logcat)
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
    public static int e(...);
    public static int wtf(...);
    public static int println(...);
}
-assumenosideeffects class java.io.PrintStream {
    public void println(...);
    public void print(...);
}

# Hardening
-repackageclasses 'dj'
-allowaccessmodification
-optimizationpasses 5

# Keep line info for internal crash diagnosis while renaming sources
-keepattributes LineNumberTable,SourceFile
-renamesourcefileattribute SourceFile

# Keep billing/ffmpeg needed models (defensive)
-keep class com.android.billingclient.api.** { *; }
-dontwarn com.arthenica.**

# BouncyCastle (Ed25519) - verification de signature par reaction
-keep class org.bouncycastle.crypto.signers.Ed25519Signer { *; }
-keep class org.bouncycastle.crypto.params.Ed25519PublicKeyParameters { *; }
-dontwarn org.bouncycastle.**
