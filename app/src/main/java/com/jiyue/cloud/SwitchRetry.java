package com.jiyue.cloud;

/** Applies only to a camera selection in the existing exterior view. */
final class SwitchRetry {
    static int delay(int status,int retries){
        if(status!=0 && status!=502 && status!=503 && status!=504)return 0;
        return retries==0?480:retries==1?1150:0;
    }
}
