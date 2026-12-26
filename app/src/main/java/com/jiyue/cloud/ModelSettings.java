package com.jiyue.cloud;

import android.app.Activity;
import android.content.*;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import android.text.InputType;
import org.json.JSONObject;
import java.util.LinkedHashMap;

public final class ModelSettings extends Activity {
    private final LinkedHashMap<String,EditText> fields=new LinkedHashMap<>();
    private LinearLayout root;
    private SharedPreferences store;
    static JSONObject config(Context c,String provider)throws Exception{
        return new JSONObject(c.getSharedPreferences("simo_models",MODE_PRIVATE).getString(provider,"{}"));
    }
    private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
    private TextView label(String title,int size){
        TextView t=new TextView(this);t.setText(title);t.setTextSize(size);t.setTextColor(0xff221e33);
        t.setPadding(dp(6),dp(size>16?22:12),0,dp(6));root.addView(t);return t;
    }
    private GradientDrawable bg(int color){
        GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(16));return d;
    }
    private void field(String id,String title,String fallback){
        label(title,13);EditText e=new EditText(this);
        e.setSingleLine();e.setTextSize(15);e.setTextColor(0xff211c33);e.setBackground(bg(0xffffffff));
        e.setPadding(dp(16),dp(13),dp(16),dp(13));
        boolean secret=id.endsWith("api_key");
        e.setInputType(InputType.TYPE_CLASS_TEXT|(secret?InputType.TYPE_TEXT_VARIATION_PASSWORD:InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS));
        e.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);e.setSaveEnabled(false);
        String[] k=id.split("/");
        try{e.setText(config(this,k[0]).optString(k[1],fallback));}catch(Exception ignored){}
        e.setHint(secret?"未配置":fallback);root.addView(e);fields.put(id,e);
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        store=getSharedPreferences("simo_models",MODE_PRIVATE);
        ScrollView scroll=new ScrollView(this);scroll.setBackgroundColor(0xfff3f3fa);
        root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(20),dp(12),dp(20),dp(44));
        scroll.addView(root);setContentView(scroll);
        label("←   返回",15).setOnClickListener(v->finish());
        label("API 设置",28);
        label("仅保存在本机。启用后，对话和相关车况交给 DeepSeek 处理，播报文字交给豆包合成。清空密钥并保存即可停用。",13);
        label("DeepSeek 对话",19);
        field("deepseek/api_key","API Key","");
        field("deepseek/model","模型名称","deepseek-flash");
        label("豆包语音合成",19);
        field("voice/api_key","API Key","");
        field("voice/model","语音模型","seed-tts-2.0-expressive");
        field("voice/resource_id","资源 ID","seed-icl-2.0");
        field("voice/speaker_id","音色 ID","");
        field("voice/custom_speaker_id","自定义音色 ID（可选，优先使用）","");

        Button save=new Button(this);save.setText("保存设置");save.setTextColor(-1);save.setBackground(bg(0xff191529));
        label("",12);root.addView(save);save.setOnClickListener(v->save());
    }
    private void save(){
        SharedPreferences.Editor edit=store.edit();
        try{
            for(String p:new String[]{"voice","deepseek"}){
                JSONObject values=new JSONObject();
                for(String k:fields.keySet())if(k.startsWith(p+"/")){
                    String text=fields.get(k).getText().toString().trim();
                    if(!text.isEmpty())values.put(k.split("/")[1],text);
                }
                edit.putString(p,values.toString());
            }
            edit.apply();PhoneAI.reload();DoubaoVoice.reload();
            Toast.makeText(this,"设置已保存",Toast.LENGTH_SHORT).show();finish();
        }catch(Exception e){Toast.makeText(this,"保存失败，请核对设置",Toast.LENGTH_SHORT).show();}
    }
}
