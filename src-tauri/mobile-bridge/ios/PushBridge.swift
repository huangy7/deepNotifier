import FirebaseMessaging
import UserNotifications
import WebKit
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

/// Push bridge for iOS (Firebase forwards APNs; token is an FCM token).
///
/// Registration (after `tauri ios init`):
///   1. Add `pod 'FirebaseMessaging'` to gen/apple/Podfile and run `pod install`.
///   2. In the app's AppDelegate (gen/apple/Sources/), after FirebaseApp.configure():
///        Messaging.messaging().delegate = PushBridge.shared
///   3. Call PushBridge.shared.emitToken whenever messaging(_:didReceiveRegistrationToken:)
///      fires (the extension below does this if you keep it in the same target).
///   4. Frontend: listen for the "push-token" JS event and call
///      invoke('mobilePushTokenUpdate', { token }), same as Android.
class PushBridge: NSObject, Plugin {
    static let shared = PushBridge()
    private(set) var plugin: (any Plugin)?
    private var storedToken: String?

    func register(plugin: any Plugin) { self.plugin = plugin }

    /// Called from messaging(_:didReceiveRegistrationToken:).
    func emitToken(_ token: String) {
        storedToken = token
        let obj = JSObject()
        obj["token"] = token
        plugin?.trigger("push-token", data: obj)
    }

    /// Entry point for foreground presentation options.
    func willPresent(
        _ notification: UNNotification,
        completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound])
    }

    func didReceive(
        _ response: UNNotificationResponse,
        completionHandler: @escaping () -> Void
    ) {
        let userInfo = response.notification.request.content.userInfo
        var eventId = userInfo["event_id"] as? String
        if eventId == nil, let eventJson = userInfo["event"] as? String,
           let data = eventJson.data(using: .utf8),
           let event = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            eventId = event["id"] as? String
        }
        if let eventId {
            let action: String
            switch response.actionIdentifier {
            case UNNotificationDefaultActionIdentifier:
                action = "opened"
            case UNNotificationDismissActionIdentifier:
                action = "closed"
            default:
                completionHandler()
                return
            }
            recordFeedback(eventId: eventId, action: action, serverUrl: userInfo["server_url"] as? String)
        }
        completionHandler()
    }

    private func recordFeedback(eventId: String, action: String, serverUrl: String?) {
        let defaults = UserDefaults.standard
        var pending = defaults.array(forKey: "pending_feedback") as? [[String: String]] ?? []
        if pending.contains(where: { $0["event_id"] == eventId && $0["action"] == action }) {
            return
        }
        var item = [
            "event_id": eventId,
            "action": action,
            "occurred_at": ISO8601DateFormatter().string(from: Date())
        ]
        item["server_url"] = serverUrl
        pending.append(item)
        defaults.set(pending, forKey: "pending_feedback")
        emitPendingFeedback()
    }

    func emitPendingFeedback() {
        guard let plugin else { return }
        let defaults = UserDefaults.standard
        let pending = defaults.array(forKey: "pending_feedback") as? [[String: String]] ?? []
        for item in pending {
            let feedback = JSObject()
            for (key, value) in item {
                feedback[key] = value
            }
            plugin.trigger("notification-feedback", data: feedback)
        }
    }
}

extension PushBridge: UNUserNotificationCenterDelegate {}

extension PushBridge: MessagingDelegate {
    func messaging(
        _ messaging: Messaging,
        didReceiveRegistrationToken fcmToken: String?
    ) {
        if let token = fcmToken {
            emitToken(token)
        }
    }
}
