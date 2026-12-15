package com.deepnotifier.app

import android.content.Context
import com.xiaomi.mipush.sdk.ErrorCode
import com.xiaomi.mipush.sdk.MiPushClient
import com.xiaomi.mipush.sdk.MiPushCommandMessage
import com.xiaomi.mipush.sdk.MiPushMessage
import com.xiaomi.mipush.sdk.PushMessageReceiver

object XiaomiPush {
    fun register(context: Context, appId: String, appKey: String) {
        MiPushClient.registerPush(context, appId, appKey)
    }
}

class XiaomiPushReceiver : PushMessageReceiver() {
    override fun onReceiveRegisterResult(context: Context, message: MiPushCommandMessage) {
        if (message.command != MiPushClient.COMMAND_REGISTER || message.resultCode != ErrorCode.SUCCESS) return
        val token = message.commandArguments?.firstOrNull() ?: return
        PushBridge.recordToken(context, "xiaomi", token)
    }

    override fun onReceivePassThroughMessage(context: Context, message: MiPushMessage) {
        PushBridge.showRemoteJson(context, message.content)
    }

    override fun onNotificationMessageClicked(context: Context, message: MiPushMessage) {
        PushBridge.recordClickFromJson(context, message.content)
    }
}
