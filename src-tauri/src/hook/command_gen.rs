/// Generate a webhook POST command for the given event type.
///
/// Returns (unix_cmd, windows_cmd) — the injector picks based on platform.
/// The original CLI event JSON is forwarded unchanged. Metadata that the CLI
/// does not own is sent in HTTP headers, so approval correlation IDs never
/// overwrite the real conversation's session_id.
pub struct GeneratedCommand {
    pub unix: String,
    pub windows: String,
}

pub fn generate_webhook_command(
    port: u16,
    cli_id: &str,
    cli_name: &str,
    event_type: &str,
    approval_timeout_secs: u32,
) -> GeneratedCommand {
    match event_type {
        "stop" | "notification" | "session_context" => {
            generate_forward(port, cli_id, cli_name, event_type, false)
        }
        "prompt_from_env" => generate_forward(port, cli_id, cli_name, "session_context", true),
        "pretooluse" => generate_pretooluse(port, cli_id, cli_name),
        "posttooluse" => generate_posttooluse(port, cli_id, cli_name, approval_timeout_secs),
        _ => generate_forward(port, cli_id, cli_name, "stop", false),
    }
}

pub fn generate_antigravity_command(
    port: u16,
    event_type: &str,
    approval_timeout_secs: u32,
) -> GeneratedCommand {
    let response = match event_type {
        "stop" => r#"{"decision":"stop"}"#,
        "pretooluse" => r#"{"decision":"allow"}"#,
        _ => "{}",
    };
    let base = generate_webhook_command(
        port,
        "antigravity",
        "Antigravity",
        event_type,
        approval_timeout_secs,
    );
    GeneratedCommand {
        unix: format!("{}; printf '%s\\n' '{}'", base.unix, response),
        windows: antigravity_powershell(port, event_type),
    }
}

fn antigravity_powershell(port: u16, event_type: &str) -> String {
    let mut script = String::from(
        "$s=[Console]::In.ReadToEnd();if([string]::IsNullOrWhiteSpace($s)){$s='{}'};\
         $pp=(Get-CimInstance Win32_Process -Filter ('ProcessId='+$PID)).ParentProcessId;\
         if(!$pp){$pp=$PID};$send=$true;",
    );
    if matches!(event_type, "pretooluse" | "posttooluse") {
        script.push_str(
            "$d=Join-Path $HOME '.deepnotifier/approval';\
             $f=Join-Path $d ('antigravity.'+$pp+'.txt');",
        );
    }
    if event_type == "pretooluse" {
        script.push_str(
            "$sid=[Guid]::NewGuid().ToString();[IO.Directory]::CreateDirectory($d)|Out-Null;\
             [IO.File]::WriteAllText($f,$sid);",
        );
    } else if event_type == "posttooluse" {
        script.push_str(
            "$sid='';$send=$false;if([IO.File]::Exists($f)){\
             $sid=[IO.File]::ReadAllText($f).Trim();[IO.File]::Delete($f);$send=!!$sid};",
        );
    }
    script.push_str(&format!(
        "$h=@{{'X-DeepNotifier-Cli-Id'='antigravity';\
         'X-DeepNotifier-Cli-Name'='Antigravity';\
         'X-DeepNotifier-Event-Type'='{}';'X-DeepNotifier-Pid'=[string]$pp}};",
        event_type
    ));
    if matches!(event_type, "pretooluse" | "posttooluse") {
        script.push_str("$h['X-DeepNotifier-Approval-Id']=$sid;");
    }
    let output = match event_type {
        "stop" => "(@{decision='stop'}|ConvertTo-Json -Compress)",
        "pretooluse" => "(@{decision='allow'}|ConvertTo-Json -Compress)",
        _ => "'{}'",
    };
    script.push_str(&format!(
        "if($send){{try{{Invoke-RestMethod -Uri 'http://localhost:{}/hook/cli' \
         -Method Post -ContentType 'application/json; charset=utf-8' -Headers $h \
         -Body $s -TimeoutSec 5|Out-Null}}catch{{}}}};[Console]::Out.Write({})",
        port, output
    ));
    format!(
        "powershell -NoProfile -NonInteractive -Command \"{}\"",
        script
    )
}

/// Escape a string for embedding in a JavaScript single-quoted string literal.
fn js_sq(s: &str) -> String {
    s.replace('\\', "\\\\")
        .replace('\'', "\\'")
        .replace('\n', "\\n")
        .replace('\r', "\\r")
}

fn node_forward(
    port: u16,
    cli_id: &str,
    cli_name: &str,
    event_type: &str,
    approval: Option<&str>,
    prompt_from_env: bool,
) -> String {
    let approval_header = approval
        .map(|_| ", 'x-deepnotifier-approval-id': sid".to_string())
        .unwrap_or_default();
    let prompt = if prompt_from_env {
        "if(process.env.USER_PROMPT)b.prompt=process.env.USER_PROMPT;"
    } else {
        ""
    };
    format!(
        r#"node -e "try{{var s='';process.stdin.on('data',c=>s+=c);process.stdin.on('end',()=>{{var b={{}};try{{b=JSON.parse(s.trim()||'{{}}')}}catch(e){{b={{message:s}}}};if(!b||typeof b!=='object'||Array.isArray(b))b={{message:String(b)}};{}require('http').request({{hostname:'localhost',port:{},path:'/hook/cli',method:'POST',headers:{{'content-type':'application/json','x-deepnotifier-cli-id':'{}','x-deepnotifier-cli-name':'{}','x-deepnotifier-event-type':'{}','x-deepnotifier-pid':String(process.ppid){}}}}},r=>r.resume()).on('error',()=>{{}}).end(JSON.stringify(b))}});process.stdin.resume()}}catch(e){{}}""#,
        prompt,
        port,
        js_sq(cli_id),
        js_sq(cli_name),
        event_type,
        approval_header,
    )
}

fn unix_forward(
    port: u16,
    cli_id: &str,
    cli_name: &str,
    event_type: &str,
    approval_header: &str,
) -> String {
    format!(
        r#"( BODY=$(cat 2>/dev/null); [ -n "$BODY" ] || BODY='{{}}'; curl -s --max-time 5 --connect-timeout 3 -X POST "http://localhost:{}/hook/cli" -H 'Content-Type: application/json' -H 'X-DeepNotifier-Cli-Id: {}' -H 'X-DeepNotifier-Cli-Name: {}' -H 'X-DeepNotifier-Event-Type: {}' -H "X-DeepNotifier-Pid: $PPID"{} --data-binary "$BODY" 2>/dev/null || true ) &"#,
        port, cli_id, cli_name, event_type, approval_header,
    )
}

fn generate_forward(
    port: u16,
    cli_id: &str,
    cli_name: &str,
    event_type: &str,
    prompt_from_env: bool,
) -> GeneratedCommand {
    let windows = node_forward(port, cli_id, cli_name, event_type, None, prompt_from_env);
    // Kiro exposes the prompt as USER_PROMPT rather than in stdin. Kiro itself
    // is Node-based, so use the same lossless JSON encoder on Unix for it.
    let unix = if prompt_from_env {
        windows.clone()
    } else {
        unix_forward(port, cli_id, cli_name, event_type, "")
    };
    GeneratedCommand { unix, windows }
}

fn generate_pretooluse(port: u16, cli_id: &str, cli_name: &str) -> GeneratedCommand {
    let sid = "require('crypto').randomUUID()";
    let windows = format!(
        r#"node -e "try{{var ppid=process.ppid;var sid={};var p=require('os').homedir()+'/.deepnotifier/approval/';require('fs').mkdirSync(p,{{recursive:true}});require('fs').writeFileSync(p+'{}.'+ppid+'.txt',sid);var s='';process.stdin.on('data',c=>s+=c);process.stdin.on('end',()=>{{var b={{}};try{{b=JSON.parse(s.trim()||'{{}}')}}catch(e){{b={{message:s}}}};require('http').request({{hostname:'localhost',port:{},path:'/hook/cli',method:'POST',headers:{{'content-type':'application/json','x-deepnotifier-cli-id':'{}','x-deepnotifier-cli-name':'{}','x-deepnotifier-event-type':'pretooluse','x-deepnotifier-approval-id':sid,'x-deepnotifier-pid':String(ppid)}}}},r=>r.resume()).on('error',()=>{{}}).end(JSON.stringify(b))}});process.stdin.resume()}}catch(e){{}}""#,
        sid,
        cli_id,
        port,
        js_sq(cli_id),
        js_sq(cli_name),
    );
    let approval_header = " -H \"X-DeepNotifier-Approval-Id: $SID\"";
    let forward = unix_forward(port, cli_id, cli_name, "pretooluse", approval_header);
    let unix = format!(
        r#"SID=$(uuidgen 2>/dev/null || echo $$-$RANDOM); mkdir -p "$HOME/.deepnotifier/approval" 2>/dev/null; printf '%s' "$SID" > "$HOME/.deepnotifier/approval/{}.$PPID"; {}"#,
        cli_id, forward,
    );
    GeneratedCommand { unix, windows }
}

fn generate_posttooluse(
    port: u16,
    cli_id: &str,
    cli_name: &str,
    _timeout_secs: u32,
) -> GeneratedCommand {
    let windows = format!(
        r#"node -e "try{{var ppid=process.ppid;var fs=require('fs');var f=require('os').homedir()+'/.deepnotifier/approval/'+'{}.'+ppid+'.txt';var sid='';try{{sid=fs.readFileSync(f,'utf8').trim();fs.unlinkSync(f)}}catch(e){{}}if(sid){{var s='';process.stdin.on('data',c=>s+=c);process.stdin.on('end',()=>{{var b={{}};try{{b=JSON.parse(s.trim()||'{{}}')}}catch(e){{b={{message:s}}}};require('http').request({{hostname:'localhost',port:{},path:'/hook/cli',method:'POST',headers:{{'content-type':'application/json','x-deepnotifier-cli-id':'{}','x-deepnotifier-cli-name':'{}','x-deepnotifier-event-type':'posttooluse','x-deepnotifier-approval-id':sid,'x-deepnotifier-pid':String(ppid)}}}},r=>r.resume()).on('error',()=>{{}}).end(JSON.stringify(b))}});process.stdin.resume()}}else{{process.stdin.resume()}}}}catch(e){{}}""#,
        cli_id,
        port,
        js_sq(cli_id),
        js_sq(cli_name),
    );
    let approval_header = " -H \"X-DeepNotifier-Approval-Id: $SID\"";
    let forward = unix_forward(port, cli_id, cli_name, "posttooluse", approval_header);
    let unix = format!(
        r#"MARKER="$HOME/.deepnotifier/approval/{}.$PPID"; SID=$(cat "$MARKER" 2>/dev/null || echo ""); rm -f "$MARKER" 2>/dev/null; if [ -n "$SID" ]; then {}
fi"#,
        cli_id, forward,
    );
    GeneratedCommand { unix, windows }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stop_forwards_stdin_and_metadata() {
        let cmd = generate_webhook_command(3927, "kimi", "Kimi Code", "stop", 120);
        assert!(cmd.windows.contains("process.stdin.on('data'"));
        assert!(cmd.windows.contains("x-deepnotifier-event-type':'stop"));
        assert!(cmd.windows.contains("JSON.stringify(b)"));
        assert!(cmd.unix.contains("--data-binary \"$BODY\""));
        assert!(!cmd.windows.contains("Turn completed"));
    }

    #[test]
    fn kiro_context_reads_prompt_environment() {
        let cmd = generate_webhook_command(3927, "kiro", "Kiro", "prompt_from_env", 120);
        assert!(cmd.windows.contains("process.env.USER_PROMPT"));
        assert!(cmd.unix.contains("process.env.USER_PROMPT"));
        assert!(cmd
            .windows
            .contains("x-deepnotifier-event-type':'session_context"));
    }

    #[test]
    fn approval_commands_keep_real_session_id() {
        let pre = generate_webhook_command(3927, "codex", "Codex", "pretooluse", 120);
        let post = generate_webhook_command(3927, "codex", "Codex", "posttooluse", 120);
        assert!(pre.windows.contains("x-deepnotifier-approval-id':sid"));
        assert!(post.windows.contains("x-deepnotifier-approval-id':sid"));
        assert!(!pre.windows.contains("b.session_id=sid"));
        assert!(!post.windows.contains("b.session_id=sid"));
    }

    #[test]
    fn antigravity_commands_return_hook_protocol_json() {
        for (event, response) in [
            ("session_context", "{}"),
            ("stop", r#"{"decision":"stop"}"#),
            ("pretooluse", r#"{"decision":"allow"}"#),
            ("posttooluse", "{}"),
        ] {
            let cmd = generate_antigravity_command(3927, event, 120);
            assert!(cmd.windows.starts_with("powershell -NoProfile"));
            assert!(!cmd.windows.contains("node -e"));
            assert!(cmd.windows.contains("[Console]::Out.Write"));
            assert!(cmd.unix.contains(&format!("printf '%s\\n' '{}'", response)));
        }
        let pre = generate_antigravity_command(3927, "pretooluse", 120);
        let post = generate_antigravity_command(3927, "posttooluse", 120);
        assert!(pre.windows.contains("[Guid]::NewGuid()"));
        assert!(post.windows.contains("[IO.File]::ReadAllText"));
        assert!(pre.windows.contains("X-DeepNotifier-Approval-Id"));
    }

    #[cfg(windows)]
    #[test]
    fn antigravity_powershell_command_executes_and_forwards_payload() {
        use std::io::{Read, Write};

        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let server = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            stream
                .set_read_timeout(Some(std::time::Duration::from_secs(10)))
                .unwrap();
            let mut request = Vec::new();
            let mut buffer = [0_u8; 4096];
            loop {
                let count = stream.read(&mut buffer).unwrap();
                if count == 0 {
                    break;
                }
                request.extend_from_slice(&buffer[..count]);
                let text = String::from_utf8_lossy(&request);
                if let Some(header_end) = text.find("\r\n\r\n") {
                    let content_length = text[..header_end]
                        .lines()
                        .find_map(|line| {
                            let (name, value) = line.split_once(':')?;
                            name.eq_ignore_ascii_case("content-length")
                                .then(|| value.trim().parse::<usize>().ok())
                        })
                        .flatten()
                        .unwrap_or(0);
                    if request.len() >= header_end + 4 + content_length {
                        break;
                    }
                }
            }
            stream
                .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}")
                .unwrap();
            String::from_utf8_lossy(&request).to_string()
        });

        let command = generate_antigravity_command(port, "stop", 120);
        let script = command
            .windows
            .strip_prefix("powershell -NoProfile -NonInteractive -Command \"")
            .and_then(|script| script.strip_suffix('"'))
            .unwrap();
        let mut child = std::process::Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .spawn()
            .unwrap();
        child
            .stdin
            .as_mut()
            .unwrap()
            .write_all(br#"{"conversationId":"conversation-1","lastUserInput":"build it"}"#)
            .unwrap();
        drop(child.stdin.take());
        let output = child.wait_with_output().unwrap();
        assert!(
            output.status.success(),
            "PowerShell failed: status={:?}, stdout={}, stderr={}",
            output.status.code(),
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        );
        assert_eq!(
            String::from_utf8_lossy(&output.stdout).trim(),
            r#"{"decision":"stop"}"#
        );
        let request = server.join().unwrap();
        assert!(request.starts_with("POST /hook/cli HTTP/1.1"));
        assert!(request.contains("conversation-1"));
        assert!(request.contains("X-DeepNotifier-Event-Type: stop"));
    }

    #[test]
    fn generated_shell_commands_parse() {
        for event in [
            "stop",
            "notification",
            "session_context",
            "pretooluse",
            "posttooluse",
        ] {
            let cmd = generate_webhook_command(3927, "kimi", "Kimi Code", event, 120);
            // On Windows, `bash` commonly resolves to WSL rather than the
            // Git Bash used by the CLI; validate Unix syntax on Unix hosts.
            #[cfg(not(windows))]
            if let Ok(status) = std::process::Command::new("bash")
                .args(["-n", "-c", &cmd.unix])
                .status()
            {
                assert!(
                    status.success(),
                    "invalid Unix command for {event}: {}",
                    cmd.unix
                );
            }

            let script = cmd
                .windows
                .strip_prefix("node -e \"")
                .and_then(|s| s.strip_suffix('"'))
                .unwrap();
            let path =
                std::env::temp_dir().join(format!("dn-hook-{}-{}.js", std::process::id(), event));
            std::fs::write(&path, script).unwrap();
            let status = std::process::Command::new("node")
                .arg("--check")
                .arg(&path)
                .status()
                .unwrap();
            assert!(status.success(), "invalid Node command for {event}");
            std::fs::remove_file(path).ok();
        }
    }
}
