package com.jiyue.cloud;

import android.content.Context;
import android.util.Base64;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Phone-direct Doubao cloned-voice TTS. The key lives in assets/voice.json (self-use build). */
final class DoubaoVoice {
    private static final String URL = "https://openspeech.bytedance.com/api/v3/tts/unidirectional";
    private static boolean loaded;
    private static String apiKey = "", speaker = "", custom = "", resource = "seed-icl-2.0",
            model = "seed-tts-2.0-expressive";
    private static int sampleRate = 24000;

    private DoubaoVoice() {}

    static synchronized void reload(){loaded=false;apiKey=speaker=custom="";}
    private static synchronized void load(Context context) throws Exception {
        if (loaded) return;
        {
            JSONObject cfg=ModelSettings.config(context,"voice");
            apiKey = cfg.optString("api_key", "").trim();
            speaker = cfg.optString("speaker_id", "").trim();
            custom = cfg.optString("custom_speaker_id", "").trim();
            resource = cfg.optString("resource_id", "seed-icl-2.0").trim();
            model = cfg.optString("model", "seed-tts-2.0-expressive").trim();
            sampleRate = cfg.optInt("sample_rate", 24000);
        }
        loaded = true;
    }

    static byte[] synthesize(Context context, String text) throws Exception {
        load(context);
        if (apiKey.isEmpty()) throw new IOException("请在我的 API 设置中填写 api_key");
        if (speaker.isEmpty() && custom.isEmpty()) throw new IOException("请在我的 API 设置中填写 speaker_id");

        JSONObject req = new JSONObject();
        JSONObject user = new JSONObject();
        user.put("uid", "jiyue-simo");
        req.put("user", user);
        JSONObject params = new JSONObject();
        params.put("text", text);
        params.put("speaker", custom.isEmpty() ? speaker : "custom_speaker_id");
        if (!custom.isEmpty()) params.put("custom_speaker_id", custom);
        params.put("model", model.isEmpty() ? "seed-icl-2.0" : model);
        JSONObject audio = new JSONObject();
        audio.put("format", "wav");
        audio.put("sample_rate", sampleRate);
        params.put("audio_params", audio);
        req.put("req_params", params);

        HttpURLConnection conn = (HttpURLConnection) new URL(URL).openConnection();
        conn.setConnectTimeout(6000);
        conn.setReadTimeout(45000);
        conn.setRequestMethod("POST");
        conn.setDoOutput(true);
        conn.setRequestProperty("X-Api-Key", apiKey);
        conn.setRequestProperty("X-Api-Resource-Id", resource.isEmpty() ? "seed-icl-2.0" : resource);
        conn.setRequestProperty("X-Api-Request-Id", UUID.randomUUID().toString());
        conn.setRequestProperty("Content-Type", "application/json");
        try (OutputStream out = conn.getOutputStream()) {
            out.write(req.toString().getBytes(StandardCharsets.UTF_8));
        }
        int status = conn.getResponseCode();
        InputStream in = status == 200 ? conn.getInputStream() : conn.getErrorStream();
        ByteArrayOutputStream raw = new ByteArrayOutputStream();
        if (in != null) {
            try (InputStream body = in) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = body.read(buf)) > 0) raw.write(buf, 0, n);
            }
        }
        conn.disconnect();
        if (status != 200) throw new IOException("豆包语音 HTTP " + status);
        return parse(raw.toByteArray(), sampleRate);
    }

    private static byte[] parse(byte[] raw, int rate) throws IOException {
        String text = new String(raw, StandardCharsets.UTF_8);
        ByteArrayOutputStream audio = new ByteArrayOutputStream();
        String error = null;
        boolean gotJson = false;
        for (String line : text.split("\\r?\\n")) {
            line = line.trim();
            if (line.startsWith("data:")) line = line.substring(5).trim();
            if (line.isEmpty() || "[DONE]".equals(line) || !line.startsWith("{")) continue;
            try {
                JSONObject obj = new JSONObject(line);
                gotJson = true;
                if (obj.has("code")) {
                    int code = obj.optInt("code", 0);
                    if (code != 0 && code != 20000000) {
                        error = obj.optString("message", "豆包语音返回错误") + " (" + code + ")";
                        continue;
                    }
                }
                if (!obj.isNull("data")) {
                    String piece = obj.optString("data", "");
                    if (!piece.isEmpty()) audio.write(Base64.decode(piece, Base64.DEFAULT));
                }
            } catch (Exception ignored) {}
        }
        if (!gotJson || audio.size() == 0) {
            try {
                JSONObject obj = new JSONObject(text.trim());
                if (!obj.isNull("data")) {
                    String piece = obj.optString("data", "");
                    if (!piece.isEmpty()) audio.write(Base64.decode(piece, Base64.DEFAULT));
                }
                if (audio.size() == 0 && obj.has("code")) {
                    int code = obj.optInt("code", 0);
                    if (code != 0 && code != 20000000)
                        error = obj.optString("message", "豆包语音返回错误") + " (" + code + ")";
                }
            } catch (Exception ignored) {}
        }
        if (audio.size() == 0) throw new IOException(error == null ? "豆包语音没有返回音频" : error);
        byte[] pcm = audio.toByteArray();
        if (pcm.length >= 4 && pcm[0] == 'R' && pcm[1] == 'I' && pcm[2] == 'F' && pcm[3] == 'F') return fixWav(pcm);
        return wav(pcm, rate);
    }

    /** Doubao streams a WAV with placeholder RIFF/data sizes; rewrite them so MediaPlayer plays to the end. */
    private static byte[] fixWav(byte[] raw) {
        if (raw.length < 12 || raw[8] != 'W' || raw[9] != 'A' || raw[10] != 'V' || raw[11] != 'E') return raw;
        int pos = 12;
        byte[] fmt = null;
        int dataPos = -1;
        while (pos + 8 <= raw.length) {
            String id = new String(raw, pos, 4, StandardCharsets.US_ASCII);
            long size = (raw[pos + 4] & 255L) | ((raw[pos + 5] & 255L) << 8) | ((raw[pos + 6] & 255L) << 16) | ((raw[pos + 7] & 255L) << 24);
            if ("fmt ".equals(id)) {
                int n = (int) Math.min(size, raw.length - pos - 8);
                fmt = new byte[n];
                System.arraycopy(raw, pos + 8, fmt, 0, n);
            } else if ("data".equals(id)) {
                dataPos = pos + 8;
                break;
            }
            long next = pos + 8 + size + (size & 1);
            if (next <= pos || next > raw.length) break;
            pos = (int) next;
        }
        if (fmt == null || dataPos < 0) return raw;
        int pcmLen = raw.length - dataPos;
        ByteArrayOutputStream out = new ByteArrayOutputStream(28 + fmt.length + pcmLen);
        write(out, "RIFF");
        le32(out, 4 + 8 + fmt.length + 8 + pcmLen);
        write(out, "WAVE");
        write(out, "fmt ");
        le32(out, fmt.length);
        out.write(fmt, 0, fmt.length);
        write(out, "data");
        le32(out, pcmLen);
        out.write(raw, dataPos, pcmLen);
        return out.toByteArray();
    }

    private static byte[] wav(byte[] pcm, int rate) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(pcm.length + 44);
        write(out, "RIFF");
        le32(out, 36 + pcm.length);
        write(out, "WAVEfmt ");
        le32(out, 16);
        le16(out, 1);
        le16(out, 1);
        le32(out, rate);
        le32(out, rate * 2);
        le16(out, 2);
        le16(out, 16);
        write(out, "data");
        le32(out, pcm.length);
        out.write(pcm, 0, pcm.length);
        return out.toByteArray();
    }

    private static void le16(ByteArrayOutputStream out, int v) {
        out.write(v & 255);
        out.write((v >> 8) & 255);
    }

    private static void le32(ByteArrayOutputStream out, int v) {
        out.write(v & 255);
        out.write((v >> 8) & 255);
        out.write((v >> 16) & 255);
        out.write((v >> 24) & 255);
    }

    private static void write(ByteArrayOutputStream out, String s) {
        byte[] b = s.getBytes(StandardCharsets.US_ASCII);
        out.write(b, 0, b.length);
    }
}
