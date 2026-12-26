package com.jiyue.cloud;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * 车辆位置页的地址标题：OpenStreetMap Nominatim 反向地理编码（公开服务、无需密钥，仅传车辆坐标）。
 * 只是显示增强：网络失败/限流时抛异常，界面回退为坐标文字，不影响定位、寻车与导航。
 */
final class Geocode {
    private Geocode(){}

    static JSONObject reverse(double lat,double lng) throws Exception{
        String url=String.format(Locale.US,
                "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=zh-CN&lat=%.6f&lon=%.6f",
                lat,lng);
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setConnectTimeout(6000);
        c.setReadTimeout(7000);
        c.setRequestProperty("User-Agent","jiyue-cloud-app/0.33.4 (personal vehicle companion)");
        c.setRequestProperty("Accept","application/json");
        c.setRequestProperty("Accept-Language","zh-CN,zh;q=0.9");
        try{
            int code=c.getResponseCode();
            if(code!=200)throw new java.io.IOException("HTTP "+code);
            StringBuilder sb=new StringBuilder();
            try(InputStream in=c.getInputStream();BufferedReader r=new BufferedReader(new InputStreamReader(in,StandardCharsets.UTF_8))){
                String line;while((line=r.readLine())!=null)sb.append(line);
            }
            JSONObject j=new JSONObject(sb.toString());
            if(j.has("error"))throw new java.io.IOException(j.optString("error","reverse geocode failed"));
            JSONObject a=j.optJSONObject("address");if(a==null)a=new JSONObject();
            String title=first(j.optString("name"),a.optString("amenity"),a.optString("building"),
                    a.optString("tourism"),a.optString("leisure"),a.optString("shop"),a.optString("office"),
                    a.optString("road"),a.optString("neighbourhood"),a.optString("suburb"),
                    a.optString("city_district"),a.optString("city"),a.optString("state"));
            String detail=first(j.optString("display_name"),a.optString("road"),a.optString("city"));
            JSONObject out=new JSONObject();
            out.put("title",title);
            out.put("detail",detail);
            return out;
        }finally{c.disconnect();}
    }

    private static String first(String... values){
        for(String v:values){if(v!=null&&!v.trim().isEmpty())return v.trim();}
        return "";
    }
}
