# deepNotifier 检查更新协议

## 客户端行为

桌面端在 **设置 → 帮助与关于 → 检查更新** 中手动检查。客户端使用安装包内置的更新地址和公钥，不读取本地 `config.toml`，界面也不能修改更新地址。

流程：检查版本 → 展示更新说明 → 用户确认 → 下载并验证签名 → 安装并重启。网络错误显示为检查失败，不会误报为已是最新版。移动端不提供此入口。

## 构建配置

在 Git 忽略的 `deploy.local/updater.json` 中配置：

```json
{
  "endpoints": [
    "https://update.example.com/api/v1/apps/deep-notifier/updates/{{target}}/{{arch}}/{{current_version}}"
  ],
  "pubkey": "Tauri 更新公钥"
}
```

执行 `build-release.bat deploy.local`。`endpoints` 和 `pubkey` 由 Tauri 在构建时写入客户端；更新私钥只保存在签名环境。

## 检查更新

```http
GET /api/v1/apps/{app_id}/updates/{target}/{arch}/{current_version}
Accept: application/json
```

示例：

```http
GET /api/v1/apps/deep-notifier/updates/windows/x86_64/0.1.0
```

- `app_id`：应用标识，例如 `deep-notifier`。
- `target`：`windows`、`linux` 或 `darwin`。
- `arch`：`x86_64`、`aarch64` 等。
- `current_version`：不带 `v` 前缀的语义化版本。

当前协议不使用 channel，服务端只发布正式稳定版本。

### 有更新：200 OK

```http
Content-Type: application/json; charset=utf-8
Cache-Control: no-store
```

```json
{
  "version": "0.2.0",
  "notes": "新增检查更新功能，修复若干问题",
  "pub_date": "2026-12-14T02:00:00Z",
  "url": "https://update.example.com/api/v1/apps/deep-notifier/releases/0.2.0/windows/x86_64/deepNotifier_0.2.0_x64-setup.exe",
  "signature": "安装包对应 .sig 文件的完整文本"
}
```

`version` 必须高于客户端当前版本；`url` 必须是与请求平台和架构匹配的安装包绝对地址；`signature` 不是 SHA-256，而是 Tauri 签名工具生成的 `.sig` 内容。

### 没有更新：204 No Content

当前版本等于或高于最新正式版本，或者该平台没有可发布安装包时，返回无响应体的 `204`。

### 错误

- `400 Bad Request`：版本、平台或架构参数非法。
- `404 Not Found`：应用不存在。
- `429 Too Many Requests`：请求过于频繁。
- `500 Internal Server Error`：服务端异常。

除 `204` 外，网络错误和这些异常均应视为检查失败。

## 下载安装包

推荐下载路径：

```http
GET  /api/v1/apps/{app_id}/releases/{version}/{target}/{arch}/{filename}
HEAD /api/v1/apps/{app_id}/releases/{version}/{target}/{arch}/{filename}
```

服务端应验证文件名属于指定版本，不能直接把用户输入拼接为文件系统路径。建议支持 `Content-Length`、`ETag` 和 `Range`，也可重定向到 HTTPS 对象存储或 CDN。

## 签名与发布

生成密钥对：

```bash
npx tauri signer generate -w updater-private.key --ci
```

私钥不得上传到 Git 或更新下载目录。公钥写入 `deploy.local/updater.json`。

构建安装包后签名：

```bash
npx tauri signer sign deepNotifier_0.2.0_x64-setup.exe \
  --private-key-path updater-private.key
```

发布时需要同时提供安装包和生成的 `.sig`。更换私钥后，旧客户端无法验证新签名，必须谨慎管理密钥。

生产环境使用 HTTPS。当前 Tauri Updater 的 Release 构建会拒绝 HTTP 更新地址；不要用 `dangerousInsecureTransportProtocol` 规避生产环境的 HTTPS。HTTPS 保护传输，Tauri 签名验证安装包真实性，两者不能互相替代。
