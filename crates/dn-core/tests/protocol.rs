use chrono::Local;
use dn_core::*;

fn sample_event() -> NotificationEvent {
    NotificationEvent {
        id: "550e8400-e29b-41d4-a716-446655440000".into(),
        source: NotificationSource::GitHub,
        event_type: "pull_request.opened".into(),
        title: "PR #42 opened".into(),
        body: "feat: mobile".into(),
        severity: Severity::Warning,
        timestamp: Local::now(),
        raw_payload: None,
        url: Some("https://example.com/pr/42".into()),
        pid: None,
        todo: None,
    }
}

#[test]
fn server_notification_roundtrip() {
    let msg = ServerMessage::Notification {
        v: 1,
        event: sample_event(),
    };
    let json = serde_json::to_string(&msg).unwrap();
    let parsed: ServerMessage = serde_json::from_str(&json).unwrap();
    match parsed {
        ServerMessage::Notification { v, event } => {
            assert_eq!(v, 1);
            assert_eq!(event.id, "550e8400-e29b-41d4-a716-446655440000");
            assert_eq!(event.severity, Severity::Warning);
        }
        other => panic!("unexpected: {other:?}"),
    }
}

#[test]
fn wire_format_matches_protocol_doc() {
    // Exact shapes from docs/protocol-v1.md must parse.
    let hello: ServerMessage = serde_json::from_str(
        r#"{"v":1,"type":"hello","server_time":"2025-01-01T12:00:00+08:00","missed_events":3}"#,
    )
    .unwrap();
    assert!(matches!(
        hello,
        ServerMessage::Hello {
            missed_events: 3,
            ..
        }
    ));

    let ping: ServerMessage =
        serde_json::from_str(r#"{"v":1,"type":"ping","ts":1700000000}"#).unwrap();
    assert!(matches!(ping, ServerMessage::Ping { ts: 1700000000, .. }));

    let pong: ClientMessage =
        serde_json::from_str(r#"{"v":1,"type":"pong","ts":1700000000}"#).unwrap();
    assert!(matches!(pong, ClientMessage::Pong { .. }));

    let ack: ClientMessage =
        serde_json::from_str(r#"{"v":1,"type":"ack","ids":["a","b"]}"#).unwrap();
    assert!(matches!(ack, ClientMessage::Ack { .. }));

    let auth: ServerMessage =
        serde_json::from_str(r#"{"v":1,"type":"auth_required","method":"basic"}"#).unwrap();
    assert!(matches!(
        auth,
        ServerMessage::AuthRequired {
            method: ServerAuthMethod::Basic,
            ..
        }
    ));

    let hello_c: ClientMessage =
        serde_json::from_str(r#"{"v":1,"type":"hello","platform":"ios","app_version":"0.2.0"}"#)
            .unwrap();
    assert!(matches!(
        hello_c,
        ClientMessage::Hello {
            platform: Platform::Ios,
            ..
        }
    ));
}

#[test]
fn missing_v_field_defaults_to_one() {
    let ping: ServerMessage = serde_json::from_str(r#"{"type":"ping","ts":1}"#).unwrap();
    assert!(matches!(ping, ServerMessage::Ping { v: 1, .. }));
}

#[test]
fn auth_token_response_matches_protocol_doc() {
    let response: AuthTokenResponse =
        serde_json::from_str(r#"{"api_token":"user-token"}"#).unwrap();
    assert_eq!(response.api_token, "user-token");
}

#[test]
fn registration_user_info_is_optional_and_backward_compatible() {
    let legacy: RegisterDeviceResponse =
        serde_json::from_str(r#"{"device_id":"dev-1","ws_token":"ws-1"}"#).unwrap();
    assert!(legacy.user.is_none());

    let current: RegisterDeviceResponse = serde_json::from_str(
        r#"{"device_id":"dev-1","ws_token":"ws-1","user":{"username":"alice","display_name":"Alice"}}"#,
    )
    .unwrap();
    let user = current.user.unwrap();
    assert_eq!(user.username, "alice");
    assert_eq!(user.display_name.as_deref(), Some("Alice"));
}

#[test]
fn todo_payload_is_optional_and_roundtrips() {
    let legacy = serde_json::to_value(sample_event()).unwrap();
    let decoded: NotificationEvent = serde_json::from_value(legacy).unwrap();
    assert!(decoded.todo.is_none());

    let mut event = sample_event();
    event.event_type = "todo".into();
    event.todo = Some(TodoEvent {
        id: "todo-123".into(),
        text: "Release".into(),
        due_date: "2026-08-01".into(),
        completed: None,
    });
    let json = serde_json::to_string(&event).unwrap();
    assert!(!json.contains("completed"));
    let decoded: NotificationEvent = serde_json::from_str(&json).unwrap();
    let todo = decoded.todo.unwrap();
    assert_eq!(todo.id, "todo-123");
    assert_eq!(todo.text, "Release");
    assert_eq!(todo.completed, None);
}

#[test]
fn severity_serialization_is_pascal_case() {
    assert_eq!(
        serde_json::to_string(&Severity::Critical).unwrap(),
        "\"Critical\""
    );
    assert_eq!(
        serde_json::to_string(&NotificationSource::GitLab).unwrap(),
        "\"GitLab\""
    );
}
