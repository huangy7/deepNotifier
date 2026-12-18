# deepNotifier 客户端-服务端协议 v1

本协议是 deepNotifier 桌面端、移动端客户端与告警服务端之间的对接契约。客户端业务操作统一使用 **WSS（TLS 加密的 WebSocket）**，不再交替调用客户端 HTTPS 接口。服务端由独立程序实现；本仓库包含客户端、共享 Rust 类型和 demo 参考实现。类型定义见 `crates/dn-core/src/protocol.rs` 与 `models.rs`。

## 1. 约定与通道

- 所有 WSS JSON 消息包含数值字段 `"v": 1`；厂商数据消息中的值按通道要求编码，见第 9 节。
- 事件时间和 `occurred_at` 等时间字段使用带时区偏移的 RFC 3339；心跳 `ts` 使用 Unix 秒时间戳。
- 客户端只接受 `wss://` 服务端地址，不接受明文 `ws://`；私有 CA 可按服务端导入。
- WebSocket 地址为 `wss://<server>/api/v1/ws`。
- 握手阶段仍可使用 HTTP 101/401/403/429/500；升级成功后，业务结果通过 JSON 消息表达。
- 客户端请求包含唯一 `request_id`，对应响应必须带回相同值。推送消息不带 `request_id`。
- 请求应设置超时；发送方必须能区分可重试错误和永久错误。
- 敏感字段不得写入日志。TLS 不能防止服务端或代理记录明文凭据。

## 2. 凭证与标识

| 字段 | 所属 | 用途 |
|------|------|------|
| `api_token` | 用户 | 证明用户身份，用于认证和设备注册；可由账密换取 |
| `device_id` | 设备 | 服务端生成的全局唯一设备标识，不是秘密 |
| `ws_token` | 设备 | 后续断线重连时证明设备身份 |
| `push_token` | 设备与推送厂商 | FCM 或国内厂商推送地址，不是 WebSocket 认证凭证 |
| `push_provider` | 设备 | `firebase`、`huawei`、`honor`、`xiaomi`、`oppo`、`vivo`、`meizu` |
| `event.id` | 通知事件 | 全局唯一，WS、补拉和系统 Push 的去重依据 |

服务端应使用密码学安全随机数生成 Token，并优先保存 Token 哈希。`device_id` 可使用带 `dev_` 前缀的 UUID v4，不能使用硬件序列号或 MAC 地址代替。

## 3. 首次认证与设备注册

### 3.1 发现认证方式

客户端建立不带 Token 的 WSS 连接。服务端必须先发送：

```json
{ "v": 1, "type": "auth_required", "method": "token" }
{ "v": 1, "type": "auth_required", "method": "basic" }
```

此连接暂时不能接收业务通知。`reason` 只用于已有凭证失效后的重新认证，可取 `token_expired`、`token_revoked`、`unauthorized`；首次接入省略。

### 3.2 在同一条 WSS 上认证

Token 认证：

```json
{
  "v": 1,
  "type": "authenticate",
  "request_id": "req-auth-1",
  "method": "token",
  "api_token": "dnp_..."
}
```

账密认证：

```json
{
  "v": 1,
  "type": "authenticate",
  "request_id": "req-auth-1",
  "method": "basic",
  "username": "alice",
  "password": "..."
}
```

成功响应：

```json
{
  "v": 1,
  "type": "authenticated",
  "request_id": "req-auth-1",
  "api_token": "dnp_..."
}
```

Token 认证可省略响应中的 `api_token`。账密认证必须返回新取得的 `api_token`，密码只用于本次认证，客户端不保存密码。

### 3.3 在同一条 WSS 上注册设备

```json
{
  "v": 1,
  "type": "register_device",
  "request_id": "req-register-1",
  "platform": "android",
  "push_provider": "huawei",
  "push_token": "...",
  "name": "Pixel 8"
}
```

PC 可省略 `push_provider` 和 `push_token`。推送 Token 尚未就绪时可省略，待取得后补报。

成功响应：

```json
{
  "v": 1,
  "type": "device_registered",
  "request_id": "req-register-1",
  "device_id": "dev_550e8400-e29b-41d4-a716-446655440000",
  "ws_token": "wst_...",
  "user": { "username": "alice", "display_name": "Alice" }
}
```

`user` 可省略。注册成功后，服务端直接认证并绑定**当前连接**，随后进入正常 `hello` 流程；客户端无需关闭后重连。`ws_token` 保存给后续重连使用。

### 3.4 API Token 定期轮换

为避免长期使用的 `api_token` 到期后必须重新认证，支持 `api_token_rotation` capability 的双方可以在已绑定连接上定期轮换用户级 Token。该能力只作用于 `api_token`，不会改变 `device_id`、`ws_token` 或当前连接。

1. 双方在 `hello.capabilities` 中声明 `api_token_rotation`，只有交集包含该能力时才启用。
2. 服务端在旧 Token 到期前主动发送 `api_token_rotated`。轮换周期由服务端决定，客户端不需要定时猜测。
3. 新 Token 签发后立即有效，旧 Token 在 `old_token_grace_seconds` 指定的宽限期内继续有效，用于处理并发请求和短暂断线。
4. 客户端校验消息并**先持久化新 Token，再发送 ACK**。不得在日志中记录 Token。
5. 服务端收到 ACK 后完成本次轮换记录。宽限期结束后，旧 Token 必须失效。

服务端推送示例：

```json
{
  "v": 1,
  "type": "api_token_rotated",
  "rotation_id": "rot_550e8400-e29b-41d4-a716-446655440000",
  "api_token": "dnp_new...",
  "expires_at": "2026-12-18T18:00:00+08:00",
  "old_token_grace_seconds": 30
}
```

客户端确认：

```json
{ "v": 1, "type": "api_token_rotation_ack", "rotation_id": "rot_550e8400-e29b-41d4-a716-446655440000" }
```

`rotation_id` 是本次轮换的唯一标识，ACK 不携带新 Token。重复轮换消息应保持幂等并可重复 ACK。`expires_at` 是新 Token 的 RFC 3339 到期时间；空 Token、空轮换 ID、非法时间或已经过期的 Token 不得替换本地凭证，也不得 ACK。下次认证或重新注册时使用最新保存的 `api_token`。

不支持该 capability 的旧客户端或旧服务端继续使用原有到期重认证流程，不需要断开连接。该扩展向后兼容，协议版本仍为 v1。

## 4. 重连、心跳与补拉

### 4.1 已注册设备重连

客户端连接：

```text
wss://<server>/api/v1/ws?token=<ws_token>
```

服务端验证后先发送 `hello`：

```json
{
  "v": 1,
  "type": "hello",
  "server_time": "2026-12-10T12:00:00+08:00",
  "missed_events": 2,
  "capabilities": ["notification_feedback", "backfill_state", "expiration", "api_token_rotation"]
}
```

客户端回复：

```json
{
  "v": 1,
  "type": "hello",
  "platform": "windows",
  "app_version": "X.Y.Z",
  "capabilities": ["notification_feedback", "backfill_state", "expiration", "api_token_rotation"]
}
```

双方只启用能力交集，未知能力名必须忽略。`missed_events > 0` 时客户端执行补拉。

### 4.2 心跳

服务端每 25 秒发送：

```json
{ "v": 1, "type": "ping", "ts": 1700000000 }
```

客户端回复相同 `ts` 的 `pong`：

```json
{ "v": 1, "type": "pong", "ts": 1700000000 }
```

连续两次未回复可断开连接。心跳只表示连接存活，不证明认证状态。移动端后台暂停心跳不等于设备被注销或凭证失效。

### 4.3 断线补拉

```json
{
  "v": 1,
  "type": "catch_up",
  "request_id": "req-events-1",
  "device_id": "dev_...",
  "since": "2026-12-10T11:59:00+08:00"
}
```

首次补拉可省略 `since`。响应按时间升序返回最多 200 条：

```json
{
  "v": 1,
  "type": "events",
  "request_id": "req-events-1",
  "events": []
}
```

客户端按 `event.id` 去重。服务端应持久化事件后再投递，以支持补拉。

## 5. 实时通知与回执

通知的 `type`、`title`、`tag`、`tags`、`description`、`body`、`url` 展示字段全部可选，详见使用手册[通知展示字段协议](user-guide.zh-CN.md#通知展示字段协议)。

服务端通过已绑定设备的 WSS 下发：

```json
{
  "v": 1,
  "type": "notification",
  "event": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "source": "GitHub",
    "event_type": "pull_request.opened",
    "type": "pull_request",
    "title": "PR #42 opened",
    "tag": "GitHub",
    "tags": ["code-review", "backend"],
    "description": "A new pull request is ready for review.",
    "body": "feat: add mobile support",
    "severity": "Info",
    "timestamp": "2026-12-10T12:00:00+08:00",
    "url": "https://github.com/org/repo/pull/42",
    "raw_payload": null,
    "pid": null,
    "expires_at": null,
    "device_state": null
  }
}
```

`source` 的无负载变体使用字符串：`GitHub`、`GitLab`、`Bitbucket`、`Custom`、`Timer`、`Pomodoro`、`System`。`Poll` 和 `Hook` 携带上下文字段，使用外部标签对象：

```json
{ "Poll": { "endpoint_name": "Team alerts" } }
{ "Hook": { "cli_name": "Kimi Code" } }
```

`severity` 为 `Info`、`Warning`、`Critical`。WS 通道的 `raw_payload` 恒为 `null`。

`tag` 是向后兼容的单标签字段，`tags` 是可选的完整多标签数组。新客户端按 `tag` 后接 `tags` 的顺序展示，去除空字符串并去重；旧客户端会忽略 `tags`，仍只显示 `tag`。新服务端建议同时写入第一个 `tag` 和完整 `tags`，以兼顾新旧客户端。该扩展不改变协议版本。

`expires_at` 到期后，事件仍入库和同步待办，但不再弹窗、发声、滚动字幕或生成系统提醒。`device_state` 主要由补拉使用；当前设备已有 `opened_at` 或 `closed_at` 时仍入库，但不再强提醒。

客户端成功落库或展示后可发送：

```json
{ "v": 1, "type": "ack", "ids": ["550e8400-e29b-41d4-a716-446655440000"] }
```

只有用户明确打开或关闭时才发送回执：

```json
{
  "v": 1,
  "type": "notification_feedback",
  "event_id": "550e8400-e29b-41d4-a716-446655440000",
  "action": "opened",
  "occurred_at": "2026-12-10T12:02:00+08:00"
}
```

`action` 为 `opened` 或 `closed`。超时消失、队列淘汰、程序关闭窗口和进程退出不得发送 `closed`。点击后通知随之消失也只发送 `opened`。断线期间的操作先暂存，重连后发送。服务端按 `(device_id, event_id)` 幂等保存回执，不得混用其他设备状态。

### 待办通知

待办使用 `event_type: "todo"` 并携带：

```json
{
  "id": "todo-123",
  "text": "发布新版本",
  "due_date": "2026-08-01",
  "completed": false
}
```

`todo.id` 是任务的稳定标识；通知的 `event.id` 仍是事件去重标识，状态更新应使用新事件 ID。`completed` 省略时不覆盖本地完成状态。

## 6. 推送 Token 更新与客户端主动注销

FCM 或厂商 Token 轮换后，客户端在可用的已认证 WSS 上补报：

```json
{
  "v": 1,
  "type": "update_push_token",
  "request_id": "req-push-1",
  "device_id": "dev_...",
  "push_provider": "xiaomi",
  "push_token": "..."
}
```

客户端主动注销：

```json
{
  "v": 1,
  "type": "unregister_device",
  "request_id": "req-remove-1",
  "device_id": "dev_..."
}
```

成功响应：

```json
{ "v": 1, "type": "operation_succeeded", "request_id": "req-remove-1" }
```

## 7. 平台注销设备与吊销凭证

平台操作先在服务端持久化生效，再尝试通知在线客户端。服务端发送后以 **1008 Policy Violation** 关闭连接。

吊销检查覆盖连接建立的全部时机：

1. WSS 握手时发现设备或凭证已吊销：直接返回 **401/403**，不升级连接，也不进入 `hello`。
2. 握手已成功、但发送 `hello` 前发现吊销：不得发送 `hello`，改为发送对应的 `device_revoked` 或 `credentials_revoked`，随后以 1008 关闭。
3. `hello` 完成后、在线期间发生吊销：通过现有 WSS 立即发送对应吊销消息，随后以 1008 关闭。

客户端在收到 `hello` 前后都必须能处理这两种吊销消息。

只注销一台设备：

```json
{ "v": 1, "type": "device_revoked", "reason": "deleted" }
```

客户端清除该设备的 `device_id` 和 `ws_token`，停止自动重连；即使 `api_token` 仍有效，也不得未经用户确认自动注册。

吊销用户凭证：

```json
{ "v": 1, "type": "credentials_revoked", "reason": "token_revoked" }
```

客户端清除受影响凭证、停止自动重连并要求用户重新认证。如果因凭证泄露或要求所有设备退出而吊销 `api_token`，服务端应同时吊销由其签发的所有 `ws_token`，并逐条关闭对应连接。

客户端离线时，后续握手和业务请求仍必须被拒绝。不得只依赖吊销消息或停止心跳。

## 8. 统一错误

```json
{
  "v": 1,
  "type": "error",
  "request_id": "req-auth-1",
  "code": "unauthorized",
  "message": "invalid credentials",
  "retryable": false
}
```

无对应请求时可省略 `request_id`。建议错误码：

| 错误码 | 含义 | 客户端处理 |
|------|------|------------|
| `unauthorized` | 凭证无效或已失效 | 停止重试，按认证状态处理 |
| `forbidden` | 设备或操作被禁止 | 不自动重试 |
| `device_revoked` | 设备已注销 | 按第 7 节处理 |
| `invalid_request` | 参数或消息格式错误 | 修改请求，不原样重试 |
| `rate_limited` | 触发频率限制 | 退避后重试 |
| `timeout` | 服务端处理超时 | 按幂等规则处理 |
| `unavailable` | 临时服务异常 | 退避后重试 |
| `internal` | 未知服务端错误 | 退避并记录脱敏日志 |

## 9. 移动端后台推送

移动端前台与 PC 一样使用 WSS。移动端后台或进程被冻结后，使用系统推送。服务端到推送厂商的外部接口不受客户端 WSS 协议限制。

| `push_provider` | 通道 |
|-----------------|------|
| `firebase` | Firebase FCM；iOS 可由 Firebase 转发 APNs |
| `huawei` | 华为 HMS Push |
| `honor` | 荣耀推送 |
| `xiaomi` | 小米推送 |
| `oppo` | OPPO PUSH |
| `vivo` | vivo PUSH |
| `meizu` | 魅族推送 |

App 按设备厂商取得对应 Token 并上报 `push_provider`。服务端根据厂商调用对应平台，保存每个厂商独立的凭据配置。国内 Android 不应假定 FCM 可用。厂商账号、应用审核、密钥和推送额度由部署方配置。

通知数据至少包含：

```json
{
  "v": "1",
  "type": "notification",
  "server_url": "wss://alert.example.com",
  "event": "<完整 NotificationEvent 的 JSON 字符串>"
}
```

FCM data 的值必须为字符串；其他厂商按其数据消息格式封装相同内容。原生层负责过期判断、系统通知展示、用户操作暂存和去重。推送与 WSS 竞态时仍以 `event.id` 去重。

## 10. 完整全流程图

下图同时覆盖首次接入、已注册设备重连、在线通知、移动端离线推送、用户回执和平台吊销。除“服务端 → 推送厂商”使用厂商要求的 HTTPS 接口外，deepNotifier 客户端业务操作均使用 WSS。

```mermaid
sequenceDiagram
    autonumber
    participant App as deepNotifier（PC / 移动端）
    participant Server as 告警服务端
    participant Push as FCM / 国内厂商推送平台

    App->>Server: 配置 wss:// 地址并建立未认证 WSS /api/v1/ws
    Server-->>App: auth_required（token / basic）
    alt Token 认证
        App->>Server: authenticate（request_id，api_token）
    else 账密认证
        App->>Server: authenticate（request_id，username，password）
    end
    Server-->>App: authenticated（相同 request_id；basic 时返回新 api_token）
    App->>Server: register_device（request_id，platform，push_provider，push_token，name）
    Server->>Server: 生成 device_id 与 ws_token，保存设备关系并绑定当前连接
    Server-->>App: device_registered（相同 request_id，device_id，ws_token，user）
    Server-->>App: hello（server_time，missed_events，capabilities）
    App-->>Server: hello（platform，app_version，capabilities）

    opt 双方支持 api_token_rotation
        Server-->>App: api_token_rotated（rotation_id，新 api_token，expires_at，旧 Token 宽限期）
        App->>App: 校验并持久化新 api_token
        App-->>Server: api_token_rotation_ack（rotation_id）
    end

    opt missed_events > 0
        App->>Server: catch_up（request_id，device_id，since）
        Server-->>App: events（相同 request_id，按时间升序，最多 200 条）
        App->>App: 按 event.id 去重、入库并处理补拉状态
    end

    loop 在线期间
        Server-->>App: ping（ts）
        App-->>Server: pong（相同 ts）
    end

    alt 设备在线：实时通知
        Server->>Server: 生成并持久化 NotificationEvent
        Server-->>App: notification（event，WS 通道 raw_payload=null）
        App->>App: 去重、过期判断、入库、弹窗 / 声音 / 系统通知
        App-->>Server: ack（event.id）
    else 移动端离线或进程被冻结
        Server->>Server: 生成并持久化 NotificationEvent
        Server->>Push: 通过厂商 HTTPS 接口发送系统推送
        Push-->>App: FCM / 国内厂商通道投递通知
        App->>App: 原生层去重、过期判断、展示系统通知并暂存回执
        App->>Server: 恢复后使用 ws_token 重连，补拉并上报暂存回执
    end

    opt 用户明确打开或关闭通知
        App-->>Server: notification_feedback（event_id，action，occurred_at）
        Server->>Server: 按 device_id + event_id 幂等保存状态
    end

    alt 平台注销单台设备
        Server->>Server: 先使 device_id 与 ws_token 失效
        Server-->>App: device_revoked（reason）
        Server--xApp: 以 1008 Policy Violation 关闭 WSS
        App->>App: 清除设备凭证并停止自动重连
    else 平台吊销用户凭证
        Server->>Server: 先使 api_token 及需要联动的 ws_token 失效
        Server-->>App: credentials_revoked（reason）
        Server--xApp: 以 1008 Policy Violation 关闭 WSS
        App->>App: 清除受影响凭证并停止自动重连
    else 客户端离线
        Server->>Server: 持久化吊销状态，后续握手与业务请求返回拒绝
    end
```

移动端后台心跳暂停只表示系统生命周期限制，不能作为吊销依据。所有吊销都先在服务端生效，在线消息只负责及时通知。

## 11. 参考实现

```bash
cargo run -p dn-core --example demo_server
curl -X POST localhost:3930/push \
  -H "Content-Type: application/json" \
  -d '{"title":"Deploy finished","body":"Build #42 passed","severity":"Info","expires_at":"2027-01-01T12:00:00+08:00"}'
```

Rust demo 使用内存设备和事件存储，覆盖认证、注册、当前连接绑定、补拉、通知、回执、过期处理和 API Token 定期轮换。默认每 300 秒轮换一次，可用 `DEMO_API_TOKEN_ROTATE_SECS` 调整，设为 `0` 关闭；测试时可设为 `1` 快速观察 `api_token_rotated` 与 ACK。它不实现生产级持久化、真实 FCM/APNs 或国内厂商云端密钥。其他语言示例位于 `docs/examples/remote-server/`，仅覆盖基础本地联调流程。
