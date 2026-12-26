package com.jiyue.cloud;

import android.app.*;
import android.Manifest;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

public class MainActivity extends Activity {
    private static final String HOME="https://local.invalid/";
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ExecutorService work=Executors.newSingleThreadExecutor();
    private SharedPreferences prefs;
    private WebView screen;
    private DirectVideo directVideo;
    private BleKeyManager bleKey;
    private String blePendingAction;
    private KeyFobManager fob;
    private Runnable fobPending;
    private JSONObject lastKeyData;
    private String lastKeyVid="";
    private int directSeq;
    private int videoEpoch;
    private volatile boolean resumed;
    // 本应用只支持竖屏；保留接口供页面调用，但不再旋转或隐藏系统栏。
    private void videoWide(boolean enable){
        if(dead)return;
        setRequestedOrientation(enable?android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                                    :android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
    }
    private void stopVideo(){
        videoWide(false);
        ++videoEpoch;++directSeq;
        if(directVideo!=null){DirectVideo current=directVideo;directVideo=null;current.close();}
    }
    private void startDirectVideo(String side,String title){
        if(dead||isFinishing()||!resumed)return;
        if(directVideo!=null){DirectVideo old=directVideo;directVideo=null;old.close();}
        final int seq=++directSeq;
        ++videoEpoch;
        DirectVideo.Sink sink=new DirectVideo.Sink(){
            public void event(String state,String text){
                main.post(()->{
                    if(dead||seq!=directSeq)return;
                    if("ended".equals(state))stopVideo();
                    post("inlineState",obj("state",state,"text",text));
                });
            }
            public void jpeg(String data,Runnable consumed){
                if(dead||seq!=directSeq){consumed.run();return;}
                screen.evaluateJavascript("window.inlineFrame&&inlineFrame("+JSONObject.quote(data)+")",v->consumed.run());
            }
            public void restart(String nextSide,String nextTitle){
                if(dead||!resumed||seq!=directSeq)return;
                DirectVideo old=directVideo;directVideo=null;
                if(old!=null)old.close();
                main.post(()->{if(seq==directSeq)startDirectVideo(nextSide,nextTitle);});
            }
            public void closed(){if(seq==directSeq)directVideo=null;}
            public void failed(String reason){
                main.post(()->{
                    if(dead||seq!=directSeq)return;
                    DirectVideo failed=directVideo;
                    if(failed==null)return;
                    ++directSeq;++videoEpoch;
                    directVideo=null;
                    failed.close();
                    post("inlineState",obj("state","ended","text",reason==null?"连接失败":reason,
                            "retry",true,"direct",true));
                });
            }
        };
        directVideo=new DirectVideo(this,prefs,sink,prefs.getString("direct_token",""),
                prefs.getString("direct_uid",""),vid,side,title);
    }
    private boolean busy=false;
    private volatile long nextWeather;
    private volatile String weatherVid="";
    private static final long LIVE_INTERVAL_MS=1000L;
    private volatile long nextPoll;
    private boolean dashboardReady,reopen,pollPending;
    private int snapshotEpoch,pollFailures;
    private final ExecutorService snapshots=Executors.newSingleThreadExecutor();
    @Override protected void onStop(){
        ++snapshotEpoch;
        reopen=dashboardReady;
        super.onStop();
    }
    private void onForeground(){
        if(!resumed||dead||!dashboardReady||!reopen||busy)return;
        reopen=false;
        if(hasAccount())run(this::sync);
    }
    @Override protected void onPause(){pendingDesktop="";refreshEntry=false;resumed=false;stopMic(false);stopSpeech();stopVideo();if(screen!=null)screen.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();resumed=true;if(screen!=null)screen.onResume();if(dashboardReady){screen.evaluateJavascript("window.refreshDemo?.()",null);startEntry();}onForeground();scheduleKey();}
    private volatile boolean dead;
    private String name="";
    private volatile String vid="";
    private JSONArray cars=new JSONArray();
    private volatile boolean logged;
    private long lastRead;

    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        CarWidget.install(this);
        if(state!=null&&state.getString("capture")!=null){
            String file=state.getString("capture");
            if(file.matches("space-[a-f0-9-]{36}[.]jpg")){
                spaceTmp=new File(getCacheDir(),file);
                spaceOwner=state.getString("captureOwner","");
                spaceUri=Uri.parse("content://"+getPackageName()+".space/"+file);
            }
        }
        getWindow().setStatusBarColor(Color.rgb(220,225,250));
        getWindow().setNavigationBarColor(Color.WHITE);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        prefs=getSharedPreferences("lan_v2",MODE_PRIVATE);
        if(state==null)readEntry(getIntent());
        prefs.edit().remove("device").remove("iv").remove("address").remove("timerPending").apply();
        screen=new WebView(this);
        screen.setBackgroundColor(Color.rgb(246,246,250));
        WebSettings cfg=screen.getSettings();
        cfg.setJavaScriptEnabled(true); cfg.setDomStorageEnabled(true); cfg.setAllowFileAccess(false); cfg.setAllowContentAccess(false);
        cfg.setCacheMode(WebSettings.LOAD_NO_CACHE);
        screen.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){ return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                String url=req.getUrl().toString();
                // 只拦截本地资产；外部 URL（百度瓦片、停车照片 https 图片等）返回 null 交还 WebView 正常加载。
                if(!url.startsWith(HOME))return new WebResourceResponse("text/plain","UTF-8",null);
                String path=url.substring(HOME.length());
                if(path.equals("demo.js")||path.equals("demo.css")){
                    try{return new WebResourceResponse(path.endsWith(".js")?"application/javascript":"text/css","UTF-8",getAssets().open(path));}
                    catch(Exception ignored){return null;}
                }
                {
                    if(path.matches("stock/[a-z0-9_]+\\.(?:png|webp|gif|otf|svg)")){
                        String ext=path.substring(path.lastIndexOf('.')+1);
                        String type=ext.equals("otf")?"font/otf":ext.equals("svg")?"image/svg+xml":"image/"+ext;
                        try{return new WebResourceResponse(type,null,getAssets().open(path));}
                        catch(Exception ignored){}
                    }
                    if(path.matches("viewer/trim0[17][012][12]\\.png")){
                        try{return new WebResourceResponse("image/png",null,getAssets().open(path));}
                        catch(Exception ignored){}
                    }
                    if(path.matches("viewer/wheel0[17][abs]\\.glb|viewer/(?:body|rims|brake)0[17]\\.glb|viewer/venus\\.ktx|viewer/studio\\.hdr|viewer/(?:three|RGBELoader|GLTFLoader|BufferGeometryUtils|scene)\\.js")){
                        String mime=(path.endsWith(".ktx")||path.endsWith(".hdr"))?"application/octet-stream":path.endsWith(".glb")?"model/gltf-binary":"application/javascript";
                        try{return new WebResourceResponse(mime,path.endsWith(".js")?"UTF-8":null,getAssets().open(path));}
                        catch(Exception ignored){}
                    }
                    if(path.matches("index\\.html|mobile\\.js|cabin\\.js|dashboard\\.(?:js|css)|official\\.(?:js|css)|simo\\.(?:js|css)|journey\\.(?:js|css)|app\\.js|style\\.css|stock\\.css|01\\.png|07\\.webp|garage\\.webp|motion/[a-z_0-9]+\\.png")){
                        String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":
                            path.endsWith(".png")?"image/png":path.endsWith(".webp")?"image/webp":"text/html";
                        try{return new WebResourceResponse(mime,mime.startsWith("image")?null:"UTF-8",getAssets().open(path));}
                        catch(Exception ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        screen.addJavascriptInterface(new DemoBridge(),"DemoNative");
        bleKey=new BleKeyManager(this, st->{
            try{st.put("paused",prefs.getBoolean("pauseBle."+st.optString("vid"),false));
                st.put("permission",hasBlePermissions());}catch(Exception ignored){}
            post("bleKeyState",st);
        });
        fob=new KeyFobManager(this,(path,body,signKey)->{
            try{return cloudEnvelope("POST",path,body,keySignHeaders(signKey));}
            catch(Exception e){return obj("ok",false,"code",-1,"msg",officialError(e),"data",JSONObject.NULL);}
        },(event,data)->{try{if(bleKey!=null&&("fobChargeResult".equals(event)||("fobStudyEvent".equals(event)&&!"scan".equals(data.optString("state")))))bleKey.releaseScanHold();}catch(Throwable ignored){} if(!dead)post(event,data);});
        setContentView(screen);
        screen.loadUrl(HOME+"index.html");
    }
    @Override protected void onDestroy(){
        dead=true; main.removeCallbacksAndMessages(null);stopMic(false);stopSpeech();aiExecutor.shutdownNow();assistant.shutdownNow();work.shutdownNow();snapshots.shutdownNow();
        if(bleKey!=null)bleKey.close();
        if(fob!=null)fob.close();
        screen.removeJavascriptInterface("Phone");screen.destroy();super.onDestroy();
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==74){
            if(results!=null&&results.length>0&&results[0]==android.content.pm.PackageManager.PERMISSION_GRANTED){
                if(simoMicWanted)startMic();
            }else{
                simoMicWanted=false;
                post("simoVoiceError","请允许麦克风权限后再试");
            }
        }
        if(code==75){
            boolean all=results!=null&&results.length>0;
            if(results!=null)for(int r:results)if(r!=android.content.pm.PackageManager.PERMISSION_GRANTED)all=false;
            String pending=blePendingAction;blePendingAction=null;
            if(all&&pending!=null&&bleKey!=null)bleKeyOperate(pending);
            else if(bleKey!=null)bleKey.permissionDenied();
        }
        if(code==76){
            boolean all=results!=null&&results.length>0;
            if(results!=null)for(int r:results)if(r!=android.content.pm.PackageManager.PERMISSION_GRANTED)all=false;
            Runnable after=fobPending;fobPending=null;
            if(all&&after!=null)after.run();
            else{
                post("fobChargeResult",obj("ok",false,"keyId","","msg","未授予蓝牙权限，无法查询 UWB 钥匙电量"));
                post("fobStudyEvent",obj("state","failed","msg","未授予蓝牙权限，无法添加 UWB 钥匙"));
            }
        }
    }
    @Override public void onBackPressed(){

        screen.evaluateJavascript("window.stepBack && stepBack()",result->{if(!"true".equals(result))finish();});
    }
    @Override protected void onSaveInstanceState(Bundle out){
        super.onSaveInstanceState(out);
        if(spaceTmp!=null){out.putString("capture",spaceTmp.getName());out.putString("captureOwner",spaceOwner);}
    }
    private File spaceTmp;
    private Uri spaceUri;
    private String spaceOwner;
    private String spaceKey(){return md5Hex(prefs.getString("direct_uid","")+":"+vid);}
    private File spaceFile(String owner){return new File(getFilesDir(),"parking-"+owner+".jpg");}
    private void finishSpace(boolean saved){
        if(spaceTmp==null)return;
        revokeUriPermission(spaceUri,Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if(saved&&spaceOwner.equals(md5Hex(prefs.getString("direct_uid","")+":"+prefs.getString("vid",vid)))){
            android.graphics.BitmapFactory.Options o=new android.graphics.BitmapFactory.Options();
            o.inJustDecodeBounds=true;
            android.graphics.BitmapFactory.decodeFile(spaceTmp.getPath(),o);
            saved=o.outWidth>0&&o.outHeight>0&&spaceTmp.renameTo(spaceFile(spaceOwner));
            info(saved?"车位照片已保存在本机":"未能保存车位照片");
            post("spaceSaved",vid);
        }
        spaceTmp.delete();spaceTmp=null;
    }
    private void spaceAction(String op){
        if(dead||!resumed||!logged||vid.isEmpty())return;
        String owner=spaceKey();
        File file=spaceFile(owner);
        if("show".equals(op)){
            if(!file.exists()){info("还没有保存车位照片");return;}
            aiExecutor.execute(()->{
                android.graphics.BitmapFactory.Options o=new android.graphics.BitmapFactory.Options();
                o.inJustDecodeBounds=true;
                android.graphics.BitmapFactory.decodeFile(file.getPath(),o);
                o.inJustDecodeBounds=false;o.inSampleSize=1;
                while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>2048)o.inSampleSize*=2;
                android.graphics.Bitmap image=android.graphics.BitmapFactory.decodeFile(file.getPath(),o);
                int rotation=0;
                try{int ex=new android.media.ExifInterface(file.getPath()).getAttributeInt("Orientation",1);
                    rotation=ex==6?90:ex==8?-90:ex==3?180:0;}catch(IOException ignored){}
                final int angle=rotation;
                main.post(()->{
                    if(dead||!resumed||!logged||!owner.equals(spaceKey()))return;
                    if(image==null){info("照片无法读取");return;}
                    android.widget.ImageView view=new android.widget.ImageView(this);
                    view.setAdjustViewBounds(true);
                    android.graphics.Matrix matrix=new android.graphics.Matrix();matrix.postRotate(angle);
                    view.setImageBitmap(angle==0?image:android.graphics.Bitmap.createBitmap(image,0,0,image.getWidth(),image.getHeight(),matrix,true));
                    new AlertDialog.Builder(this,R.style.JyDialog).setTitle("车位照片 · 本机").setView(view)
                        .setNegativeButton("关闭",null).setPositiveButton("重新拍摄",(d,w)->spaceAction("take")).show();
                });
            });
        }else if("take".equals(op)&&spaceTmp==null){
            try{
                spaceOwner=owner;
                String name="space-"+UUID.randomUUID()+".jpg";
                spaceUri=Uri.parse("content://"+getPackageName()+".space/"+name);
                spaceTmp=new File(getCacheDir(),name);
                if(!spaceTmp.createNewFile())throw new IOException();
                Intent intent=new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
                intent.putExtra(android.provider.MediaStore.EXTRA_OUTPUT,spaceUri);
                intent.setClipData(ClipData.newRawUri("output",spaceUri));
                intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivityForResult(intent,74);
            }catch(Exception e){finishSpace(false);info("无法启动系统相机");}
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==74){finishSpace(result==RESULT_OK);return;}
        if(code==73&&result==RESULT_OK&&data!=null&&vid.equals(speechCar)){
            java.util.ArrayList<String> words=data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
            post("simoSpeech",words==null||words.isEmpty()?"":words.get(0));
        }
        if(code==41 && result==RESULT_OK){reopen=false;vid="";logged=false;run(this::sync);}
    }
    private static JSONObject obj(Object... entries){
        JSONObject j=new JSONObject();
        try{for(int i=0;i<entries.length;i+=2) j.put((String)entries[i],entries[i+1]);}catch(JSONException ignored){}
        return j;
    }
    private void post(String event,Object data){
        String js="window.receive.apply(null,"+new JSONArray().put(event).put(data).toString()
                .replace("\u2028","\\u2028").replace("\u2029","\\u2029")+")";
        // Video frames are delivered directly on main. Queueing their state
        // a second time can let a frame arrive before the screen is ready.
        if("inlineState".equals(event)&&Looper.myLooper()==Looper.getMainLooper()){
            if(!dead)screen.evaluateJavascript(js,null);
        }else main.post(()->{if(!dead)screen.evaluateJavascript(js,null);});
    }
    private void scheduleKey(){
        main.removeCallbacks(autoKey);
        if(!dead)main.post(autoKey);
    }
    private final Runnable autoKey=new Runnable(){
        @Override public void run(){
            if(dead||bleKey==null)return;
            main.removeCallbacks(this);
            boolean active=logged&&hasDirect();
            String car=active?vid:"",uid=active?prefs.getString("direct_uid",""):"";
            boolean eligible=false;
            if(active)for(int i=0;i<cars.length();i++){
                JSONObject row=cars.optJSONObject(i);
                if(row!=null&&car.equals(row.optString("id"))){eligible=row.optBoolean("digitalKeyAllowed",true);break;}
            }
            try{
                bleKey.maintain(car,uid,eligible&&hasBlePermissions()&&!prefs.getBoolean("pauseBle."+car,false));
            }catch(SecurityException ignored){bleKey.permissionDenied();}
            if(active&&!dead)main.postDelayed(this,5000);
        }
    };
    private String widgetCar;
    private void state(){
        if(!logged||vid.isEmpty()||(widgetCar!=null&&!vid.equals(widgetCar)))CarWidget.publish(this,"");
        widgetCar=vid;
        scheduleKey();
        post("state",obj("weatherEnabled",!vid.isEmpty()&&vid.equals(weatherVid),"mobile",true,"logged",logged,"hasDirect",hasDirect(),
            "bleHardware",getPackageManager().hasSystemFeature("android.hardware.bluetooth_le"),
            "officialInstalled",getPackageManager().getLaunchIntentForPackage("com.jiduauto.app")!=null,
            "vid",vid,"cars",cars));
    }
    private void info(String msg){post("notice",msg);}
    interface Task {void execute() throws Exception;}
    private void run(Task task){
        if(busy||dead){return;}
        ++snapshotEpoch;busy=true;post("busy",true);
        work.execute(()->{
            try{task.execute();}
            catch(Exception e){
                if(dead)return;
                lastRead=0;
                String msg=e instanceof Problem?e.getMessage():e instanceof javax.net.ssl.SSLException?
                    "连接证书验证失败，请检查网络":"连接失败，请检查网络和登录状态";
                post("problem",msg);
            }finally{
                main.post(()->{busy=false;if(!dead){post("busy",false);onForeground();dispatchShortcut();}});
            }
        });
    }
    static class Problem extends Exception{Problem(String msg){super(msg);}}
    private boolean hasAccount(){
        return !prefs.getString("direct_token","").isEmpty()&&!prefs.getString("direct_uid","").isEmpty();
    }
    private MobileScenes scenes(String id)throws Exception{
        if(!logged||!hasDirect()||!id.equals(vid))throw new Problem("请重新登录");
        return MobileScenes.direct(id,prefs.getString("direct_token",""));
    }
    private volatile JSONObject profile=new JSONObject();
    private static String feature(JSONObject car,String key){
        JSONObject options=car.optJSONObject("ebocFeatureMap");
        JSONObject option=options==null?null:options.optJSONObject(key);
        return option==null?"":option.optString("cname","").trim();
    }
    private void updatePaint(String id,JSONObject initial){
        final String token=prefs.getString("direct_token","");
        aiExecutor.execute(()->{
            try{
                JSONObject r=JiyueApi.request("POST","/offline/get",obj("vid",id),token).json;
                if(r==null||r.optInt("code",-1)!=0)return;
                JSONObject d=r.getJSONObject("data");
                if(d.optInt("useDefault",-1)!=0)return;
                JSONArray rgb=d.getJSONArray("carPaintMainColor");
                if(rgb.length()!=3)return;
                for(int i=0;i<3;i++)if(!(rgb.get(i) instanceof Number)||!(rgb.getDouble(i)>=0&&rgb.getDouble(i)<=1))return;
                JSONObject painted=new JSONObject(initial.toString()).put("customPaint",obj("rgb",rgb,"metal","Metal".equals(d.optString("carPaintType"))));
                main.post(()->{if(!dead&&id.equals(vid)&&profile==initial)profile=painted;});
            }catch(Exception ignored){}
        });
    }
    private JSONObject mobileRead(String car) throws Exception {
        String account=prefs.getString("direct_token","");
        JSONObject r=JiyueApi.request("GET","/offline/getAllVehicleCondition?vid="+Uri.encode(car)+"&applySide=1",null,account).json;
        if(r!=null&&(r.optInt("code")==401||r.optInt("code")==10047)){
            main.post(()->{
                if(!dead&&car.equals(vid)&&account.equals(prefs.getString("direct_token",""))){
                    logged=false;vid="";cars=new JSONArray();lastRead=0;state();info("登录已失效，请在「我的」重新登录");
                }
            });
        }
        if(r==null||r.optInt("code",-1)!=0)throw new Problem("手机直连车况失败，请核对网络和登录");
        JSONArray blocks=r.getJSONObject("data").getJSONArray("vehicleCondition");
        if(blocks.length()==0)throw new Problem("暂无车况");
        return obj("ok",true,"vid",car,"summary",obj("mobileBlocks",blocks,"profile",profile));
    }
    private void sync() throws Exception {
        if(!hasAccount()){logged=false;vid="";cars=new JSONArray();state();return;}
        String selected=prefs.getString("vid","");
        JSONObject result=JiyueApi.listVehicles(prefs.getString("direct_token","")).json;
        if(result==null||result.optInt("code",-1)!=0){
            if(result!=null&&(result.optInt("code")==401||result.optInt("code")==10047)){
                logged=false;vid="";cars=new JSONArray();lastRead=0;state();
            }
            throw new Problem("手机直连车辆列表失败，请检查网络或重新登录");
        }
        JSONArray entries=result.getJSONObject("data").getJSONArray("vehicleList");
        cars=new JSONArray();
        java.util.Map<String,JSONObject> byId=new java.util.HashMap<>();
        for(int i=0;i<entries.length();i++){
            JSONObject entry=entries.getJSONObject(i);
            String id=entry.optString("vid","");
            if(id.isEmpty()||"null".equals(id))continue;
            byId.put(id,entry);
            JSONObject perms=entry.optJSONObject("vehiclePerms");
            Object digital=perms==null?null:perms.opt("DigitalKey");
            String model=entry.optString("vehicleModel","").trim().matches("(?i)(极越|JIYUE|JIDU)? *01([^0-9].*)?")?"01":"07";
            String label=entry.optString("vehicleNick","").trim();
            if(label.isEmpty()||"null".equals(label)||label.matches("[0-9]+"))label="极越 "+model;
            cars.put(obj("id",id,"name",label,"model",model,"digitalKeyAllowed",digital instanceof Boolean?digital:JSONObject.NULL));
        }
        if(cars.length()==1)selected=cars.getJSONObject(0).getString("id");
        for(int i=0;i<cars.length();i++){
            JSONObject v=cars.getJSONObject(i);
            if(!selected.equals(v.optString("id")))continue;
            if(!selected.equals(vid))nextWeather=0;
            weatherVid=prefs.getBoolean("weather."+selected,false)?selected:"";
            vid=selected;name=v.optString("name");
            prefs.edit().putString("vid",vid).putString("widgetModel",v.optString("model","07")).apply();
            JSONObject entry=byId.get(vid),perms=entry.optJSONObject("vehiclePerms");
            boolean allowed=perms!=null&&Boolean.TRUE.equals(perms.opt("RemoteWatch"));
            profile=obj("exterior",feature(entry,"ME00"),"interior",feature(entry,"MG00"),"remoteWatch",allowed);
            logged=true;lastRead=0;state();
            updatePaint(vid,profile);
            controlSnapshot(vid);

            return;
        }
        vid="";logged=true;lastRead=0;state();info("请在我的页面选择车辆");
    }
    @Override protected void onNewIntent(android.content.Intent intent){
        super.onNewIntent(intent);
        setIntent(intent);
        readEntry(intent);
        if(dashboardReady&&resumed)startEntry();
    }
    private String pendingDesktop="",desktopVid="";
    private long desktopUntil;
    private boolean refreshEntry;
    private void readEntry(Intent i){
        pendingDesktop=CarWidget.consume(this,i);
        desktopVid=prefs.getString("vid","");
        desktopUntil=SystemClock.elapsedRealtime()+20000;
        refreshEntry=!pendingDesktop.isEmpty()&&!java.util.Arrays.asList("HOME","SIMO","SETTINGS").contains(pendingDesktop);
    }
    private void startEntry(){
        refreshEntry=false;
        dispatchShortcut();
    }
    @Override public void onWindowFocusChanged(boolean focus){
        super.onWindowFocusChanged(focus);
        if(focus)dispatchShortcut();
    }
    private void dispatchShortcut(){
        if(dead||!dashboardReady||!resumed||!hasWindowFocus()||pendingDesktop.isEmpty()||refreshEntry||busy)return;
        String action=pendingDesktop;
        pendingDesktop="";
        if(SystemClock.elapsedRealtime()>desktopUntil)return;
        post("openPanel",action);
    }
    private void record(String msg){
        prefs.edit().putString("result",msg).apply();
    }
    private boolean hasDirect(){
        return !vid.isEmpty()
                && !prefs.getString("direct_token","").isEmpty()
                && !prefs.getString("direct_uid","").isEmpty();
    }
    private boolean hasBlePermissions(){
        if(android.os.Build.VERSION.SDK_INT>=31){
            return checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN)==android.content.pm.PackageManager.PERMISSION_GRANTED
                    && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)==android.content.pm.PackageManager.PERMISSION_GRANTED;
        }
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED;
    }
    private boolean ensureFobPermission(Runnable after){
        if(hasBlePermissions())return true;
        fobPending=after;
        java.util.ArrayList<String> want=new java.util.ArrayList<>();
        if(android.os.Build.VERSION.SDK_INT>=31){
            if(checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN)!=android.content.pm.PackageManager.PERMISSION_GRANTED)
                want.add(Manifest.permission.BLUETOOTH_SCAN);
            if(checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)!=android.content.pm.PackageManager.PERMISSION_GRANTED)
                want.add(Manifest.permission.BLUETOOTH_CONNECT);
        }else want.add(Manifest.permission.ACCESS_FINE_LOCATION);
        requestPermissions(want.toArray(new String[0]),76);
        return false;
    }
    private void bleKeyOperate(String op){
        if(bleKey==null)return;
        boolean allowed=true;
        try{
            for(int i=0;i<cars.length();i++){
                JSONObject v=cars.getJSONObject(i);
                if(!vid.equals(v.optString("id")))continue;
                Object d=v.opt("digitalKeyAllowed");
                if(d instanceof Boolean)allowed=(Boolean)d;
                break;
            }
        }catch(Exception ignored){}
        bleKey.action(op,vid==null?"":vid,prefs.getString("direct_token",""),
                prefs.getString("direct_uid",""),name==null?"":name,allowed);
    }
    private void bleKeyRequest(String op){
        if(!logged||vid.isEmpty())return;
        if(op.equals("connect")||op.equals("disconnect")||op.equals("activate"))
            prefs.edit().putBoolean("pauseBle."+vid,op.equals("disconnect")).apply();
        boolean needs=op.equals("connect");
        if(needs&&!hasBlePermissions()){
            blePendingAction=op;
            java.util.ArrayList<String> want=new java.util.ArrayList<>();
            if(android.os.Build.VERSION.SDK_INT>=31){
                if(checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN)!=android.content.pm.PackageManager.PERMISSION_GRANTED)
                    want.add(Manifest.permission.BLUETOOTH_SCAN);
                if(checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)!=android.content.pm.PackageManager.PERMISSION_GRANTED)
                    want.add(Manifest.permission.BLUETOOTH_CONNECT);
            }else want.add(Manifest.permission.ACCESS_FINE_LOCATION);
            requestPermissions(want.toArray(new String[0]),75);
            return;
        }
        bleKeyOperate(op);
    }
    private JSONObject directSend(String action,double temp,Integer value,String id) throws Exception {
        return sendFor(vid,prefs.getString("direct_token",""),prefs.getString("direct_uid",""),action,temp,value,id,15000,20000);
    }
    static JSONObject sendFor(String vid,String token,String uid,String action,double temp,Integer value,String id,int connectMs,int readMs)throws Exception{
        byte[] payload=JiyueProto.buildRequest(vid,action,value,temp,uid,id);
        JiyueApi.Resp resp=JiyueApi.request("POST","/offline/sendRtUnifyCmd",
                obj("cmdBody",JiyueProto.hex(payload)),token,null,connectMs,readMs);
        JSONObject j=resp.json;
        if(j==null)throw new Problem("极越服务器返回异常");
        JSONObject dd=j.optJSONObject("data");
        int code=j.optInt("code",-1);
        if(code!=0){
            String msg=dd!=null?dd.optString("msg",j.optString("msg","")):j.optString("msg","");
            if(code==401||code==10047)throw new Problem("极越会话已失效，请在「我的」重新登录");
            throw new Problem(msg.isEmpty()?("指令被拒绝（"+code+"）"):msg);
        }
        String execId=id;
        if(dd!=null){
            for(String k:new String[]{"execId","executeId","cmdExecId"}){
                String v=dd.optString(k,"");
                if(!v.isEmpty()&&!v.equals("null")){execId=v;break;}
            }
        }
        return obj("ok",true,"execId",execId);
    }
    private JSONObject directResult(String id) throws Exception {
        return resultFor(vid,prefs.getString("direct_token",""),id,15000,20000);
    }
    static JSONObject resultFor(String vid,String token,String id,int connectMs,int readMs)throws Exception{
        JiyueApi.Resp resp=JiyueApi.request("GET",
                "/offline/getRtUnifyCmdResult?vid="+Uri.encode(vid)+"&execId="+Uri.encode(id),
                null,token,null,connectMs,readMs);
        JSONObject j=resp.json;
        if(j==null)throw new Problem("极越服务器返回异常");
        int code=j.optInt("code",-1);
        if(code==401||code==10047)throw new Problem("极越会话已失效，请在「我的」重新登录");
        JSONObject dd=j.optJSONObject("data");
        if(dd!=null&&!dd.isNull("execId")&&!id.equals(dd.optString("execId")))throw new Problem("回报不匹配，请核对车况");
        Object execCode=dd!=null&&dd.has("execCode")?dd.opt("execCode"):(j.has("execCode")?j.opt("execCode"):JSONObject.NULL);
        Object execType=dd!=null&&dd.has("execType")?dd.opt("execType"):(j.has("execType")?j.opt("execType"):JSONObject.NULL);
        String msg=dd!=null?dd.optString("msg",j.optString("msg","")):j.optString("msg","");
        return new JSONObject().put("ok",code==0).put("execId",id)
                .put("execCode",execCode).put("execType",execType).put("msg",msg);
    }
    // Only refresh the snapshot after a command. Avoid a fresh account, profile and sky lookup.
    private JSONObject controlSnapshot(String car) throws Exception {
        JSONObject response=mobileRead(car);
        JSONObject snapshot=response.optJSONObject("summary");
        if(dead||!logged||!vid.equals(car)||!car.equals(response.optString("vid"))||snapshot==null)
            throw new Problem("车况未更新");
        lastRead=SystemClock.elapsedRealtime();
        nextPoll=lastRead+LIVE_INTERVAL_MS;
        post("summary",snapshot);
        return snapshot;
    }
    private String reportedPosition(JSONObject snapshot,String action){
        JSONObject pose=snapshot.optJSONObject("pose");
        if(pose==null)return "";
        if("charge_lid_gate".equals(action)){
            int pos=pose.optInt("port",-1);
            return pos==0?" · 快照已关闭":pos==100?" · 快照已打开":" · 口盖未上报";
        }
        if(!"window_control".equals(action))return "";
        int low=101,high=-1;
        for(String key:new String[]{"wfl","wfr","wrl","wrr"}){
            int pos=pose.optInt(key,-1);
            if(pos<0||pos>100)return " · 四窗数据不全";
            low=Math.min(pos,low);high=Math.max(pos,high);
        }
        return " · 快照四窗"+(high==0?"已关":(low==high?""+low:low+"–"+high)+"%");
    }
    private void accepted(String car,String action,Integer value){
        if(dead||!car.equals(vid))return;
        post("actionSent",obj("vid",car,"action",action,"value",value));
        post("confirmedAction",action);
        if(action.equals("panic_vehicle")||action.equals("charge_lid_gate"))post("vehicleFeedback",obj("action",action,"vid",car,"value",value));
    }
    private void command(String action,double temp,String label,Integer value) throws Exception {
        final String car=vid;
        boolean submitted=false;
        String prefix=name+" · "+label+"  ";
        String result="结果未知，请刷新核对，勿重复发送";
        prefs.edit().putString("result",prefix+result).apply();
        post("commandStarted",action);
        try{
            JSONObject req=obj("action",action,"confirm",true,"vid",vid);
            if(action.equals("ac_on"))req.put("temp",temp);
            if(value!=null)req.put("value",value);
            // Choose a single transport before sending. A timeout is not proof of non-delivery.
            if(!hasDirect())throw new Problem("请登录极越账号");
            JSONObject ack=directSend(action,temp,value,JiyueProto.newExecId());
            submitted=true;
            if(ack.optBoolean("ok"))accepted(car,action,value);
            String id=ack.optString("execId","");
            if(!id.isEmpty()&&!ack.isNull("execId")){

                long start=SystemClock.elapsedRealtime(),end=start+38000,nextState=start+2900;
                int poll=0;
                while(!dead&&logged&&car.equals(vid)&&SystemClock.elapsedRealtime()<end){
                    Thread.sleep(poll==0?450:poll==1?750:1400);
                    poll++;
                    if(dead||!logged||!car.equals(vid))return;
                    JSONObject r=directResult(id);
                    if(!id.equals(r.optString("execId")))break;
                    if(r.optBoolean("ok")&&r.optInt("execType",-1)==3&&!r.isNull("execCode")){
                            int rc=r.optInt("execCode",Integer.MIN_VALUE);
                            if(rc==0){
                                if(action.equals("super_ac_control")||action.equals("ac_off"))
                                    post("vehicleFeedback",obj("action",action,"vid",vid,"value",value));
                            }
                            if(rc!=Integer.MIN_VALUE){
                                String why=r.optString("msg","");
                                result=rc==0?"车端回报成功":"车端报错（"+rc+"）"+(why.length()>0&&why.length()<100&&!why.equals("success")?" "+why:"");
                            }
                        break;
                    }
                    if(SystemClock.elapsedRealtime()>=nextState){
                        try{
                            controlSnapshot(car);
                        }catch(Exception unavailable){ /* Do not lose a pending receipt. */ }
                        nextState=SystemClock.elapsedRealtime()+4800;
                    }
                }
            }
        }catch(Problem e){result="未确认执行 · "+e.getMessage();}
        catch(Exception ignored){}
        if(dead)return;
        if(!result.contains("回报成功"))post("actionFailed",car);
        record(prefix+result);
        if("battery_pack_heat".equals(action)&&logged&&car.equals(vid)){
            post("heatResult",obj("vid",car,"ok",result.contains("回报成功"),"value",value,"message",result));
        }
        if(logged&&car.equals(vid)){
            try{
                String position=reportedPosition(controlSnapshot(car),action);
                if(!position.isEmpty())record(prefix+result+position);
            }catch(Exception unavailable){
                if(submitted)record(prefix+result+" · 车况刷新失败");
            }
        }
    }
    private void confirm(String action,int halfDegrees){
        if(busy||!logged||vid.isEmpty()||lastRead==0||SystemClock.elapsedRealtime()-lastRead>120000){
            info("请先刷新当前车辆的车况");return;
        }
        if(halfDegrees<32||halfDegrees>60)return;
        double temp=halfDegrees/2.0;
        String label;
        switch(action){
            case "lock":label="锁车";break;
            case "unlock":label="解锁";break;
            case "close_door_lock":label="关门并锁车";break;
            case "ac_on":label="打开空调 · "+temp+" ℃";break;
            case "ac_off":label="关闭空调";break;
            default:return;
        }
        if(ownerReady(vid))run(()->command(action,temp,label,null));
    }
    private boolean ownerReady(String id){
        return !dead&&!busy&&hasWindowFocus()&&logged&&!id.isEmpty()&&id.equals(vid)&&lastRead>0&&SystemClock.elapsedRealtime()-lastRead<120000;
    }
    private JSONObject ownerCloud(String method,String path,JSONObject body) throws Exception {
        JSONObject r=JiyueApi.request(method,path,body,prefs.getString("direct_token","")).json;
        if(r==null||r.optInt("code",-1)!=0)throw new Problem("车辆服务未受理，请核对登录及车况");
        return r.optJSONObject("data");
    }
    private JSONObject mobileOwner(JSONObject req) throws Exception {
        String target=req.getString("vid"),act=req.getString("action");
        if(!hasDirect()||!target.equals(vid))throw new Problem("请重新选择车辆");
        if("navigation".equals(act)){
            String place=req.optString("name","").trim(),addr=req.optString("address","").trim();
            double lat=req.optDouble("lat",0),lng=req.optDouble("lng",0);
            if(place.isEmpty()||place.length()>80||addr.length()>200||Math.abs(lat)>90||Math.abs(lng)>180||(addr.isEmpty()&&lat==0&&lng==0))throw new Problem("请核对目的地");
            JSONObject poi=obj("poiUid","","bizType","nav","bizId",String.valueOf(System.currentTimeMillis()),"poiName",place,"address",addr,"location",obj("lat",lat,"lng",lng));
            ownerCloud("POST","/offline/send",obj("type","1","source","app","payload",poi.toString(),"vid",target));
        }else{
            JSONObject g=ownerCloud("GET","/offline/getMainPageData?vid="+Uri.encode(target),null);
            if(g==null||!(g.opt("enable") instanceof Boolean))throw new Problem("哨兵状态未知");
            boolean on=g.getBoolean("enable");int status=g.optInt("workStatus",-10),delay=g.optInt("canEnableAfterSec",0);
            boolean stable=on?status>=0:status==-1&&delay==0;
            JSONObject counts=g.optJSONObject("eventSummary");if(counts==null)counts=g;
            if("guardRead".equals(act))return obj("vid",target,"guard",obj("enabled",on,"canChange",stable,"wait",delay,
                "work",status>0?"监控中":status==0?"已开启":status==-1?"未开启":"切换中","events",counts.optInt("total",g.optInt("eventTotal",0)),
                "alerts",counts.optInt("alertTotal"),"alarms",counts.optInt("alarmTotal")));
            if(!"guardSet".equals(act)||!stable||on==req.getBoolean("enable")||!target.equals(vid))throw new Problem("哨兵状态已变化，请刷新核对");
            ownerCloud("POST","/offline/enable",obj("vid",target,"enable",!on,"execId",JiyueProto.newExecId()));
        }
        return obj("accepted",true,"vid",target);
    }
    private void ownerRequest(JSONObject request){
        String action=request.optString("action");
        String target=request.optString("vid");
        run(()->{
            try{
                JSONObject ack=mobileOwner(request);
                if(!target.equals(vid)||!target.equals(ack.optString("vid")))throw new Problem("车辆已变化，请重新读取");
                if(action.equals("guardRead")){
                    post("guardPage",ack.getJSONObject("guard"));
                }else if(ack.optBoolean("accepted")){
                    record(name+(action.equals("navigation")?" · 导航请求已受理，请在车机核对目的地":
                            " · 哨兵请求已受理，请刷新哨兵详情确认状态"));
                    if(action.equals("guardSet"))accepted(target,action,request.optBoolean("enable")?1:-1);
                    post("ownerAccepted",action);
                }else throw new Problem("结果待核对，请勿重复发送");
            }catch(Problem err){
                info(err.getMessage());
            }catch(Exception err){
                info("未收到回执，请核对状态，勿重复发送");
            }
        });
    }
    private void ownerConfirm(JSONObject request,String title,String detail){
        String target=request.optString("vid");
        if(!ownerReady(target)){info("请先刷新当前车辆的车况");return;}
        new AlertDialog.Builder(this, R.style.JyDialog).setTitle(title).setMessage(name+"\n"+detail+"\n确认后发送一次请求。")
            .setNegativeButton("取消",null).setPositiveButton("确认发送",(d,w)->{
                if(!busy&&logged&&target.equals(vid)&&lastRead>0&&SystemClock.elapsedRealtime()-lastRead<120000)
                    ownerRequest(request);
                else info("请先刷新当前车辆的车况");
            }).show();
    }
    private void confirmComfort(String action,int value){
        if(!ownerReady(vid)){info("请先刷新当前车辆的车况");return;}
        String title;
        if(action.equals("window_control")){
            if(value<0||value>100)return;
            title=value==0?"关闭四窗":value==100?"完全打开四窗":"四窗通风 · "+value+"%";
        }else if(action.equals("tailgate_control")||action.equals("charge_lid_gate")||action.equals("super_ac_control")){
            if(value!=-1&&value!=1)return;
            title=(value==1?"打开":"关闭")+(action.equals("tailgate_control")?"后备箱":action.equals("charge_lid_gate")?"充电口盖":"一键备车");
        }else if(action.equals("battery_pack_heat")){
            if(value!=-1&&value!=1)return;
            title=value==1?"开启电池加热":"关闭电池加热";
        }else if(action.equals("charge_soc_settings")){
            if(value<50||value>100)return;
            title="设置充电上限 · "+value+"%";
        }else if(action.equals("panic_vehicle")){
            if(value!=-1&&value!=1&&value!=2)return;
            title=value==-1?"停止寻车":value==1?"鸣笛并闪灯寻车":"闪灯寻车";
        }else if(action.equals("defrost_control")||action.equals("ac_rapid_cooling")||action.equals("ac_rapid_heating")){
            if(value!=-1&&value!=1)return;
            title=(value==1?"开启":"关闭")+(action.equals("defrost_control")?"一键除霜":action.endsWith("cooling")?"极速制冷":"极速制热");
        }else{
            if(value!=-1&&(value<1||value>3))return;
            String part;
            switch(action){
                case "steering_wheel_heat":part="方向盘";break;
                case "driver_seat_heat":case "driver_seat_vent":part="主驾座椅";break;
                case "passenger_seat_heat":case "passenger_seat_vent":part="副驾座椅";break;
                case "rear_left_seat_heat":case "rear_left_seat_vent":part="左后座椅";break;
                case "rear_right_seat_heat":case "rear_right_seat_vent":part="右后座椅";break;
                default:return;
            }
            title=part+(action.endsWith("_vent")?"通风":"加热")+" · "+(value==-1?"关闭":value+" 档");
        }
        run(()->command(action,0,title,value));
    }
    private void livePoll(){
        long now=SystemClock.elapsedRealtime();
        if(dead||busy||pollPending||!resumed||!hasWindowFocus()||!logged||vid.isEmpty()
                ||lastRead==0||now<nextPoll)return;
        if(!hasDirect())return;
        pollPending=true;
        final int epoch=snapshotEpoch;
        final String car=vid;
        nextPoll=now+LIVE_INTERVAL_MS;
        snapshots.execute(()->{
            JSONObject response=null;
            try{
                response=mobileRead(car);
            }catch(Exception ignored){}
            final JSONObject body=response;
            main.post(()->{
                pollPending=false;
                if(dead||!resumed||busy||epoch!=snapshotEpoch||!car.equals(vid))return;
                if(body!=null&&body.optBoolean("need_login")){
                    logged=false;vid="";state();
                    lastRead=0;
                    post("problem","请重新连接或登录后刷新车况");return;
                }
                if(body==null||!body.optBoolean("ok")||!car.equals(body.optString("vid"))||body.optJSONObject("summary")==null){
                    pollFailures=Math.min(5,pollFailures+1);
                    nextPoll=SystemClock.elapsedRealtime()+(LIVE_INTERVAL_MS<<pollFailures);
                    post("snapshotStale",true);return;
                }
                pollFailures=0;lastRead=SystemClock.elapsedRealtime();
                post("summary",body.optJSONObject("summary"));
            });
        });
    }
    private final ExecutorService assistant=Executors.newSingleThreadExecutor();
    private final ExecutorService aiExecutor=Executors.newCachedThreadPool();
    private android.media.MediaPlayer simoPlayer;
    private android.media.AudioRecord simoRecorder;
    private Thread simoReader;
    private java.io.ByteArrayOutputStream simoPcm;
    private volatile boolean simoRecording;
    private boolean simoMicWanted;
    private String simoMicCar, speechCar;
    private long voiceEpoch;
    private boolean ackPlaying;
    private String queuedSpeech="";
    private void finishSpeech(){
        String next=queuedSpeech;
        releasePlayer();
        if(!next.isEmpty()&&resumed&&!simoRecording)speakTts(next);
    }
    private void stopSpeech(){
        ++voiceEpoch;
        releasePlayer();
    }
    private void releasePlayer(){
        ackPlaying=false;queuedSpeech="";
        if(simoPlayer!=null){simoPlayer.release();simoPlayer=null;post("simoSpeaking",false);}
    }
    private void stopMic(boolean send){
        simoMicWanted=false;
        if(!simoRecording)return;
        simoRecording=false;
        final String car=simoMicCar;
        try{if(simoRecorder!=null)simoRecorder.stop();}catch(Exception ignored){}
        try{if(simoRecorder!=null)simoRecorder.release();}catch(Exception ignored){}
        simoRecorder=null;
        Thread reader=simoReader;simoReader=null;
        if(reader!=null){try{reader.join(300);}catch(Exception ignored){}}
        java.io.ByteArrayOutputStream buf=simoPcm;simoPcm=null;
        final byte[] pcm=buf==null?null:buf.toByteArray();
        post("simoListening",false);
        if(!send)return;
        if(pcm==null||pcm.length<3200){post("simoVoiceError","录音太短，请按住说话");return;}
        aiExecutor.execute(()->{
            String text="";
            try{
                short[] samples=new short[pcm.length/2];
                for(int i=0;i<samples.length;i++)samples[i]=(short)((pcm[i*2]&0xff)|(pcm[i*2+1]<<8));
                text=SenseVoice.transcribe(MainActivity.this,samples);
            }catch(Exception ignored){}
            final String out=text;
            main.post(()->{
                if(dead||!car.equals(vid))return;
                if(!out.isEmpty())post("simoSpeech",out);
                else{post("simoSpeech","");post("simoVoiceError","没有听清，请再说一次");}
            });
        });
    }
    private static byte[] pcmWav(byte[] pcm,int rate) throws IOException {
        java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
        java.io.DataOutputStream d=new java.io.DataOutputStream(out);
        d.writeBytes("RIFF");d.writeInt(Integer.reverseBytes(36+pcm.length));d.writeBytes("WAVEfmt ");
        d.writeInt(Integer.reverseBytes(16));d.writeShort(Short.reverseBytes((short)1));d.writeShort((short)1);
        d.writeInt(Integer.reverseBytes(rate));d.writeInt(Integer.reverseBytes(rate*2));d.writeShort((short)2);d.writeShort((short)16);
        d.writeBytes("data");d.writeInt(Integer.reverseBytes(pcm.length));d.write(pcm);d.flush();
        return out.toByteArray();
    }
    private void toggleMic(){
        if(simoRecording){stopMic(true);return;}
        micStart();
    }
    private void micStart(){
        simoMicWanted=true;
        startMic();
    }
    private void micStop(){
        simoMicWanted=false;
        if(simoRecording)stopMic(true);
    }
    private void startMic(){
        if(simoRecording)return;
        if(dead||!resumed||!hasWindowFocus())return;
        if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)!=android.content.pm.PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},74);return;
        }
        stopSpeech();
        try{
            int min=android.media.AudioRecord.getMinBufferSize(16000,android.media.AudioFormat.CHANNEL_IN_MONO,android.media.AudioFormat.ENCODING_PCM_16BIT);
            int buffer=Math.max(min,3200);
            final android.media.AudioRecord r=new android.media.AudioRecord(android.media.MediaRecorder.AudioSource.MIC,16000,android.media.AudioFormat.CHANNEL_IN_MONO,android.media.AudioFormat.ENCODING_PCM_16BIT,buffer*2);
            if(r.getState()!=android.media.AudioRecord.STATE_INITIALIZED){r.release();throw new IOException("mic");}
            r.startRecording();
            final java.io.ByteArrayOutputStream buf=new java.io.ByteArrayOutputStream();
            simoRecorder=r;simoPcm=buf;simoRecording=true;simoMicCar=vid;
            simoReader=new Thread(()->{
                byte[] chunk=new byte[3200];int total=0;
                try{
                    while(simoRecording&&simoRecorder==r&&total<480000){
                        int n=r.read(chunk,0,chunk.length);
                        if(n>0){
                            buf.write(chunk,0,n);total+=n;
                            double sum=0;
                            for(int i=1;i<n;i+=2){int x=(chunk[i]<<8)|(chunk[i-1]&255);sum+=(double)x*x;}
                            post("simoLevel",Math.min(1,Math.sqrt(2*sum/n)/4500));
                        }
                        else if(n<0)break;
                    }
                }catch(Exception ignored){}
                if(simoRecording&&total>=480000)main.post(()->{if(simoRecorder==r)stopMic(true);});
            },"simoMic");
            simoReader.start();
            post("simoListening",true);
        }catch(Exception e){
            try{if(simoRecorder!=null)simoRecorder.release();}catch(Exception ignored){}
            simoRecorder=null;simoPcm=null;simoRecording=false;
            post("simoVoiceError","无法打开麦克风，请检查录音权限");
        }
    }
    private void speakTts(String data){
        stopSpeech();
        try{
            byte[] bytes=android.util.Base64.decode(data,android.util.Base64.DEFAULT);
            File file=new File(getCacheDir(),"simo_tts.wav");
            java.nio.file.Files.write(file.toPath(),bytes);
            android.media.MediaPlayer mp=new android.media.MediaPlayer();simoPlayer=mp;
            mp.setDataSource(file.getAbsolutePath());
            mp.setOnCompletionListener(p->{if(simoPlayer==p)finishSpeech();});
            mp.setOnErrorListener((p,w,e)->{if(simoPlayer==p)finishSpeech();return true;});
            mp.setOnPreparedListener(p->{if(simoPlayer==p&&resumed){p.start();post("simoSpeaking",true);}});
            mp.prepareAsync();
        }catch(Exception e){stopSpeech();}
    }
    private void speakClip(String name){
        stopSpeech();
        if(simoRecording)return;
        ackPlaying="ack_ok".equals(name);
        if(dead||!resumed||name==null||!name.matches("[a-z0-9_]{1,42}"))return;
        try(android.content.res.AssetFileDescriptor a=getAssets().openFd("simo/"+name+".mp3")){
            android.media.MediaPlayer mp=new android.media.MediaPlayer();simoPlayer=mp;
            mp.setDataSource(a.getFileDescriptor(),a.getStartOffset(),a.getLength());
            mp.setOnCompletionListener(p->{if(simoPlayer==p)finishSpeech();});
            mp.setOnErrorListener((p,w,e)->{if(simoPlayer==p)finishSpeech();return true;});
            mp.setOnPreparedListener(p->{if(simoPlayer==p&&resumed){p.start();post("simoSpeaking",true);}});
            mp.prepareAsync();
        }catch(Exception e){stopSpeech();}
    }
    private static String md5Hex(String value) {
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("MD5");
            byte[] digest = md.digest(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder out = new StringBuilder();
            for (byte b : digest) out.append(String.format(java.util.Locale.ROOT, "%02x", b & 255));
            return out.toString();
        } catch (Exception e) {
            return "";
        }
    }

    private static Map<String, String> headerMap(String... pairs) {
        Map<String, String> headers = new HashMap<>();
        for (int i = 0; i + 1 < pairs.length; i += 2) headers.put(pairs[i], pairs[i + 1]);
        return headers;
    }

    private Map<String,String> keySignHeaders(String key) {
        throw new UnsupportedOperationException("公开版不接入车辆钥匙");
    }

    private JSONObject cloudEnvelope(String method, String path, JSONObject body, Map<String, String> headers) throws Exception {
        JiyueApi.Resp response = JiyueApi.request(method, path, body, prefs.getString("direct_token", ""), headers);
        JSONObject json = response.json;
        if (json == null) return obj("ok", false, "code", -1, "msg", "未收到车辆服务响应", "data", JSONObject.NULL);
        int code = json.optInt("code", -1);
        Object data = json.opt("data");
        return obj("ok", code == 0, "code", code,
                "msg", json.optString("msg", json.optString("message", "")),
                "data", data == null ? JSONObject.NULL : data);
    }

    private static String officialError(Exception error) {
        if (error instanceof Problem) return error.getMessage();
        return "网络请求失败，请稍后重试";
    }

    // Only this narrow bridge is available in the offline build.
    private final class DemoBridge {
        @JavascriptInterface public void ready(){
            main.post(()->{dashboardReady=true;startEntry();});
        }
        @JavascriptInterface public void publish(String state){
            if(state!=null&&state.length()<512)CarWidget.publish(MainActivity.this,state);
        }
        @JavascriptInterface public String snapshot(){
            return getSharedPreferences("widget",0).getString("value","{}");
        }
    }

    private final class Phone {
        @JavascriptInterface public void apiSettings(){main.post(()->{
            if(resumed&&!dead)startActivity(new Intent(MainActivity.this,ModelSettings.class));
        });}
        @JavascriptInterface public void simoAudio(String clip){main.post(()->speakClip(clip));}
        @JavascriptInterface public void simoAudioData(String data){if(data!=null&&data.length()<8000000)main.post(()->speakTts(data));}
        @JavascriptInterface public void simoSpeak(String text,String fallback){
            final String msg=text==null?"":text;
            final String fb=fallback!=null&&fallback.length()<8000000?fallback:"";
            if(msg.isEmpty()&&fb.isEmpty())return;
            main.post(()->{
                if(dead||!resumed||simoRecording)return;
                final long epoch=++voiceEpoch;
                aiExecutor.execute(()->{
                    String data="";
                    if(!msg.isEmpty()){
                        try{data=android.util.Base64.encodeToString(DoubaoVoice.synthesize(MainActivity.this,msg),android.util.Base64.NO_WRAP);}catch(Exception ignored){}
                    }
                    if(data.isEmpty())data=fb;
                    final String out=data;
                    main.post(()->{
                        if(dead||!resumed||simoRecording||epoch!=voiceEpoch)return;
                        if(!out.isEmpty()&&ackPlaying&&simoPlayer!=null)queuedSpeech=out;
                        else if(!out.isEmpty())speakTts(out);
                        else if(!msg.isEmpty())post("simoVoiceError","手机端语音合成失败");
                    });
                });
            });
        }
        @JavascriptInterface public void simoAsk(String text,String tasksJson,String ticket){
            final String msg=text==null?"":text.trim();
            if(msg.isEmpty()||msg.length()>500)return;
            final String requestedCar=vid;
            final long epoch=PhoneAI.generation();
            main.post(()->{
                if(dead||!resumed){Log.w("JiyueSIMO","simoAsk dropped dead="+dead+" resumed="+resumed);return;}
                aiExecutor.execute(()->{
                    JSONObject out=new JSONObject();
                    try{
                        JSONObject context=new JSONObject(tasksJson);
                        JSONObject answer=PhoneAI.ask(MainActivity.this,msg,context,epoch);
                        if(epoch!=PhoneAI.generation())return;
                        out.put("ok",true);out.put("answer",answer);
                        Log.i("JiyueSIMO","simoAsk ok");
                    }catch(Exception e){
                        Log.w("JiyueSIMO","simoAsk fail: "+e);
                        try{out.put("ok",false);out.put("error",e.getMessage()==null||e.getMessage().isEmpty()?"手机端 AI 请求失败":e.getMessage());}catch(Exception ignored){}
                    }
                    try{out.put("ticket",ticket);}catch(Exception ignored){}
                    main.post(()->{if(!dead&&requestedCar.equals(vid))post("simoAi",out);});
                });
            });
        }
        @JavascriptInterface public void simoHistory(){
            main.post(()->{
                if(dead||!resumed)return;
                JSONObject out=new JSONObject();
                try{out.put("ok",true);out.put("items",PhoneAI.history(MainActivity.this));out.put("configured",PhoneAI.configured(MainActivity.this));}
                catch(Exception e){try{out.put("ok",false);out.put("error","读取对话失败");}catch(Exception ignored){}}
                post("simoHistory",out);
            });
        }
        @JavascriptInterface public void simoClearHistory(){
            main.post(()->{
                PhoneAI.clearHistory(MainActivity.this);
                JSONObject out=new JSONObject();
                try{out.put("ok",true);out.put("items",new JSONArray());out.put("configured",PhoneAI.configured(MainActivity.this));}catch(Exception ignored){}
                post("simoHistory",out);
            });
        }
        @JavascriptInterface public void simoCommand(String action,double temp,int value,String label,String extra,String ticket){
            final String act=action==null?"":action;
            final double deg=temp;
            final int val=value;
            final String name=label==null?"":label;
            main.post(()->{
                if(dead||!resumed)return;
                if(!ownerReady(vid)||!act.matches("[a-zA-Z_]{1,40}")){post("simoCommandDone",obj("ticket",ticket,"ok",false,"action",act,"label",name,"message","指令格式有误"));return;}
                final String car=vid;
                aiExecutor.execute(()->{
                    boolean ok=false;String message="结果未知，请刷新核对";
                    try{
                        if(!hasDirect())throw new Problem("手机未登录极越账号，请重新登录后重试");
                        if(!car.equals(vid))throw new Problem("车辆已更换");
                        if("guardSet".equals(act)||"navigation".equals(act)){
                            JSONObject dest=new JSONObject(extra);
                            JSONObject owner=mobileOwner(obj("action",act,"vid",car,"name",dest.optString("name"),"address",dest.optString("address"),"lat",dest.optDouble("lat",0),"lng",dest.optDouble("lng",0),"enable",val==1));
                            ok=owner.optBoolean("accepted");message="请求已受理";accepted(car,act,val);
                        }else{
                        String id=JiyueProto.newExecId();
                        JSONObject ack=directSend(act,deg,val,id);
                        accepted(car,act,val);
                        String execId=ack.optString("execId",id);
                        ok=true;message="指令已发送";
                        post("simoAccepted",obj("ticket",ticket,"action",act));
                        for(int i=0;i<18;i++){
                            Thread.sleep(i==0?450:700);
                            JSONObject r=directResult(execId);
                            if(r.optBoolean("ok")&&r.optInt("execType",-1)==3){
                                int rc=r.optInt("execCode",Integer.MIN_VALUE);
                                if(rc==0)message="已执行成功";
                                else{ok=false;message="车端报错（"+rc+"）";}
                                break;
                            }
                        }
                        if("指令已发送".equals(message)){ok=false;message="尚未收到车端确认";}
                        if(ok&&"已执行成功".equals(message)&&!act.equals("panic_vehicle")&&!act.equals("charge_lid_gate"))post("vehicleFeedback",obj("action",act,"vid",car,"value",val));
                        }
                        if(!dead&&car.equals(vid))main.post(()->nextPoll=0);
                    }catch(Problem e){ok=false;message=e.getMessage();}
                    catch(Exception e){ok=false;message="指令未确认，请刷新核对";}
                    if(dead||!car.equals(vid))return;
                    if(!ok)post("actionFailed",car);
                    if("battery_pack_heat".equals(act)&&car.equals(vid))
                        post("heatResult",obj("vid",car,"ok",ok,"value",val,"message",message));
                    post("simoCommandDone",obj("ticket",ticket,"ok",ok,"action",act,"label",name,"message",message));
                });
            });
        }
        @JavascriptInterface public void simoMic(){main.post(()->toggleMic());}
        @JavascriptInterface public void simoInterrupt(){main.post(MainActivity.this::stopSpeech);}
        @JavascriptInterface public void simoMicCancel(){main.post(()->stopMic(false));}
        @JavascriptInterface public void simoMicStart(){main.post(()->micStart());}
        @JavascriptInterface public void simoMicStop(){main.post(()->micStop());}
        // Keep the original taskID in Java. An Android Long can exceed JS integer precision.
        private String bookRevision="",bookCar="",bookAccount="";
        private boolean booking;
        private JSONObject cabinRead(String car)throws Exception{
            JSONObject env=cloudEnvelope("GET","/offline/getCabinData?vid="+Uri.encode(car),null,null);
            JSONObject d=env.optJSONObject("data");
            if(!env.optBoolean("ok")||d==null)throw new Problem("无法读取官方预约，请检查登录状态");
            int status=d.optInt("useVehicleStatus");
            if(status!=10&&status!=20&&status!=21)throw new Problem("预约状态未知，请在官方应用核对");
            if(status==20&&d.optJSONObject("taskDetail")==null)throw new Problem("未取得原预约详情");
            return d;
        }
        private String revision(JSONObject d){
            return d.optInt("useVehicleStatus")+":"+d.optString("taskDetail","");
        }
        @JavascriptInterface public void cabin(String car,String ticket,String changes){
            main.post(()->{
                if(dead||!resumed||ticket==null||ticket.length()>40)return;
                if(!logged||!hasDirect()||!vid.equals(car)||car.isEmpty()||booking){
                    post("cabin",obj("vid",car,"ticket",ticket,"error",booking?"预约处理中，请稍后刷新":"请登录并选择车辆"));return;
                }
                booking=true;
                String account=prefs.getString("direct_uid","");
                aiExecutor.execute(()->{
                    JSONObject reply=obj("vid",car,"ticket",ticket);
                    boolean sent=false;
                    try{
                        JSONObject d=cabinRead(car);
                        if(changes!=null&&!changes.isEmpty()){
                            if(!bookCar.equals(car)||!account.equals(bookAccount)||!bookRevision.equals(revision(d)))
                                throw new Problem("原预约已变化，请刷新后重新核对");
                            JSONObject patch=new JSONObject(changes);
                            boolean existing=d.optInt("useVehicleStatus")==20;
                            int op=patch.getInt("op");
                            if(existing?(op!=2&&op!=3):op!=1)throw new Problem("请刷新后再操作");
                            JSONObject task=existing?d.getJSONObject("taskDetail"):obj("taskID",0);
                            if(existing&&task.isNull("taskID"))throw new Problem("缺少预约编号");
                            if(op!=3){
                                String hm=patch.getString("time"),days=patch.getString("days");
                                int t=patch.getInt("temp");
                                if(!hm.matches("([01][0-9]|2[0-3]):[0-5][0-9]")||!days.matches("[01]{7}")||
                                  !(t==0||t==1||t>=160&&t<=280&&t%5==0))throw new Problem("请核对预约时间与温度");
                                JSONObject cmd=existing?task.getJSONObject("cmdDetail"):new JSONObject();
                                if(!existing){
                                    for(String k:new String[]{"steeringWheelHeat","driverSeatHeat","passengerSeatHeat","driverSeatVent","passengerSeatVent","rearLeftSeatVent","rearLeftSeatHeat","rearRightSeatHeat","rearRightSeatVent"})cmd.put(k,obj("level",-1));
                                    cmd.put("batteryPackHeat",JSONObject.NULL);
                                }
                                JSONObject levels=patch.optJSONObject("levels");
                                if(levels!=null){
                                    for(String k:java.util.Arrays.asList("driverSeat","passengerSeat","rearLeftSeat","rearRightSeat","steeringWheel")){
                                        for(String mode:new String[]{"Heat","Vent"}){
                                            if(!levels.has(k+mode)||("steeringWheel".equals(k)&&"Vent".equals(mode)))continue;
                                            int level=levels.getInt(k+mode);
                                            if(level< -1||level==0||level>3)throw new Problem("请核对座舱档位");
                                            cmd.put(k+mode,obj("level",level));
                                        }
                                        if(!k.equals("steeringWheel")&&cmd.optJSONObject(k+"Heat")!=null&&cmd.optJSONObject(k+"Vent")!=null&&cmd.getJSONObject(k+"Heat").optInt("level")>0&&cmd.getJSONObject(k+"Vent").optInt("level")>0)throw new Problem("同一座椅不能同时加热和通风");
                                    }
                                }
                                cmd.put("acControl",obj("op",patch.optBoolean("ac",true)?1:-1,"temp",t));
                                task.put("cyclesType",days.equals("0000000")?1:4).put("appointWeekday",days)
                                    .put("formattedUseVehicleTime",hm).put("cmdDetail",cmd);
                            }
                            if(dead||!resumed||!logged||!vid.equals(car)||!account.equals(prefs.getString("direct_uid","")))throw new Problem("页面或车辆已切换，请重新核对");
                            bookRevision="";sent=true;
                            JSONObject env=cloudEnvelope("POST","/offline/opSubscribeTask",obj("vid",car,"op",op,
                              "execID",String.valueOf(System.currentTimeMillis()),"taskDetail",task),null);
                            JSONObject result=env.optJSONObject("data");
                            if(!env.optBoolean("ok")||result==null||result.optInt("opResult")!=10)
                                {
                                String msg=result==null?env.optString("msg",""):result.optString("errMsg","");
                                throw new Problem(msg.isEmpty()||msg.equals("null")?"官方未确认预约，请刷新核对":msg);
                            }
                            post("cabinProgress",obj("vid",car,"ticket",ticket));
                            // Result 10 only acknowledges submission. Never repeat the POST.
                            long until=SystemClock.elapsedRealtime()+20000;
                            boolean matched=false;
                            for(int delay:new int[]{600,1200,2400,4000,5000,6000}){
                                if(dead||!logged||!vid.equals(car)||SystemClock.elapsedRealtime()+delay>until)break;
                                Thread.sleep(delay);
                                if(dead||!logged||!vid.equals(car)||!account.equals(prefs.getString("direct_uid","")))break;
                                try{d=cabinRead(car);}catch(Exception unavailable){continue;}
                                matched=op==3?d.optInt("useVehicleStatus")!=20:matchesBooking(d,patch);
                                if(matched)break;
                            }
                            if(!matched)throw new Problem("预约请求已受理，车辆尚未确认，请稍后刷新，避免重复提交");
                            reply.put("notice",op==3?"预约已取消":"预约已保存");
                        }
                        bookRevision=revision(d);bookCar=car;bookAccount=account;
                        reply.put("data",d);
                    }catch(Exception e){
                        reply=obj("vid",car,"ticket",ticket,"error",e instanceof Problem?e.getMessage():sent?"已发送，请先刷新核对，避免重复提交":"读取预约失败，请重试");
                    }
                    final JSONObject out=reply;
                    main.post(()->{booking=false;if(!dead&&car.equals(vid)&&account.equals(prefs.getString("direct_uid","")))post("cabin",out);});
                });
            });
        }
        private boolean matchesBooking(JSONObject d,JSONObject patch)throws Exception{
            if(d.optInt("useVehicleStatus")!=20)return false;
            JSONObject t=d.getJSONObject("taskDetail"),cmd=t.optJSONObject("cmdDetail");
            JSONObject ac=cmd==null?null:cmd.optJSONObject("acControl");
            if(ac==null)return false;
            String time=t.optString("formattedUseVehicleTime").trim();
            if(time.matches("[0-9]:.*"))time="0"+time;
            if(time.endsWith(":00")&&time.length()==8)time=time.substring(0,5);
            String days=patch.getString("days"),actual=t.optString("appointWeekday","").trim();
            boolean sameDays="0000000".equals(days)
                ? t.optInt("cyclesType")==1 || (t.optInt("cyclesType")!=4&&(actual.isEmpty()||actual.equals(days)))
                : t.optInt("cyclesType")!=1 && actual.equals(days);
            JSONObject levels=patch.optJSONObject("levels");
            if(levels!=null)for(java.util.Iterator<String> i=levels.keys();i.hasNext();){
                String k=i.next();
                JSONObject row=cmd.optJSONObject(k);
                if(Math.max(0,row==null?0:row.optInt("level"))!=Math.max(0,levels.getInt(k)))return false;
            }
            return time.equals(patch.getString("time"))&&sameDays&&(patch.optBoolean("ac",true)
                ?ac.optInt("op")==1&&ac.optInt("temp",-1)==patch.getInt("temp"):ac.optInt("op")<=0);
        }
        @JavascriptInterface public void comfort(String action,int value){
            main.post(()->confirmComfort(action,value));
        }
        private void fetchScenes(String revision,boolean enabled,boolean recommended){
            if(!hasDirect()||!logged){post("scenesError","请先登录并选择车辆");return;}
            final String selected=vid;
            work.execute(()->{
                try{
                    MobileScenes client=scenes(selected);
                    JSONObject result=revision==null?client.list(recommended):client.toggle(revision,enabled);
                    if(selected.equals(vid)&&selected.equals(result.optString("vid")))post("scenesRead",result);
                }catch(Exception e){
                    post("scenesError",revision==null?"读取失败，请检查网络和极越登录状态":"修改结果未知，请先刷新核对");
                }
            });
        }
        @JavascriptInterface public void sceneCatalog(){main.post(()->{
            final String selected=vid;
            if(!logged||selected.isEmpty())return;
            work.execute(()->{
                try{
                    JSONObject result=scenes(selected).catalog();
                    if(selected.equals(vid)&&selected.equals(result.optString("vid")))post("sceneCatalog",result);
                }catch(Exception e){post("sceneCatalogError",obj("vid",selected));}
            });
        });}
        @JavascriptInterface public void createScene(String id,String json){main.post(()->{
            if(!logged||!vid.equals(id)||json==null||json.length()>16000)return;
            try{
                JSONObject spec=new JSONObject(json);
                String title=spec.getString("name");
                if(!title.matches("[一-龥A-Za-z0-9]{3,12}"))throw new JSONException("name");
                int inputs=spec.getJSONArray("input").length(),outputs=spec.getJSONArray("output").length();
                new AlertDialog.Builder(MainActivity.this, R.style.JyDialog).setTitle("保存到车机场景？")
                    .setMessage(name+" · "+title+"\n"+inputs+" 个条件，"+outputs+" 项操作\n自动联动默认关闭，SIMO 语音触发"+(spec.optBoolean("speech")?"开启":"关闭")+"。")
                    .setNegativeButton("取消",null).setPositiveButton("确认保存",(d,w)->{
                        if(!vid.equals(id)||!logged)return;
                        post("creatingScene",obj("vid",id));
                        work.execute(()->{
                            try{
                                JSONObject result=scenes(id).create(spec);
                                if(id.equals(vid)&&result.optBoolean("created"))post("sceneCreated",result);
                                else post("sceneCreateError",obj("vid",id));
                            }catch(Exception e){post("sceneCreateError",obj("vid",id));}
                        });
                    }).show();
            }catch(Exception e){info("请检查场景名称和操作");}
        });}
        @JavascriptInterface public void readScenes(){main.post(()->fetchScenes(null,false,false));}
        @JavascriptInterface public void recommendScenes(){main.post(()->fetchScenes(null,false,true));}
        @JavascriptInterface public void sceneAuto(String id,String rev,String title,boolean on){
            main.post(()->{
                if(!vid.equals(id)||rev==null||!rev.matches("[0-9a-f]{64}")||title==null)return;
                new AlertDialog.Builder(MainActivity.this, R.style.JyDialog).setTitle(on?"开启自动联动？":"关闭自动联动？")
                    .setMessage(name+" · "+title+"\n修改后将同步到官方场景。开启后条件满足时车辆可能自动执行动作。")
                    .setNegativeButton("取消",null).setPositiveButton("确认修改",(d,w)->{
                        if(vid.equals(id)){post("scenesPending",true);fetchScenes(rev,on,false);}
                    }).show();
            });
        }
        private boolean inspecting;
        private JSONArray recentIds=new JSONArray();
        private String recentVid="";
        private int recentSerial;
        @JavascriptInterface public void readTrips(String id,int serial){fetchTrip(id,serial,false,0,0);}
        @JavascriptInterface public void energyTrip(String id,int serial){
            main.post(()->{
                if(dead||!logged||vid.isEmpty()||!vid.equals(id)||!hasDirect())return;
                String token=prefs.getString("direct_token","");
                aiExecutor.execute(()->{
                    JSONObject out=obj("vid",id,"serial",serial);
                    try{
                        MobileTrips.Source src=MobileTrips.source(token);
                        JSONArray ids=new JSONArray();
                        JSONObject list=MobileTrips.read(id,src,ids);
                        if(!ids.isNull(0)){
                            JSONObject row=list.getJSONArray("recent").getJSONObject(0);
                            out.put("km",row.opt("driveMileage"));
                            JSONObject detail=MobileTrips.detail(id,src,ids.get(0));
                            out.put("energy",detail.opt("energyConsumption")).put("avg",detail.opt("averageEnergy"));
                        }else out.put("error",list.optString("error","暂无行程记录"));
                    }catch(Exception e){out=obj("vid",id,"serial",serial,"error","行程数据暂不可用");}
                    if(!dead&&logged&&id.equals(vid)&&token.equals(prefs.getString("direct_token","")))post("energyTrip",out);
                });
            });
        }
        @JavascriptInterface public void tripDetail(String id,int serial,int list,int index){fetchTrip(id,serial,true,list,index);}
        private void fetchTrip(String id,int serial,boolean detail,int list,int index){
            main.post(()->{
                if(dead||!logged||vid.isEmpty()||!vid.equals(id)||!hasDirect()){
                    post(detail?"tripDetail":"trips",obj("serial",serial,"error","请先在手机登录并选择车辆"));return;
                }
                String token=prefs.getString("direct_token","");
                JSONArray ids=new JSONArray();
                Object key=detail&&recentVid.equals(id)&&list==recentSerial&&!recentIds.isNull(index)?recentIds.opt(index):null;
                if(!detail){recentSerial=serial;recentVid="";}
                aiExecutor.execute(()->{
                    JSONObject result;
                    try{MobileTrips.Source src=MobileTrips.source(token);
                        result=detail?MobileTrips.detail(id,src,key):MobileTrips.read(id,src,ids);}
                    catch(Exception e){result=obj("error","无法读取极越旅程，请检查网络后重试");}
                    final JSONObject packet=obj("serial",serial,"result",result);
                    main.post(()->{
                        if(!dead&&logged&&vid.equals(id)&&token.equals(prefs.getString("direct_token",""))){
                            if(!detail&&recentSerial==serial){recentIds=ids;recentVid=id;}
                            post(detail?"tripDetail":"trips",packet);
                        }
                    });
                });
            });
        }
        @JavascriptInterface public void videoLandscape(boolean enable){main.post(()->videoWide(enable));}
        @JavascriptInterface public void stopInlineVideo(){main.post(MainActivity.this::stopVideo);}
        @JavascriptInterface public void watchCamera(String id,String side){main.post(()->{
            if(!logged||vid.isEmpty()||!vid.equals(id)||side==null||!profile.optBoolean("remoteWatch",false))return;
            boolean direct=hasDirect();
            if(!direct){
                post("inlineState",obj("state","ended","text","缺少可用视频授权，请在「我的」检查"));return;
            }
            String title;
            switch(side){
                case "front":title="车前侧";break;
                case "back":title="车后侧";break;
                case "left":title="车左侧";break;
                case "right":title="车右侧";break;
                case "inner":title="车内";break;
                default:return;
            }
            if(directVideo!=null)directVideo.switchSide(side,title);
            else startDirectVideo(side,title);
        });}
        @JavascriptInterface public void mapSearch(String keyword){main.post(()->{
            String q=keyword==null?"":keyword.trim();
            if(q.isEmpty()||q.length()>80){info("请填写地点名称");return;}
            try{
                Uri uri=Uri.parse("baidumap://map/place/search").buildUpon()
                    .appendQueryParameter("query",q)
                    .appendQueryParameter("src","com.jiyue.cloud").build();
                startActivity(new Intent(Intent.ACTION_VIEW,uri));return;
            }catch(Exception ignored){}
            try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://map.baidu.com/search/"+Uri.encode(q))));}
            catch(ActivityNotFoundException | SecurityException e){info("请安装百度地图或浏览器");}
        });}
        @JavascriptInterface public void openOfficialApp(){main.post(()->{
            Intent launch=getPackageManager().getLaunchIntentForPackage("com.jiduauto.app");
            if(launch!=null){
                try{startActivity(launch);return;}
                catch(ActivityNotFoundException | SecurityException ignored){}
            }
            info("未找到可打开的极越官方应用");
        });}
        @JavascriptInterface public void guardSummary(){
            final String car=vid;
            if(!logged||!hasDirect()||car.isEmpty())return;
            aiExecutor.execute(()->{
                try{JSONObject result=mobileOwner(obj("action","guardRead","vid",car));
                    if(logged&&car.equals(vid))post("guardSummary",result);
                }catch(Exception ignored){}
            });
        }
        @JavascriptInterface public void guardPage(){main.post(()->{
            if(!ownerReady(vid)){info("请刷新当前车辆车况");return;}
            ownerRequest(obj("action","guardRead","vid",vid));
        });}
        @JavascriptInterface public void guardChange(boolean enabled){main.post(()->{
            if(ownerReady(vid))ownerRequest(obj("action","guardSet","enable",enabled,"vid",vid,"confirm",true));
        });}
        @JavascriptInterface public void destination(String poi,String addressText,String latitude,String longitude){
            main.post(()->{
                if(poi==null||addressText==null||latitude==null||longitude==null||poi.trim().isEmpty()
                        ||poi.length()>80||addressText.length()>200)return;
                JSONObject req=obj("action","navigation","name",poi.trim(),"address",addressText.trim(),"vid",vid,"confirm",true);
                String detail=poi.trim()+"\n"+addressText.trim();
                if(!latitude.isEmpty()||!longitude.isEmpty()){
                    try{
                        double lat=Double.parseDouble(latitude),lng=Double.parseDouble(longitude);
                        if(!(Math.abs(lat)<=90&&Math.abs(lng)<=180)||(lat==0&&lng==0))throw new NumberFormatException();
                        req.put("lat",lat).put("lng",lng);
                        detail+="\n纬度 "+lat+"   经度 "+lng;
                    }catch(Exception bad){info("坐标无效，请核对经纬度");return;}
                }else if(addressText.trim().isEmpty()){info("请提供详细地址或坐标");return;}
                ownerConfirm(req,"发送导航至车机",detail+"\n请在车机确认实际落点。");
            });
        }

        @JavascriptInterface public void officialKeyList(){
            main.post(()->{
                if(dead)return;
                if(!logged||!hasDirect()||vid.isEmpty()){
                    post("officialKeyList",obj("ok",false,"code",-1,"msg","请先登录并刷新当前车辆","data",JSONObject.NULL));return;
                }
                final String car=vid;
                aiExecutor.execute(()->{
                    JSONObject out;
                    try{out=cloudEnvelope("POST","/offline/keyList",obj("vid",car),null);}
                    catch(Exception e){out=obj("ok",false,"code",-1,"msg",officialError(e),"data",JSONObject.NULL);}

                    final JSONObject result=out;
                    main.post(()->{if(!dead&&car.equals(vid)){
                        JSONObject d=result.optJSONObject("data");
                        if(result.optBoolean("ok")&&d!=null){lastKeyData=d;lastKeyVid=car;}
                        post("officialKeyList",result);}});
                });
            });
        }

        @JavascriptInterface public void officialKeyAction(String op,String keyId,int keyCategory){
            final String action=op==null?"":op.trim().toLowerCase(java.util.Locale.ROOT);
            final String key=keyId==null?"":keyId.trim();
            main.post(()->{
                if(dead)return;
                if(!logged||!hasDirect()||vid.isEmpty()){
                    post("officialKeyActionResult",obj("ok",false,"msg","请先登录并刷新当前车辆","op",action));return;
                }
                if(!java.util.Arrays.asList("activate","enable","disable","delete","revoke","nfcStart").contains(action)){
                    post("officialKeyActionResult",obj("ok",false,"msg","未知钥匙操作","op",action));return;
                }
                if(!action.equals("nfcStart")&&key.isEmpty()){
                    post("officialKeyActionResult",obj("ok",false,"msg","缺少钥匙标识","op",action));return;
                }
                final String car=vid;
                aiExecutor.execute(()->{
                    JSONObject out;
                    try{
                        if(action.equals("revoke")){
                            out=cloudEnvelope("POST","/offline/revoke",
                                    obj("vid",car,"receiveUserId",key),null);
                        }else if(action.equals("nfcStart")){
                            String exec=md5Hex("dk"+car+System.currentTimeMillis());
                            out=cloudEnvelope("POST","/offline/start",
                                    obj("execId",exec,"vid",car),keySignHeaders(car));
                        }else if(action.equals("delete")){
                            String exec=md5Hex("dk"+key+System.currentTimeMillis());
                            out=cloudEnvelope("POST","/offline/delete",
                                    obj("keyId",key,"keyCategory",keyCategory,"vid",car,"execId",exec),
                                    keySignHeaders(key));
                        }else{
                            int value=action.equals("activate")?2:action.equals("disable")?5:6;
                            String exec=md5Hex("dk"+key+System.currentTimeMillis());
                            out=cloudEnvelope("POST","/offline/statusManage",
                                    obj("keyId",key,"keyCategory",keyCategory,"vid",car,"execId",exec,"action",value),
                                    keySignHeaders(key));
                        }
                        out.put("op",action);out.put("keyId",key);out.put("keyCategory",keyCategory);
                    }catch(Exception e){
                        out=obj("ok",false,"code",-1,"msg",officialError(e),"data",JSONObject.NULL,
                                "op",action,"keyId",key,"keyCategory",keyCategory);
                    }
                    final JSONObject result=out;
                    main.post(()->{if(!dead&&car.equals(vid))post("officialKeyActionResult",result);});
                });
            });
        }

        @JavascriptInterface public void fobCharge(final String keyId,final String sn,final String uuid){
            main.post(()->{
                if(dead||fob==null)return;
                try{if(bleKey!=null)bleKey.holdScan(42000);}catch(Throwable ignored){}
                Runnable go=()->{if(!dead&&fob!=null)fob.startCharge(keyId,sn,uuid);};
                if(ensureFobPermission(go))go.run();
            });
        }

        @JavascriptInterface public void fobStudyStart(){
            main.post(()->{
                if(dead||fob==null)return;
                try{if(bleKey!=null)bleKey.holdScan(90000);}catch(Throwable ignored){}
                final String car=vid;
                final JSONObject d=lastKeyData;
                Runnable go=()->{
                    if(dead||fob==null)return;
                    if(d==null||!car.equals(lastKeyVid)){
                        post("fobStudyEvent",obj("state","failed","msg","请先刷新钥匙列表后再添加 UWB 钥匙"));return;
                    }
                    try{
                        JSONArray ids=new JSONArray();
                        JSONArray fobs=d.optJSONArray("keyfob");if(fobs==null)fobs=d.optJSONArray("keyFob");
                        if(fobs!=null)for(int i=0;i<fobs.length();i++){
                            JSONObject k=fobs.optJSONObject(i);if(k==null)continue;
                            String id=k.optString("keyId","").trim();if(!id.isEmpty())ids.put(id);
                        }
                        String kuuid=d.optString("uuId","");if(kuuid.isEmpty())kuuid=d.optString("defaultUuId","");
                        JSONObject p=obj("vid",car,"uuid",kuuid,"defaultUuid",d.optString("defaultUuId",""),
                                "readerId",d.optString("readerId",""),"keyFobIds",ids);
                        fob.startStudy(p);
                    }catch(Exception e){post("fobStudyEvent",obj("state","failed","msg","钥匙数据解析失败，请刷新后重试"));}
                };
                if(ensureFobPermission(go))go.run();
            });
        }

        @JavascriptInterface public void fobStudyCancel(){main.post(()->{if(fob!=null)fob.cancelStudy();});}
        @JavascriptInterface public void fobChargeCancel(){main.post(()->{if(fob!=null)fob.cancelCharge();});}

        @JavascriptInterface public void officialGeocode(final double lat,final double lng){
            if(!(Math.abs(lat)<=90&&Math.abs(lng)<=180)||(lat==0&&lng==0))return;
            aiExecutor.execute(()->{
                JSONObject out=null;
                try{
                    String cuid=prefs.getString("official.cuid","");
                    if(cuid.isEmpty()){cuid=UUID.randomUUID().toString().replace("-","").substring(0,16);prefs.edit().putString("official.cuid",cuid).apply();}
                    String zid=prefs.getString("official.zid","");
                    if(zid.isEmpty()){zid=UUID.randomUUID().toString().replace("-","").substring(0,16);prefs.edit().putString("official.zid",zid).apply();}
                    JSONObject rb=obj("cuid",cuid,"loc",obj("lat",lat,"lng",lng));
                    JSONObject env=cloudEnvelope("POST","/offline/rgeo",rb,headerMap("cuid",cuid,"zid",zid,"source","10201"));
                    if(env.optBoolean("ok")){
                        JSONObject g=env.optJSONObject("data");
                        if(g!=null){
                            String addr=g.optString("address","");
                            JSONArray pois=g.optJSONArray("pois");
                            JSONObject p0=pois==null?null:pois.optJSONObject(0);
                            String title=p0==null?"":p0.optString("name","");
                            String detail="";
                            if(p0!=null){
                                String pa=p0.optString("address","");
                                double dist=p0.optDouble("distance",-1);
                                if(dist>0)detail=Math.round(dist)+"m | ";
                                detail+=(pa.isEmpty()?addr:pa);
                            }else detail=addr;
                            if(title.isEmpty())title=addr;
                            if(!title.isEmpty())out=obj("ok",true,"lat",lat,"lng",lng,"title",title,"detail",detail,"address",addr,"poiUid",p0==null?"":p0.optString("poiUid",""));
                        }
                    }
                }catch(Exception e){out=null;}
                if(out==null){
                    try{
                        JSONObject g=Geocode.reverse(lat,lng);
                        out=obj("ok",true,"lat",lat,"lng",lng,"title",g.optString("title",""),"detail",g.optString("detail",""));
                    }catch(Exception e){out=null;}
                }
                if(out==null)out=obj("ok",false,"lat",lat,"lng",lng,"msg","地址暂不可用");
                final JSONObject result=out;
                main.post(()->{if(!dead)post("officialGeocode",result);});
            });
        }

        @JavascriptInterface public void officialMapSearch(String keyword,double lat,double lng){
            final String q=keyword==null?"":keyword.trim();
            main.post(()->{
                if(dead)return;
                if(q.isEmpty()||q.length()>80){
                    post("officialMapResult",obj("ok",false,"msg","请输入 1-80 字的目的地","data",JSONObject.NULL));return;
                }
                if(!(Math.abs(lat)<=90&&Math.abs(lng)<=180)){
                    post("officialMapResult",obj("ok",false,"msg","车辆位置坐标无效","data",JSONObject.NULL));return;
                }
                String cuid=prefs.getString("official.cuid","");
                if(cuid.isEmpty()){
                    cuid=UUID.randomUUID().toString().replace("-","").substring(0,16);
                    prefs.edit().putString("official.cuid",cuid).apply();
                }
                String zid=prefs.getString("official.zid","");
                if(zid.isEmpty()){
                    zid=UUID.randomUUID().toString().replace("-","").substring(0,16);
                    prefs.edit().putString("official.zid",zid).apply();
                }
                final String c=cuid,z=zid;
                aiExecutor.execute(()->{
                    JSONObject out;
                    try{
                        JSONObject body=obj("cuid",c,"keyword",q,"pageNum",1,"pageSize",20);
                        if(lat!=0||lng!=0){
                            body.put("loc",obj("lat",lat,"lng",lng));
                            body.put("ext",obj("basemapExtent",obj(
                                    "leftBottomLoc",obj("lat",lat-0.25,"lng",lng-0.25),
                                    "rightTopLoc",obj("lat",lat+0.25,"lng",lng+0.25)),
                                    "mapScale",15,"brandId",""));
                        }
                        out=cloudEnvelope("POST","/offline/keyword",body,
                                headerMap("cuid",c,"zid",z,"source","10201"));
                        out.put("keyword",q);
                    }catch(Exception e){out=obj("ok",false,"msg",officialError(e),"data",JSONObject.NULL);}
                    final JSONObject result=out;
                    main.post(()->{if(!dead)post("officialMapResult",result);});
                });
            });
        }

        @JavascriptInterface public void officialSendToCar(String poiUid,String name,String address,double lat,double lng){
            final String uid=poiUid==null?"":poiUid.trim();
            final String nm=name==null?"":name.trim();
            final String addr=address==null?"":address.trim();
            main.post(()->{
                if(dead)return;
                if(!logged||!hasDirect()||vid.isEmpty()){
                    post("officialSendToCarResult",obj("ok",false,"msg","请先登录并刷新当前车辆"));return;
                }
                if(nm.isEmpty()||nm.length()>80||addr.length()>200){
                    post("officialSendToCarResult",obj("ok",false,"msg","请核对目的地名称和地址"));return;
                }
                boolean hasCoords=lat!=0||lng!=0;
                if(hasCoords&&!(Math.abs(lat)<=90&&Math.abs(lng)<=180)){
                    post("officialSendToCarResult",obj("ok",false,"msg","目的地坐标无效"));return;
                }
                if(!hasCoords&&addr.isEmpty()){
                    post("officialSendToCarResult",obj("ok",false,"msg","缺少目的地地址或坐标"));return;
                }
                final String car=vid;
                aiExecutor.execute(()->{
                    JSONObject out;
                    try{
                        JSONObject payload=obj("poiUid",uid,"poiName",nm,"address",addr);
                        if(hasCoords)payload.put("location",obj("lng",lng,"lat",lat));
                        out=cloudEnvelope("POST","/offline/send",
                                obj("type","poi","source","jidu","payload",payload.toString(),"vid",car),null);
                        out.put("name",nm);
                    }catch(Exception e){out=obj("ok",false,"msg",officialError(e));}
                    final JSONObject result=out;
                    main.post(()->{if(!dead&&car.equals(vid))post("officialSendToCarResult",result);});
                });
            });
        }

        @JavascriptInterface public void spacePhoto(String op){main.post(()->spaceAction(op));}
        @JavascriptInterface public void spaceThumbnail(String car){
            if(!logged||vid.isEmpty()||!vid.equals(car))return;
            String owner=spaceKey();
            File file=spaceFile(owner);
            aiExecutor.execute(()->{
                try{
                    android.graphics.BitmapFactory.Options o=new android.graphics.BitmapFactory.Options();
                    o.inJustDecodeBounds=true;
                    android.graphics.BitmapFactory.decodeFile(file.getPath(),o);
                    o.inJustDecodeBounds=false;o.inSampleSize=1;
                    while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>960)o.inSampleSize*=2;
                    android.graphics.Bitmap image=android.graphics.BitmapFactory.decodeFile(file.getPath(),o);
                    if(image==null)return;
                    int ex=new android.media.ExifInterface(file.getPath()).getAttributeInt("Orientation",1);
                    android.graphics.Matrix m=new android.graphics.Matrix();
                    m.postRotate(ex==6?90:ex==8?-90:ex==3?180:0);
                    android.graphics.Bitmap thumb=android.graphics.Bitmap.createBitmap(image,0,0,image.getWidth(),image.getHeight(),m,true);
                    java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();
                    thumb.compress(android.graphics.Bitmap.CompressFormat.JPEG,83,bytes);
                    if(thumb!=image)thumb.recycle();
                    image.recycle();
                    String jpeg=android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP);
                    main.post(()->{if(!dead&&logged&&owner.equals(spaceKey()))post("spaceThumbnail",obj("vid",car,"jpg",jpeg));});
                }catch(IOException|RuntimeException ignored){}
            });
        }
        @JavascriptInterface public boolean hasSpacePhoto(){return logged&&!vid.isEmpty()&&spaceFile(spaceKey()).isFile();}
        @JavascriptInterface public void officialParkingPhoto(){
            main.post(()->{
                if(dead)return;
                if(!logged||!hasDirect()||vid.isEmpty()){
                    post("officialParkingPhoto",obj("ok",false,"msg","请先登录并刷新当前车辆","data",JSONObject.NULL));return;
                }
                final String car=vid;
                aiExecutor.execute(()->{
                    JSONObject out;
                    try{out=cloudEnvelope("GET","/offline/getParkingPhoto?vid="+Uri.encode(car),null,null);}
                    catch(Exception e){out=obj("ok",false,"msg",officialError(e),"data",JSONObject.NULL);}
                    final JSONObject result=out;
                    main.post(()->{
                        if(dead||!logged||!car.equals(vid))return;
                        JSONObject photos=result.optJSONObject("data");
                        long stamp=photos==null?0:photos.optLong("photoTimestamp",0);
                        if(stamp>0&&result.optBoolean("ok")){
                            if(stamp<100000000000L)stamp*=1000;
                            File local=spaceFile(spaceKey());
                            // A late reply from an older stop must not remove a newer personal photo.
                            if(local.isFile()&&stamp>local.lastModified()&&stamp<=System.currentTimeMillis()+60000L){
                                if(local.delete())post("spaceCleared",car);
                            }
                        }
                        post("officialParkingPhoto",result);
                    });
                });
            });
        }

        @JavascriptInterface public void officialEditParkingSpace(String eventID,String number){
            final String ev=eventID==null?"":eventID.trim();
            final String num=number==null?"":number.trim();
            main.post(()->{
                if(dead)return;
                if(!logged||!hasDirect()||vid.isEmpty()){
                    post("officialParkingEditResult",obj("ok",false,"msg","请先登录并刷新当前车辆"));return;
                }
                if(ev.isEmpty()||num.isEmpty()||num.length()>20){
                    post("officialParkingEditResult",obj("ok",false,"msg","请核对车位号"));return;
                }
                final String car=vid;
                aiExecutor.execute(()->{
                    JSONObject out;
                    try{out=cloudEnvelope("POST","/offline/editParkingSpaceNumber",
                            obj("vid",car,"eventID",ev,"parkingSpaceNumber",num),null);}
                    catch(Exception e){out=obj("ok",false,"msg",officialError(e));}
                    final JSONObject result=out;
                    main.post(()->{if(!dead&&car.equals(vid))post("officialParkingEditResult",result);});
                });
            });
        }

        @JavascriptInterface public void officialPrivacyRead(){
            main.post(()->{
                if(dead)return;
                if(!logged||!hasDirect()||vid.isEmpty()){
                    post("officialPrivacy",obj("ok",false,"msg","请先登录并刷新当前车辆","data",JSONObject.NULL));return;
                }
                final String car=vid;
                aiExecutor.execute(()->{
                    JSONObject out;
                    try{out=cloudEnvelope("POST","/offline/query",
                            obj("vid",car),null);}
                    catch(Exception e){out=obj("ok",false,"msg",officialError(e),"data",JSONObject.NULL);}
                    final JSONObject result=out;
                    main.post(()->{if(!dead&&car.equals(vid))post("officialPrivacy",result);});
                });
            });
        }

        @JavascriptInterface public void officialPrivacyUpdate(String key,String value){
            final String k=key==null?"":key.trim();
            final String val=value==null?"":value;
            main.post(()->{
                if(dead)return;
                if(!logged||!hasDirect()||vid.isEmpty()){
                    post("officialPrivacyUpdateResult",obj("ok",false,"msg","请先登录并刷新当前车辆"));return;
                }
                if(!java.util.Arrays.asList("viewVehicleLocSw","journeyReportSw","weatherInfoSw","rescueAndPostSaleLoc").contains(k)){
                    post("officialPrivacyUpdateResult",obj("ok",false,"msg","未知隐私权限项"));return;
                }
                final String car=vid;
                aiExecutor.execute(()->{
                    JSONObject out;
                    try{out=cloudEnvelope("POST","/offline/update",
                            obj("vid",car,"key",k,"value",val),null);}
                    catch(Exception e){out=obj("ok",false,"msg",officialError(e));}
                    final JSONObject result=out;
                    main.post(()->{if(!dead&&car.equals(vid))post("officialPrivacyUpdateResult",result);});
                });
            });
        }

        @JavascriptInterface public void findCar(int value){
            main.post(()->{
                if(dead||!resumed||(value!=-1&&value!=1&&value!=2))return;
                if(!ownerReady(vid)){info("请先刷新当前车辆的车况");return;}
                String title=value==-1?"停止寻车":value==1?"鸣笛并闪灯寻车":"闪灯寻车";
                run(()->command("panic_vehicle",0,title,value));
            });
        }

        // 车辆 GNSS / 官方接口给的坐标都是 GCJ-02（官方 SDKInitializer.setCoordType(CoordType.GCJ02)）；
        // 百度地图 URI 这里用 coord_type=bd09ll，先转 BD-09，否则终点会偏约 900 米。
        private double[] gcj02ToBd09(double glat,double glng){
            double xpi=Math.PI*3000.0/180.0;
            double z=Math.sqrt(glng*glng+glat*glat)+0.00002*Math.sin(glat*xpi);
            double t=Math.atan2(glat,glng)+0.000003*Math.cos(glng*xpi);
            return new double[]{z*Math.sin(t)+0.006,z*Math.cos(t)+0.0065};
        }

        @JavascriptInterface public void openRoute(double lat,double lng,String name){
            main.post(()->{
                if(dead||!(Math.abs(lat)<=90&&Math.abs(lng)<=180)||(lat==0&&lng==0)){info("位置坐标无效");return;}
                String label=name==null||name.trim().isEmpty()?"车辆位置":name.trim();
                double[] bd=gcj02ToBd09(lat,lng);
                String ll=String.format(java.util.Locale.US,"%.6f,%.6f",bd[0],bd[1]);
                // 导航只交给百度地图：百度地图 App → 百度地图网页版 → 提示。
                try{
                    Uri uri=Uri.parse("baidumap://map/direction").buildUpon()
                            .appendQueryParameter("origin","我的位置")
                            .appendQueryParameter("destination","name:"+label+"|latlng:"+ll)
                            .appendQueryParameter("coord_type","bd09ll")
                            .appendQueryParameter("mode","driving")
                            .appendQueryParameter("src","com.jiyue.cloud").build();
                    startActivity(new Intent(Intent.ACTION_VIEW,uri));return;
                }catch(Exception ignored){}
                try{
                    Uri uri=Uri.parse("https://api.map.baidu.com/direction").buildUpon()
                            .appendQueryParameter("origin","我的位置")
                            .appendQueryParameter("destination","name:"+label+"|latlng:"+ll)
                            .appendQueryParameter("coord_type","bd09ll")
                            .appendQueryParameter("mode","driving")
                            .appendQueryParameter("region","全国")
                            .appendQueryParameter("output","html")
                            .appendQueryParameter("src","com.jiyue.cloud").build();
                    startActivity(new Intent(Intent.ACTION_VIEW,uri));return;
                }catch(Exception ignored){}
                info("请安装百度地图或使用浏览器导航");
            });
        }

        @JavascriptInterface public void widgetModel(String car,String image){
            if(logged&&!vid.isEmpty()&&vid.equals(car))CarWidget.model(MainActivity.this,image);
        }
        @JavascriptInterface public void widgetSummary(String car,String value){
            if(logged&&!vid.isEmpty()&&vid.equals(car)&&value.length()<512)CarWidget.publish(MainActivity.this,value);
        }
        @JavascriptInterface public void ready(){main.post(()->{dashboardReady=true;state();
            if(refreshEntry){startEntry();return;}dispatchShortcut();
            if(hasAccount())run(MainActivity.this::sync);});}
        @JavascriptInterface public void poll(){main.post(MainActivity.this::livePoll);}

        @JavascriptInterface public void weatherCell(String id,double lat,double lon){main.post(()->{
            long now=SystemClock.elapsedRealtime();
            if(dead||!resumed||!logged||id.isEmpty()||!id.equals(weatherVid)||!id.equals(vid)||now<nextWeather
                ||!(Math.abs(lat)<=90&&Math.abs(lon)<=180)||lat==0||lon==0)return;
            nextWeather=now+120000;
            aiExecutor.execute(()->{
                String url=String.format(java.util.Locale.ROOT,
                    "https://api.open-meteo.com/v1/forecast?latitude=%.1f&longitude=%.1f&current=weather_code,is_day,rain,snowfall,showers&timeformat=unixtime",lat,lon);
                try{
                    java.net.HttpURLConnection c=(java.net.HttpURLConnection)new java.net.URL(url).openConnection();
                    c.setConnectTimeout(4000);c.setReadTimeout(5000);c.setInstanceFollowRedirects(false);
                    try(java.io.InputStream in=c.getInputStream()){
                        java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
                        byte[] buf=new byte[2048];int n;
                        while((n=in.read(buf))!=-1){if(out.size()+n>65536)return;out.write(buf,0,n);}
                        JSONObject r=new JSONObject(out.toString("UTF-8")).getJSONObject("current");
                        long time=r.getLong("time");if(Math.abs(System.currentTimeMillis()/1000-time)>3600)return;
                        int code=r.getInt("weather_code");
                        boolean mixed=r.optDouble("snowfall",0)>0&&(r.optDouble("rain",0)>0||r.optDouble("showers",0)>0);
                        String kind=mixed?"mix":String.valueOf(code).matches("71|73|75|77|85|86")?"snow":
                            String.valueOf(code).matches("51|53|55|56|57|61|63|65|66|67|80|81|82|95|96|99")?"rain":
                            code==45||code==48?"fog":code==3?"grey":code==2?"cloud":code<=1?"sun":"none";
                        int level=String.valueOf(code).matches("55|57|65|67|75|82|86|95|96|99")?3:
                            String.valueOf(code).matches("53|63|73|81")?2:1;
                        main.post(()->{if(!dead&&id.equals(weatherVid)&&id.equals(vid)){
                            nextWeather=SystemClock.elapsedRealtime()+900000;
                            post("localWeather",obj("kind",kind,"level",level,"time",time));
                        }});
                    }finally{c.disconnect();}
                }catch(Exception ignored){}
            });
        });}
        @JavascriptInterface public void weather(boolean enabled){main.post(()->{
            if(!logged||vid.isEmpty()||busy)return;
            prefs.edit().putBoolean("weather."+vid,enabled).apply();
            weatherVid=enabled?vid:"";nextWeather=0;
            post("weatherOpt",enabled);
            run(()->controlSnapshot(vid));
        });}
        @JavascriptInterface public void navigation(String value){main.post(()->{
            if(value==null||value.trim().isEmpty()||value.length()>2048)return;
            if(!PlaceActivity.send(MainActivity.this,value))info("需要安装支持发送位置到车的极越官方 App");
        });}
        @JavascriptInterface public void refresh(){main.post(()->{
            if(logged&&!vid.isEmpty()&&lastRead>0)run(()->controlSnapshot(vid));
            else run(MainActivity.this::sync);
        });}
        @JavascriptInterface public void choose(String id){
            main.post(()->run(()->{prefs.edit().putString("vid",id).apply();sync();}));
        }
        @JavascriptInterface public void login(){
            main.post(()->info("离线演示不支持账号登录"));
        }
        @JavascriptInterface public void bleKeyAction(String op){
            final String action=op==null?"":op.trim().toLowerCase(java.util.Locale.ROOT);
            if(!java.util.Arrays.asList("refresh","activate","connect","disconnect","forget","enable","disable").contains(action))return;
            main.post(()->{if(!dead)bleKeyRequest(action);});
        }
        @JavascriptInterface public void control(String action,int temp){main.post(()->confirm(action,temp));}
    }
}
