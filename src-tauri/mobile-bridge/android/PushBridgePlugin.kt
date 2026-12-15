package com.deepnotifier.app

import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.os.Build
import android.webkit.WebView
import androidx.core.app.NotificationCompat
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private const val PREFS = "push_bridge"
private const val KEY_TOKEN = "push_token"
private const val KEY_PROVIDER = "push_provider"
private const val KEY_FEEDBACK = "pending_feedback"
private const val CHANNEL_ID = "alerts"
private const val EXTRA_EVENT_ID = "event_id"
private const val EXTRA_SERVER_URL = "server_url"

object PushBridge {
    var plugin: PushBridgePlugin? = null
    var onToken: ((String, String) -> Unit)? = null

    @Synchronized
    fun recordToken(context: Context, provider: String, token: String) {
        if (provider.isEmpty() || token.isEmpty()) return
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_PROVIDER, provider)
            .putString(KEY_TOKEN, token)
            .apply()
        onToken?.invoke(provider, token)
    }

    @Synchronized
    fun recordFeedback(context: Context, eventId: String, action: String, serverUrl: String?) {
        if (eventId.isEmpty()) return
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val pending = JSONArray(prefs.getString(KEY_FEEDBACK, "[]"))
        for (index in 0 until pending.length()) {
            val item = pending.optJSONObject(index)
            if (item?.optString("event_id") == eventId && item.optString("action") == action) return
        }
        val timestamp = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.US).apply {
            timeZone = TimeZone.getDefault()
        }.format(Date())
        pending.put(JSONObject().apply {
            put("event_id", eventId)
            put("action", action)
            put("occurred_at", timestamp)
            if (!serverUrl.isNullOrEmpty()) put("server_url", serverUrl)
        })
        prefs.edit().putString(KEY_FEEDBACK, pending.toString()).apply()
    }

    fun handleLaunchIntent(context: Context, intent: Intent?) {
        val eventId = intent?.getStringExtra(EXTRA_EVENT_ID) ?: return
        recordFeedback(context, eventId, "opened", intent.getStringExtra(EXTRA_SERVER_URL))
        intent.removeExtra(EXTRA_EVENT_ID)
        emitPendingFeedback()
    }

    fun emitPendingFeedback() {
        val plugin = plugin ?: return
        val prefs = plugin.appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val pending = JSONArray(prefs.getString(KEY_FEEDBACK, "[]"))
        for (index in 0 until pending.length()) {
            val item = pending.optJSONObject(index) ?: continue
            val feedback = JSObject()
            feedback.put("event_id", item.optString("event_id"))
            feedback.put("action", item.optString("action"))
            feedback.put("occurred_at", item.optString("occurred_at"))
            feedback.put("server_url", item.optString("server_url"))
            plugin.trigger("notification-feedback", feedback)
        }
    }

    fun showRemoteJson(context: Context, text: String) {
        val json = runCatching { JSONObject(text) }.getOrNull() ?: return
        val data = mutableMapOf<String, String>()
        json.keys().forEach { key -> data[key] = json.optString(key) }
        showRemoteData(context, data)
    }

    fun recordClickFromJson(context: Context, text: String) {
        val json = runCatching { JSONObject(text) }.getOrNull() ?: return
        val event = json.optJSONObject("event")
        val eventId = event?.optString("id") ?: json.optString("event_id")
        if (eventId.isEmpty()) return
        val serverUrl = json.optString("server_url").let { if (it.isEmpty()) null else it }
        recordFeedback(context, eventId, "opened", serverUrl)
        emitPendingFeedback()
    }

    fun showRemoteData(context: Context, data: Map<String, String>) {
        if (data["type"] != "notification") return
        val eventJson = data["event"] ?: return
        val event = runCatching { JSONObject(eventJson) }.getOrNull() ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && isExpired(event.optString("expires_at"))) return

        val eventId = event.optString("id")
        val title = event.optString("title").ifEmpty { data["title"] ?: "deepNotifier" }
        val body = event.optString("body").ifEmpty { data["body"] ?: "" }
        val severity = event.optString("severity")
        val serverUrl = data["server_url"]
        val notificationId = eventId.hashCode()
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Alerts", NotificationManager.IMPORTANCE_HIGH)
            )
        }
        val launch = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            putExtra(EXTRA_EVENT_ID, eventId)
            putExtra(EXTRA_SERVER_URL, serverUrl)
        }
        val pending = PendingIntent.getActivity(
            context, notificationId, launch,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val dismiss = Intent(context, NotificationDismissReceiver::class.java).apply {
            putExtra(EXTRA_EVENT_ID, eventId)
            putExtra(EXTRA_SERVER_URL, serverUrl)
        }
        val deletePending = PendingIntent.getBroadcast(
            context, notificationId, dismiss,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(if (severity == "Critical") NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .setDeleteIntent(deletePending)
        if (severity == "Critical") builder.setCategory(NotificationCompat.CATEGORY_ALARM)
        manager.notify(notificationId, builder.build())
    }

    private fun isExpired(expiresAt: String): Boolean {
        if (expiresAt.isEmpty()) return false
        return runCatching {
            java.time.OffsetDateTime.parse(expiresAt).toInstant().toEpochMilli() <= System.currentTimeMillis()
        }.getOrDefault(false)
    }
}

@TauriPlugin
class PushBridgePlugin(private val activity: Activity) : Plugin(activity) {
    val appContext: Context
        get() = activity
    private val prefs: SharedPreferences = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    override fun load(webView: WebView) {
        PushBridge.plugin = this
        PushBridge.onToken = { provider, token -> emitToken(provider, token) }
        val token = prefs.getString(KEY_TOKEN, null)
        if (!token.isNullOrEmpty()) {
            val provider = prefs.getString(KEY_PROVIDER, "firebase") ?: "firebase"
            PushBridge.onToken?.invoke(provider, token)
        }
        PushBridge.handleLaunchIntent(activity, activity.intent)
        PushBridge.emitPendingFeedback()
    }

    @Command
    fun getStoredPushToken(invoke: Invoke) {
        invoke.resolve(JSObject().apply {
            put("token", prefs.getString(KEY_TOKEN, null))
            put("provider", prefs.getString(KEY_PROVIDER, "firebase"))
        })
    }

    @Command
    fun getPendingNotificationFeedback(invoke: Invoke) {
        val pending = JSONArray(prefs.getString(KEY_FEEDBACK, "[]"))
        invoke.resolve(JSObject().apply { put("items", pending) })
        if (pending.length() > 0) prefs.edit().putString(KEY_FEEDBACK, "[]").apply()
    }

    private fun emitToken(provider: String, token: String) {
        trigger("push-token", JSObject().apply {
            put("provider", provider)
            put("token", token)
        })
    }
}

class NotificationDismissReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val eventId = intent.getStringExtra(EXTRA_EVENT_ID) ?: return
        PushBridge.recordFeedback(context, eventId, "closed", intent.getStringExtra(EXTRA_SERVER_URL))
        PushBridge.emitPendingFeedback()
    }
}

class PushBridgeService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        PushBridge.recordToken(this, "firebase", token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        PushBridge.showRemoteData(this, message.data)
    }
}
