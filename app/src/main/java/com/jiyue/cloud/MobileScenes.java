package com.jiyue.cloud;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import org.json.*;

/** Owner's mobile session. Never expose credentials or executable scene JSON to the dashboard. */
final class MobileScenes {
    interface Transport { JSONObject call(String path, JSONObject payload) throws Exception; }
    private final String car, query;
    private final Transport http;
    MobileScenes(String car, Transport http) throws Exception {
        require(!car.isEmpty());
        this.car=car;
        this.query="vehicleId="+URLEncoder.encode(car,"UTF-8");
        this.http=http;
    }
    static MobileScenes direct(String car,String token) throws Exception {
        require(!token.isEmpty());
        return new MobileScenes(car,(path,payload)->{
            HttpURLConnection c=(HttpURLConnection)new URL("https://services.invalid/offline/robotask/"+path).openConnection();
            try{
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(6000);c.setReadTimeout(9000);
                c.setUseCaches(false);
                c.setRequestProperty("Authorization",token);
                c.setRequestProperty("Accept","application/json");
                if(payload!=null){
                    byte[] bytes=payload.toString().getBytes(StandardCharsets.UTF_8);
                    c.setRequestMethod("POST");c.setDoOutput(true);
                    c.setRequestProperty("Content-Type","application/json");
                    c.setFixedLengthStreamingMode(bytes.length);
                    try(OutputStream out=c.getOutputStream()){out.write(bytes);}
                }
                require(c.getResponseCode()==200);
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                try(InputStream in=c.getInputStream()){
                    byte[] buf=new byte[8192];int n;
                    while((n=in.read(buf))!=-1){require(out.size()+n<=4194304);out.write(buf,0,n);}
                }
                JSONObject r=new JSONObject(out.toString("UTF-8"));
                require(r.optInt("code",-1)==0);
                return payload==null?r.getJSONObject("data"):new JSONObject();
            }finally{c.disconnect();}
        });
    }
    static void require(boolean ok) throws IOException {if(!ok)throw new IOException("invalid scene or response");}
    private static JSONObject obj(Object... kv) throws Exception{
        JSONObject r=new JSONObject();
        for(int i=0;i<kv.length;i+=2)r.put((String)kv[i],kv[i+1]);
        return r;
    }
    private Map<String,JSONObject> rows(boolean rec) throws Exception {
        Map<String,JSONObject> result=new LinkedHashMap<>();
        int total=-1;
        for(int i=1;i<=50;i++){
            JSONObject page=http.call("task/"+(rec?"recommend":"mine")+"/list?pageNum="+i+"&pageSize=10&"+query,null);
            int count=page.getInt("count");
            require(count>=0&&count<=500&&(i==1||count==total));total=count;
            JSONArray list=page.getJSONArray("list");
            for(int k=0;k<list.length();k++){
                JSONObject row=list.getJSONObject(k);
                require(!row.isNull("id")&&result.put(row.get("id").toString(),row)==null);
            }
            if(result.size()==total)return result;
            require(list.length()>0&&result.size()<total);
        }
        throw new IOException();
    }
    private static JSONObject task(JSONObject row){
        try{return new JSONObject(row.opt("task").toString());}catch(Exception e){return new JSONObject();}
    }
    private static String revision(JSONObject row)throws Exception{
        JSONArray a=new JSONArray();
        for(String key:new String[]{"id","updateTime","commandName","task","compatible"})a.put(row.opt(key));
        StringBuilder s=new StringBuilder();
        for(byte v:MessageDigest.getInstance("SHA-256").digest(a.toString().getBytes(StandardCharsets.UTF_8)))
            s.append(String.format(Locale.ROOT,"%02x",v&255));
        return s.toString();
    }
    private static JSONObject describe(JSONObject row,boolean rec)throws Exception{
        JSONObject t=task(row);
        JSONArray parts=t.optJSONArray("tasks"),steps=new JSONArray();
        boolean trigger=false;
        if(parts!=null)for(int i=0;i<Math.min(100,parts.length());i++){
            JSONObject p=parts.optJSONObject(i);if(p==null)continue;
            int type=p.optInt("ioType");
            trigger|=type==1||type==2;
            steps.put(obj("kind",type==1?"触发":type==2?"条件":type==4?"动作":"步骤","name",p.optString("name"),"desc",p.optString("desc")));
        }
        boolean adjustable=!rec&&trigger&&parts.length()==steps.length()&&t.opt("auto") instanceof Boolean&&Boolean.TRUE.equals(row.opt("compatible"));
        JSONObject item=obj("steps",steps,"name",row.optString("commandName",t.optString("name","未命名联动")),
            "compatible",!Boolean.FALSE.equals(row.opt("compatible")),"confirm",t.optBoolean("confirm"),
            "auto",!rec&&t.optBoolean("auto"),"adjustable",adjustable);
        if(rec)item.put("intro",row.optString("intro"));else item.put("revision",revision(row));
        return item;
    }
    private JSONObject result(Map<String,JSONObject> rows,boolean rec)throws Exception{
        JSONArray items=new JSONArray();
        for(JSONObject row:rows.values())items.put(describe(row,rec));
        return obj("ok",true,"vid",car,"items",items,"time",System.currentTimeMillis(),"recommended",rec);
    }
    JSONObject list(boolean rec)throws Exception{return result(rows(rec),rec);}
    JSONObject toggle(String rev,boolean enabled)throws Exception{
        for(JSONObject row:rows(false).values()){
            if(!revision(row).equals(rev))continue;
            JSONObject t=task(row);
            require(describe(row,false).getBoolean("adjustable")&&t.getBoolean("auto")!=enabled);
            t.put("auto",enabled);
            http.call("task/mine/update",obj("id",row.get("id"),"vehicleId",car,"commandName",row.getString("commandName"),"task",t.toString()));
            Map<String,JSONObject> after=rows(false);
            JSONObject check=task(after.get(row.get("id").toString()));
            require(Boolean.valueOf(enabled).equals(check.opt("auto")));
            return result(after,false);
        }
        throw new IOException("stale scene");
    }
    private static boolean present(Object v){
        if(v instanceof JSONArray)return ((JSONArray)v).length()>0;
        if(v instanceof JSONObject)return ((JSONObject)v).length()>0;
        return v!=null&&v!=JSONObject.NULL&&!Boolean.FALSE.equals(v)&&!"".equals(v);
    }
    private static JSONArray pair(String key,String text){return new JSONArray().put(key).put(text);}
    private static JSONObject option(JSONObject e)throws Exception{
        JSONObject p=e.optJSONObject("param");
        if(p==null||Boolean.FALSE.equals(e.opt("compatible"))||present(p.opt("threshold")))return null;
        String kind=p.optString("type");
        JSONArray opts=p.optJSONArray("option"),choices=new JSONArray();
        if(kind.equals("boolean")&&opts!=null&&opts.length()==2&&opts.opt(0) instanceof String&&opts.opt(1) instanceof String){
            choices.put(pair("false",opts.getString(0))).put(pair("true",opts.getString(1)));
        }else if(kind.matches("single|stamp|period")&&opts!=null){
            for(int i=0;i<opts.length();i++){
                JSONObject o=opts.optJSONObject(i);
                if(o!=null&&!present(o.opt("param"))&&!Boolean.FALSE.equals(o.opt("compatible")))
                    choices.put(pair(o.get("key").toString(),o.get("value").toString()));
            }
        }else if(kind.equals("integer")){
            JSONArray r=p.optJSONArray("range");
            if(r==null||r.length()!=2)return null;
            int lo=r.getInt(0),hi=r.getInt(1);
            if(lo>=0&&hi<=100)for(int i=lo;i<=hi;i++)choices.put(pair(""+i,i+p.optString("unit")));
        }
        return choices.length()==0?null:obj("id",e.get("id"),"name",e.getString("name"),"kind",kind,"choices",choices,"tips",e.optString("tips"));
    }
    JSONObject catalog()throws Exception{
        JSONObject source=new JSONObject(http.call("ioLibrary/get?"+query,null).getString("content"));
        JSONArray groups=new JSONArray();
        for(String side:new String[]{"input","output"}){
            JSONArray gs=source.getJSONArray(side);
            for(int i=0;i<gs.length();i++){
                JSONObject g=gs.getJSONObject(i);
                JSONArray items=g.getJSONArray("items"),valid=new JSONArray();
                for(int k=0;k<items.length();k++){
                    JSONObject o=option(items.getJSONObject(k));if(o!=null)valid.put(o);
                }
                if(valid.length()>0)groups.put(obj("side",side,"name",g.getString("name"),"items",valid));
            }
        }
        return obj("ok",true,"vid",car,"groups",groups);
    }
    static JSONObject build(JSONArray groups,JSONObject spec)throws Exception{
        String name=spec.getString("name");
        require(name.matches("[一-龥A-Za-z0-9]{3,12}")&&spec.opt("speech") instanceof Boolean);
        JSONArray steps=new JSONArray();
        for(String side:new String[]{"input","output"}){
            Map<String,JSONObject> options=new HashMap<>();
            for(int i=0;i<groups.length();i++){
                JSONObject g=groups.getJSONObject(i);if(!side.equals(g.getString("side")))continue;
                JSONArray items=g.getJSONArray("items");
                for(int k=0;k<items.length();k++){
                    JSONObject item=items.getJSONObject(k);options.put(item.get("id").toString(),item);
                }
            }
            boolean input=side.equals("input");
            JSONArray selected=spec.getJSONArray(side);
            require(selected.length()<=30&&(input||selected.length()>0));
            for(int i=0;i<selected.length();i++){
                JSONObject choice=selected.getJSONObject(i),item=options.remove(choice.get("id").toString());
                require(item!=null);
                String value=choice.getString("value"),desc=null,kind=item.getString("kind");
                JSONArray opts=item.getJSONArray("choices"),values=new JSONArray();
                for(int k=0;k<opts.length();k++){
                    JSONArray pair=opts.getJSONArray(k);
                    if(value.equals(pair.getString(0)))desc=pair.getString(1);
                }
                require(desc!=null);
                if(kind.matches("stamp|period")){
                    JSONArray times=choice.getJSONArray("times");
                    require(times.length()==(kind.equals("stamp")?1:2));
                    String joined="";
                    for(int k=0;k<times.length();k++){
                        String time=times.getString(k);
                        require(time.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]")&&!joined.equals(time));
                        joined+=(k==0?"":"-")+time;
                    }
                    values.put(obj("value",joined));desc+=" "+joined;
                }
                values.put(obj("value",value));
                steps.put(obj("name",item.getString("name"),"id",item.get("id"),"ioType",input?2:4,"desc",desc,"values",values,"compatible",true));
            }
        }
        return obj("name",name,"confirm",spec.getJSONArray("input").length()>0,"speech",spec.getBoolean("speech"),
                "auto",false,"once",false,"period","daily","tasks",steps);
    }
    JSONObject create(JSONObject spec)throws Exception{
        JSONObject t=build(catalog().getJSONArray("groups"),spec);
        String name=t.getString("name");
        Map<String,JSONObject> before=rows(false);
        for(JSONObject row:before.values())require(!name.equals(row.optString("commandName")));
        http.call("task/mine/create",obj("vehicleId",car,"commandSource",0,"commandName",name,"task",t.toString()));
        Map<String,JSONObject> after=rows(false);
        int matches=0;
        for(JSONObject row:after.values()){
            if(!name.equals(row.optString("commandName")))continue;
            matches++;
            require(!before.containsKey(row.get("id").toString())&&!Boolean.FALSE.equals(row.opt("compatible")));
            JSONObject check=task(row);
            for(String k:new String[]{"auto","speech","confirm"})require(t.get(k).equals(check.opt(k)));
            JSONArray steps=t.getJSONArray("tasks"),stored=check.getJSONArray("tasks");
            require(steps.length()==stored.length());
            for(int i=0;i<steps.length();i++){
                JSONObject a=steps.getJSONObject(i),b=stored.getJSONObject(i);
                for(String key:new String[]{"id","ioType"})require(a.get(key).equals(b.get(key)));
                JSONArray x=a.getJSONArray("values"),y=b.getJSONArray("values");
                require(x.length()==y.length());
                for(int k=0;k<x.length();k++)require(x.getJSONObject(k).getString("value").equals(y.getJSONObject(k).getString("value")));
            }
        }
        require(matches==1);
        return result(after,false).put("created",true);
    }
}
