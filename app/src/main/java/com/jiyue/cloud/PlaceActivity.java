package com.jiyue.cloud;

import android.app.*;
import android.content.*;
import android.os.Bundle;
import android.widget.Toast;

// The share receiver never opens the control WebView or forwards incoming extras.
public final class PlaceActivity extends Activity {
    static boolean send(Activity host, String text) {
        Intent send=new Intent(Intent.ACTION_SEND).setType("text/plain")
            .setClassName("com.jiduauto.app","com.jiduauto.feature.vehiclemap.ShareUnderTakeActivity")
            .putExtra(Intent.EXTRA_TEXT,text.trim());
        try {host.startActivity(send);return true;}
        catch(ActivityNotFoundException | SecurityException e) {return false;}
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent action=getIntent();
        if (!Intent.ACTION_SEND.equals(action.getAction())) {finish();return;}
        CharSequence input=action.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if(input==null||input.length()>2048||input.toString().trim().isEmpty()){
            Toast.makeText(this,"请分享地图地点的文本链接",Toast.LENGTH_SHORT).show();
            finish();return;
        }
        String place=input.toString().trim();
        new AlertDialog.Builder(this, R.style.JyDialog).setTitle("发送导航到极越")
            .setMessage(place+"\n\n请在官方 App 核对目的地和目标车辆。")
            .setNegativeButton("取消",null)
            .setPositiveButton("前往极越",(d,w)->{
                if(!send(this,place)) Toast.makeText(this,"未找到极越官方位置分享入口",Toast.LENGTH_LONG).show();
            }).setOnDismissListener(d->finish()).show();
    }
}
