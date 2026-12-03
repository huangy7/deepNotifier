# deepNotifier 使用文档

[中文](user-guide.zh-CN.md) | [English](user-guide.md)

## 简介

deepNotifier 是一款面向开发者的桌面通知守护程序。它支持通过 Webhook（推送）和轮询（拉取）两种方式接收通知，并提供提示音、语音播报、滚动字幕、弹窗通知等提醒方式。内置番茄钟和任务管理功能，帮助你在专注工作的同时不遗漏重要通知。

**支持平台**: Windows / macOS / Linux / Android（iOS 需自行构建）

---

## 安装与启动

### 安装

从 [Releases](https://github.com/najiejune/deepNotifier/releases) 页面下载对应平台的安装包：

| 平台 | 包格式 |
|------|--------|
| Windows | `.msi` / `.exe` |
| macOS | `.dmg` |
| Linux | `.deb` / `.rpm` / `.AppImage` |

### 启动

安装完成后，双击应用图标启动。应用会出现在系统托盘中，主窗口自动打开。

托盘菜单提供三个选项：
- **显示 deepNotifier** — 呼出主窗口
- **勿扰模式** — 快速开关勿扰模式
- **退出** — 完全退出应用

---

## 主界面概览

```
┌──────────────────────────────────────────────────┐
│  📻 deepNotifier │ [模式]               ─  □  ✕  │  ← 自定义标题栏
├────────┬─────────────────────────────────────────┤
│ 通知中心 │                                         │
│ 待办任务 │             内容区域                      │
│ 设置    │                                         │
└────────┴─────────────────────────────────────────┘
```

- **左侧导航栏**：通知中心、待办任务、设置三个页面入口
- **标题栏**：左侧显示应用名称（宽度与侧边栏对齐，分隔线延续下方导航栏右边框），右侧为窗口控制按钮。模式状态按钮位于分隔线右侧
- **关闭按钮**：默认隐藏到托盘，不会退出应用

---

## 通知中心（首页）

首页按时间倒序展示最近通知。新通知会实时出现，并带有短暂的高亮动画。

- **勿扰模式**：快速开启或关闭勿扰
- **搜索**：按标题或内容搜索
- **筛选**：按级别、来源或日期范围筛选
- **清空全部**：删除所有通知记录

---

## 通知来源配置

### 方式一：本机 Webhook 服务（订阅模式）

应用会启动一个本机 HTTP 服务，接收来自 GitHub / GitLab / Bitbucket / 自定义 Webhook 事件。

#### 配置步骤

1. 进入 **设置 → 通知订阅 → 本机 Webhook 服务**
2. 开启「启用本机 Webhook 服务」
3. 设置端口号（默认 `3927`）
4. （可选）设置密钥用于签名验证
5. 选择需要接收的事件类型

#### GitHub Webhook 配置

在 GitHub 仓库的 **Settings → Webhooks** 中添加：

| 字段 | 值 |
|------|-----|
| Payload URL | `http://<你的IP>:3927/webhook/github` |
| Content type | `application/json` |
| Secret | 你在 deepNotifier 中设置的密钥 |
| Events | 按需选择（push, pull_request, issues 等） |

#### GitLab Webhook 配置

在 GitLab 项目的 **Settings → Webhooks** 中添加：

| 字段 | 值 |
|------|-----|
| URL | `http://<你的IP>:3927/webhook/gitlab` |
| Secret Token | 你在 deepNotifier 中设置的密钥 |
| Triggers | 按需选择（Push, Merge Request, Issues 等） |

#### Bitbucket Webhook 配置

在 Bitbucket 仓库的 **Settings → Webhooks** 中添加：

| 字段 | 值 |
|------|-----|
| URL | `http://<你的IP>:3927/webhook/bitbucket` |
| Secret | 你在 deepNotifier 中设置的密钥 |
| Events | 按需选择（repo:push, pullrequest:created 等） |

#### 自定义 Webhook

发送任意 JSON 到 `/webhook/custom`，通过点分隔路径提取标题和正文：

```bash
curl -X POST http://localhost:3927/webhook/custom \
  -H "Content-Type: application/json" \
  -d '{"title":"Deploy finished","body":"Build #42 passed","severity":"Info"}'
```

可在设置中自定义标题字段路径、正文字段路径和严重性等级。

> 如果 deepNotifier 部署在本地，需要使用内网穿透工具（如 ngrok）将本地端口暴露到公网。

### 方式二：通知轮询（拉取模式）

定期从指定的 HTTP 端点获取数据，通过内容哈希检测变化并发送通知。

#### 配置步骤

1. 进入 **设置 → 通知轮询**
2. 开启「启用通知轮询」
3. 点击「添加端点」
4. 填写端点信息：
   - **端点名称**：便于识别的名称
   - **URL**：接口地址
   - **间隔（秒）**：轮询频率
   - **请求方法**：GET 或 POST
   - **请求头**：自定义 HTTP 头
   - **POST 请求体**：请求内容（POST 方法时填写）

### 方式三：CLI Hook（AI 编程辅助工具）

向 CLI AI 辅助工具注入 hook 配置，让它们的事件推送到 deepNotifier，以普通通知（弹窗 / 滚动字幕 / 声音）的形式提醒你。

**支持的工具**:Claude Code、Codex、OpenCode、Gemini CLI、Google Antigravity（App / CLI / IDE）、Kiro、CodeBuddy、WorkBuddy 桌面版、Qoder、Kimi Code、DeepSeek Harness (dsh)。

> **Google Antigravity 说明**：deepNotifier 会检测 `agy` 命令、App/IDE 标准安装路径和 Antigravity 专属数据目录。只向 `~/.gemini/config/hooks.json` 写入名为 `deepnotifier` 的配置块，绝不修改 Gemini CLI 独立的 `~/.gemini/settings.json`。这份 Antigravity 全局 Hook 配置同时适用于 App、CLI 和 IDE。适配器通过 PreInvocation 缓存 `lastUserInput`，通过 Stop 提供完成提醒，通过 PreToolUse/PostToolUse 提供审批超时提醒，并转换 `conversationId`、`workspacePaths` 和 `toolCall` 字段。命令会返回 Antigravity 要求的 JSON；PreToolUse 返回 `allow`，仅传递决策，不会替用户自动批准操作。Windows 使用系统自带 PowerShell，不额外要求 Node.js。安装或卸载后，请重启正在运行的 Antigravity 并新建会话。

> **WorkBuddy 桌面版说明**：deepNotifier 会检测 Windows/macOS 标准安装路径及 `WORKBUDDY_INSTALL_DIR`。Hook 写入当前生效的 WorkBuddy `settings.json`：新版优先使用 `~/.workbuddy-ai/settings.json`，旧版使用 `~/.workbuddy/settings.json`，显式配置 `WORKBUDDY_CONFIG_DIR` 时写入该目录。仅有旧版目录但没有 `settings.json` 时不会将其视为当前配置，因为该目录可能只包含工具链程序。接入 Stop、Notification、UserPromptSubmit、PreToolUse 和 PostToolUse 事件。安装或卸载后请重启 WorkBuddy，在其 Hooks 管理入口审核并允许配置变更，然后新建任务验证。若 WorkBuddy 已开启 `disableAllHooks`，安装会明确报错，不会把不会生效的 Hook 标记为成功。卸载会清理新版和旧版配置中属于 deepNotifier 的条目，保留其他设置和用户 Hook。

> **DeepSeek Harness 说明**:dsh 没有静态 hook 配置，deepNotifier 会在 `~/.dsh/cordis.patch.yml` 中以 `insert` 条目挂载官方 `@deepseek-ai/dsh-hooks-claude-code` 桥接（指向一个由 deepNotifier 管理的 `hooks.json`)，并对每个已存在的 profile 执行 `dsh plugin --profile <name> add ...` 安装桥接包及其 peer 依赖 `@deepseek-ai/dsh-hook-protocol`(dsh profile 关闭了 pnpm 的 autoInstallPeers，且该协议包不在运行时树里，必须显式安装，否则桥接无法激活）。若 PATH 上没有 `dsh` 命令，会改用 `npx -y @deepseek-ai/dsh` 调用；两种方式都依赖 `pnpm`(`dsh plugin` 底层转发给 pnpm)，缺失时会自动执行 `npm i -g pnpm` 安装。桥接版本会自动匹配当前 dsh 版本（回退到 `@next` 标签），因为桥接包的 `latest` 标签可能落后于运行时。只有当桥接包在所有 profile 安装成功后才会写入 patch 挂载——挂载一个无法解析的插件会导致 dsh 无法启动。卸载时会摘除挂载、删除 hooks.json，并从各 profile 移除桥接包。**安装和卸载前必须保持 `dsh` 正在运行**；未运行时会返回对应错误且不会修改配置。**安装/卸载后需要重启 `dsh`**（它只在启动时读一次配置）。该桥接不支持 Notification 事件，审批提醒只走 PreToolUse/PostToolUse。升级 dsh 后请重新安装 hook，以重新匹配桥接版本。

#### 工作原理

1. deepNotifier 向各 CLI 工具自己的配置文件写入 hook 条目（如 `~/.claude/settings.json`、`~/.codex/config.toml`)
2. CLI 内事件触发时，hook 将其 POST 到 `http://localhost:<端口>/hook/cli`
3. deepNotifier 收到后按你配置的提醒方式发出通知

通知标题始终包含 CLI 名称，并可通过「项目名」「最近提示词」两个开关选择附加内容；尚未采集到提示词时不显示提示词部分。多行提示词会压缩为单行并截断过长内容，采集提示词本身不会触发通知。升级到此功能后，需要重新安装对应 CLI 的 Hook 并重启该 CLI。

#### 配置步骤

1. 进入 **设置 → CLI Hook**，默认打开「CLI 接入」
2. 顶部「启用 CLI Hook 通知」控制是否接收 CLI 事件提醒
3. 在「CLI 工具列表」中查看独立状态（CLI ✓/✗ = 是否检测到工具，Hook ✓/—/! = 已接入/未接入/异常），然后：
   - 点击单个工具的「安装」/「卸载」，或
   - 勾选多个工具，使用「安装所选」批量安装；「卸载全部」用于移除所有已注入的 Hook
4. 单个或批量安装会启用 Hook 通知；工具详情中可查看其**配置文件路径**和**已注入事件**
5. 切换到「CLI 提醒」配置事件提醒、通知内容和审批超时

#### 自动发现与提醒

deepNotifier 通过 PATH 中的命令及对应配置目录识别支持的 CLI，WorkBuddy 桌面版还会检测标准安装路径。启动约 10 秒后进行首次扫描，运行期间每小时扫描一次；打开 **设置 → CLI Hook** 时会立即重新扫描。

发现已安装但尚未配置 Hook 的 CLI 时，会显示合并的提醒卡片：

- **安装 Hook**：启用 Hook 功能并安装所选 CLI 的 Hook，成功后打开对应设置。
- **稍后**：7 天内不再提醒。
- **不再提醒**：永久关闭该 CLI 的主动提醒；卸载再重装也不会覆盖此选择。
- 点击卡片本身：打开 **设置 → CLI Hook** 并高亮对应 CLI。

#### 事件通知

在 **设置 → CLI Hook → CLI 提醒** 中，三个结构一致的事件卡片分别对应 **任务完成（Stop）**、**需要关注（Notification）** 和 **审批超时**，均可单独开关 **弹窗通知 / 声音 / 滚动字幕**。只有 **设置 → 通知提醒** 中对应的全局开关和此处的事件开关同时开启时才会实际提醒；全局已关闭的渠道会直接标注，顶部也可跳转到全局设置。这些规则统一应用于所有已接入的 CLI，但 Notification 只会在 CLI 实际产生该事件时触发（Antigravity 和 DeepSeek 当前不产生此事件）。

审批超时直接在卡片标题栏启用，展开后可设置 5–3600 秒的等待时长和提醒方式。提示音选择与试听放在独立行，避免开关切换时布局跳动。每张事件卡片都提供 **测试提醒**，测试会走真实通知分发链路并写入通知历史。弹窗时长、提示音音量、TTS 和字幕外观仍在「通知提醒」中统一配置：

| 事件 | 触发时机 |
|------|----------|
| **停止** | CLI 一轮任务执行完毕时 |
| **通知** | CLI 发出通知、需要你关注时 |

#### 通知内容

在 **设置 → CLI Hook → CLI 提醒 → 通知内容** 中通过开关选择标题附带的信息；标题预览会随开关立即更新：

- **项目名**：显示事件中的项目名，或从项目路径末尾提取；默认关闭。
- **最近提示词**：显示最近一次用户提示词，压缩为单行并截断过长内容；默认开启。

CLI 名称始终显示。两个开关都关闭时，标题只显示 CLI 名称；正文保持事件消息或默认事件说明。

#### 审批超时提醒

CLI 执行命令前会停下来等你批准（审批）。开启「审批超时提醒」并设置时长（秒）：审批等待超过此时长未处理时，deepNotifier 会提醒你。

> 点击弹窗卡片正文可聚焦到通知来源的终端窗口。

---

## 通知提醒方式

进入 **设置 → 通知提醒**，在「弹窗通知」「声音与语音」「滚动字幕」三个页签中分别配置。通知历史最大条数位于 **设置 → 通用**。

### 声音提醒

收到通知时播放提示音。

- **声音文件**：内置 4 种提示音 — ping、chime、bell、alarm
- **音量**：0% ~ 100%，同时控制提示音和语音播报音量

### 语音播报（TTS，仅 Windows）

开启后朗读通知标题和正文，默认关闭，默认引擎为 **Windows 系统 TTS**。

- **Windows 系统 TTS**：调用 Windows 已安装的本地语音，无需下载模型。可在 Windows 的「设置 → 时间和语言 → 语音」中管理语音包。
- **Kokoro-82M（离线）**：使用 sherpa-onnx 在本地运行中英双语 INT8 模型。首次选择时会弹出确认框，点击「确认下载」后才从 sherpa-onnx 官方 GitHub 发布页下载约 132 MB 的离线包，不会自动下载。
- 设置页始终显示 Kokoro 离线包的 **未安装 / 下载中 / 安装中 / 已安装 / 下载失败** 状态及下载进度；失败后可重试。安装完成后可完全离线合成语音。
- 两个引擎都支持试听。Kokoro 未安装时不能试听或用于播报。

### 滚动字幕

收到通知时，屏幕顶部或底部出现滚动字幕条。

- 支持多显示器：每个屏幕独立显示
- 字幕条透明置顶，不阻挡鼠标操作
- 支持多轨道（弹幕式）：最多 3 条轨道同时滚动不同通知，字幕条高度随实际通知条数自适应
- 多条通知同时到达时自动排队轮播，不会互相覆盖；Critical 级别通知会立即抢占显示，播完后被中断的通知自动恢复
- 在 **设置 → 通知提醒 → 滚动字幕** 中可详细调整外观

### 弹窗通知

收到通知时，屏幕角落弹出应用内 Bitbucket 风格的弹窗卡片进行提醒，不再调用操作系统原生通知（Windows Toast / macOS / Linux libnotify）。

- 淡蓝色背景（`#DEEBFF`），半透明效果（透明度复用滚动字幕的透明度设置）
- 纯 SVG 等级图标：Info / Warning / Critical
- 显示在屏幕工作区角落，不会遮挡任务栏
- 多条通知自动排队依次显示，可点击 ✕ 手动关闭

弹窗显示时长按告警等级分别配置（**设置 → 通知提醒 → 弹窗通知**）：

| 级别 | 默认显示时长 |
|------|--------------|
| 信息（Info） | 10 秒 |
| 警告（Warning） | 10 秒 |
| 严重（Critical） | 0 秒 |

> 时长设为 0 表示不自动关闭，只能手动点击 ✕ 关闭。

---

## 勿扰模式

在指定时间段内抑制提醒。

### 手动开关

- 点击标题栏的「勿扰」按钮
- 或使用托盘菜单中的「勿扰模式」选项

### 定时计划

进入 **设置 → 勿扰模式** 添加计划：

1. 开启「启用勿扰模式」
2. 点击「添加计划」
3. 设置：
   - **名称**：如「午休」「晚间」
   - **时间范围**：开始时间 ~ 结束时间
   - **生效日期**：选择周一到周日

> 注意：勿扰模式开启后，提示音、语音播报、滚动字幕和弹窗提醒统一静音，通知仍会正常接收并存入历史记录。

---

## 滚动字幕设置

进入 **设置 → 通知提醒 → 滚动字幕**：

| 设置项 | 说明 | 默认值 |
|--------|------|--------|
| 预览 | 开启后实时预览字幕效果 | 关闭 |
| 预设搭配 | 5 种一键风格 | — |
| 位置 | 屏幕顶部或底部 | 顶部 |
| 持续时间 | 每条字幕在每个轨道的显示秒数 | 30 |
| 轨道数 | 同时滚动的最大字幕条数（1~3），空闲轨道不占屏幕空间 | 2 |
| 速度 | 滚动速度 | 100 |
| 高度 | 单个轨道高度（像素），字幕条总高 = 高度 × 当前通知条数 | 40 |
| 字体 | 9 种中英文字体可选 | System Sans |
| 字体大小 | 文字大小（像素） | 16 |
| 前置/后置图标 | 文字前后的 Emoji 装饰 | — |
| 背景颜色 | 支持透明（输入 `transparent`） | `#1e3a5f` |
| 文字颜色 | — | `#ffffff` |
| 背景透明度 | 0% ~ 100%，数值越大背景越透明，文字始终不透明；100% 时背景全透明 | 10% |

### 预设搭配

| 预设 | 风格 |
|------|------|
| 海报风格 | 深色背景 + 红色文字 + Impact 字体 |
| 动漫游戏 | 紫色背景 + 金色文字 + ZCOOL 字体 |
| 成熟商务 | 深蓝背景 + 白色文字 + Noto Serif |
| 可爱少女 | 粉色背景 + 洋红文字 + Comic Sans |
| 透明极简 | 透明背景 + 白色文字 + Noto Sans |

修改任意预设中的参数后，即视为自定义搭配。

---

## 番茄钟设置

进入 **设置 → 番茄钟**，配置番茄工作法的全局参数。

番茄钟有 **工作 → 短休 → 工作 → 短休 → ... → 长休** 的阶段结构，自动循环。与任务关联，每完成一轮工作自动给当前任务记一个 🍅；次数随任务持久化保存，切换页面或重启应用不会丢失。

| 设置项 | 说明 | 默认值 |
|--------|------|--------|
| 工作时长 | 每次专注工作的分钟数 | 25 |
| 短休息时长 | 短休息的分钟数 | 1 |
| 长休息时长 | 长休息的分钟数 | 0（关闭长休） |
| 轮次 | 完成几轮短休后进入一次长休 | 4 |
| 提示音 | 计时结束时播放的声音 | chime |
| 自动开始休息 | 工作结束后自动开始休息倒计时 | 关闭 |
| 自动开始工作 | 休息结束后自动开始工作倒计时 | 关闭 |

> 长休息时长为 0 时跳过，仅进行工作→短休循环。开启两个自动开始后，番茄钟会连续自动运转，无需手动操作。

---

## 番茄钟与任务管理

进入 **待办任务** 页面：

### 任务管理

1. 在「任务列表」中输入任务内容，按回车或点击「添加任务」
2. 可设置截止日期
3. 支持筛选：全部 / 今天 / 本周
4. 点击任务可将其设为当前专注目标

### 配置番茄钟

点击任务旁的编辑按钮配置该任务的番茄钟参数（工作时长、短休时长、长休时长、轮次）。全局默认值在 **设置 → 番茄钟** 中统一配置。

### 操作按钮

| 按钮 | 功能 |
|------|------|
| ▶ 开始 | 开始计时 |
| ⏸ 暂停 | 暂停计时 |
| ▶ 继续 | 恢复计时 |
| ⏹ 结束 | 提前结束（不计入番茄数） |

如果中途点击「提前结束」，本次不计入番茄数。只有计时自然完成，才会为当前任务增加一个 🍅。

---

## 通用设置

进入 **设置 → 通用**：

| 设置项 | 说明 |
|--------|------|
| 语言 | English / 中文（界面即时切换） |
| 最大历史 | 最多存储的通知数量；记录持久化在配置目录的 `history.json`，重启或升级后自动恢复；各通知来源由对应设置页的开关独立控制 |
| 开机启动 | 系统启动时自动运行 |
| 最小化到托盘 | 最小化到托盘而非任务栏 |
| 关闭到托盘 | 关闭按钮隐藏到托盘而非退出 |

---

## 待办通知

待办是一种特殊通知，统一通过 **通知轮询、本机 Webhook 服务、远程 WebSocket 订阅** 接收，不再有独立的待办推拉设置。

Webhook 和轮询支持以下单条格式：

```json
{
  "type": "todo",
  "id": "todo-123",
  "title": "发布新版本",
  "body": "完成安装包验证后发布",
  "due_date": "2026-08-01"
}
```

轮询也兼容旧的 `{ "todos": [...] }` 数组。Webhook 可发送到 `/webhook/custom` 或 `/todos`。远程 WebSocket 使用 `event_type: "todo"`，并在事件的 `todo` 对象中携带 `id`、`text`、`due_date` 和可选 `completed`；相同待办 ID 会更新原任务而不是重复添加。

在 **设置 → 番茄时钟** 中，「接收到待办时自动加入待办列表」统一控制是否写入待办列表，默认开启。关闭后仍会收到通知提醒和历史记录。

升级时会自动把旧的待办轮询端点迁移到通知轮询。原先启用的 `3928/todos` 服务会作为隐藏兼容入口继续工作；新配置统一使用本机 Webhook 服务。

---

## 移动端（Android / iOS）

deepNotifier 提供 Android / iOS 客户端，定位为「随身接收器」，让你离开电脑也能第一时间收到告警。

### 功能定位

移动端保留核心体验：

- 告警接收（WebSocket 实时推送 + 断线补拉）
- 系统通知（走操作系统通知栏）
- 通知历史、搜索、筛选和详情查看
- 轻量待办任务，支持自动接收告警中的待办
- 系统通知权限和语言设置
- Android 语音播报，可选系统 TextToSpeech 引擎或 Kokoro-82M 离线模型

在 Android 的 **设置 → 通知提醒** 中可开启语音播报、选择引擎并试听。系统 TTS 使用设备已安装的语音引擎和语音数据。选择 Kokoro 时若尚未安装离线包，会先弹出确认窗口，只有确认后才下载约 132 MB 的安装包；安装状态、下载进度和错误均显示在同一页面。两种引擎都遵循应用音量和勿扰状态，远程 WebSocket 告警与本地事件使用相同的播报链路。

移动端使用底部导航和精简的二级设置页。以下桌面功能不在移动端提供：本机 Webhook/待办监听服务、通知/待办轮询、番茄钟、应用内定时勿扰、滚动字幕、弹窗卡片、CLI Hook 管理和声音自定义。桌面端产生的 CLI 告警仍可通过远程服务端转发到手机。若配置从桌面迁移而来，移动端启动时会忽略其中已启用的本地监听和轮询项。

### 工作原理

移动端 App 主动连接告警服务端（协议见 [protocol-v1.md](protocol-v1.md)，服务端由用户自行实现）：

- **前台**：通过 WebSocket 实时接收告警
- **后台**：操作系统可能冻结应用并断开 WebSocket，当前标准移动端需要回到前台后重连并补拉。

FCM/APNs 原生后台推送桥接目前仍是 `src-tauri/mobile-bridge/` 下的模板，未接入标准 Android APK。不能依赖当前 APK 在杀进程后继续接收告警；完整后台推送还需要 Firebase/APNs 凭据、原生桥接集成和服务端推送支持。

当前前台客户端的协议流程：REST `POST /api/v1/devices` 注册设备 → WebSocket `/api/v1/ws?token=...` 实时通道 → `GET /api/v1/events` 断线补拉。

### 安装

| 平台 | 说明 |
|------|------|
| Android | 开发包 APK（debug 签名）：允许明文 HTTP，方便局域网调试；release 包不允许明文 HTTP，服务端需配置 TLS |
| iOS | 需在 macOS 上自行构建（见[构建文档](构建文档.md)） |

### 远程 WebSocket 订阅

远程订阅是 **deepNotifier 主动连接你部署的服务端**，服务端再通过这条长连接推送告警。桌面端进入 **设置 → 通知订阅 → 远程 WebSocket 订阅**；移动端进入 **设置 → 通知订阅** 后直接显示该配置。服务端不是 deepNotifier 自带的云端服务，需要远端开发者自行部署；完整字段定义见 [protocol-v1.md](https://github.com/najiejune/deepNotifier/blob/main/docs/protocol-v1.md)。

#### 1. 在 deepNotifier 中连接

1. 填写 **服务器地址**：公网使用 `https://alert.example.com` 或 `wss://alert.example.com`；局域网联调使用 `http://192.168.1.10:3930`。
2. 地址填写服务根地址即可，**不要追加** `/api/v1/ws`。`http/https/ws/wss` 均可识别，App 会自动转换 REST 与 WebSocket 地址，末尾 `/` 可有可无。
3. 点击「保存并连接」。App 先连接 `/api/v1/ws`（不带 token），等待服务端发送 `auth_required`，再按服务端指定的 `token` 或 `basic` 方式弹出认证窗口。
4. 认证成功后，App 自动注册设备、保存 `device_id` 和 `ws_token`，然后建立已认证连接。页面会显示连接状态、设备 ID，以及服务端返回的用户名和显示名称。
5. 开启「自动连接」后，App 启动时会重连；移动端回到前台时也会重连。可随时断开连接或注销设备。

> 生产环境必须使用 HTTPS/WSS。Android release 包不允许明文 HTTP/WS；局域网明文联调请使用 debug 包。桌面端和手机连接的是同一个服务端协议。

#### 2. 服务端需要实现的接口

| 接口 | 必需性 | 用途 |
|------|--------|------|
| `GET /api/v1/ws` | 必需 | 未认证连接下发认证方式；已认证连接发送 hello、通知和心跳 |
| `POST /api/v1/devices` | 必需 | 使用 `Authorization: Bearer <api_token>` 注册设备并签发 `ws_token` |
| `POST /api/v1/auth/token` | `basic` 认证时必需 | 使用 HTTP Basic Auth 将账号密码换成 `api_token` |
| `GET /api/v1/events?since=<rfc3339>` | 生产环境必需 | 断线补拉，按时间升序返回最多 200 条事件 |
| `DELETE /api/v1/devices/{device_id}` | 建议 | 注销设备并使设备凭据失效 |
| `POST /api/v1/devices/{device_id}/push-token` | 原生推送时需要 | 更新 FCM token |
| `GET /healthz` | 建议 | 健康检查 |
| `POST /push` | 仅 Demo | 模拟业务系统投递通知，不属于正式客户端协议 |

所有协议 JSON 都带 `"v": 1`；时间使用带时区的 RFC 3339 格式。API Token 是用户级凭据，`ws_token` 是设备级凭据，两者不要混用。

#### 3. 首次认证与设备注册

**Token 认证**：未认证 WebSocket 建立后，服务端先发送：

```json
{ "v": 1, "type": "auth_required", "method": "token" }
```

用户在弹窗中输入服务端签发的 API Token。App 不会自行选择认证方式，服务端应只下发自己支持的方式。

**账密认证**：服务端改为发送 `{ "v": 1, "type": "auth_required", "method": "basic" }`，并实现 Token 交换接口。密码只用于这次请求，不会保存在 deepNotifier 配置中：

```bash
curl -X POST https://alert.example.com/api/v1/auth/token \
  -u alice:secret
```

```json
{ "api_token": "user-api-token" }
```

随后 App 调用设备注册接口。下面的请求由 App 自动发送，远端开发者可用它单独调试接口：

```bash
curl -X POST https://alert.example.com/api/v1/devices \
  -H "Authorization: Bearer user-api-token" \
  -H "Content-Type: application/json" \
  -d '{"platform":"android","name":"Pixel 8"}'
```

成功响应示例：

```json
{
  "device_id": "dev_x7f3a9",
  "ws_token": "wst_4b8c...",
  "user": { "username": "alice", "display_name": "Alice" }
}
```

`user` 可省略；提供后 App 会展示其中的 `username` 和 `display_name`。认证失败返回 `401`，请求格式错误返回 `400`，成功注册返回 `200`。服务端应持久化设备与用户的关系，并保证 `ws_token` 难以猜测、可撤销。

#### 4. 建立长连接并推送通知

App 使用上一步的 `ws_token` 重新连接：

```text
wss://alert.example.com/api/v1/ws?token=wst_4b8c...
```

服务端验证 token 后必须先发送 `hello`：

```json
{ "v": 1, "type": "hello", "server_time": "2026-08-01T12:00:00+08:00", "missed_events": 0 }
```

客户端会回应 `hello`。之后服务端每 25 秒发送一次 `{ "v": 1, "type": "ping", "ts": 1700000000 }`，客户端以相同 `ts` 返回 `pong`；连续两次未回应时可断开连接。

有告警时，服务端向该用户的在线设备发送：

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

`id` 必须全局唯一，客户端用它去重；`severity` 只能是 `Info`、`Warning` 或 `Critical`；`url` 可省略或设为 `null`。待办通知使用 `event_type: "todo"` 并附带 `todo` 对象，格式见本文「待办通知」。

#### 5. 多语言服务端 Demo

仓库提供 **Rust、Go、Node.js、Python、Java、C#、C++、C** 八种版本。它们都包含认证方式下发、Token/账密入口、设备注册、WebSocket 连接和 `/push` 广播。默认使用 Token 认证；设置环境变量 `DEMO_AUTH_METHOD=basic` 后改为账密认证。

| 语言 | 源码 | 依赖与启动方式 |
|------|------|----------------|
| Rust | [demo_server.rs](https://github.com/najiejune/deepNotifier/blob/main/crates/dn-core/examples/demo_server.rs) | 仓库根目录执行 `cargo run -p dn-core --example demo_server` |
| Go | [main.go](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/main.go) | Go 1.22+；`go get github.com/gorilla/websocket github.com/google/uuid`，然后 `go run main.go` |
| Node.js | [server.js](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/server.js) | Node.js 18+；`npm install ws`，然后 `node server.js` |
| Python | [server.py](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/server.py) | Python 3.10+；`python -m pip install aiohttp`，然后 `python server.py` |
| Java | [Main.java](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/Main.java) | Java 17+；放入包含 `spring-boot-starter-web`、`spring-boot-starter-websocket` 的 Spring Boot 项目并运行主类 |
| C# | [Program.cs](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/Program.cs) | .NET 8+；执行 `dotnet new web` 后替换 `Program.cs`，再执行 `dotnet run` |
| C++ | [main.cpp](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/main.cpp) | C++17、Crow、Boost；在 Crow 工程中编译 `main.cpp` |
| C | [main.c](https://github.com/najiejune/deepNotifier/blob/main/docs/examples/remote-server/main.c) | Mongoose；将 `main.c` 与 `mongoose.c/.h` 一起编译，例如 `cc main.c mongoose.c -o server` |

桌面端的 **远程 WebSocket 订阅 → 服务端实现示例** 也可以直接切换语言并复制完整代码。

> **Demo 边界**：示例监听 `0.0.0.0:3930`，接受任意非空 Token/账密和 WebSocket token，使用固定设备 ID 并向所有连接广播，便于快速联调。它们不实现真实用户校验、设备持久化、事件持久化、补拉、FCM/APNs 或 TLS，不能原样暴露到公网。`/push` 也只是测试入口，生产环境应由你的业务服务在认证后调用内部投递逻辑。

#### 6. 本地联调与推送测试

以 Rust 为例，在电脑上的仓库根目录运行：

```bash
cargo run -p dn-core --example demo_server
```

也可按上表启动其他语言版本。然后在 deepNotifier 中：

1. 服务器地址填写 `http://<电脑IP>:3930`；同机桌面端也可填 `http://127.0.0.1:3930`。
2. Token 认证时填写任意非空 Token；账密模式填写任意非空账号和密码。
3. 确认状态变为「已连接」，且页面显示 `demo-device`、`demo-user` 和 `Demo User`。
4. 调用 Demo 的 `/push`：

```bash
curl -X POST http://<电脑IP>:3930/push \
  -H "Content-Type: application/json" \
  -d '{"title":"Deploy finished","body":"Build #42 passed","severity":"Info","event_type":"deploy.finished","url":"https://ci.example.com/build/42"}'
```

响应中的 `delivered_to` 表示当前收到的连接数；已连接时应为 `1` 或更大，同时 deepNotifier 出现通知并写入历史。若为 `0`，先检查设备是否显示在线、服务端日志和防火墙；若连接失败，检查地址、端口、认证方式及 TLS/明文限制。

#### 7. 断线补拉与生产部署清单

已认证连接的 `hello.missed_events` 大于 0 时，App 自动调用 `GET /api/v1/events?since=<本地最后事件时间>`，按 `event.id` 去重合并，单次最多补收 200 条。服务端需要保存离线期间的事件，并按设备或用户隔离数据。

正式上线前至少完成：

- 使用 HTTPS/WSS，校验 API Token、Basic 凭据和每个 WebSocket 连接的设备 token；不要信任客户端提交的用户身份。
- 使用安全随机数生成并散列存储 token，支持过期、撤销和设备注销；不要把密码写入日志。
- 按用户/设备保存连接与离线事件，实现 `events` 补拉、唯一事件 ID 和去重；`ack` 可用于送达统计。
- 实现 25 秒心跳及超时清理，并检查 Nginx 等反向代理的 WebSocket Upgrade 和读取超时配置。
- 限制请求体和消息大小，为 `/push` 或内部投递入口增加鉴权、授权与限流。
- 标准移动端后台/杀进程投递仍需另行完成 FCM/APNs 原生桥接，不能把 WebSocket 在线推送当作系统后台推送。

---

## 配置存储

所有配置保存在系统应用配置目录中：

- **Windows**: `%APPDATA%/com.deepnotifier.app/`
- **macOS**: `~/Library/Application Support/com.deepnotifier.app/`
- **Linux**: `~/.config/com.deepnotifier.app/`

文件说明：

| 文件 | 格式 | 内容 |
|------|------|------|
| `config.toml` | TOML | 所有应用设置 |
| `todos.json` | JSON | 待办事项列表 |

---

## 快捷键与操作

| 操作 | 说明 |
|------|------|
| 点击关闭按钮 ✕ | 隐藏到托盘 |
| 双击托盘图标 | 显示主窗口 |

---

## 常见问题

### Q: 如何彻底退出应用？

A: 右键系统托盘图标 → 点击「退出」。

### Q: 收到通知但没有声音？

A: 检查：1) 通知设置中声音是否开启；2) 勿扰模式是否启用；3) 系统音量是否正常。

### Q: 滚动字幕不显示？

A: 检查：1) 通知设置中字幕是否开启；2) 勿扰模式是否启用；3) 在滚动字幕设置中点击「预览」测试。

### Q: 多显示器下字幕只在主屏幕显示？

A: deepNotifier 会自动为每个显示器创建独立的字幕窗口。如果字幕未出现在副屏，请重启应用后重试。

### Q: Webhook 收不到通知？

A: 确保：1) 本机 Webhook 服务已启用；2) 端口未被防火墙阻止；3) 如果 deepNotifier 在内网，需要配置内网穿透。

### Q: 如何重置所有设置？

A: 进入 **设置** → 点击右上角「重置」→ 点击「确认」。

### Q: 手机杀进程后还能收到告警吗？

A: 当前标准移动端不能。应用运行期间通过 WebSocket 接收，回到前台后自动重连并补拉。杀进程后的投递需要完成 FCM/APNs 原生桥接、配置推送凭据并实现服务端推送；仅有模板代码并不等于已经支持。

### Q: 连接状态一直显示「离线」？

A: 依次检查：1) 服务器地址与 API Token 是否正确；2) 手机与服务器网络是否互通（同一局域网、防火墙放行）；3) 是否用 release 包连接明文 HTTP 地址（release 包禁止明文 HTTP，请改用 debug 包或给服务端配置 TLS）。
