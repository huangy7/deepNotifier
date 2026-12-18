# deepNotifier User Guide

[中文](user-guide.zh-CN.md) | [English](user-guide.md)

## Introduction

deepNotifier is a desktop notification daemon for developers. It receives notifications via Webhooks (push), polling (pull), and Agent Hooks, and provides sound, voice announcement, scrolling marquee, and toast popup alerts. Agent Hooks connect tools such as Claude Code and Codex to report task completion and approval timeouts. Built-in Pomodoro timer and task management help you stay focused without missing important notifications.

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

### Uninstallation

Windows graphical uninstallers ask whether to remove Agent Hooks. Choose **Yes** to remove deepNotifier-owned entries from CLI configurations and plugins, or **No** to keep them. Upgrades do not prompt, and silent uninstallation keeps Hooks by default. If any Hook cannot be fully removed, the uninstaller names the affected CLI without blocking application removal.

### Launch

After installation, double-click the app icon to launch. The app appears in the system tray, and the main window opens automatically.

The tray menu provides three options:
- **Show deepNotifier** — bring up the main window
- **Do Not Disturb** — quickly toggle DND mode
- **Quit** — fully exit the app

---

## Main Interface Overview

```
┌────────────────┬──────────────────────────────────────────────┐
│ deepNotifier   │ [Mode]                               ─  □  ✕ │
├────────────────┼──────────────────────────────────────────────┤
│ Notifications  │                                              │
│ Todo Tasks     │                 Content Area                 │
│ Settings       │                                              │
└────────────────┴──────────────────────────────────────────────┘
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
- **Clear Notifications**: delete notifications older than 7, 30, 90, or a custom number of days, or clear all history; the confirmation shows the exact cutoff time and the result reports the deleted count
- **Popup state**: notifications that actually displayed a desktop popup start as **Popup not clicked**. Opening the details from either the popup or Notification Center changes the state to **Viewed** in real time and sends an `opened` receipt. Notifications that never displayed a popup also become **Viewed** after their details are opened. “Viewed” means the notification was actively opened, not that the full content was read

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
   - **Interval (minutes)**: polling frequency; converted to seconds when saved
   - **Timeout (seconds)**: per-request timeout, defaulting to 30 seconds
   - **Request Method**: GET or POST
   - **Request Headers**: custom HTTP headers
   - **POST Body**: request payload (for POST method)
   - **Endpoint toggle**: enable or disable each endpoint independently

### Method 3: Agent Hook (AI Coding Assistants)

Injects hook configurations into AI coding Agents so their events are pushed to deepNotifier and shown as normal notifications (toast / marquee / sound).

**Supported tools**: Claude Code, Codex, OpenCode, Gemini CLI, Google Antigravity (App / CLI / IDE), Kiro, CodeBuddy, WorkBuddy (desktop), Qoder, Kimi Code, DeepSeek Harness (dsh).

> **Google Antigravity note**: deepNotifier detects the `agy` command, standard App/IDE installation paths, and the Antigravity-specific data directories. It writes only the `deepnotifier` block in `~/.gemini/config/hooks.json`; Gemini CLI's separate `~/.gemini/settings.json` is never modified. One global Antigravity Hook configuration applies to the App, CLI and IDE. The adapter uses PreInvocation to cache `lastUserInput`, Stop for completion alerts, and PreToolUse/PostToolUse for approval-timeout alerts. It maps `conversationId`, `workspacePaths` and `toolCall` into deepNotifier's common session context. Commands return Antigravity's required JSON responses; PreToolUse returns `allow`, which delegates the decision without auto-approving the operation. Windows hooks use built-in PowerShell rather than requiring Node.js. Restart running Antigravity surfaces and start a new conversation after installation or removal.

> **WorkBuddy desktop note**: deepNotifier detects the standard Windows/macOS installation paths and `WORKBUDDY_INSTALL_DIR`. Hooks go to the active WorkBuddy `settings.json`: `~/.workbuddy-ai/settings.json` for current versions, `~/.workbuddy/settings.json` for legacy installations, or `$WORKBUDDY_CONFIG_DIR/settings.json` when explicitly configured. The legacy directory alone is not treated as the active config because it may contain only toolchain binaries. WorkBuddy uses Stop, Notification, UserPromptSubmit, PreToolUse and PostToolUse events. After installing or uninstalling, restart WorkBuddy, review/allow the changed Hooks in its Hooks management page, and start a new task. If `disableAllHooks` is enabled, installation stops with an error instead of silently installing inactive Hooks. Uninstall removes deepNotifier-owned entries from both current and legacy config files while preserving other settings and Hooks.

> **DeepSeek Harness note**: dsh has no static hook config; deepNotifier mounts the official `@deepseek-ai/dsh-hooks-claude-code` bridge via an `insert` entry in `~/.dsh/cordis.patch.yml` (pointed at a managed `hooks.json`) and runs `dsh plugin --profile <name> add ...` for each existing profile to install the bridge package together with its peer `@deepseek-ai/dsh-hook-protocol` (dsh profiles disable pnpm's autoInstallPeers, and the protocol package is not in the runtime tree, so it must be installed explicitly or the bridge fails to activate). If no `dsh` binary is on PATH, the CLI is invoked through `npx -y @deepseek-ai/dsh` instead; `pnpm` is required (`dsh plugin` forwards to it) and is installed automatically via `npm i -g pnpm` when missing. The bridge version is matched to the installed dsh version (falling back to the `@next` dist-tag), because the bridge's `latest` tag can lag the runtime. The patch mount is only written after the bridge package installed successfully into every profile — mounting an unresolvable plugin would make dsh fail to boot. Uninstalling removes the mount, the managed `hooks.json`, and the bridge package from each profile. **`dsh` must be running before both installation and uninstallation**; otherwise the operation returns an error without changing the configuration. **Restart `dsh` after installing/uninstalling** — it reads the config once at startup. The bridge has no Notification event, so approval alerts come from PreToolUse/PostToolUse only. After upgrading dsh, reinstall the hook so the bridge version is re-matched.

#### How It Works

1. deepNotifier writes hook entries into each Agent's own config file (e.g. `~/.claude/settings.json`, `~/.codex/config.toml`)
2. When an event fires inside the Agent, the hook POSTs it to `http://localhost:<port>/hook/cli`
3. deepNotifier turns it into a notification through your configured channels

Notification titles always contain the Agent name, with optional project name and latest prompt controlled by separate switches. If no prompt has been captured yet, the prompt portion is omitted. Multiline prompts are collapsed to one line and long prompts are truncated; prompt-capture events do not raise notifications themselves. Kimi Code correlates prompts and completion events by turn ID, so a completion notification shows the prompt for its own turn even when multiple prompts are queued. Reinstall the Agent's Hook and restart that Agent after upgrading to this behavior.

#### Configuration Steps

1. Go to **Settings → Agent Hook**, which opens on the **Agent Connections** tab
2. The top **Enable Agent Hook Notifications** switch controls whether Agent event alerts are received
3. In the **Agent Tools** list, review the independent badges (Agent ✓/✗ = detected/missing; Hook ✓/—/! = connected/not connected/error), then:
   - Click **Install** / **Uninstall** on a single tool, or
   - Select multiple tools and use **Install Selected**; **Uninstall All** removes every injected Hook
4. Individual and batch installation enable Hook notifications; the tool detail shows its **config file path** and **events injected**
5. Switch to **Agent Alerts** to configure event alerts, notification content, and approval timeouts

#### Automatic Discovery and Reminders

deepNotifier recognizes supported CLIs through commands on PATH and their configuration directories; WorkBuddy desktop is also detected through its standard installation paths. The first scan runs about 10 seconds after startup, followed by one scan per hour. Opening **Settings → Agent Hook** triggers an immediate rescan.

When an installed Agent does not have its Hook configured, a combined reminder card appears:

- **Install Hook**: enables Hook support, installs the selected Agent Hooks, and opens their settings after success.
- **Later**: suppresses the reminder for 7 days.
- **Don't remind**: permanently disables proactive reminders for that Agent, including after uninstalling and reinstalling it.
- Clicking the card itself opens **Settings → Agent Hook** and highlights the corresponding Agent entries.

#### Event Notifications

Under **Settings → Agent Hook → Agent Alerts**, a unified event matrix lists **Task Completed (Stop)**, **Needs Attention (Notification)**, and **Approval Timeout** as rows, with independent **popup / sound / marquee** switches in columns. A channel fires only when both its global switch under **Settings → Notification Alerts** and its event switch here are enabled. Globally disabled channels are labelled in their column headers, which link directly to the global settings. The rules apply to every connected Agent, but Notification only fires for Agents that emit that event (currently Antigravity and DeepSeek do not).

Approval Timeout is enabled from its row, where a 5–3600 second delay and delivery channels can be configured. Sound settings and **Test Alert** are anchored at the end of each row. Sound selection and preview open in a dialog, and tests use the real delivery pipeline and appear in notification history. Narrow screens present the same settings as collapsible cards. Popup duration, sound volume, TTS, and marquee appearance remain centralized under Notification Alerts:

| Event | When it fires |
|-------|---------------|
| **Stop** | The Agent finishes a turn |
| **Notification** | The Agent raises a notification that needs your attention |

#### Notification Content

Use the switches under **Settings → Agent Hook → Agent Alerts → Notification Content** to choose which context appears in titles. A live title preview updates immediately when either switch changes:

- **Project Name**: show the event's project name or the final segment of its project path; off by default.
- **Latest Prompt**: show the latest user prompt, collapsed to one line and truncated; on by default.

The Agent name is always shown. With both switches off, the title contains only the Agent name. The body remains the event message or default event description.

#### Approval Timeout Alert

Agent tools pause and wait for your approval before running commands. Enable "Approval Timeout Alert" and set a duration (seconds): if an approval stays pending longer than that, deepNotifier alerts you.

> Clicking the body of a toast card opens a standalone detail window without opening the deepNotifier main window. Clicking ✕ only dismisses the card. Source-process focusing is currently disabled.

---

## Notification Alert Methods

Configure under **Settings → Notification Alerts**, using the **Popup Notifications**, **Sound & Voice**, and **Scrolling Subtitle** tabs. The maximum history size is under **Settings → General**.

### Sound Alert

Plays a sound when a notification arrives.

- **Sound file**: 12 built-in sounds — 4 synthesized sounds (ping, chime, bell, alarm) and 8 Klaudio WAV files; custom audio import is also supported
- **Volume**: 0% ~ 100%, shared by sound effects and voice announcements

### Voice Announcements (TTS, Windows on desktop; see Mobile for Android)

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

- Light blue background (`#DEEBFF`), sharing the marquee opacity setting with a minimum card opacity of 0.8 to preserve text contrast
- Pure SVG severity icons: Info / Warning / Critical
- Shown in the corner of the screen work area, without covering the taskbar
- Up to 4 cards are visible at once, with up to 20 more notifications queued; click the body for full details or ✕ to close manually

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
| Presets | 15 one-click styles | — |
| Position | Top or bottom of the screen | Top |
| Duration | Seconds each message displays on each track | 30 |
| Tracks | Maximum number of marquee messages scrolling simultaneously (1~3); idle tracks take no screen space | 2 |
| Speed | Scrolling speed | 100 |
| Height | Height of a single track (pixels); total bar height = height × current number of notifications | 52 |
| Font | 10 Chinese/English fonts available | Noto Sans SC |
| Font Size | Text size (pixels) | 16 |
| Background Color | Supports transparency (enter `transparent`) | `#090a0d` |
| Text Color | — | `#f5f5f2` |
| Background Opacity | 0% ~ 100%; larger values make the background more transparent while the text stays opaque; 100% means a fully transparent background | 24% |

### Presets

| Preset | Style |
|--------|-------|
| Neon Cyber | Dark background + cyan text + Noto Sans |
| Soft Cream | Cream background + brown text + Noto Serif |
| Minimal Premium | Dark background + off-white text + Noto Sans |
| Game Arena | Deep blue background + neon green text |
| Chinese Elegance | Dark green background + gold text + Noto Serif / KaiTi |
| Vibrant Pop | Purple background + white text + ZCOOL KuaiLe |
| Retro Pixel | Deep blue background + cream text + JetBrains Mono |
| Future Glass | Translucent blue background + light text |
| Newspaper Collage | Newspaper background + dark text + Noto Serif |
| Botanical Sketch | Muted green background + dark green text + Georgia / KaiTi |
| Industrial Metal | Metallic gray background + dark text + Impact |
| Dreamy Starlight | Starry blue background + cream text + Noto Serif |
| Ink Wash Landscape | Rice-paper background + ink text + Noto Serif / KaiTi |
| Azure Mountains | Azure background + dark green text + Noto Serif / KaiTi |
| Moonlit Lattice | Deep blue background + dark text + Noto Serif / KaiTi |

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

## Notification Display Fields

This section first lists every `NotificationEvent` field, then identifies the fields actually presented in the notification detail view. Custom webhooks, WSS notifications, and mobile push messages share these display fields.

### 1. Complete NotificationEvent fields

The table describes the complete event structure. “Required on WSS” applies to remote `notification.event` objects; custom webhooks let the client fill in the corresponding metadata.

| Field | JSON type | Required on WSS | Detail presentation or internal use |
|-------|-----------|-----------------|-------------------------------------|
| `id` | string | Yes | Not displayed directly; used for deduplication, ACKs, and open/close feedback |
| `source` | string or object | Yes | Displays the source; `Poll` and `Hook` use objects with context fields |
| `event_type` | string | Yes | Not displayed directly; drives internal routing for Hooks, todos, and other events |
| `type` | string or null | No | Displays the type badge and styles the bell icon at the top left of the detail view |
| `title` | string or null | No | Displays the title; falls back to `tag`, `type`, or a localized “Notification” label |
| `tag` | string or null | No | Displays the first label badge beside the title and preserves single-label compatibility |
| `tags` | string[] or null | No | Displays all labels after `tag`, ignoring empty strings and duplicates; all labels share the `styles.tag` palette |
| `description` | string or null | No | Displays a summary above the body |
| `body` | string or null | No | Displays the full body with line breaks and selectable text |
| `severity` | string | Yes | Displays priority and its style: `Info`, `Warning`, or `Critical` |
| `timestamp` | string (RFC 3339) | Yes | Displays the notification time |
| `raw_payload` | any JSON or null | No | Not displayed; retains the original custom-webhook JSON and is always `null` on WSS |
| `url` | string or null | No | Displays the “Proceed” button when present |
| `styles` | object or null | No | Sets colors for `type`, `title`, `tag`, `description`, and `body` |
| `pid` | number or null | No | Not displayed; retains source-process information |
| `todo` | object or null | No | Drives todo ingestion and updates rather than a generic detail field |
| `expires_at` | string (RFC 3339) or null | No | Controls reminders after expiration; not displayed directly |
| `device_state` | object or null | No | Controls popup/viewed state and duplicate-reminder suppression |

A `todo` can contain `id`, `text`, `due_date`, and `completed`. `device_state` can contain `opened_at`, `closed_at`, and `popup_shown`: `popup_shown` controls the “Popup not clicked” badge, while `opened_at` changes it to “Viewed”.

### 2. Notification detail rules

- Payloads are JSON.
- `type`, `title`, `tag`, `tags`, `description`, `body`, and `url` are **all optional display fields**. They may be omitted or set to `null`; empty strings are treated as absent.
- Clients must not reject a notification because any of these display fields is missing.
- `source` is source metadata rather than an optional display field: custom webhooks default it to `Custom`, while WSS `notification.event` objects must provide it.
- Field names use lowercase snake_case; all seven display fields in this version are single words. `tag` preserves single-label compatibility, while `tags` provides the complete multi-label array.
- Unknown fields do not prevent ingestion. The original custom-webhook JSON remains available in `raw_payload`.

#### 2.1 Fields

| Field | JSON type | Required | Meaning and presentation |
|-------|-----------|----------|--------------------------|
| `source` | string or object | Channel-dependent | Source metadata. Custom webhooks default it to `Custom`; WSS events require it. `Poll` and `Hook` use `{ "Poll": { "endpoint_name": "..." } }` and `{ "Hook": { "cli_name": "..." } }` respectively |
| `type` | string | No | Display classification such as `agent_hook`, `deployment`, or `security_alert`; it does not drive internal event routing |
| `title` | string | No | Notification title. If absent, the client falls back to `tag`, `type`, or a localized “Notification” label |
| `tag` | string | No | Short label such as `Agent Hook` or `Production`, displayed as a badge beside the title |
| `description` | string | No | One- or two-sentence summary displayed above the body |
| `body` | string | No | Multiline notification content. Use `\n` for line breaks; the client preserves them and allows text selection |
| `url` | string | No | Destination link. When present, the client displays a “Proceed” button; otherwise the button is hidden |

`source` is independent of `tag` / `tags`. Only `Poll` and `Hook` use objects because they carry endpoint or Agent names; other sources use simple strings. Do not duplicate source information in labels.

Absolute `https://` URLs are recommended. Sources should submit only trusted links and avoid credentials, tokens, or other secrets in URLs.

#### 2.2 Field display colors

The optional `styles` object lets a source set foreground and control-background colors independently for `type`, `title`, `tag`, `description`, and `body`:

```json
{
  "styles": {
    "type": { "color": "#00695C", "background_color": "#E0F2F1" },
    "title": { "color": "#172B4D", "background_color": "#F5F7FA" },
    "tag": { "color": "#6B21A8", "background_color": "#F3E8FF" },
    "description": { "color": "#334155", "background_color": "#F8FAFC" },
    "body": { "color": "#42526E", "background_color": "#F4F5F7" }
  }
}
```

Each field style has two optional properties:

| Property | JSON type | Meaning |
|----------|-----------|---------|
| `color` | string | Field text color |
| `background_color` | string | Field control background |

- Use CSS color values such as `#RGB`, `#RRGGBB`, `#RRGGBBAA`, `rgb()`, `hsl()`, or standard color names.
- `styles`, individual field styles, and both color properties are independently optional. Unset colors inherit the client theme.
- A style affects only its corresponding field, never other fields or the global application theme. The `type` style also applies to the type badge and the bell icon at the top left of the detail view.
- `url` has no color configuration. The client always renders the proceed button with its built-in theme and ignores and drops `styles.url` during parsing, including for historical events.
- Sources are responsible for sufficient foreground/background contrast. Invalid CSS colors may be ignored by the client.

#### 2.3 Agent Hook default palette

Agent Hooks ingested through `/hook/cli` automatically receive `type: "agent_hook"`, `tag: "Agent Hook"`, and the following palette. Existing hooks require no script changes or reinstallation:

| Field | Default foreground | Default background |
|-------|--------------------|--------------------|
| `type` | `#6D28D9` | `#F3E8FF` |
| `tag` | `#6D28D9` | `#F3E8FF` |
| `title` | `#312E81` | Theme default |
| `description` | `#475569` | Theme default |
| `body` | `#334155` | `#F8FAFC` |

Defaults are merged per field and per color property. An Agent's explicit `type`, `tag`, or color property always wins; only omitted values use this palette.

### 3. Complete example

```json
{
  "source": "Custom",
  "type": "agent_hook",
  "title": "Agent Hook automation completed",
  "tag": "Agent Hook",
  "tags": ["automation", "production"],
  "description": "The external Agent Hook rule completed task analysis and state transitions.",
  "body": "Execution details:\n- Source: external Agent Hook trigger (#HK-0824)\n- Flow: triggered → analyzed → updated → completed\n- Result: Success\n\nExecution log:\n[10:42:00] Callback received\n[10:42:05] Node analysis started\n[10:42:12] State updated to Success",
  "url": "https://example.com/tasks/HK-0824"
}
```

A partial payload is valid:

```json
{
  "title": "Deployment completed",
  "url": "https://example.com/deployments/42"
}
```

An empty object also conforms to the **display-field protocol**, but it is not a complete WSS `NotificationEvent`. WSS events still require metadata including `id`, `source`, `event_type`, `severity`, and `timestamp`:

```json
{}
```

### 4. Custom webhook

After enabling the custom webhook, send a `POST` request to:

```text
http://127.0.0.1:<port>/webhook/custom
Content-Type: application/json
```

Example:

```bash
curl -X POST http://127.0.0.1:3927/webhook/custom \
  -H "Content-Type: application/json" \
  -d '{
    "type": "agent_hook",
    "title": "Automation completed",
    "tag": "Agent Hook",
    "description": "All execution nodes were updated.",
    "body": "Result: Success",
    "url": "https://example.com/tasks/HK-0824"
  }'
```

Existing `custom_title_path` and `custom_body_path` nested-path mappings remain supported. New sources should use the top-level fields defined here.

Compatibility aliases:

- `notification_type` is accepted as an input alias for `type`.
- `link` is accepted as an input alias for `url`.

New integrations should use the canonical `type` and `url` fields rather than aliases.

### 5. WSS and system push

The WSS `notification.event` object uses the same fields. The envelope continues to follow the [Client-Server Protocol v1](protocol-v1.en.md). In system push messages, `event` remains the complete `NotificationEvent` encoded as a JSON string.

`type` and `event_type` have different purposes:

- `type`: optional, source-defined display classification.
- `event_type`: internal routing and automation identifier such as `stop`, `todo`, or `github.push`.

Do not replace Hook or todo routing through `event_type` with the display-only `type` field.

### 6. Metadata and graceful degradation

The following metadata remains available for presentation and scheduling, outside the seven display fields:

- `source`: notification source.
- `severity`: `Info`, `Warning`, and `Critical`, mapped to low, medium, and high priority styles.
- `timestamp`: notification time.
- `id`: deduplication across WSS, catch-up, and push.
- `expires_at` and `device_state`: alert and feedback behavior.

The UI hides empty badges and link buttons. Existing notifications without the new fields deserialize with defaults and require no history migration.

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

The mobile client uses bottom navigation and a simplified settings hierarchy. Desktop-only features are not available: local Webhook/Todo listeners, notification/todo polling, Pomodoro, app-specific DND schedules, scrolling marquee, toast popup cards, Agent Hook management and custom sounds. Agent alerts produced by a desktop can still be relayed to mobile through the remote server. Mobile startup ignores any enabled local listeners or pollers left in a migrated desktop configuration.

### How It Works

The mobile app actively connects to an alert server you run yourself (protocol: see [protocol-v1.en.md](protocol-v1.en.md)):

- **Foreground**: alerts arrive in real time over WebSocket
- **Background**: the operating system may suspend the app and its WebSocket. The standard mobile build currently requires returning to the foreground to reconnect and catch up.

`src-tauri/mobile-bridge/` provides native push adapters for FCM, Huawei, Honor, Xiaomi, OPPO, vivo, and Meizu, but the standard Android APK does not include every vendor SDK by default. Killed-process delivery requires provider accounts, app review, native bridge integration, and server-side push credentials.

Client authentication, device registration, catch-up, unregistration, and push-token updates all use WSS `/api/v1/ws`; no client REST endpoints are used.

### Installation

| Platform | Notes |
|----------|-------|
| Android | Every build requires WSS for client business traffic; LAN testing also needs TLS on the server or reverse proxy |
| iOS | Build it yourself on macOS (see the [build guide](build-guide.md)) |

### Remote WebSocket Subscription

With a remote subscription, **deepNotifier actively connects to a server that you deploy**, and that server pushes alerts over the persistent connection. On desktop, go to **Settings → Notification Subscription → Remote WebSocket Subscription**; mobile shows the same configuration directly under **Settings → Notification Subscription**. deepNotifier does not include a hosted cloud service: remote developers must deploy their own server. See [protocol-v1.en.md](https://github.com/najiejune/deepNotifier/blob/main/docs/protocol-v1.en.md) for the complete field contract, or open **Settings → Help & About → Protocol v1** to read the offline document or open its local Markdown file.

#### 1. Connect from deepNotifier

1. Enter the **Server URL** at the top, for example `wss://alert.example.com` or `wss://192.168.1.10:3930`. TLS is required in every environment; cleartext HTTP/WS is rejected.
2. Enter the server root URL; **do not append** `/api/v1/ws`. An `https://` address is normalized to `wss://`, and a trailing `/` is optional.
3. Click **Add Server**. The app connects to `/api/v1/ws` without a token, waits for `auth_required`, then opens the dialog for that server's selected `token` or `basic` flow.
4. Authentication and registration reuse the same WSS connection. The app saves `device_id` and `ws_token`, and the server binds the current connection without another reconnect. Each server card independently shows connection state, device ID, username, display name and errors.
5. Repeat these steps to add multiple servers. URLs, authentication methods, API tokens, device credentials, reconnection and catch-up watermarks are isolated per server; connecting or disconnecting one does not affect the others.
6. **Auto Connect** reconnects every registered server at startup; mobile also reconnects them after returning to the foreground. You can connect, disconnect, reauthenticate or remove each server independently. Removal attempts to unregister that device and deletes its local credentials.
7. Click **Edit Address** to change a server URL directly. Saving disconnects the old server, clears its device credentials, and discovers the authentication method from the new address. The custom CA is retained. If the new address uses a different certificate, click **Replace Certificate** and select the new PEM root CA; the old certificate is replaced only after the new file passes validation.

**One-command add or overwrite**: specify both the server URL and CA file in a terminal:

```powershell
# Default per-user NSIS path; the MSI default is C:\Program Files\deepNotifier\deep-notifier.exe
$exe = "$env:LOCALAPPDATA\deepNotifier\deep-notifier.exe"
& $exe --add-server "wss://192.168.1.10:3930" --ca-cert "C:\certs\deepnotifier-ca.pem"
```

You can also pass the complete CA directly as Base64 without a temporary file. PowerShell example:

```powershell
$exe = "$env:LOCALAPPDATA\deepNotifier\deep-notifier.exe" # For MSI, use C:\Program Files\deepNotifier\deep-notifier.exe
$caBase64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\certs\deepnotifier-ca.pem"))
& $exe --add-server "wss://192.168.1.10:3930" --ca-pem-base64 $caBase64
```

Use exactly one of `--ca-cert` and `--ca-pem-base64`, not both. The decoded PEM is validated in the same way. CMD limits a command to about 8191 characters, while PowerShell invoking an exe is ultimately limited by Windows to 32767 characters; use a file path for large certificate chains.

The URL and CA are validated first. If the address already exists, the terminal asks for overwrite confirmation. Overwriting preserves the server ID but replaces the CA and clears old credentials. Append `--yes` to skip confirmation and force the overwrite. A running app executes the command through a loopback-only local channel and returns the actual success or failure message to the terminal; otherwise the app starts and applies it. After authentication discovery, the app immediately shows its main window and the matching authentication dialog, then connects as soon as you complete it.

**Self-signed certificates and private CAs on an internal network**: if the HTTPS/WSS handshake fails because the certificate is untrusted, the server configuration remains available. Under **TLS CA Certificate**, import or replace an existing **PEM root CA certificate** (usually `.pem`, `.crt` or `.cer`). To generate a new bundle, use the independent **Self-Signed Certificate Tool** on the same page and enter a hostname or IP. It does not change any server configuration:

| File | Purpose |
|------|---------|
| `deepnotifier-ca.pem` | Private root CA trusted by the client; download and keep it, then import it manually into the corresponding server entry in deepNotifier when needed |
| `deepnotifier-server.pem` | Server certificate for the server or a TLS reverse proxy such as Nginx |
| `deepnotifier-server-key.pem` | Matching private key; deploy only on the server and keep it secret |

Generated results exist only in the current page's memory and are cleared on restart. Download each of the three files and keep it yourself; exports never overwrite existing files, and downloaded files are not deleted on restart. CA and server certificate validity can be set independently from 1 to 36500 days (defaults: 3650 and 825 days respectively); the server certificate cannot outlive the CA. The private key is never saved in deepNotifier's configuration. After deploying the server certificate and key, import the root CA into the relevant server and click **Reauthenticate**, or reconnect if already registered. The custom CA supplements the system roots only for deepNotifier's authentication, registration, catch-up and WebSocket traffic. It does not modify the OS certificate store or disable certificate/hostname verification. For an existing certificate, ensure its SAN contains the hostname or IP used in the URL.

Credential recovery is automatic where possible. After a WebSocket handshake 401/403 or an `auth_required` message with a `reason`, the app reauthenticates and registers over WSS with the existing API token, replacing its `ws_token`. Only an `unauthorized` response during authentication or catch-up opens this page for user authentication. An explicit `device_revoked` or `credentials_revoked` message stops reconnecting and never automatically registers again. Ordinary network failures do not open the dialog.

> HTTPS/WSS is always required between deepNotifier and the server entry point. A backend may listen on local HTTP only, but Nginx or another reverse proxy must load the server certificate and key, provide TLS externally, and forward WebSocket Upgrade correctly. Desktop and mobile enforce the same restriction.

#### 2. Server messages to implement

| Message | Requirement | Purpose |
|---------|-------------|---------|
| `auth_required` / `authenticate` | Required | Advertise and complete token or username/password authentication over WSS |
| `register_device` / `device_registered` | Required | Register on the same WSS, issue `ws_token`, and bind the current connection |
| `api_token_rotated` / `api_token_rotation_ack` | Recommended | Rotate the user-level `api_token`; the client persists it before acknowledging, while the connection and `ws_token` stay unchanged |
| `catch_up` / `events` | Required in production | Return at most 200 events in chronological order with optional per-device interaction state |
| `unregister_device` / `operation_succeeded` | Recommended | Client-initiated device unregistration |
| `update_push_token` / `operation_succeeded` | For native push | Update an FCM or domestic-vendor token with its `push_provider` |
| `device_revoked` / `credentials_revoked` | Recommended | Server-initiated revocation; clients stop reconnecting |
| `ping` / `pong` | Recommended | Heartbeat only; not proof of authentication state |
| `GET /healthz` | Deployment only | Optional infrastructure health check, not a WSS business message |
| `POST /push` | Demo only | Simulate a business event; not part of the formal client protocol |

Every WSS protocol JSON message contains the numeric field `"v": 1`; event and other time fields use RFC 3339 with a timezone, while heartbeat `ts` is a Unix timestamp in seconds. `request_id` correlates requests and responses, while errors use `error.code` and `retryable`. The API token is user-level credentials, while `ws_token` is device-level credentials; do not interchange them.

#### 3. Initial authentication and device registration

**Token authentication**: immediately after the unauthenticated WebSocket opens, the server sends:

```json
{ "v": 1, "type": "auth_required", "method": "token" }
```

The user enters the server-issued API token, and the app sends `authenticate` on the same WSS. With `method: "basic"`, username and password are sent over that WSS instead; the password is used only for this exchange and is never saved.

Registration reuses the current WSS connection:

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

Example success response:

```json
{
  "v": 1,
  "type": "device_registered",
  "request_id": "req-register-1",
  "device_id": "dev_x7f3a9",
  "ws_token": "wst_4b8c...",
  "user": { "username": "alice", "display_name": "Alice" }
}
```

The `user` object is optional. Errors use `error.code`, a redacted `message`, and `retryable`, not business REST status codes. A server should persist the device-user relationship and issue unguessable, revocable WebSocket tokens.

When both peers advertise `api_token_rotation` in `hello.capabilities`, the server can send `api_token_rotated` before the old token expires. The app validates and saves the new token before returning `api_token_rotation_ack`, then uses the latest token for future authentication. The current WSS and `ws_token` remain unchanged. The old token stays valid only for the server-specified grace period. Legacy peers retain the original reauthentication flow. See [Client-Server Protocol v1](protocol-v1.en.md) for the complete fields.

#### 4. Open the live channel and push notifications

The current WSS connection is bound after registration. The saved `ws_token` is used only for subsequent reconnections:

```text
wss://alert.example.com/api/v1/ws?token=wst_4b8c...
```

After validating the token, the server must send `hello` first:

```json
{ "v": 1, "type": "hello", "server_time": "2026-08-01T12:00:00+08:00", "missed_events": 0, "capabilities": ["notification_feedback", "backfill_state", "expiration", "api_token_rotation"] }
```

The client answers with its own `hello` and `capabilities`. Only extensions supported by both sides are enabled; omission means a legacy peer with no extension support. The server then sends `{ "v": 1, "type": "ping", "ts": 1700000000 }` every 25 seconds; the client returns `pong` with the same `ts`. The server may disconnect after two unanswered heartbeats.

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

`id` must be globally unique and is used for client-side deduplication. `severity` must be `Info`, `Warning`, or `Critical`; `url` may be omitted or `null`. Optional `expires_at` sets an RFC 3339 expiry: expired events remain in history but produce no popup, sound, or marquee. Todo notifications use `event_type: "todo"` with a `todo` object as described under **Todo Notifications**.

When the user explicitly opens or dismisses a notification, a server advertising `notification_feedback` receives a `notification_feedback` message with `event_id`, `action: "opened"` or `"closed"`, and `occurred_at`. Timeouts and programmatic closure emit no feedback. Persist state by `(device_id, event_id)` to stop duplicate reminders and return `opened_at` / `closed_at` in `event.device_state` during catch-up. Handled events are stored without another strong reminder.

#### 5. Server demos in multiple languages

The repository includes **Rust, Go, Node.js, Python, Java, C#, C++, and C** versions. Each demonstrates WSS authentication discovery, token/basic authentication, device registration, current-connection binding, and `/push` broadcasting. Token authentication is the default; set `DEMO_AUTH_METHOD=basic` to advertise username/password authentication instead. The Rust demo listens on `3930` by default; set `DEMO_PORT` to run multiple local demos with different authentication methods.

On desktop, open **Settings → Subscriptions → Remote WebSocket Subscription → Server Implementation Examples** to switch languages and copy the complete source (this entry is not available on mobile).

> **Demo limitations**: examples listen on `0.0.0.0:3930` by default and accept any non-empty API token/basic credentials. Registration generates a random device ID and `ws_token`; subsequent reconnections validate an issued `ws_token`. Notifications are broadcast to every registered connection for simple local integration. The Rust demo also provides in-memory catch-up, capability negotiation, interaction feedback, expiry, and periodic API token rotation (every 300 seconds by default; configure `DEMO_API_TOKEN_ROTATE_SECS`, or set it to `0` to disable rotation); other language demos retain the basic push flow. None implements real user verification, device/event persistence, FCM/APNs or TLS. Do not expose them unchanged to the public internet. `/push` is only a test entry point; production delivery should be called internally by your authenticated business service.

#### 6. Local integration and push test

Using Rust as an example, run this from the repository root on your computer:

```bash
DEMO_PORT=3931 cargo run -p dn-core --example demo_server
```

Alternatively, start another language; see the **Server Implementation Examples** entry above for the source. The demos do not implement TLS, so use Nginx to expose the local port `3931` as HTTPS/WSS on port `3930`:

```nginx
server {
    listen 3930 ssl;
    ssl_certificate     /path/to/deepnotifier-server.pem;
    ssl_certificate_key /path/to/deepnotifier-server-key.pem;
    location / {
        proxy_pass http://127.0.0.1:3931;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}
```

Then in deepNotifier:

1. Add `https://<computerIP>:3930` as the server URL. The initial certificate failure is expected and the configuration remains available.
2. Enter the computer IP in the independent **Self-Signed Certificate Tool**, generate a bundle, and download all three files. The tool does not configure any server automatically.
3. Place the downloaded server certificate and private key at the Nginx paths above and reload Nginx. Return to the server card, click **Import Certificate** or **Replace Certificate**, and select the downloaded `deepnotifier-ca.pem`.
4. Click **Reauthenticate**. Enter any non-empty token, or any non-empty username and password in basic mode.
5. Confirm that the state becomes **Online** and the page shows a generated `dev_...` device ID, plus `demo-user` and `Demo User`.
6. Call the demo `/push` endpoint:

```bash
curl -X POST http://127.0.0.1:3931/push \
  -H "Content-Type: application/json" \
  -d '{"title":"Deploy finished","body":"Build #42 passed","severity":"Info","event_type":"deploy.finished","url":"https://ci.example.com/build/42"}'
```

`delivered_to` in the response is the number of current recipient connections. With a connected client it should be `1` or greater, and deepNotifier should display and save the notification. If it is `0`, check online state, server logs and the firewall. If connection fails, check the URL, port, advertised authentication method, and TLS/cleartext restrictions.

#### 7. Catch-up and production checklist

When `hello.missed_events` is greater than zero, the app sends `catch_up` on the current WSS with the last local timestamp and `device_id`; the server returns `events` with the same `request_id`. Events are deduplicated by `event.id`, with at most 200 per response. The server must retain offline events and isolate data by device or user. With `backfill_state`, opened/closed events include `device_state`; the client stores them without another reminder.

Before production deployment, at minimum:

- Use HTTPS/WSS and validate API tokens, Basic credentials, and every WebSocket device token. Never trust a user identity supplied by the client.
- Generate tokens with a secure random source, store hashes, and support expiry, revocation and device unregistration. When supporting `api_token_rotation`, issue replacements before expiry, wait for the client to confirm persistence, and revoke old tokens after the grace period. Never log passwords or tokens.
- Persist connections and offline events per user/device; implement event catch-up, unique IDs and deduplication. Use `ack` for delivery metrics and explicit open/close feedback to stop duplicate reminders.
- Implement 25-second heartbeats and timeout cleanup. Configure WebSocket Upgrade and read timeouts on proxies such as Nginx.
- Limit request/message sizes, and protect `/push` or internal delivery with authentication, authorization and rate limiting.
- Standard mobile builds still require a separate FCM/APNs native bridge for background or killed-process delivery; WebSocket delivery is not a substitute for native push.

---

## Check for Updates

On desktop, open **Settings → Help & About → Check for Updates** and click the button to check manually. When a new version is available, the app shows its version and release notes; nothing is downloaded until you click **Download & Install**. Tauri verifies the installer signature before installation. Windows normally exits and restarts automatically; on other desktop platforms, follow the restart prompt.

Update endpoints and the public key are embedded at build time and cannot be changed in the UI or `config.toml`. Network errors are reported as check failures rather than “latest version”. Mobile does not provide this feature. See the [update protocol](https://github.com/najiejune/deepNotifier/blob/main/docs/update-protocol.en.md) for the server API and signing workflow.

---

## Configuration Storage

The main configuration and persistent data are stored in the system application config directory:

- **Windows**: `%APPDATA%/com.deepnotifier.app/`
- **macOS**: `~/Library/Application Support/com.deepnotifier.app/`
- **Linux**: `~/.config/com.deepnotifier.app/`

File descriptions:

| File | Format | Content |
|------|--------|---------|
| `config.toml` | TOML | Application settings |
| `history.json` | JSON | Notification history |
| `todos.json` | JSON | Todo items and Pomodoro counts |

Per-task Pomodoro parameters are stored separately in WebView `localStorage` under the `deepnotifier_todo_timer_configs` key.

---

## Shortcuts & Actions

| Action | Description |
|--------|-------------|
| Click the close button ✕ | Hide to tray |
| Tray menu → **Show deepNotifier** | Show the main window |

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

A: Check in order: 1) the URL uses `https://` or `wss://` and the API token is correct; 2) the phone and server can reach each other (same LAN, firewall allows it); 3) the certificate is deployed on the server or reverse proxy, its SAN contains the current hostname/IP, and the client trusts the corresponding root CA. Every build rejects cleartext HTTP/WS.
