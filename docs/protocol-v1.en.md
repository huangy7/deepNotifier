# deepNotifier Client-Server Protocol v1

This is the integration contract between deepNotifier desktop/mobile clients and an alert server. All client business operations use **WSS (TLS-encrypted WebSocket)**; clients no longer switch to HTTPS for authentication, registration, or catch-up. Shared types are defined in `crates/dn-core/src/protocol.rs` and `models.rs`.

## 1. Conventions and channel

- Every WSS JSON message contains the numeric field `"v": 1`; provider data-message values use the encoding required by the channel, as shown in Section 9.
- Event timestamps and time fields such as `occurred_at` use RFC 3339 with a timezone offset; heartbeat `ts` is a Unix timestamp in seconds.
- Server URLs must use `wss://`; cleartext `ws://` is rejected. Private CAs can be imported per server.
- The WebSocket endpoint is `wss://<server>/api/v1/ws`.
- The upgrade handshake may use HTTP 101/401/403/429/500. After the upgrade, business results use JSON messages.
- Every request has a unique `request_id`; its response repeats that value. Server pushes omit it.
- Requests have timeouts, and senders distinguish retryable failures from permanent failures.
- Credentials must be redacted from logs. TLS does not prevent a server or proxy from logging plaintext credentials.

## 2. Credentials and identifiers

| Field | Owner | Purpose |
|-------|-------|---------|
| `api_token` | User | Authenticates the user and device registration; may be obtained with username/password |
| `device_id` | Device | Server-generated globally unique identifier; not a secret |
| `ws_token` | Device | Authenticates subsequent reconnections |
| `push_token` | Device and push provider | FCM or domestic-vendor push address; not a WebSocket credential |
| `push_provider` | Device | `firebase`, `huawei`, `honor`, `xiaomi`, `oppo`, `vivo`, or `meizu` |
| `event.id` | Notification | Globally unique deduplication key for WSS, catch-up, and system push |

Servers generate tokens with cryptographically secure randomness and preferably store token hashes. A `device_id` can be a UUID v4 with a `dev_` prefix; hardware serial numbers and MAC addresses must not be used.

## 3. Initial authentication and registration

### 3.1 Discover authentication

The client opens WSS without a token. The server speaks first:

```json
{ "v": 1, "type": "auth_required", "method": "token" }
{ "v": 1, "type": "auth_required", "method": "basic" }
```

No business notifications are sent yet. The optional `reason` (`token_expired`, `token_revoked`, or `unauthorized`) is used only for reauthentication; initial discovery omits it.

### 3.2 Authenticate on the same WSS connection

Token authentication:

```json
{
  "v": 1,
  "type": "authenticate",
  "request_id": "req-auth-1",
  "method": "token",
  "api_token": "dnp_..."
}
```

Username/password authentication:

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

Success:

```json
{
  "v": 1,
  "type": "authenticated",
  "request_id": "req-auth-1",
  "api_token": "dnp_..."
}
```

Token authentication may omit `api_token` in the response. Basic authentication must return it. The client never stores the password.

### 3.3 Register on the same WSS connection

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

Desktop clients may omit `push_provider` and `push_token`. Mobile clients may register without a push token and update it when it becomes available.

Success:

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

`user` is optional. Registration authenticates and binds the **current connection**, then enters the normal `hello` flow without reconnecting. `ws_token` is saved for future reconnections.

### 3.4 Periodic API token rotation

To avoid forcing reauthentication whenever a long-lived `api_token` expires, peers supporting the `api_token_rotation` capability can rotate the user-level token over an already bound connection. This capability affects only `api_token`; `device_id`, `ws_token`, and the current connection remain unchanged.

1. Both peers advertise `api_token_rotation` in `hello.capabilities`; rotation is enabled only when both support it.
2. Before the old token expires, the server proactively sends `api_token_rotated`. The server owns the rotation schedule, so the client does not need to guess when to request a replacement.
3. The new token is valid immediately. The old token remains valid for `old_token_grace_seconds` to cover concurrent requests and brief disconnects.
4. The client validates the message and **persists the new token before sending the ACK**. Tokens must not be logged.
5. The server records the ACK as confirmation of the rotation. The old token becomes invalid when the grace period ends.

Server push:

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

Client acknowledgement:

```json
{ "v": 1, "type": "api_token_rotation_ack", "rotation_id": "rot_550e8400-e29b-41d4-a716-446655440000" }
```

`rotation_id` uniquely identifies the rotation, and the ACK does not contain the new token. Duplicate rotation messages are idempotent and may be acknowledged again. `expires_at` is the new token's RFC 3339 expiration time. Empty tokens or rotation IDs, invalid timestamps, and already expired tokens must not replace local credentials or receive an ACK. Subsequent authentication or registration uses the latest saved `api_token`.

Legacy peers without this capability retain the existing expiration and reauthentication flow without disconnecting. This additive extension remains protocol v1.

## 4. Reconnection, heartbeat, and catch-up

### 4.1 Reconnect a registered device

```text
wss://<server>/api/v1/ws?token=<ws_token>
```

The server validates the token and sends `hello` first:

```json
{
  "v": 1,
  "type": "hello",
  "server_time": "2026-12-10T12:00:00+08:00",
  "missed_events": 2,
  "capabilities": ["notification_feedback", "backfill_state", "expiration", "api_token_rotation"]
}
```

The client answers:

```json
{
  "v": 1,
  "type": "hello",
  "platform": "windows",
  "app_version": "X.Y.Z",
  "capabilities": ["notification_feedback", "backfill_state", "expiration", "api_token_rotation"]
}
```

Only the capability intersection is enabled; unknown names are ignored. When `missed_events > 0`, the client catches up.

### 4.2 Heartbeat

The server sends `ping` every 25 seconds and the client returns `pong` with the same `ts`:

```json
{ "v": 1, "type": "ping", "ts": 1700000000 }
{ "v": 1, "type": "pong", "ts": 1700000000 }
```

Two unanswered pings may close the connection. Heartbeats prove only connection liveness, not authentication state. A suspended mobile app must not be treated as revoked merely because its heartbeat stops.

### 4.3 Catch up

```json
{
  "v": 1,
  "type": "catch_up",
  "request_id": "req-events-1",
  "device_id": "dev_...",
  "since": "2026-12-10T11:59:00+08:00"
}
```

The initial request may omit `since`. The response contains at most 200 events in chronological order:

```json
{
  "v": 1,
  "type": "events",
  "request_id": "req-events-1",
  "events": []
}
```

Clients deduplicate by `event.id`. Servers should persist events before delivery so they remain available for catch-up.

## 5. Notifications and feedback

The `type`, `title`, `tag`, `tags`, `description`, `body`, and `url` display fields are all optional. See [Notification Display Fields](user-guide.md#notification-display-fields) in the user guide.

The server sends a notification over the device-bound WSS connection:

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

Source variants without payloads are strings: `GitHub`, `GitLab`, `Bitbucket`, `Custom`, `Timer`, `Pomodoro`, and `System`. `Poll` and `Hook` carry context fields and use externally tagged objects:

```json
{ "Poll": { "endpoint_name": "Team alerts" } }
{ "Hook": { "cli_name": "Kimi Code" } }
```

`severity` is `Info`, `Warning`, or `Critical`. `raw_payload` is always null on WSS.

`tag` is the backward-compatible single-label field, while `tags` is the optional full multi-label array. New clients display `tag` first followed by `tags`, ignoring empty strings and duplicates. Legacy clients ignore `tags` and continue to display only `tag`. New servers should populate both the first `tag` and the complete `tags` array to serve both generations. This additive extension does not change the protocol version.

Expired events are stored and may update todos, but produce no popup, sound, marquee, or system alert. Catch-up events already opened or closed on the current device are stored without another alert.

After storing or displaying an event, the client may send:

```json
{ "v": 1, "type": "ack", "ids": ["550e8400-e29b-41d4-a716-446655440000"] }
```

Only explicit user interaction produces feedback:

```json
{
  "v": 1,
  "type": "notification_feedback",
  "event_id": "550e8400-e29b-41d4-a716-446655440000",
  "action": "opened",
  "occurred_at": "2026-12-10T12:02:00+08:00"
}
```

`action` is `opened` or `closed`. Timeout expiry, queue eviction, programmatic closure, and process exit must not emit `closed`. A click that also removes a notification emits only `opened`. Offline interactions are queued until reconnect. Servers persist feedback idempotently by `(device_id, event_id)` and never reuse another device's state.

### Todo notifications

A todo uses `event_type: "todo"` and a `todo` object:

```json
{
  "id": "todo-123",
  "text": "Release a new version",
  "due_date": "2026-08-01",
  "completed": false
}
```

`todo.id` is the stable task identifier; `event.id` remains the notification deduplication key. State updates use new event IDs. An omitted `completed` field does not overwrite local completion state.

## 6. Push-token updates and client-initiated unregistration

When an FCM or vendor token rotates, the client updates it over an authenticated WSS connection:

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

Client-initiated unregistration:

```json
{
  "v": 1,
  "type": "unregister_device",
  "request_id": "req-remove-1",
  "device_id": "dev_..."
}
```

Success:

```json
{ "v": 1, "type": "operation_succeeded", "request_id": "req-remove-1" }
```

## 7. Server-initiated revocation

The server persists revocation before notifying online clients. It closes with **1008 Policy Violation** after sending the message.

Revocation is checked at every connection stage:

1. If revocation is detected during the WSS handshake, return **401/403** without upgrading or entering `hello`.
2. If the handshake succeeded but revocation is detected before `hello`, do not send `hello`; send `device_revoked` or `credentials_revoked` instead, then close with 1008.
3. If revocation occurs after `hello` while the client is online, send the corresponding message over the existing WSS connection, then close with 1008.

Clients must handle both revocation messages whether or not `hello` has already been received.

Only one device is unregistered:

```json
{ "v": 1, "type": "device_revoked", "reason": "deleted" }
```

The client clears that device's `device_id` and `ws_token` and stops reconnecting. Even if `api_token` remains valid, it must not register again without explicit user confirmation.

User credentials are revoked:

```json
{ "v": 1, "type": "credentials_revoked", "reason": "token_revoked" }
```

The client clears affected credentials, stops reconnecting, and asks the user to authenticate. When an `api_token` is revoked because of compromise or a global logout, the server should also revoke every `ws_token` issued under it and close all associated connections.

Offline clients are rejected on subsequent handshakes and business requests. Revocation must not depend on message delivery or heartbeat cessation.

## 8. Errors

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

`request_id` may be omitted when no request is associated. Recommended codes:

| Code | Meaning | Client behavior |
|------|---------|-----------------|
| `unauthorized` | Invalid or expired credentials | Stop retrying and follow authentication state |
| `forbidden` | Device or operation forbidden | Do not automatically retry |
| `device_revoked` | Device unregistered | Follow Section 7 |
| `invalid_request` | Invalid message or parameters | Correct the request instead of retrying it |
| `rate_limited` | Rate limit reached | Retry with backoff |
| `timeout` | Server processing timeout | Follow idempotency rules |
| `unavailable` | Temporary service failure | Retry with backoff |
| `internal` | Unknown server failure | Back off and log redacted diagnostics |

## 9. Mobile background push

Foreground mobile clients use WSS just like desktop clients. Suspended or terminated mobile apps use system push. The external server-to-provider interface is outside the client WSS protocol.

| `push_provider` | Channel |
|-----------------|---------|
| `firebase` | Firebase FCM; iOS may be forwarded through APNs |
| `huawei` | Huawei HMS Push |
| `honor` | Honor Push |
| `xiaomi` | Xiaomi Push |
| `oppo` | OPPO PUSH |
| `vivo` | vivo PUSH |
| `meizu` | Meizu Push |

The app obtains the device vendor's token and reports `push_provider`. The server selects the matching platform and keeps independent credentials for each provider. Domestic Android deployments must not assume FCM is available. Provider accounts, app review, keys, and quotas are deployment responsibilities.

Push data contains at least:

```json
{
  "v": "1",
  "type": "notification",
  "server_url": "wss://alert.example.com",
  "event": "<the complete NotificationEvent as a JSON string>"
}
```

FCM data values are strings; other providers wrap the same content in their data-message format. Native code handles expiration, system notification presentation, queued user feedback, and deduplication. WSS/push races are resolved by `event.id`.

## 10. Complete end-to-end flow

This diagram covers initial onboarding, registered-device reconnection, live notifications, offline mobile push, user feedback, and server-initiated revocation. All deepNotifier client business operations use WSS; only the external server-to-push-provider interface uses the provider's HTTPS API.

```mermaid
sequenceDiagram
    autonumber
    participant App as deepNotifier (desktop / mobile)
    participant Server as Alert server
    participant Push as FCM / domestic vendor push

    App->>Server: Configure wss:// URL and open unauthenticated WSS /api/v1/ws
    Server-->>App: auth_required (token / basic)
    alt Token authentication
        App->>Server: authenticate (request_id, api_token)
    else Username/password authentication
        App->>Server: authenticate (request_id, username, password)
    end
    Server-->>App: authenticated (same request_id; new api_token for basic)
    App->>Server: register_device (request_id, platform, push_provider, push_token, name)
    Server->>Server: Generate device_id/ws_token, persist device, bind current connection
    Server-->>App: device_registered (same request_id, device_id, ws_token, user)
    Server-->>App: hello (server_time, missed_events, capabilities)
    App-->>Server: hello (platform, app_version, capabilities)

    opt Both peers support api_token_rotation
        Server-->>App: api_token_rotated (rotation_id, new api_token, expires_at, old-token grace)
        App->>App: Validate and persist the new api_token
        App-->>Server: api_token_rotation_ack (rotation_id)
    end

    opt missed_events > 0
        App->>Server: catch_up (request_id, device_id, since)
        Server-->>App: events (same request_id, chronological, at most 200)
        App->>App: Deduplicate by event.id, store, and apply catch-up state
    end

    loop While online
        Server-->>App: ping (ts)
        App-->>Server: pong (same ts)
    end

    alt Online: live notification
        Server->>Server: Generate and persist NotificationEvent
        Server-->>App: notification (event, raw_payload=null on WSS)
        App->>App: Deduplicate, check expiry, store, and alert
        App-->>Server: ack (event.id)
    else Mobile app offline or suspended
        Server->>Server: Generate and persist NotificationEvent
        Server->>Push: Send system push through the provider HTTPS API
        Push-->>App: Deliver through FCM or the domestic vendor channel
        App->>App: Native deduplication, expiry check, system notification, queued feedback
        App->>Server: Reconnect with ws_token, catch up, and submit queued feedback
    end

    opt User explicitly opens or dismisses a notification
        App-->>Server: notification_feedback (event_id, action, occurred_at)
        Server->>Server: Persist state idempotently by device_id + event_id
    end

    alt Server unregisters one device
        Server->>Server: Invalidate device_id and ws_token first
        Server-->>App: device_revoked (reason)
        Server--xApp: Close WSS with 1008 Policy Violation
        App->>App: Clear device credentials and stop reconnecting
    else Server revokes user credentials
        Server->>Server: Invalidate api_token and linked ws_token values first
        Server-->>App: credentials_revoked (reason)
        Server--xApp: Close WSS with 1008 Policy Violation
        App->>App: Clear affected credentials and stop reconnecting
    else Client is offline
        Server->>Server: Persist revocation and reject subsequent handshakes and requests
    end
```

A suspended mobile heartbeat represents an OS lifecycle restriction, not revocation. Every revocation takes effect on the server first; online messages only provide immediate notification.

## 11. Reference implementation

```bash
cargo run -p dn-core --example demo_server
curl -X POST localhost:3930/push \
  -H "Content-Type: application/json" \
  -d '{"title":"Deploy finished","body":"Build #42 passed","severity":"Info","expires_at":"2027-01-01T12:00:00+08:00"}'
```

The Rust demo uses in-memory devices and events and covers authentication, registration, current-connection binding, catch-up, notifications, feedback, expiration, and periodic API token rotation. Rotation defaults to every 300 seconds; set `DEMO_API_TOKEN_ROTATE_SECS` to change it, use `0` to disable it, or use `1` to observe `api_token_rotated` and its ACK quickly. It does not implement production persistence or real FCM/APNs/domestic-provider cloud credentials. Other language examples under `docs/examples/remote-server/` retain the basic local-integration flow.
