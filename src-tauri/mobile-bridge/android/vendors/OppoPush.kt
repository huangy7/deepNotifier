package com.deepnotifier.app

import android.content.Context
import com.heytap.msp.push.HeytapPushManager
import com.heytap.msp.push.callback.ICallBackResultService

object OppoPush {
    fun register(context: Context, appKey: String, appSecret: String) {
        HeytapPushManager.init(context, false)
        if (!HeytapPushManager.isSupportPush(context)) return
        HeytapPushManager.register(context, appKey, appSecret, object : ICallBackResultService {
            override fun onRegister(responseCode: Int, registerID: String, packageName: String, miniPackageName: String) {
                if (responseCode == 0 && registerID.isNotEmpty()) {
                    PushBridge.recordToken(context, "oppo", registerID)
                }
            }

            override fun onUnRegister(responseCode: Int, packageName: String, miniProgramPkg: String) {}
            override fun onError(errorCode: Int, message: String, packageName: String, miniProgramPkg: String) {}
            override fun onGetPushStatus(responseCode: Int, status: Int) {}
            override fun onGetNotificationStatus(responseCode: Int, status: Int) {}
            override fun onSetPushTime(responseCode: Int, pushTime: String) {}
        })
    }
}
