package com.deepnotifier.app

import android.content.Context
import com.huawei.agconnect.AGConnectOptionsBuilder
import com.huawei.hms.aaid.HmsInstanceId
import com.huawei.hms.push.HmsMessageService
import com.huawei.hms.push.RemoteMessage

object HuaweiPush {
    fun register(context: Context) {
        Thread {
            runCatching {
                val appId = AGConnectOptionsBuilder().build(context).getString("client/app_id")
                if (!appId.isNullOrEmpty()) {
                    HmsInstanceId.getInstance(context).getToken(appId, "HCM")
                        ?.let { PushBridge.recordToken(context, "huawei", it) }
                }
            }
        }.start()
    }
}

class HuaweiPushService : HmsMessageService() {
    override fun onNewToken(token: String) {
        PushBridge.recordToken(this, "huawei", token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        PushBridge.showRemoteData(this, message.data)
    }
}
