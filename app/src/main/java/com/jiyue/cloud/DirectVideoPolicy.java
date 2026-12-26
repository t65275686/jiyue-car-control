package com.jiyue.cloud;

/**
 * 远程看车的纯 Java 重试规则，不依赖 Android，便于离线验证。
 *
 * 官方正常进入看车只发 OPEN，不在它前面插入快启；命令被业务拒绝时也不自动
 * 连发。这里仅对暂时性传输故障补一次有界重试，其余情况交给用户点重连。
 */
final class DirectVideoPolicy {
    interface TransportFailure {
        boolean mayRetry();
    }

    static final int MAX_ATTEMPTS = 2;
    static final long FIRST_FRAME_TIMEOUT_MS = 30000L;
    static final long STALL_TIMEOUT_MS = 12000L;

    private DirectVideoPolicy() {}

    static boolean isSupportedSide(String side) {
        return "front".equals(side) || "back".equals(side) || "left".equals(side)
                || "right".equals(side) || "inner".equals(side);
    }

    /** 第一次失败后等 1.2 秒，后续恢复等 2.5 秒；总尝试次数仍受 MAX_ATTEMPTS 限制。 */
    static long retryDelayMs(int attemptsDone) {
        return attemptsDone <= 1 ? 1200L : 2500L;
    }

    /**
     * 官方退出看车重新生成的 guard execId：
     * md5("guard" + vid + 当前毫秒) 的 UTF-8 小写十六进制。
     * 用于 disbandRoom，不是 POST sendCmd 的随机 execId。
     */
    static String guardExecId(String vid, long nowMillis) {
        try {
            byte[] digest = java.security.MessageDigest.getInstance("MD5").digest(
                    ("guard" + (vid == null ? "" : vid) + nowMillis)
                            .getBytes(java.nio.charset.StandardCharsets.UTF_8));
            char[] hex = "0123456789abcdef".toCharArray();
            char[] out = new char[digest.length * 2];
            for (int i = 0; i < digest.length; i++) {
                int value = digest[i] & 0xff;
                out[i * 2] = hex[value >>> 4];
                out[i * 2 + 1] = hex[value & 0x0f];
            }
            return new String(out);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException("MD5 unavailable", e);
        }
    }

    /** 官方 disbandRoom 的三个顶层字段；reason 不进入请求体。 */
    static java.util.Map<String, Object> disbandPayload(String vid, String roomName,
                                                    long nowMillis) {
        java.util.Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("vid", vid == null ? "" : vid);
        body.put("execId", guardExecId(vid, nowMillis));
        body.put("roomName", roomName == null ? "" : roomName);
        return body;
    }

    /**
     * 仅供界面显示和重试分类：识别证书链上的问题（含内置 PEM 读取失败）。
     * 不再有“选择系统客户端证书”的交互，看车固定使用 APK 内置的客户端证书。
     */
    static String tlsProblem(Throwable failure){
        for(Throwable at=failure;at!=null;at=at.getCause()){
            String text=String.valueOf(at.getMessage()).toLowerCase(java.util.Locale.ROOT).replace('_',' ');
            if(text.contains("内置视频证书")||text.contains(".pem")||text.contains("invalid pem")
                ||text.contains("invalid ec key")||text.contains("could not parse certificate"))
                return "内置视频证书不可用，请重新安装新版";
            if(text.contains("server certificate mismatch"))return "视频服务器证书不匹配，已停止连接";
            if(text.contains("certificate required")||text.contains("alert bad certificate")
                ||text.contains("alert unknown ca")||text.contains("alert certificate expired"))return "视频证书验证失败";
            if(at instanceof java.security.cert.CertificateExpiredException
                ||at instanceof java.security.cert.CertificateNotYetValidException)return "视频证书验证失败，请核对日期或重新安装";
        }
        return null;
    }
    static boolean isTransient(Throwable failure) {
        if(tlsProblem(failure)!=null)return false;
        if (failure == null) return false;
        for(Throwable at=failure;at!=null;at=at.getCause()){
            if(at instanceof TransportFailure)return ((TransportFailure)at).mayRetry();
            if(at instanceof java.security.GeneralSecurityException||at instanceof javax.net.ssl.SSLHandshakeException)return false;
        }
        for (Throwable at = failure; at != null; at = at.getCause()) {
            if (at instanceof IllegalArgumentException) return false;
            if (at instanceof InterruptedException) return false;

            String message = at.getMessage() == null ? ""
                    : at.getMessage().toLowerCase(java.util.Locale.ROOT);
            if (message.contains("authentication rejected") || message.contains("certificate")
                    || message.contains("invalid pem") || message.contains("invalid long-link")
                    || message.contains("unsupported camera") || message.contains("view cancelled")
                    || message.contains("missing video credential") || message.contains("电量过低")
                    || message.contains("车辆使用中") || message.contains("远程控制暂不可用")
                    || message.contains("未授权") || message.contains("无权限")
                    || message.contains("view request failed") || message.contains("view request rejected")
                    || message.contains("bizcode")) return false;
            // 命令已经送达后等待画面通道超时，结果可能仍在生成；不在后台再次
            // 发送 OPEN，以免重复占用。交回前台由用户决定是否重连。
            if (message.contains("view response timeout")) return false;
            if (message.contains("long connection timeout")
                    || message.contains("long connection authentication timeout")
                    || message.contains("long connection closed") || message.contains("long connection is closed")
                    || message.contains("connection reset") || message.contains("broken pipe")) return true;
            if (at instanceof java.io.IOException && !(at instanceof javax.net.ssl.SSLHandshakeException)) return true;
        }
        return false;
    }

    static String friendly(Throwable failure) {
        String tls=tlsProblem(failure);
        if(tls!=null)return tls;
        String message = failure == null ? "" : String.valueOf(failure.getMessage());
        String lower = message.toLowerCase(java.util.Locale.ROOT);
        if (failure instanceof IllegalArgumentException && lower.contains("unsupported camera")) return "不支持的摄像头视角";
        if (lower.contains("certificate") || lower.contains("invalid pem")) return "视频证书验证失败";
        if (lower.contains("authentication rejected")) return "车辆云端拒绝了登录凭据，请重新登录";
        if (lower.contains("authentication timeout")) return "登录车辆云端超时";
        if (lower.contains("long connection closed")) return "车辆云端连接已断开";
        if (lower.contains("view response timeout")) return "车辆未响应，等待画面通道超时";
        if (lower.contains("long connection timeout")) return "连接车辆云端超时";
        if (lower.contains("timeout")) return "连接超时";
        if (lower.contains("电量过低") || lower.contains("车辆使用中") || lower.contains("远程控制暂不可用")) {
            int colon = message.lastIndexOf(':');
            return colon >= 0 ? message.substring(colon + 1).trim() : message;
        }
        if (lower.contains("missing video credential")) return "车辆没有返回完整视频授权";
        if (lower.contains("http 429") || lower.contains("http 5")) return "车辆云端暂时不可用";
        if (lower.contains("身份") || lower.contains("token"))return "请重新登录极越账号";
        if (lower.contains("内置视频证书"))return "内置视频证书不可用，请重新安装新版";
        if (lower.contains("rejected") || lower.contains("bizcode") || lower.contains("view request failed")) {
            return "车辆拒绝了视频请求";
        }
        if (lower.contains("closed")) return "连接已断开";
        if(failure instanceof java.net.UnknownHostException)return "无法解析视频服务地址，请检查网络";
        if(failure instanceof java.net.ConnectException)return "无法连接视频服务，请检查网络";
        if(failure instanceof java.net.SocketException)return "视频网络连接中断，请重新连接";
        if (failure instanceof javax.net.ssl.SSLException || failure instanceof java.security.cert.CertificateException) {
            return "视频安全连接失败，请核对网络和系统时间";
        }
        if (failure instanceof java.net.SocketTimeoutException) return "视频连接超时";
        return "未能建立视频会话，请检查网络或授权";
    }
}
