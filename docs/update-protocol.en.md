# deepNotifier Update Protocol

## Client behavior

On desktop, open **Settings → Help & About → Check for Updates**. The client uses the update endpoints and public key embedded in the installer. They are not read from the editable `config.toml` and cannot be changed in the UI.

The flow is: check → show release notes → user confirmation → download and signature verification → install and restart. Network failures are reported as errors, not as “latest version”. Mobile does not show this feature.

## Build configuration

Create the Git-ignored `deploy.local/updater.json`:

```json
{
  "endpoints": [
    "https://update.example.com/api/v1/apps/deep-notifier/updates/{{target}}/{{arch}}/{{current_version}}"
  ],
  "pubkey": "Tauri updater public key"
}
```

Run `build-release.bat deploy.local` on Windows or `./build-release.sh deploy.local` on macOS / Linux. The endpoints and public key are embedded at build time. Keep the updater private key only in the signing environment.

## Check for an update

```http
GET /api/v1/apps/{app_id}/updates/{target}/{arch}/{current_version}
Accept: application/json
```

Example:

```http
GET /api/v1/apps/deep-notifier/updates/windows/x86_64/{current_version}
```

- `app_id`: application identifier, such as `deep-notifier`.
- `target`: `windows`, `linux`, or `darwin`.
- `arch`: `x86_64`, `aarch64`, etc.
- `current_version`: semantic version without a `v` prefix.

This protocol has no channel. The server publishes stable releases only.

### Update available: 200 OK

```http
Content-Type: application/json; charset=utf-8
Cache-Control: no-store
```

```json
{
  "version": "{version}",
  "notes": "Added application updates and bug fixes",
  "pub_date": "2026-12-14T02:00:00Z",
  "url": "https://update.example.com/api/v1/apps/deep-notifier/releases/{version}/windows/x86_64/deepNotifier_{version}_x64-setup.exe",
  "signature": "Complete contents of the installer's .sig file"
}
```

`version` must be newer than the client. `url` must be an absolute URL for the requested target and architecture. `signature` is the `.sig` content, not a SHA-256 digest.

### No update: 204 No Content

Return `204` with no body when the client is current or no installer is published for its platform.

### Errors

- `400 Bad Request`: invalid version, target, or architecture.
- `404 Not Found`: unknown application.
- `429 Too Many Requests`: rate limit exceeded.
- `500 Internal Server Error`: server failure.

`200` and `204` are successful responses. Network errors and error statuses such as `400`, `404`, `429`, and `500` are check failures, not “no update”.

## Installer download

Recommended routes:

```http
GET  /api/v1/apps/{app_id}/releases/{version}/{target}/{arch}/{filename}
HEAD /api/v1/apps/{app_id}/releases/{version}/{target}/{arch}/{filename}
```

Validate that the filename belongs to the release; never concatenate untrusted path segments directly into a filesystem path. Support `Content-Length`, `ETag`, and `Range` where possible. Redirecting to HTTPS object storage or a CDN is also supported.

## Signing and publishing

Generate a keypair:

```bash
npx tauri signer generate -w updater-private.key --ci
```

Never commit the private key or place it in the download directory. Put the public key in `deploy.local/updater.json`.

For local builds, save the private key as `deploy.local/updater-private.key`. `build-release.bat deploy.local` on Windows and `./build-release.sh deploy.local` on macOS / Linux discover this file and pass its path through Tauri's updater signing environment variables. External `TAURI_SIGNING_PRIVATE_KEY` or `TAURI_SIGNING_PRIVATE_KEY_PATH` configuration takes precedence. Provide the key password through `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The key file is not written into the client updater configuration.

Sign the installer:

```bash
npx tauri signer sign deepNotifier_{version}_x64-setup.exe \
  --private-key-path updater-private.key
```

Publish both the installer and its generated `.sig`. If the private key changes, old clients cannot verify packages signed by the new key.

Use HTTPS in production. Tauri Updater release builds reject HTTP update endpoints by default. For HTTP on a trusted LAN or in a test environment, explicitly set `"dangerousInsecureTransportProtocol": true` in the build-time `updater.json`. HTTP does not encrypt transport and is not recommended for production. HTTPS protects transport; the Tauri signature verifies installer authenticity. Neither replaces the other, and installer signature verification remains mandatory when HTTP is used.
