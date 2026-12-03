# deepNotifier User Guide

[中文](user-guide.zh-CN.md) | [English](user-guide.md)

## Introduction

deepNotifier is a desktop notification daemon for developers. It receives notifications via Webhooks (push) and polling (pull), and provides sound, voice announcement, scrolling marquee, and toast popup alerts. Built-in Pomodoro timer and task management help you stay focused without missing important notifications.

**Supported platforms**: Windows / macOS / Linux / Android (iOS: build it yourself)

---

## Installation & Launch

### Installation

Download the installer for your platform from the [Releases](https://github.com/najiejune/deepNotifier/releases) page:

| Platform | Package format |
|----------|----------------|
| Windows | `.msi` / `.exe` |
| macOS | `.dmg` |
| Linux | `.deb` / `.rpm` / `.AppImage` |

### Launch

After installation, double-click the app icon to launch. The app appears in the system tray, and the main window opens automatically.

The tray menu provides three options:
- **Show deepNotifier** — bring up the main window
- **Do Not Disturb** — quickly toggle DND mode
- **Quit** — fully exit the app

---

## Main Interface Overview

```
┌──────────────────────────────────────────────────┐
│  📻 deepNotifier │ [Mode]               ─  □  ✕  │  ← custom title bar
├────────┬─────────────────────────────────────────┤
│ Notification Center │                             │
│ Todo Tasks │             Content Area             │
│ Settings   │                                       │
└────────┴─────────────────────────────────────────┘
```

- **Left navigation bar**: entries to the three pages — Notification Center, Todo Tasks, Settings
- **Title bar**: the app name is shown on the left (width aligned with the sidebar, the divider continues the right border of the navigation bar below); window control buttons are on the right. The mode status button sits to the right of the divider
- **Close button**: hides to the tray by default instead of quitting the app

---

## Notification Center (Home)

The home page shows recent notifications in reverse chronological order. New notifications appear in real time with a brief highlight animation.

- **DND**: toggle Do Not Disturb mode
- **Search**: search notification titles and content
- **Filters**: filter by severity, source, or date range
- **Clear All**: delete all notification history

---

## Notification Source Configuration

### Method 1: Local Webhook Server (Subscription Mode)

The app runs a local HTTP server that receives webhook events from GitHub / GitLab / Bitbucket / custom sources.

#### Configuration Steps

1. Go to **Settings → Notification Subscription → Local Webhook Server**
2. Enable "Enable Local Webhook Server"
3. Set the port (default `3927`)
4. (Optional) Set a secret for signature verification
5. Select the event types to receive

#### GitHub Webhook Configuration

Add the following in your GitHub repository's **Settings → Webhooks**:

| Field | Value |
|-------|-------|
| Payload URL | `http://<yourIP>:3927/webhook/github` |
| Content type | `application/json` |
| Secret | The secret you set in deepNotifier |
| Events | As needed (push, pull_request, issues, etc.) |

#### GitLab Webhook Configuration

Add the following in your GitLab project's **Settings → Webhooks**:

| Field | Value |
|-------|-------|
| URL | `http://<yourIP>:3927/webhook/gitlab` |
| Secret Token | The secret you set in deepNotifier |
| Triggers | As needed (Push, Merge Request, Issues, etc.) |

#### Bitbucket Webhook Configuration

Add the following in your Bitbucket repository's **Settings → Webhooks**:

| Field | Value |
|-------|-------|
| URL | `http://<yourIP>:3927/webhook/bitbucket` |
| Secret | The secret you set in deepNotifier |
| Events | As needed (repo:push, pullrequest:created, etc.) |

#### Custom Webhook

Send any JSON to `/webhook/custom`; the title and body are extracted via dot-separated paths:

```bash
curl -X POST http://localhost:3927/webhook/custom \
  -H "Content-Type: application/json" \
  -d '{"title":"Deploy finished","body":"Build #42 passed","severity":"Info"}'
```

You can customize the title field path, body field path, and severity level in Settings.

> If deepNotifier is deployed locally, you need a tunneling tool (such as ngrok) to expose the local port to the public internet.

### Method 2: Notification Polling (Pull Mode)

Periodically fetches data from specified HTTP endpoints, detects changes via content hashing, and sends notifications.

#### Configuration Steps

1. Go to **Settings → Notification Polling**
2. Enable "Enable Notification Polling"
3. Click "Add Endpoint"
4. Fill in the endpoint details:
   - **Endpoint Name**: a recognizable name
   - **URL**: the API address
   - **Interval (seconds)**: polling frequency
   - **Request Method**: GET or POST
   - **Request Headers**: custom HTTP headers
   - **POST Body**: request payload (for POST method)

### Method 3: CLI Hook (AI Coding Assistants)

Injects hook configurations into CLI AI assistants so their events are pushed to deepNotifier and shown as normal notifications (toast / marquee / sound).

**Supported tools**: Claude Code, Codex, OpenCode, Gemini CLI, Google Antigravity (App / CLI / IDE), Kiro, CodeBuddy, WorkBuddy (desktop), Qoder, Kimi Code, DeepSeek Harness (dsh).

> **Google Antigravity note**: deepNotifier detects the `agy` command, standard App/IDE installation paths, and the Antigravity-specific data directories. It writes only the `deepnotifier` block in `~/.gemini/config/hooks.json`; Gemini CLI's separate `~/.gemini/settings.json` is never modified. One global Antigravity Hook configuration applies to the App, CLI and IDE. The adapter uses PreInvocation to cache `lastUserInput`, Stop for completion alerts, and PreToolUse/PostToolUse for approval-timeout alerts. It maps `conversationId`, `workspacePaths` and `toolCall` into deepNotifier's common session context. Commands return Antigravity's required JSON responses; PreToolUse returns `allow`, which delegates the decision without auto-approving the operation. Windows hooks use built-in PowerShell rather than requiring Node.js. Restart running Antigravity surfaces and start a new conversation after installation or removal.

> **WorkBuddy desktop note**: deepNotifier detects the standard Windows/macOS installation paths and `WORKBUDDY_INSTALL_DIR`. Hooks go to the active WorkBuddy `settings.json`: `~/.workbuddy-ai/settings.json` for current versions, `~/.workbuddy/settings.json` for legacy installations, or `$WORKBUDDY_CONFIG_DIR/settings.json` when explicitly configured. The legacy directory alone is not treated as the active config because it may contain only toolchain binaries. WorkBuddy uses Stop, Notification, UserPromptSubmit, PreToolUse and PostToolUse events. After installing or uninstalling, restart WorkBuddy, review/allow the changed Hooks in its Hooks management page, and start a new task. If `disableAllHooks` is enabled, installation stops with an error instead of silently installing inactive Hooks. Uninstall removes deepNotifier-owned entries from both current and legacy config files while preserving other settings and Hooks.

> **DeepSeek Harness note**: dsh has no static hook config; deepNotifier mounts the official `@deepseek-ai/dsh-hooks-claude-code` bridge via an `insert` entry in `~/.dsh/cordis.patch.yml` (pointed at a managed `hooks.json`) and runs `dsh plugin --profile <name> add ...` for each existing profile to install the bridge package together with its peer `@deepseek-ai/dsh-hook-protocol` (dsh profiles disable pnpm's autoInstallPeers, and the protocol package is not in the runtime tree, so it must be installed explicitly or the bridge fails to activate). If no `dsh` binary is on PATH, the CLI is invoked through `npx -y @deepseek-ai/dsh` instead; `pnpm` is required (`dsh plugin` forwards to it) and is installed automatically via `npm i -g pnpm` when missing. The bridge version is matched to the installed dsh version (falling back to the `@next` dist-tag), because the bridge's `latest` tag can lag the runtime. The patch mount is only written after the bridge package installed successfully into every profile — mounting an unresolvable plugin would make dsh fail to boot. Uninstalling removes the mount, the managed `hooks.json`, and the bridge package from each profile. **`dsh` must be running before both installation and uninstallation**; otherwise the operation returns an error without changing the configuration. **Restart `dsh` after installing/uninstalling** — it reads the config once at startup. The bridge has no Notification event, so approval alerts come from PreToolUse/PostToolUse only. After upgrading dsh, reinstall the hook so the bridge version is re-matched.

#### How It Works

1. deepNotifier writes hook entries into each CLI tool's own config file (e.g. `~/.claude/settings.json`, `~/.codex/config.toml`)
2. When an event fires inside the CLI, the hook POSTs it to `http://localhost:<port>/hook/cli`
3. deepNotifier turns it into a notification through your configured channels

Notification titles always contain the CLI name, with optional project name and latest prompt controlled by separate switches. If no prompt has been captured yet, the prompt portion is omitted. Multiline prompts are collapsed to one line and long prompts are truncated; prompt-capture events do not raise notifications themselves. Reinstall the CLI's Hook and restart that CLI after upgrading to this behavior.

#### Configuration Steps

1. Go to **Settings → CLI Hook**, which opens on the **CLI Connections** tab
2. The top **Enable CLI Hook Notifications** switch controls whether CLI event alerts are received
3. In the **CLI Tools** list, review the independent badges (CLI ✓/✗ = detected/missing; Hook ✓/—/! = connected/not connected/error), then:
   - Click **Install** / **Uninstall** on a single tool, or
   - Select multiple tools and use **Install Selected**; **Uninstall All** removes every injected Hook
4. Individual and batch installation enable Hook notifications; the tool detail shows its **config file path** and **events injected**
5. Switch to **CLI Alerts** to configure event alerts, notification content, and approval timeouts

#### Automatic Discovery and Reminders

deepNotifier recognizes supported CLIs through commands on PATH and their configuration directories; WorkBuddy desktop is also detected through its standard installation paths. The first scan runs about 10 seconds after startup, followed by one scan per hour. Opening **Settings → CLI Hook** triggers an immediate rescan.

When an installed CLI does not have its Hook configured, a combined reminder card appears:

- **Install Hook**: enables Hook support, installs the selected CLI Hooks, and opens their settings after success.
- **Later**: suppresses the reminder for 7 days.
- **Don't remind**: permanently disables proactive reminders for that CLI, including after uninstalling and reinstalling it.
- Clicking the card itself opens **Settings → CLI Hook** and highlights the corresponding CLI entries.

#### Event Notifications

Under **Settings → CLI Hook → CLI Alerts**, three consistent event cards cover **Task Completed (Stop)**, **Needs Attention (Notification)**, and **Approval Timeout**. Each provides independent **popup / sound / marquee** switches. A channel fires only when both its global switch under **Settings → Notification Alerts** and its event switch here are enabled; globally disabled channels are labelled, and the header links directly to the global settings. The rules apply to every connected CLI, but Notification only fires for CLIs that emit that event (currently Antigravity and DeepSeek do not).

Approval Timeout is enabled from its card header. Once enabled, set a 5–3600 second delay and its delivery channels. Sound selection and preview move to a separate row to avoid layout shifts. Every event card has **Test Alert**, which uses the real delivery pipeline and records the test in notification history. Popup duration, sound volume, TTS, and marquee appearance remain centralized under Notification Alerts:

| Event | When it fires |
|-------|---------------|
| **Stop** | The CLI finishes a turn |
| **Notification** | The CLI raises a notification that needs your attention |

#### Notification Content

Use the switches under **Settings → CLI Hook → CLI Alerts → Notification Content** to choose which context appears in titles. A live title preview updates immediately when either switch changes:

- **Project Name**: show the event's project name or the final segment of its project path; off by default.
- **Latest Prompt**: show the latest user prompt, collapsed to one line and truncated; on by default.

The CLI name is always shown. With both switches off, the title contains only the CLI name. The body remains the event message or default event description.

#### Approval Timeout Alert

CLI tools pause and wait for your approval before running commands. Enable "Approval Timeout Alert" and set a duration (seconds): if an approval stays pending longer than that, deepNotifier alerts you.

> Clicking the body of a toast card focuses the terminal the notification came from.

---

## Notification Alert Methods

Configure under **Settings → Notification Alerts**, using the **Popup Notifications**, **Sound & Voice**, and **Scrolling Subtitle** tabs. The maximum history size is under **Settings → General**.

### Sound Alert

Plays a sound when a notification arrives.

- **Sound file**: 4 built-in sounds — ping, chime, bell, alarm
- **Volume**: 0% ~ 100%, shared by sound effects and voice announcements

### Voice Announcements (TTS, Windows only)

Reads the notification title and body aloud. This option is off by default, and the default engine is **Windows System TTS**.

- **Windows System TTS**: uses a local voice already installed in Windows, with no model download. Manage voices under Windows **Settings → Time & language → Speech**.
- **Kokoro-82M (Offline)**: runs a Chinese-English INT8 model locally through sherpa-onnx. Selecting it for the first time opens a confirmation dialog; the approximately 132 MB package is downloaded from the official sherpa-onnx GitHub release only after you click **Confirm download**.
- The settings page always shows the Kokoro package as **not installed / downloading / installing / installed / failed**, including download progress and retry after failure. Once installed, speech synthesis works entirely offline.
- Both engines support preview. Kokoro cannot preview or announce notifications until its offline package is installed.

### Scrolling Marquee

When a notification arrives, a scrolling marquee bar appears at the top or bottom of the screen.

- Multi-monitor support: displayed independently on each screen
- The marquee bar is transparent and always-on-top, and does not block mouse operations
- Multi-track (danmaku-style): up to 3 tracks scrolling different notifications simultaneously; the bar height adapts to the actual number of active notifications
- Notifications arriving at the same time are automatically queued and played in turn without overlapping; Critical notifications immediately preempt the display, and interrupted notifications automatically resume afterwards
- Appearance can be fine-tuned under **Settings → Notification Alerts → Scrolling Subtitle**

### Toast Popup Notification

When a notification arrives, an in-app Bitbucket-style popup card appears in the corner of the screen. Operating system native notifications (Windows Toast / macOS / Linux libnotify) are no longer used.

- Light blue background (`#DEEBFF`), semi-transparent (the opacity reuses the marquee opacity setting)
- Pure SVG severity icons: Info / Warning / Critical
- Shown in the corner of the screen work area, without covering the taskbar
- Multiple notifications are automatically queued and shown in turn; click ✕ to close manually

Popup display duration is configured per severity level (**Settings → Notification Alerts → Popup Notifications**):

| Severity | Default duration |
|----------|------------------|
| Info | 10 seconds |
| Warning | 10 seconds |
| Critical | 0 seconds |

> A duration of 0 means the card never auto-dismisses and can only be closed manually via ✕.

---

## Do Not Disturb (DND) Mode

Suppress alerts during specified time periods.

### Manual Toggle

- Click the "DND" button in the title bar
- Or use the "Do Not Disturb" option in the tray menu

### Scheduled Plans

Go to **Settings → Do Not Disturb** to add plans:

1. Enable "Enable DND Mode"
2. Click "Add Schedule"
3. Configure:
   - **Name**: e.g. "Lunch Break", "Evening"
   - **Time Range**: start time ~ end time
   - **Active Days**: select Monday through Sunday

> Note: when DND mode is on, sound, voice announcements, scrolling marquee, and toast popups are muted together. Notifications are still received normally and stored in the history.

---

## Marquee Settings

Go to **Settings → Notification Alerts → Scrolling Subtitle**:

| Setting | Description | Default |
|---------|-------------|---------|
| Preview | Live preview of the marquee effect when enabled | Off |
| Presets | 5 one-click styles | — |
| Position | Top or bottom of the screen | Top |
| Duration | Seconds each message displays on each track | 30 |
| Tracks | Maximum number of marquee messages scrolling simultaneously (1~3); idle tracks take no screen space | 2 |
| Speed | Scrolling speed | 100 |
| Height | Height of a single track (pixels); total bar height = height × current number of notifications | 40 |
| Font | 9 Chinese/English fonts available | System Sans |
| Font Size | Text size (pixels) | 16 |
| Prefix/Suffix Icons | Emoji decorations before and after the text | — |
| Background Color | Supports transparency (enter `transparent`) | `#1e3a5f` |
| Text Color | — | `#ffffff` |
| Background Opacity | 0% ~ 100%; larger values make the background more transparent while the text stays opaque; 100% means a fully transparent background | 10% |

### Presets

| Preset | Style |
|--------|-------|
| Poster | Dark background + red text + Impact font |
| Anime & Games | Purple background + gold text + ZCOOL font |
| Business | Deep blue background + white text + Noto Serif |
| Cute | Pink background + magenta text + Comic Sans |
| Minimal Transparent | Transparent background + white text + Noto Sans |

Modifying any parameter of a preset counts as a custom style.

---

## Pomodoro Settings

Go to **Settings → Pomodoro** to configure the global parameters of the Pomodoro technique.

The Pomodoro timer follows a **Work → Short Break → Work → Short Break → ... → Long Break** phase structure that loops automatically. It is tied to tasks: every completed work round adds one 🍅 to the current task. Counts are persisted with their tasks, so changing pages or restarting the app does not lose them.

| Setting | Description | Default |
|---------|-------------|---------|
| Work Duration | Minutes of focused work per round | 25 |
| Short Break Duration | Minutes of a short break | 1 |
| Long Break Duration | Minutes of a long break | 0 (long break disabled) |
| Rounds | Number of short-break rounds before a long break | 4 |
| Sound | Sound played when the timer ends | chime |
| Auto-start Break | Automatically start the break countdown after work ends | Off |
| Auto-start Work | Automatically start the work countdown after a break ends | Off |

> A long break duration of 0 skips the long break, leaving only the work → short-break loop. With both auto-starts enabled, the Pomodoro timer runs continuously without manual operation.

---

## Pomodoro & Task Management

Go to the **Todo Tasks** page:

### Task Management

1. Enter a task in the "Task List" and press Enter or click "Add Task"
2. A due date can be set
3. Filtering supported: All / Today / This Week
4. Click a task to set it as the current focus target

### Configuring the Pomodoro Timer

Click the edit button next to a task to configure its Pomodoro parameters (work duration, short break duration, long break duration, rounds). Global defaults are configured under **Settings → Pomodoro**.

### Action Buttons

| Button | Function |
|--------|----------|
| ▶ Start | Start the timer |
| ⏸ Pause | Pause the timer |
| ▶ Resume | Resume the timer |
| ⏹ Stop | Finish early (does not count towards the pomodoro count) |

If you click "Finish Early" midway, this round does not count towards the pomodoro count. Only a naturally completed timer adds a 🍅 to the current task.

---

## General Settings

Go to **Settings → General**:

| Setting | Description |
|---------|-------------|
| Language | English / 中文 (instant UI switching) |
| Max History | Maximum stored notifications; records are persisted in `history.json` under the config directory and restored after restarts or upgrades; each notification source is controlled by its own settings page |
| Run on Startup | Automatically run when the system starts |
| Minimize to Tray | Minimize to the tray instead of the taskbar |
| Close to Tray | Close button hides to the tray instead of quitting |

---

## Todo Notifications

A todo is a special notification received through **Notification Polling, Local Webhook Server, or Remote WebSocket Subscription**. There are no separate todo pull/push settings.

Webhook and polling accept this single-todo format:

```json
{
  "type": "todo",
  "id": "todo-123",
  "title": "Release the new version",
  "body": "Publish after verifying the installer",
  "due_date": "2026-08-01"
}
```

Polling also accepts the legacy `{ "todos": [...] }` array. Webhooks can be sent to `/webhook/custom` or `/todos`. For remote WebSocket, use `event_type: "todo"` and put `id`, `text`, `due_date`, and optional `completed` in the event's `todo` object. Repeated todo IDs update the existing task instead of adding duplicates.

Under **Settings → Pomodoro**, “Automatically add received todos to the todo list” controls todo-list insertion for every source and is on by default. Notifications and history are still recorded when it is off.

On upgrade, legacy todo polling endpoints are migrated to Notification Polling automatically. A previously enabled `3928/todos` server remains available as a hidden compatibility endpoint; new configurations should use the unified local Webhook server.

---

## Mobile (Android / iOS)

deepNotifier ships an Android / iOS client that acts as a "pocket receiver", so you get alerts even when away from your desk.

### Feature Scope

The mobile client keeps the core experience:

- Alert receiving (real-time over WebSocket + catch-up after reconnect)
- System notifications (via the OS notification shade)
- Notification history, search, filters and a detail view
- Lightweight todo tasks, including automatic ingestion from received alerts
- System notification permission and language settings
- Android voice announcements using the system TextToSpeech engine or the optional Kokoro-82M offline model

On Android, open **Settings → Notification Alerts** to enable voice announcements, select an engine and preview it. System TTS uses the device's installed speech engine and voice data. Selecting Kokoro before its package is installed opens a confirmation dialog; the approximately 132 MB archive is downloaded only after confirmation. Installation state, download progress and errors are shown in the same section. Both engines follow the app volume and DND state, and remote WebSocket alerts use the same speech path as local events.

The mobile client uses bottom navigation and a simplified settings hierarchy. Desktop-only features are not available: local Webhook/Todo listeners, notification/todo polling, Pomodoro, app-specific DND schedules, scrolling marquee, toast popup cards, CLI Hook management and custom sounds. CLI alerts produced by a desktop can still be relayed to mobile through the remote server. Mobile startup ignores any enabled local listeners or pollers left in a migrated desktop configuration.

### How It Works

The mobile app actively connects to an alert server you run yourself (protocol: see [protocol-v1.md](protocol-v1.md)):

- **Foreground**: alerts arrive in real time over WebSocket
- **Background**: the operating system may suspend the app and its WebSocket. The standard mobile build currently requires returning to the foreground to reconnect and catch up.

The native FCM/APNs background bridge is still a template under `src-tauri/mobile-bridge/`; it is not included in the standard Android APK. Do not rely on the current APK for killed-process delivery. Completing background delivery requires Firebase/APNs credentials, native bridge integration and server-side push support.

Protocol outline for the current foreground client: `POST /api/v1/devices` to register → WebSocket `/api/v1/ws?token=...` for the live channel → `GET /api/v1/events` for catch-up.

### Installation

| Platform | Notes |
|----------|-------|
| Android | Dev APK (debug-signed): allows cleartext HTTP for LAN debugging; release builds disallow cleartext HTTP, so the server needs TLS |
| iOS | Build it yourself on macOS (see the [build guide](build-guide.md)) |

### Remote WebSocket Subscription

With a remote subscription, **deepNotifier actively connects to a server that you deploy**, and that server pushes alerts over the persistent connection. On desktop, go to **Settings → Notification Subscription → Remote WebSocket Subscription**; mobile shows the same configuration directly under **Settings → Notification Subscription**. deepNotifier does not include a hosted cloud service: remote developers must deploy their own server. See [protocol-v1.md](https://github.com/najiejune/deepNotifier/blob/main/docs/protocol-v1.md) for the complete field contract.

#### 1. Connect from deepNotifier

1. Enter the **Server URL**: use `https://alert.example.com` or `wss://alert.example.com` for a public server, or `http://192.168.1.10:3930` for LAN testing.
2. Enter the server root URL; **do not append** `/api/v1/ws`. The app accepts `http/https/ws/wss`, converts between REST and WebSocket schemes automatically, and tolerates a trailing `/`.
3. Click **Save & Connect**. The app connects to `/api/v1/ws` without a token, waits for `auth_required`, then opens the dialog for the server-selected `token` or `basic` flow.
4. After authentication, the app registers the device, saves `device_id` and `ws_token`, and opens the authenticated connection. The page shows connection state, device ID, and the username/display name returned by the server.
5. **Auto Connect** reconnects at app launch; mobile also reconnects when returning to the foreground. You can disconnect or unregister the device at any time.

> Use HTTPS/WSS in production. Android release builds disallow cleartext HTTP/WS; use a debug build for cleartext LAN testing. Desktop and mobile clients use the same server protocol.

#### 2. Server endpoints to implement

| Endpoint | Requirement | Purpose |
|----------|-------------|---------|
| `GET /api/v1/ws` | Required | Advertise authentication on an unauthenticated connection; send hello, notifications and heartbeats on an authenticated one |
| `POST /api/v1/devices` | Required | Register a device with `Authorization: Bearer <api_token>` and issue a `ws_token` |
| `POST /api/v1/auth/token` | Required for `basic` | Exchange HTTP Basic credentials for an `api_token` |
| `GET /api/v1/events?since=<rfc3339>` | Required in production | Catch up after reconnect, returning at most 200 events in chronological order |
| `DELETE /api/v1/devices/{device_id}` | Recommended | Unregister a device and revoke its credentials |
| `POST /api/v1/devices/{device_id}/push-token` | For native push | Update the FCM token |
| `GET /healthz` | Recommended | Health check |
| `POST /push` | Demo only | Simulate a business event; not part of the formal client protocol |

Every protocol JSON message contains `"v": 1`; timestamps use RFC 3339 with a timezone. The API token is user-level credentials, while `ws_token` is device-level credentials; do not interchange them.

#### 3. Initial authentication and device registration

**Token authentication**: immediately after the unauthenticated WebSocket opens, the server sends:

```json
{ "v": 1, "type": "auth_required", "method": "token" }
```

The user enters an API token issued by your server. The client does not choose the authentication method itself; the server must advertise only a flow it supports.

**Username/password authentication**: send `{ "v": 1, "type": "auth_required", "method": "basic" }` instead and implement the token-exchange endpoint. The password is used only for this request and is not saved in deepNotifier's configuration:

```bash
curl -X POST https://alert.example.com/api/v1/auth/token \
  -u alice:secret
```

```json
{ "api_token": "user-api-token" }
```

The app then calls device registration. It sends this request automatically; remote developers can also use it to test the endpoint independently:

```bash
curl -X POST https://alert.example.com/api/v1/devices \
  -H "Authorization: Bearer user-api-token" \
  -H "Content-Type: application/json" \
  -d '{"platform":"android","name":"Pixel 8"}'
```

Example success response:

```json
{
  "device_id": "dev_x7f3a9",
  "ws_token": "wst_4b8c...",
  "user": { "username": "alice", "display_name": "Alice" }
}
```

The `user` object is optional; when present, the app displays `username` and `display_name`. Return `401` for failed authentication, `400` for malformed requests, and `200` for successful registration. A server should persist the device-user relationship and issue unguessable, revocable WebSocket tokens.

#### 4. Open the live channel and push notifications

The app reconnects with the `ws_token` from registration:

```text
wss://alert.example.com/api/v1/ws?token=wst_4b8c...
```

After validating the token, the server must send `hello` first:

```json
{ "v": 1, "type": "hello", "server_time": "2026-08-01T12:00:00+08:00", "missed_events": 0 }
```

The client answers with its own `hello`. The server then sends `{ "v": 1, "type": "ping", "ts": 1700000000 }` every 25 seconds; the client returns `pong` with the same `ts`. The server may disconnect after two unanswered heartbeats.

When an alert occurs, send it to that user's online devices:

```json
{
  "v": 1,
  "type": "notification",
  "event": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "source": "Custom",
    "event_type": "deploy.finished",
    "title": "Deploy finished",
    "body": "Build #42 passed",
    "severity": "Info",
    "timestamp": "2026-08-01T12:00:00+08:00",
    "url": "https://ci.example.com/build/42",
    "raw_payload": null
  }
}
```

`id` must be globally unique and is used for client-side deduplication. `severity` must be `Info`, `Warning`, or `Critical`; `url` may be omitted or `null`. Todo notifications use `event_type: "todo"` with a `todo` object as described under **Todo Notifications**.

#### 5. Server demos in multiple languages

The repository includes **Rust, Go, Node.js, Python, Java, C#, C++, and C** versions. Each demonstrates authentication discovery, token/basic endpoints, device registration, WebSocket connections, and `/push` broadcasting. Token authentication is the default; set `DEMO_AUTH_METHOD=basic` to advertise username/password authentication instead.

| Language | Source | Dependencies and startup |
|----------|--------|--------------------------|
| Rust | [demo_server.rs](https://github.com/najiejune/deepNotifier/blob/main/crates/dn-core/examples/demo_server.rs) | From the repository root: `cargo run -p dn-core --example demo_server` |
| Go | [main.go](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/main.go) | Go 1.22+; `go get github.com/gorilla/websocket github.com/google/uuid`, then `go run main.go` |
| Node.js | [server.js](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/server.js) | Node.js 18+; `npm install ws`, then `node server.js` |
| Python | [server.py](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/server.py) | Python 3.10+; `python -m pip install aiohttp`, then `python server.py` |
| Java | [Main.java](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/Main.java) | Java 17+; use as the main class in a Spring Boot project with `spring-boot-starter-web` and `spring-boot-starter-websocket` |
| C# | [Program.cs](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/Program.cs) | .NET 8+; run `dotnet new web`, replace `Program.cs`, then run `dotnet run` |
| C++ | [main.cpp](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/main.cpp) | C++17, Crow and Boost; compile `main.cpp` in a Crow project |
| C | [main.c](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/main.c) | Mongoose; compile with `mongoose.c/.h`, for example `cc main.c mongoose.c -o server` |

On desktop, **Remote WebSocket Subscription → Server Implementation Examples** also lets you switch languages and copy the complete source.

> **Demo limitations**: examples listen on `0.0.0.0:3930`, accept any non-empty token/basic credentials and WebSocket token, use a fixed device ID, and broadcast to every connection. They intentionally omit real user verification, device/event persistence, catch-up, FCM/APNs and TLS. Do not expose them unchanged to the public internet. `/push` is only a test entry point; production delivery should be called internally by your authenticated business service.

#### 6. Local integration and push test

Using Rust as an example, run this from the repository root on your computer:

```bash
cargo run -p dn-core --example demo_server
```

Alternatively, start another language using the table above. Then in deepNotifier:

1. Set the server URL to `http://<computerIP>:3930`; a desktop client on the same machine can use `http://127.0.0.1:3930`.
2. Enter any non-empty token, or any non-empty username and password in basic mode.
3. Confirm that the state becomes **Online** and the page shows `demo-device`, `demo-user`, and `Demo User`.
4. Call the demo `/push` endpoint:

```bash
curl -X POST http://<computerIP>:3930/push \
  -H "Content-Type: application/json" \
  -d '{"title":"Deploy finished","body":"Build #42 passed","severity":"Info","event_type":"deploy.finished","url":"https://ci.example.com/build/42"}'
```

`delivered_to` in the response is the number of current recipient connections. With a connected client it should be `1` or greater, and deepNotifier should display and save the notification. If it is `0`, check online state, server logs and the firewall. If connection fails, check the URL, port, advertised authentication method, and TLS/cleartext restrictions.

#### 7. Catch-up and production checklist

When `hello.missed_events` is greater than zero, the app calls `GET /api/v1/events?since=<last local event timestamp>`, merges events by `event.id`, and retrieves at most 200 missed events per request. The server must retain events while devices are offline and isolate data by device or user.

Before production deployment, at minimum:

- Use HTTPS/WSS and validate API tokens, Basic credentials, and every WebSocket device token. Never trust a user identity supplied by the client.
- Generate tokens with a secure random source, store hashes, and support expiry, revocation and device unregistration. Never log passwords.
- Persist connections and offline events per user/device; implement event catch-up, unique IDs and deduplication. Use `ack` for delivery metrics if needed.
- Implement 25-second heartbeats and timeout cleanup. Configure WebSocket Upgrade and read timeouts on proxies such as Nginx.
- Limit request/message sizes, and protect `/push` or internal delivery with authentication, authorization and rate limiting.
- Standard mobile builds still require a separate FCM/APNs native bridge for background or killed-process delivery; WebSocket delivery is not a substitute for native push.

---

## Configuration Storage

All configuration is stored in the system application config directory:

- **Windows**: `%APPDATA%/com.deepnotifier.app/`
- **macOS**: `~/Library/Application Support/com.deepnotifier.app/`
- **Linux**: `~/.config/com.deepnotifier.app/`

File descriptions:

| File | Format | Content |
|------|--------|---------|
| `config.toml` | TOML | All application settings |
| `todos.json` | JSON | Todo list |

---

## Shortcuts & Actions

| Action | Description |
|--------|-------------|
| Click the close button ✕ | Hide to tray |
| Double-click the tray icon | Show the main window |

---

## FAQ

### Q: How do I fully quit the app?

A: Right-click the system tray icon → click "Quit".

### Q: A notification arrived but no sound played?

A: Check: 1) whether sound is enabled in notification settings; 2) whether DND mode is active; 3) whether the system volume is normal.

### Q: The scrolling marquee is not showing?

A: Check: 1) whether the marquee is enabled in notification settings; 2) whether DND mode is active; 3) click "Preview" in marquee settings to test.

### Q: The marquee only shows on the primary screen with multiple monitors?

A: deepNotifier automatically creates an independent marquee window for each monitor. If the marquee does not appear on a secondary screen, restart the app and try again.

### Q: Webhooks are not receiving notifications?

A: Make sure: 1) the webhook server is enabled; 2) the port is not blocked by a firewall; 3) if deepNotifier is on an intranet, configure tunneling (e.g. ngrok).

### Q: How do I reset all settings?

A: Go to **Settings** → click "Reset" in the top-right corner → click "Confirm".

### Q: Will I still receive alerts after the app is killed?

A: Not with the standard mobile build at present. The current app receives over WebSocket while running and reconnects/catches up after returning to the foreground. Killed-process delivery requires completing the FCM/APNs native bridge, configuring push credentials and implementing server-side push; the template alone does not provide it.

### Q: The connection status stays "Offline"?

A: Check in order: 1) the server URL and API token are correct; 2) the phone and the server can reach each other (same LAN, firewall allows it); 3) you are not using a release build against a cleartext HTTP URL (release builds block cleartext HTTP — use the debug build or configure TLS on the server).
