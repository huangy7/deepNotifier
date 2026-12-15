package com.deepnotifier.app

import android.content.Context
import com.meizu.cloud.pushsdk.MzPushMessageReceiver
import com.meizu.cloud.pushsdk.handler.MzPushMessage
import com.meizu.cloud.pushsdk.platform.message.RegisterStatus
import com.meizu.cloud.pushsdk.PushManager

object MeizuPush {
    fun register(context: Context, appId: String, appKey: String) {
        PushManager.register(context, appId, appKey)
    }
}

class MeizuPushReceiver : MzPushMessageReceiver() {
    override fun onRegisterStatus(context: Context, status: RegisterStatus) {
        if (!status.pushId.isNullOrEmpty()) PushBridge.recordToken(context, "meizu", status.pushId)
    }

    override fun onNotificationClicked(context: Context, message: MzPushMessage) {
        PushBridge.recordClickFromJson(context, message.selfDefineContentString)
    }
}
