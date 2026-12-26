package com.jiyue.cloud;

import java.io.*;
import java.net.*;
import org.json.*;

/** Read-only subset of the My Journey H5 page. No track or place data crosses the bridge. */
final class MobileTrips {
    interface Source { JSONObject read(String path, JSONObject post) throws Exception; }
    static Source source(String token){
        return (path,post)->{
            HttpURLConnection c=(HttpURLConnection)new URL("https://services.invalid/offline/trip/"+path).openConnection();
            try{
                c.setUseCaches(false);c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(4500);c.setReadTimeout(8000);
                c.setRequestProperty("Authorization",token.startsWith("Bearer ")?token:"Bearer "+token);
                c.setRequestProperty("Accept","application/json");
                c.setRequestProperty("requestTime",Long.toString(System.currentTimeMillis()));
                if(post!=null){
                    c.setRequestMethod("POST");c.setDoOutput(true);
                    c.setRequestProperty("Content-Type","application/json");
                    try(OutputStream o=c.getOutputStream()){o.write(post.toString().getBytes("UTF-8"));}
                }
                if(c.getResponseCode()==401)return new JSONObject().put("code",10047);
                if(c.getResponseCode()!=200)throw new IOException();
                ByteArrayOutputStream buf=new ByteArrayOutputStream();
                try(InputStream in=c.getInputStream()){
                    byte[] a=new byte[4096];int n;
                    while((n=in.read(a))!=-1){if(buf.size()+n>2097152)throw new IOException();buf.write(a,0,n);}
                }
                return new JSONObject(buf.toString("UTF-8"));
            }finally{c.disconnect();}
        };
    }
    static JSONObject fail(String message)throws Exception{return new JSONObject().put("error",message);}
    static JSONObject fields(JSONObject src,String... keys)throws Exception{
        JSONObject out=new JSONObject();
        for(String k:keys){
            Object v=src.opt(k);
            if(v instanceof Number||v instanceof String&&v.toString().length()<=48)out.put(k,v);
        }
        return out;
    }
    static JSONArray rows(JSONArray src,String... keys)throws Exception{
        JSONArray out=new JSONArray();
        if(src!=null)for(int i=0;i<Math.min(src.length(),100);i++)
            if(src.optJSONObject(i)!=null)out.put(fields(src.getJSONObject(i),keys));
        return out;
    }
    static JSONObject detail(String vid,Source api,Object tripId)throws Exception{
        if(vid.isEmpty()||tripId==null)return fail("该行程暂无详情");
        JSONObject r=api.read("detail",new JSONObject().put("vid",vid).put("tripId",tripId));
        int code=r.optInt("code",-1);
        if(code==10047)return fail("登录已失效，请重新登录");
        if(code!=0)return fail("无法读取行程详情（"+code+"）");
        JSONObject d=r.getJSONObject("data");
        if((!d.isNull("vid")&&!vid.equals(d.optString("vid")))||
            (!d.isNull("tripId")&&!tripId.toString().equals(d.optString("tripId")))||
            d.optInt("userVehicleIdentity",-1)==0)return fail("无法查看这条行程");
        JSONObject out=fields(d,"startDate","driveMileage","drivingTime","autoDriveMileage","autoDrivingTime",
            "autoDrivingPercent","ppaMileage","ppaDrivingTime","apMileage","apDrivingTime");
        if(enabled(d,"showEnergyConsumptionFlag")){
            copy(out,fields(d,"energyConsumption","averageEnergy","recycleEnergy"));
            if(enabled(d,"showEnergyConsumptionDistributionFlag"))
                copy(out,fields(d,"cecDriveAecPercent","cecClimateAecPercent","cecTemControlAecPercent","cecOtherAecPercent"));
        }
        if(enabled(d,"showSimoFlag"))copy(out,fields(d,"simoNum","carControlNum","mapControlNum","mediaControlNum","carOutsideSimoNum","feedbackNum"));
        return out;
    }
    static boolean enabled(JSONObject d,String k){return d.optBoolean(k)||d.optInt(k)==1;}
    static void copy(JSONObject dest,JSONObject src)throws Exception{
        java.util.Iterator<String> it=src.keys();
        while(it.hasNext()){String k=it.next();dest.put(k,src.get(k));}
    }
    static JSONObject read(String vid,Source api)throws Exception{return read(vid,api,new JSONArray());}
    static JSONObject read(String vid,Source api,JSONArray ids)throws Exception{
        if(vid.isEmpty())return fail("请先选择车辆");
        for(int i=0;i<2;i++){
            JSONObject r=i==0?api.read("authorizationResult/get?vid="+URLEncoder.encode(vid,"UTF-8"),null)
                :api.read("homepage",new JSONObject().put("vid",vid));
            int code=r.optInt("code",-1);
            if(code==10047)return fail("登录已失效，请重新登录");
            if(code==18000)return fail("请先在极越官方应用开通我的旅程");
            if(code!=0)return fail("极越旅程服务返回错误（"+code+"）");
            JSONObject d=r.getJSONObject("data");
            if(!d.isNull("vid")&&!vid.equals(d.optString("vid")))return fail("车辆信息已变化，请刷新");
            if(i==0){
                if(!(d.optBoolean("tripAuthorizationResult")||d.optInt("tripAuthorizationResult")==1))
                    return fail("请先在极越官方应用同意旅程使用须知");
                if(d.optBoolean("historyAuthorizationPopupShowFlag")||d.optInt("historyAuthorizationPopupShowFlag")==1)
                    return fail("请先在极越官方应用确认历史旅程授权");
                continue;
            }
            if(d.optInt("userVehicleIdentity",-1)==0)return fail("当前账号没有该车辆的旅程权限");
            JSONObject out=fields(d,"daysTogether","totalDriveMileage","totalAutoDriveMileage","recentDate",
                "recentDateSuffix","recentDriveMileage","recentDrivingTimeData","recentDrivingTimeUnit","recentTravelFrequency");
            JSONObject h=d.optJSONObject("histogramInfo");
            if(h==null)h=d;
            for(String unit:new String[]{"Day","Week","Month"})
                out.put(unit,rows(h.optJSONArray("currPageHistogramInfoOf"+unit),"timeDesc","timeKey","totalMileage","autoDriveMileage"));
            JSONArray recent=d.optJSONArray("recentSingleTripList");
            if(recent!=null)for(int k=0;k<Math.min(100,recent.length());k++){
                JSONObject item=recent.optJSONObject(k);
                if(item!=null)ids.put(item.opt("tripId"));
            }
            out.put("recent",rows(d.optJSONArray("recentSingleTripList"),"time","driveMileage","drivingTimeData","drivingTimeUnit"));
            return out;
        }
        throw new IOException();
    }
}
