package com.deepnotifier.app

import android.content.Context
import com.hihonor.push.sdk.HonorMessageService
import com.hihonor.push.sdk.HonorPushCallback
import com.hihonor.push.sdk.HonorPushClient
import com.hihonor.push.sdk.HonorPushDataMsg

object HonorPush {
    fun register(context: Context) {
        val client = HonorPushClient.getInstance()
        if (!client.checkSupportHonorPush(context)) return
        client.init(context, true)
        client.getPushToken(object : HonorPushCallback<String> {
            override fun onSuccess(token: String) {
                if (token.isNotEmpty()) PushBridge.recordToken(context, "honor", token)
            }

            override fun onFailure(errorCode: Int, errorString: String) {}
        })
    }
}

class HonorPushService : HonorMessageService() {
    override fun onNewToken(token: String) {
        PushBridge.recordToken(this, "honor", token)
    }

    override fun onMessageReceived(message: HonorPushDataMsg) {
        PushBridge.showRemoteJson(this, message.data)
    }
}
