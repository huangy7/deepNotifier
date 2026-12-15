package com.deepnotifier.app

import android.content.Context
import com.vivo.push.PushClient
import com.vivo.push.listener.IPushActionListener
import com.vivo.push.receiver.OpenClientPushMessageReceiver
import com.vivo.push.ups.UPSNotificationMessage

object VivoPush {
    fun register(context: Context) {
        val client = PushClient.getInstance(context)
        client.initialize()
        client.turnOnPush(IPushActionListener { state ->
            if (state == 0) {
                client.regId?.let { PushBridge.recordToken(context, "vivo", it) }
            }
        })
    }
}

class VivoPushReceiver : OpenClientPushMessageReceiver() {
    override fun onReceiveRegId(context: Context, token: String) {
        PushBridge.recordToken(context, "vivo", token)
    }

    override fun onNotificationMessageClicked(context: Context, message: UPSNotificationMessage) {
        PushBridge.recordClickFromJson(context, message.skipContent)
    }
}
