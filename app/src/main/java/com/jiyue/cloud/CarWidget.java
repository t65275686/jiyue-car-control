package com.jiyue.cloud;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;

public final class CarWidget extends AppWidgetProvider {
    static final String PREFIX="com.jiyue.cloud.demo.QUICK_";
    private static final String[] ACTIONS={"HOME","SIMO","UNLOCK","READY","TRUNK","PORT","SETTINGS","ENERGY","REFRESH"};
    private static synchronized String grant(Context c,String action){
        SharedPreferences prefs=cache(c);
        String key="grant."+action,token=prefs.getString(key,null);
        if(token==null){
            token=java.util.UUID.randomUUID().toString();
            prefs.edit().putString(key,token).apply();
        }
        return token;
    }
    private static Intent entry(Context c,String action){
        return new Intent(c,MainActivity.class).setAction(PREFIX+action)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra("desktopGrant",grant(c,action));
    }
    static String consume(Context c,Intent i){
        String a=i.getAction();
        if(a==null||!a.startsWith(PREFIX))return "";
        i.setAction(null);
        if((i.getFlags()&Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)!=0)return "";
        String action=a.substring(PREFIX.length());
        if("SIMO".equals(action))return action;
        if(!java.util.Arrays.asList(ACTIONS).contains(action))return "";
        String supplied=i.getStringExtra("desktopGrant");
        i.removeExtra("desktopGrant");
        String target=i.getStringExtra("desktopTarget");
        if("0".equals(target)||"1".equals(target))
            return grant(c,action+target).equals(supplied)?action+target:"";
        return grant(c,action).equals(supplied)?action:"";
    }
    // Publish vehicle actions at runtime. Plain exported activity actions cannot authorize commands.
    static synchronized void install(Context c){
        android.content.pm.ShortcutManager m=c.getSystemService(android.content.pm.ShortcutManager.class);
        if(m==null)return;
        try{
            int count=Math.min(4,m.getMaxShortcutCountPerActivity()-1);
            if(count<=0)return;
            String json=cache(c).getString("value","");
            org.json.JSONObject state;
            try{state=new org.json.JSONObject(json);}catch(Exception ignored){state=new org.json.JSONObject();}
            String[] fields={"lk","rd","tr","pt"};
            int flags=0;
            for(int n=0;n<count;n++)if(state.optInt(fields[n])==1)flags|=1<<n;
            int rev=200+flags+(json.isEmpty()?16:0);
            if(cache(c).getInt("shortcutRev",0)==rev&&m.getDynamicShortcuts().size()==count)return;
            if(m.isRateLimitingActive())return;
            String[] off={"解锁","一键备车","打开后备箱","打开充电口"};
            String[] on={"锁车","关闭备车","关闭后备箱","关闭充电口"};
            int[] activated={R.drawable.widget_unlock_on,R.drawable.widget_ready_on,R.drawable.widget_trunk_on,R.drawable.widget_port_on};
            int[] icons={R.drawable.shortcut_unlock,R.drawable.shortcut_ready,R.drawable.shortcut_trunk,R.drawable.shortcut_port};
            java.util.List<android.content.pm.ShortcutInfo> list=new java.util.ArrayList<>();
            for(int n=0;n<count;n++){
                String action=ACTIONS[n+2];
                boolean active=(flags&(1<<n))!=0;
                Intent tap=entry(c,action);
                if(state.has(fields[n])){
                    String target=active?"0":"1";
                    tap.putExtra("desktopTarget",target).putExtra("desktopGrant",grant(c,action+target));
                }
                list.add(new android.content.pm.ShortcutInfo.Builder(c,"desktop_"+action)
                    .setActivity(new ComponentName(c,MainActivity.class)).setRank(n)
                    .setShortLabel(active?on[n]:off[n]).setIcon(android.graphics.drawable.Icon.createWithResource(c,active?activated[n]:icons[n]))
                    .setIntent(tap).build());
            }
            if(m.setDynamicShortcuts(list))cache(c).edit().putInt("shortcutRev",rev).apply();
        }catch(RuntimeException unsupported){android.util.Log.w("CarWidget","无法发布桌面快捷方式");}
    }
    private static SharedPreferences cache(Context c){return c.getSharedPreferences("widget",0);}
    static synchronized void publish(Context c,String value){
        if(value.isEmpty())cache(c).edit().remove("until").remove("status").remove("image").apply();
        if(!value.isEmpty()&&value.equals(cache(c).getString("value",""))){install(c);return;}
        cache(c).edit().putString("value",value).apply();
        install(c);
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        new CarWidget().onUpdate(c,m,m.getAppWidgetIds(new ComponentName(c,CarWidget.class)));
    }
    private static final java.util.concurrent.atomic.AtomicBoolean working=new java.util.concurrent.atomic.AtomicBoolean();
    private static final android.os.Handler ui=new android.os.Handler(android.os.Looper.getMainLooper());
    private static void redraw(Context c){
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        new CarWidget().onUpdate(c,m,m.getAppWidgetIds(new ComponentName(c,CarWidget.class)));
    }
    static void status(Context c,String text){
        ui.postDelayed(()->{if(cache(c).getLong("until",0)<=System.currentTimeMillis())redraw(c);},12100);
        cache(c).edit().putString("status",text).putLong("until",System.currentTimeMillis()+12000).apply();
        redraw(c);
    }
    static void model(Context c,String image){
        if(image.length()>260000)return;
        cache(c).edit().putString("image",image).apply();redraw(c);
    }
    private static void blink(Context c,String action,java.util.concurrent.atomic.AtomicBoolean finished,int tick){
        int id;
        switch(action){
            case "UNLOCK":id=R.id.widget_unlock;break;
            case "READY":id=R.id.widget_ready;break;
            case "PORT":id=R.id.widget_port;break;
            case "TRUNK":id=R.id.widget_trunk;break;
            case "SIMO":id=R.id.widget_simo;break;
            default:return;
        }
        if(finished.get())return;
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.car_widget);
        v.setViewVisibility(id,tick%2==0?android.view.View.INVISIBLE:android.view.View.VISIBLE);
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        m.partiallyUpdateAppWidget(m.getAppWidgetIds(new ComponentName(c,CarWidget.class)),v);
        ui.postDelayed(()->blink(c,action,finished,tick+1),360);
    }
    @Override public void onReceive(Context context,Intent i){
        if(i.getAction()==null||!i.getAction().startsWith(PREFIX)){super.onReceive(context,i);return;}
        Context c=context.getApplicationContext();
        String action=consume(c,i);
        if(action.isEmpty()||working.get())return;
        if("SETTINGS".equals(action)){
            int mode=cache(c).getInt("mode",0)==3?0:3;
            cache(c).edit().putInt("mode",mode).apply();
            redraw(c);return;
        }
        if("HOME".equals(action)&&cache(c).getLong("until",0)>System.currentTimeMillis()){
            cache(c).edit().remove("until").apply();redraw(c);return;
        }
        android.app.KeyguardManager lock=c.getSystemService(android.app.KeyguardManager.class);
        if(lock==null||lock.isDeviceLocked()){status(c,"请先解锁手机");return;}
        if(!working.compareAndSet(false,true))return;
        java.util.concurrent.atomic.AtomicBoolean finished=new java.util.concurrent.atomic.AtomicBoolean();
        blink(c,action,finished,0);
        ui.postDelayed(()->{
            try{
                org.json.JSONObject model=new org.json.JSONObject(cache(c).getString("value","{}"));
                String field="UNLOCK".equals(action)?"lk":"READY".equals(action)?"rd":"TRUNK".equals(action)?"tr":"PORT".equals(action)?"pt":"";
                if(!field.isEmpty())model.put(field,1-model.optInt(field,0));
                publish(c,model.toString());
                status(c,"演示模式 · 已刷新模拟状态");
            }catch(Exception ignored){status(c,"请先打开演示应用");}
            finally{finished.set(true);working.set(false);}
        },700);
    }
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){
        if(ids.length==0)return;
        RemoteViews views=new RemoteViews(c.getPackageName(),R.layout.car_widget);
        String value=cache(c).getString("value","");
        org.json.JSONObject state;
        try{state=new org.json.JSONObject(value);}catch(Exception e){state=new org.json.JSONObject();}
        int km=state.optInt("km",-1);
        int mode=cache(c).getInt("mode",0);
        boolean percent=mode==3;
        views.setTextViewText(R.id.widget_settings,percent?"电量 ⇄":"续航 ⇄");
        int number=percent?state.optInt("soc",-1):km;
        views.setTextViewText(R.id.widget_km,number>=0&&number<=(percent?100:999)?String.valueOf(number):"—");
        views.setTextViewText(R.id.widget_unit,percent?" %":" km");
        boolean show=cache(c).getLong("until",0)>System.currentTimeMillis();
        views.setViewVisibility(R.id.widget_result,show?android.view.View.VISIBLE:android.view.View.GONE);
        views.setTextViewText(R.id.widget_result,show?cache(c).getString("status",""):"");
        views.setProgressBar(R.id.widget_soc,100,Math.min(100,Math.max(0,state.optInt("soc",0))),false);
        String stamp=state.optString("stamp","");
        views.setTextViewText(R.id.widget_data,stamp.isEmpty()?"刷新车况":"更新于 "+stamp);
        views.setImageViewResource(R.id.widget_car,R.drawable.widget_07);
        if("01".equals(state.optString("model"))){
            try(java.io.InputStream in=c.getAssets().open("01.png")){
                android.graphics.BitmapFactory.Options options=new android.graphics.BitmapFactory.Options();
                options.inSampleSize=2;
                views.setImageViewBitmap(R.id.widget_car,android.graphics.BitmapFactory.decodeStream(in,null,options));
            }catch(java.io.IOException ignored){}
        }
        for(int id:new int[]{R.id.widget_unlock,R.id.widget_ready,R.id.widget_trunk,R.id.widget_port,R.id.widget_simo})views.setViewVisibility(id,android.view.View.VISIBLE);
        String image=cache(c).getString("image","");
        if(!image.isEmpty())try{
            byte[] bytes=android.util.Base64.decode(image,0);
            android.graphics.Bitmap bmp=android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length);
            if(bmp!=null&&bmp.getWidth()<=720&&bmp.getHeight()<=360)views.setImageViewBitmap(R.id.widget_car,bmp);
        }catch(IllegalArgumentException ignored){}
        boolean unlocked=state.optInt("lk",0)==1,prepared=state.optInt("rd",0)==1,rear=state.optInt("tr",0)==1,port=state.optInt("pt",0)==1;
        views.setImageViewResource(R.id.widget_unlock,unlocked?R.drawable.widget_unlock_on:R.drawable.widget_unlock);
        views.setContentDescription(R.id.widget_unlock,unlocked?"已解锁，点击锁车":"已锁车，点击解锁");
        views.setImageViewResource(R.id.widget_ready,prepared?R.drawable.widget_ready_on:R.drawable.widget_ready);
        views.setContentDescription(R.id.widget_ready,prepared?"一键备车已开启，点击关闭":"一键备车已关闭，点击开启");
        views.setImageViewResource(R.id.widget_trunk,rear?R.drawable.widget_trunk_on:R.drawable.widget_trunk);
        views.setContentDescription(R.id.widget_trunk,rear?"后备箱已打开，点击关闭":"后备箱已关闭，点击打开");
        views.setImageViewResource(R.id.widget_port,port?R.drawable.widget_port_on:R.drawable.widget_port);
        views.setContentDescription(R.id.widget_port,port?"充电口已打开，点击关闭":"充电口已关闭，点击打开");
        int[] buttons={R.id.widget_home,R.id.widget_simo,R.id.widget_unlock,R.id.widget_ready,R.id.widget_trunk,R.id.widget_port,R.id.widget_settings,R.id.widget_refresh};
        for(int i=0;i<buttons.length;i++){
            if(i==1||i==7)continue;
            Intent intent=entry(c,ACTIONS[i]).setClass(c,CarWidget.class).setFlags(Intent.FLAG_RECEIVER_FOREGROUND);
            views.setOnClickPendingIntent(buttons[i],PendingIntent.getBroadcast(c,i,intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        }
        PendingIntent refresh=PendingIntent.getBroadcast(c,8,
                entry(c,"REFRESH").setClass(c,CarWidget.class).setFlags(Intent.FLAG_RECEIVER_FOREGROUND),
                PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        views.setOnClickPendingIntent(R.id.widget_refresh,refresh);
        int flags=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
        views.setOnClickPendingIntent(R.id.widget_car,PendingIntent.getActivity(c,301,entry(c,"HOME"),flags));
        views.setOnClickPendingIntent(R.id.widget_simo,PendingIntent.getActivity(c,302,entry(c,"SIMO"),flags));
        views.setOnClickPendingIntent(R.id.widget_result,PendingIntent.getBroadcast(c,0,
                entry(c,"HOME").setClass(c,CarWidget.class).setFlags(Intent.FLAG_RECEIVER_FOREGROUND),
                PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        m.updateAppWidget(ids,views);
    }
}
