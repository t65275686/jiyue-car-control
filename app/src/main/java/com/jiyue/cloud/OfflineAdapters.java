package com.jiyue.cloud;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.io.IOException;
import java.util.Map;

/** Integration boundaries. The demo has no network permission or vehicle credentials. */
final class JiyueApi {
    static final class Resp {
        final JSONObject json = new JSONObject();
    }
    static Resp request(String method,String path,JSONObject data,String token,Object... options) throws IOException {
        throw new IOException("未配置车辆服务");
    }
    static Resp listVehicles(String token) throws IOException { throw new IOException("演示车辆"); }
}

final class JiyueProto {
    static String newExecId(){ return java.util.UUID.randomUUID().toString(); }
    static String hex(byte[] bytes){ throw new UnsupportedOperationException(); }
    static byte[] buildRequest(Object... args){ throw new UnsupportedOperationException(); }
}

final class SenseVoice {
    static String transcribe(Context context,Object audio){ throw new UnsupportedOperationException(); }
}

final class BleKeyManager {
    interface Observer { void emit(JSONObject state); }
    BleKeyManager(Activity activity, Observer observer){}
    void close(){}
    void permissionDenied(){}
    void holdScan(int ms){}
    void releaseScanHold(){}
    void maintain(String car,String uid,boolean enabled){}
    void action(Object... args){ throw new UnsupportedOperationException(); }
}

final class KeyFobManager {
    interface Request { JSONObject send(String path, JSONObject data,String key); }
    interface Observer { void emit(String event,JSONObject data); }
    KeyFobManager(Activity activity, Request request, Observer observer){}
    void close(){}
    void startCharge(Object... args){ throw new UnsupportedOperationException(); }
    void startStudy(Object... args){ throw new UnsupportedOperationException(); }
    void cancelStudy(){}
    void cancelCharge(){}
}

final class DirectVideo {
    interface Sink {
        void event(String state,String text);
        void jpeg(String data,Runnable consumed);
        void restart(String side,String title);
        void closed();
        void failed(String reason);
    }
    DirectVideo(Activity owner,SharedPreferences prefs,Sink sink,String... args){sink.failed("未接入视频服务");}
    void close(){}
    void switchSide(String side,String title){}
}
