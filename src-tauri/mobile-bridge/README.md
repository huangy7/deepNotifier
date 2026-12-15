# 移动端推送桥接

`src-tauri/mobile-bridge/` 提供 FCM 与厂商原生 SDK 的桥接源码。标准 Android APK 默认不包含这些原生依赖；要支持杀进程或后台推送，必须按目标渠道配置对应 SDK、应用凭据和 Manifest。WSS 协议本身不区分推送厂商。

## 统一桥接

- `android/PushBridgePlugin.kt`：FCM、通知解析、系统通知、Token 暂存、打开/关闭回执。
- `android/vendors/`：华为、荣耀、小米、OPPO、vivo、魅族的原生适配器。
- 前端收到 `push-token` 后调用 `mobilePushTokenUpdate(token, provider)`；Rust 保存 `push_provider` 和 `push_token`，并通过已认证 WSS 的 `update_push_token` 消息上报。
- 通知数据统一包含 `v`、`type=notification`、可选 `server_url` 和完整 `event` JSON 字符串。
- 厂商通知栏消息继续由厂商 SDK 展示；透传消息由桥接层生成系统通知，避免同一消息重复展示。

## Android 公共接线

### 1. 拷贝代码

- `android/PushBridgePlugin.kt` → `gen/android/app/src/main/java/com/deepnotifier/app/PushBridgePlugin.kt`。
- 按需要把 `android/vendors/<Vendor>Push.kt` 拷贝到同一目录。
- 一个 App 可以包含多个适配器，但只应初始化当前设备实际使用的厂商通道。

### 2. MainActivity

```kotlin
class MainActivity : TauriActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(PushBridgePlugin::class.java)
        super.onCreate(savedInstanceState)
        PushBridge.handleLaunchIntent(this, intent)
        // 按目标渠道初始化，例如：
        // HuaweiPush.register(this)
        // HonorPush.register(this)
        // XiaomiPush.register(this, "app-id", "app-key")
        // OppoPush.register(this, "app-key", "app-secret")
        // VivoPush.register(this)
        // MeizuPush.register(this, "app-id", "app-key")
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        PushBridge.handleLaunchIntent(this, intent)
    }
}
```

### 3. 公共 Manifest

`<application>` 内注册 FCM 服务和公共关闭回执；不使用 FCM 时可省略 FCM service：

```xml
<service
    android:name=".PushBridgeService"
    android:exported="false">
    <intent-filter>
        <action android:name="com.google.firebase.MESSAGING_EVENT" />
    </intent-filter>
</service>
<receiver android:name=".NotificationDismissReceiver" android:exported="false" />
```

## FCM

`gen/android/app/build.gradle.kts`：

```kotlin
plugins { id("com.google.gms.google-services") }
dependencies {
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging")
    implementation("androidx.core:core-ktx:1.13.1")
}
```

顶层 `plugins {}` 添加 `id("com.google.gms.google-services") version "4.4.2" apply false`，并将 Firebase 控制台的 `google-services.json` 放入 `gen/android/app/`。

## 华为 HMS Push

官方接口参考：[HmsMessageService](https://developer.huawei.com/consumer/cn/doc/hms-references/push-HmsMessageService-cls)。

- 配置 AppGallery Connect 应用、`agconnect-services.json`、Push Kit 和 HMS SDK。
- `HuaweiPush.register()` 在子线程通过 `HmsInstanceId.getToken(appId, "HCM")` 获取 Token；SDK 刷新时由 `onNewToken` 补报。
- 透传消息由 `HuaweiPushService.onMessageReceived` 处理。

Manifest：

```xml
<service android:name=".HuaweiPushService" android:exported="false">
    <intent-filter>
        <action android:name="com.huawei.push.action.MESSAGING_EVENT" />
    </intent-filter>
</service>
```

## 荣耀推送

官方接口参考：[荣耀 Push SDK 基础能力](https://developer.honor.com/cn/docs/11002/guides/sdk-base-api)。

- 配置荣耀开发者应用和 SDK。
- `HonorPush.register()` 先检查支持情况，再初始化并获取 Token。
- 透传消息通过 `HonorPushDataMsg.data` 进入统一桥接。

Manifest 按荣耀当前 SDK 文档配置 App ID，并注册服务：

```xml
<service android:name=".HonorPushService" android:exported="false">
    <intent-filter>
        <action android:name="com.hihonor.push.action.MESSAGING_EVENT" />
    </intent-filter>
</service>
```

## 小米推送

官方接口参考：[Android 客户端 SDK 集成指南](https://dev.mi.com/xiaomihyperos/documentation/detail?pId=1544)。

- 从小米开发者平台获取 AppId/AppKey 和最新 SDK AAR，将 AAR 放入 `app/libs` 后按官方文档添加依赖。
- 在主进程调用 `XiaomiPush.register(context, appId, appKey)`。
- 注册结果、透传消息和通知点击分别进入统一桥接。

Manifest：

```xml
<receiver android:name=".XiaomiPushReceiver" android:exported="true">
    <intent-filter><action android:name="com.xiaomi.mipush.RECEIVE_MESSAGE" /></intent-filter>
    <intent-filter><action android:name="com.xiaomi.mipush.MESSAGE_ARRIVED" /></intent-filter>
    <intent-filter><action android:name="com.xiaomi.mipush.ERROR" /></intent-filter>
</receiver>
```

## OPPO PUSH

官方接口参考：[快速接入指南](https://open.oppomobile.com/new/developmentDoc/info?id=11221)。

- 获取 AppKey/AppSecret 和官方 AAR，按文档配置 `flatDir`、Gson 和注解依赖。
- `OppoPush.register()` 初始化、检查支持情况并在 `onRegister` 中上报 registerID。
- 默认通知栏消息由 OPPO SDK 管理；若需透传处理，再按官方文档继承 `DataMessageCallbackService` 并调用 `PushBridge.showRemoteJson()`。

Manifest 至少需要官方要求的 `DataMessageCallbackService` 和旧系统兼容服务；不要省略 SDK 要求的权限。

## vivo PUSH

官方接口参考：[客户端接入常见问题](https://dev.vivo.com.cn/documentCenter/doc/614)。

- 按 vivo 文档配置 AAR、Manifest 和应用信息。
- `VivoPush.register()` 初始化并开启推送，成功后通过 `getRegId()` 上报。
- `onReceiveRegId` 处理 Token 变化，通知点击通过 `skipContent` 回传事件信息。

Manifest 接收器需按当前 vivo SDK 文档注册：

```xml
<receiver android:name=".VivoPushReceiver" android:exported="true">
    <!-- 使用当前 vivo SDK 文档要求的 action 与权限 -->
</receiver>
```

## 魅族推送

官方接口参考：[PushSDK 客户端接入文档](https://open-res.flyme.cn/fileserver/upload/file/202505/8a03286b43f34f28b379d0cfc11d622c.pdf)。

当前文档提供 Maven Central 依赖：

```kotlin
implementation("com.meizu.flyme.internet:push-internal:5.0.3")
```

- `MeizuPush.register()` 调用 `PushManager.register()`。
- `onRegisterStatus` 上报 PushId。
- 通知点击通过 `selfDefineContentString` 回传事件信息。
- 魅族已不再支持透传功能，通知展示和点击行为按魅族平台配置。

Manifest：

```xml
<receiver
    android:name=".MeizuPushReceiver"
    android:exported="true"
    android:permission="com.meizu.cloud.push.permission.MESSAGE">
    <intent-filter>
        <action android:name="com.meizu.flyme.push.intent.MESSAGE" />
        <action android:name="com.meizu.flyme.push.intent.REGISTER.FEEDBACK" />
        <action android:name="com.meizu.flyme.push.intent.UNREGISTER.FEEDBACK" />
        <category android:name="com.deepnotifier.app" />
    </intent-filter>
</receiver>
```

## iOS（Firebase → APNs）

- `ios/PushBridge.swift` → 加入 Xcode 工程，与 `ios-iPhone` target 同 target。
- `gen/apple/Podfile` 添加 `pod 'FirebaseMessaging'`。
- Apple Developer 账号、APNs key（.p8）上传到 Firebase，Xcode 开启 Push Notifications capability。
- 注册插件并设置 `Messaging.messaging().delegate = PushBridge.shared`、`UNUserNotificationCenter.current().delegate = PushBridge.shared`。
- 插件就绪后调用 `PushBridge.shared.emitPendingFeedback()` 补发后台期间暂存的回执。

## 服务端配合

- 认证、注册、补拉、注销和 `update_push_token` 全部使用 `docs/protocol-v1.md` 中的 WSS 消息。
- 服务端根据 `push_provider` 选择 FCM、华为、荣耀、小米、OPPO、vivo 或魅族，并保存各厂商独立密钥。
- 服务端必须先保存吊销状态；WSS 不可用时不能依赖厂商 Push 完成吊销。
- 系统通知与 WSS 竞态使用 `event.id` 去重；只有用户明确打开/关闭才产生回执。
- 真实云端联调需要对应厂商账号、应用审核、密钥和测试设备；本仓库的 demo 不模拟这些云服务。
