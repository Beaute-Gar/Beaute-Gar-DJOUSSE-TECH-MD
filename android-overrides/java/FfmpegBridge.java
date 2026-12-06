package com.djoussetech.md;

import com.arthenica.ffmpegkit.FFmpegKit;
import com.arthenica.ffmpegkit.FFmpegSession;
import com.arthenica.ffmpegkit.ReturnCode;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Pont FFmpegKit natif pour le runtime Node.js.
 *
 * Le wrapper Node ne lance plus un binaire inexistant avec spawn() sur Android :
 * il démarre une session FFmpegKit asynchrone, puis interroge son état. Cela évite
 * de bloquer la boucle Node/WhatsApp pendant une conversion vidéo ou audio.
 *
 * Aucune commande shell n'est construite ici : les arguments viennent d'un tableau
 * JSON et sont transmis tels quels à FFmpegKit.executeWithArgumentsAsync().
 */
public final class FfmpegBridge {

    private static final int MAX_OUTPUT = 4000;

    private static final class Job {
        volatile boolean done;
        volatile boolean success;
        volatile int code = -1;
        volatile String output = "";
        volatile String error = "";
    }

    private static final Map<Long, Job> JOBS = new ConcurrentHashMap<>();

    private FfmpegBridge() {}

    /** Démarre FFmpegKit et retourne {"ok":true,"id":<sessionId>} ou une erreur JSON. */
    public static String start(String argsJson) {
        try {
            JSONArray array = new JSONArray(argsJson == null ? "[]" : argsJson);
            String[] args = new String[array.length()];
            for (int i = 0; i < array.length(); i++) {
                args[i] = array.getString(i);
            }

            FFmpegSession session = FFmpegKit.executeWithArgumentsAsync(args, completed -> {
                ReturnCode rc = completed.getReturnCode();
                String out = completed.getOutput();
                if (out == null) out = "";
                if (out.length() > MAX_OUTPUT) out = out.substring(out.length() - MAX_OUTPUT);
                String err = completed.getFailStackTrace();
                if (err == null || err.isEmpty()) err = out;
                if (err.length() > MAX_OUTPUT) err = err.substring(err.length() - MAX_OUTPUT);

                Job job = JOBS.get(completed.getSessionId());
                if (job == null) {
                    job = new Job();
                    JOBS.put(completed.getSessionId(), job);
                }
                job.code = rc == null ? -1 : rc.getValue();
                job.success = ReturnCode.isSuccess(rc);
                job.output = out;
                job.error = err;
                job.done = true;
            });

            long id = session.getSessionId();
            if (!JOBS.containsKey(id)) {
                JOBS.put(id, new Job());
            }

            JSONObject result = new JSONObject();
            result.put("ok", true);
            result.put("id", id);
            return result.toString();
        } catch (Throwable t) {
            return errorJson(t);
        }
    }

    /** Retourne l'état de la session : running ou terminé avec code/sortie. */
    public static String status(String idText) {
        try {
            long id = Long.parseLong(idText == null ? "" : idText.trim());
            Job job = JOBS.get(id);
            if (job == null) {
                JSONObject result = new JSONObject();
                result.put("ok", false);
                result.put("done", true);
                result.put("error", "session FFmpegKit inconnue");
                return result.toString();
            }

            JSONObject result = new JSONObject();
            result.put("ok", true);
            result.put("done", job.done);
            if (job.done) {
                result.put("success", job.success);
                result.put("code", job.code);
                result.put("output", job.output);
                result.put("error", job.error);
                JOBS.remove(id);
            }
            return result.toString();
        } catch (Throwable t) {
            return errorJson(t);
        }
    }

    private static String errorJson(Throwable t) {
        try {
            JSONObject result = new JSONObject();
            result.put("ok", false);
            result.put("done", true);
            result.put("error", t == null ? "erreur FFmpegKit inconnue" : String.valueOf(t.getMessage()));
            return result.toString();
        } catch (Throwable ignored) {
            return "{\"ok\":false,\"done\":true,\"error\":\"erreur FFmpegKit\"}";
        }
    }
}
