package com.jiyue.cloud;

import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.*;

// The camera receives a single temporary file grant, never access to the saved album.
public final class SpacePhoto extends ContentProvider {
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri uri){return "image/jpeg";}
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException {
        String name=uri.getLastPathSegment();
        if(name==null||!name.matches("space-[a-f0-9-]{36}[.]jpg"))throw new FileNotFoundException();
        File file=new File(getContext().getCacheDir(),name);
        if(!file.isFile())throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file,ParcelFileDescriptor.parseMode(mode));
    }
    @Override public Cursor query(Uri u,String[] p,String s,String[] a,String o){return null;}
    @Override public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
    @Override public int update(Uri u,ContentValues v,String s,String[] a){return 0;}
    @Override public int delete(Uri u,String s,String[] a){return 0;}
}
