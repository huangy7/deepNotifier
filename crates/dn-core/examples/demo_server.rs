//! Local-integration demo for the WSS-only deepNotifier protocol v1.
//!
//! Run: cargo run -p dn-core --example demo_server
//! Push: curl -X POST localhost:3930/push -H "Content-Type: application/json" -d '{"title":"Deploy finished","body":"Build #42 passed"}'

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    http::StatusCode,
    routing::{get, post},
    Json, Router,
};
use chrono::Local;
use dn_core::{
    AuthCredentials, ClientMessage, NotificationDeviceState, NotificationEvent,
    NotificationFeedbackAction, RegisterDeviceResponse, ServerAuthMethod, ServerMessage, Severity,
    TodoEvent, UserInfo, CAP_API_TOKEN_ROTATION, CLIENT_CAPABILITIES,
};
use futures_util::{sink::SinkExt, stream::SplitSink, StreamExt};
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::{broadcast, Mutex};

const DEFAULT_PORT: u16 = 3930;
const PING_INTERVAL_SECS: u64 = 25;
const DEFAULT_API_TOKEN_ROTATION_SECS: u64 = 300;

#[derive(Clone, Default)]
struct DeviceRecord {
    ws_token: String,
    push_provider: Option<String>,
    push_token: Option<String>,
    feedback: HashMap<String, NotificationDeviceState>,
}

#[derive(Clone)]
struct AppState {
    events_tx: broadcast::Sender<String>,
    events: Arc<Mutex<Vec<NotificationEvent>>>,
    devices: Arc<Mutex<HashMap<String, DeviceRecord>>>,
    auth_method: ServerAuthMethod,
    api_token_rotation_secs: u64,
}

#[tokio::main]
async fn main() {
    let (events_tx, _) = broadcast::channel(256);
    let auth_method = match std::env::var("DEMO_AUTH_METHOD").as_deref() {
        Ok("basic") => ServerAuthMethod::Basic,
        _ => ServerAuthMethod::Token,
    };
    let state = AppState {
        events_tx,
        events: Arc::new(Mutex::new(Vec::new())),
        devices: Arc::new(Mutex::new(HashMap::new())),
        auth_method,
        api_token_rotation_secs: std::env::var("DEMO_API_TOKEN_ROTATE_SECS")
            .ok()
            .and_then(|value| value.parse::<u64>().ok())
            .unwrap_or(DEFAULT_API_TOKEN_ROTATION_SECS),
    };
    let app = Router::new()
        .route("/api/v1/ws", get(ws_handler))
        .route("/push", post(push))
        .route("/healthz", get(|| async { "ok" }))
        .with_state(state.clone());
    let port = std::env::var("DEMO_PORT")
        .ok()
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(DEFAULT_PORT);
    let addr = format!("0.0.0.0:{port}");
    println!("demo-server listening on {addr}");
    println!("demo: any non-empty token/basic credentials accepted");
    println!(
        "demo: API token rotation every {}s (0 disables)",
        state.api_token_rotation_secs
    );
    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

#[derive(Default, Deserialize)]
#[serde(default)]
struct PushInput {
    event_type: Option<String>,
    #[serde(rename = "type")]
    notification_type: Option<String>,
    title: Option<String>,
    tag: Option<String>,
    tags: Option<Vec<String>>,
    description: Option<String>,
    body: Option<String>,
    severity: Option<String>,
    url: Option<String>,
    todo: Option<String>,
    expires_at: Option<String>,
    styles: Option<String>,
}

async fn push(
    State(state): State<AppState>,
    Json(input): Json<PushInput>,
) -> Result<Json<NotificationEvent>, StatusCode> {
    let event = NotificationEvent {
        id: uuid::Uuid::new_v4().to_string(),
        source: dn_core::NotificationSource::Custom,
        event_type: input.event_type.unwrap_or_else(|| "demo".into()),
        notification_type: input.notification_type,
        title: input.title.unwrap_or_default(),
        tag: input.tag,
        tags: input.tags,
        description: input.description,
        body: input.body.unwrap_or_default(),
        severity: match input.severity.as_deref() {
            Some("Warning") => Severity::Warning,
            Some("Critical") => Severity::Critical,
            _ => Severity::Info,
        },
        timestamp: Local::now(),
        raw_payload: None,
        url: input.url,
        pid: None,
        todo: input.todo.map(|text| TodoEvent {
            id: text.clone(),
            text,
            due_date: String::new(),
            completed: None,
        }),
        expires_at: input
            .expires_at
            .and_then(|value| chrono::DateTime::parse_from_rfc3339(&value).ok())
            .map(|value| value.with_timezone(&Local)),
        device_state: None,
        styles: input
            .styles
            .and_then(|value| serde_json::from_str(&value).ok()),
    };
    state.events.lock().await.push(event.clone());
    let message = ServerMessage::Notification {
        v: 1,
        event: event.clone(),
    };
    let text = serde_json::to_string(&message).unwrap();
    let _ = state.events_tx.send(text);
    Ok(Json(event))
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
    Query(query): Query<HashMap<String, String>>,
) -> impl axum::response::IntoResponse {
    ws.on_upgrade(move |socket| async move {
        handle_socket(socket, state, query.get("token").cloned()).await;
    })
}

struct Session {
    api_token: Option<String>,
    device_id: Option<String>,
    supports_api_token_rotation: bool,
}

async fn send(
    writer: &mut SplitSink<WebSocket, Message>,
    message: ServerMessage,
) -> Result<(), ()> {
    let text = serde_json::to_string(&message).map_err(|_| ())?;
    writer
        .send(Message::Text(text.into()))
        .await
        .map_err(|_| ())
}

async fn send_error(
    writer: &mut SplitSink<WebSocket, Message>,
    request_id: Option<String>,
    code: &str,
    message: &str,
) -> Result<(), ()> {
    send(
        writer,
        ServerMessage::Error {
            v: 1,
            request_id,
            code: code.into(),
            message: message.into(),
            retryable: false,
        },
    )
    .await
}

async fn send_hello(
    writer: &mut SplitSink<WebSocket, Message>,
    state: &AppState,
) -> Result<(), ()> {
    send(
        writer,
        ServerMessage::Hello {
            v: 1,
            server_time: Local::now().to_rfc3339(),
            missed_events: state.events.lock().await.len() as u64,
            capabilities: CLIENT_CAPABILITIES
                .iter()
                .map(|capability| capability.to_string())
                .collect(),
        },
    )
    .await
}

async fn handle_socket(socket: WebSocket, state: AppState, ws_token: Option<String>) {
    let (mut writer, mut reader) = socket.split();
    let mut session = Session {
        api_token: None,
        device_id: None,
        supports_api_token_rotation: false,
    };
    if let Some(token) = ws_token.filter(|token| !token.is_empty()) {
        let devices = state.devices.lock().await;
        if let Some((device_id, _)) = devices.iter().find(|(_, device)| device.ws_token == token) {
            session.device_id = Some(device_id.clone());
            drop(devices);
            if send_hello(&mut writer, &state).await.is_err() {
                return;
            }
        } else {
            let _ = send_error(&mut writer, None, "unauthorized", "invalid ws_token").await;
            let _ = writer.close().await;
            return;
        }
    } else {
        let required = ServerMessage::AuthRequired {
            v: 1,
            method: state.auth_method,
            reason: None,
        };
        if send(&mut writer, required).await.is_err() {
            return;
        }
    }

    let mut events_rx = state.events_tx.subscribe();
    let mut ping_timer = tokio::time::interval(std::time::Duration::from_secs(PING_INTERVAL_SECS));
    ping_timer.tick().await;
    let mut rotation_timer = tokio::time::interval(std::time::Duration::from_secs(
        state.api_token_rotation_secs.max(1),
    ));
    rotation_timer.tick().await;
    loop {
        tokio::select! {
            event = events_rx.recv() => {
                match event {
                    Ok(text) if session.device_id.is_some() => {
                        if writer.send(Message::Text(text.into())).await.is_err() { break; }
                    }
                    Ok(_) => {}
                    Err(broadcast::error::RecvError::Lagged(_)) => {}
                    Err(_) => break,
                }
            }
            _ = ping_timer.tick() => {
                let message = ServerMessage::Ping { v: 1, ts: Local::now().timestamp() as u64 };
                if send(&mut writer, message).await.is_err() { break; }
            }
            _ = rotation_timer.tick(), if state.api_token_rotation_secs > 0 => {
                if session.device_id.is_some() && session.supports_api_token_rotation {
                    let rotation_id = format!("rot_{}", uuid::Uuid::new_v4());
                    let api_token = format!("dnp_{}", uuid::Uuid::new_v4());
                    let expires_in_secs = state.api_token_rotation_secs.saturating_mul(2).max(60);
                    let message = ServerMessage::ApiTokenRotated {
                        v: 1,
                        rotation_id: rotation_id.clone(),
                        api_token: api_token.clone(),
                        expires_at: (Local::now() + chrono::Duration::seconds(expires_in_secs as i64)).to_rfc3339(),
                        old_token_grace_seconds: 30,
                    };
                    if send(&mut writer, message).await.is_err() { break; }
                    session.api_token = Some(api_token);
                    println!("issued API token rotation {rotation_id}");
                }
            }
            item = reader.next() => {
                let text = match item {
                    Some(Ok(Message::Text(text))) => text,
                    Some(Ok(Message::Close(_))) | None => break,
                    Some(Ok(_)) => continue,
                    Some(Err(_)) => break,
                };
                let message = match serde_json::from_str::<ClientMessage>(&text) {
                    Ok(message) => message,
                    Err(error) => {
                        if send_error(&mut writer, None, "invalid_request", &error.to_string()).await.is_err() { break; }
                        continue;
                    }
                };
                let result = handle_client_message(&mut writer, &state, &mut session, message).await;
                if result.is_err() { break; }
            }
        }
    }
}

async fn handle_client_message(
    writer: &mut SplitSink<WebSocket, Message>,
    state: &AppState,
    session: &mut Session,
    message: ClientMessage,
) -> Result<(), ()> {
    match message {
        ClientMessage::Authenticate {
            request_id,
            credentials,
            ..
        } => {
            let (method, api_token) = match credentials {
                AuthCredentials::Token { api_token } if !api_token.trim().is_empty() => {
                    (ServerAuthMethod::Token, api_token)
                }
                AuthCredentials::Basic { username, password }
                    if !username.trim().is_empty() && !password.is_empty() =>
                {
                    (ServerAuthMethod::Basic, "demo-api-token".to_string())
                }
                _ => {
                    return send_error(
                        writer,
                        Some(request_id),
                        "unauthorized",
                        "invalid credentials",
                    )
                    .await;
                }
            };
            if method != state.auth_method {
                return send_error(
                    writer,
                    Some(request_id),
                    "invalid_request",
                    "wrong authentication method",
                )
                .await;
            }
            session.api_token = Some(api_token.clone());
            send(
                writer,
                ServerMessage::Authenticated {
                    v: 1,
                    request_id,
                    api_token: (method == ServerAuthMethod::Basic).then_some(api_token),
                },
            )
            .await
        }
        ClientMessage::RegisterDevice {
            request_id,
            registration,
            ..
        } => {
            if session.api_token.is_none() {
                return send_error(
                    writer,
                    Some(request_id),
                    "unauthorized",
                    "authenticate first",
                )
                .await;
            }
            let device_id = format!("dev_{}", uuid::Uuid::new_v4());
            let ws_token = format!("wst_{}", uuid::Uuid::new_v4());
            state.devices.lock().await.insert(
                device_id.clone(),
                DeviceRecord {
                    ws_token: ws_token.clone(),
                    push_provider: registration
                        .push_provider
                        .map(|provider| format!("{provider:?}").to_lowercase()),
                    push_token: registration.push_token,
                    ..DeviceRecord::default()
                },
            );
            session.device_id = Some(device_id.clone());
            let registered = ServerMessage::DeviceRegistered {
                v: 1,
                request_id,
                registration: RegisterDeviceResponse {
                    device_id,
                    ws_token,
                    user: Some(UserInfo {
                        username: "demo-user".into(),
                        display_name: Some("Demo User".into()),
                    }),
                },
            };
            send(writer, registered).await?;
            send_hello(writer, state).await
        }
        ClientMessage::CatchUp {
            request_id,
            device_id,
            since,
            ..
        } => {
            if session.device_id.as_deref() != Some(device_id.as_str()) {
                return send_error(writer, Some(request_id), "forbidden", "wrong device").await;
            }
            let since = since.and_then(|value| chrono::DateTime::parse_from_rfc3339(&value).ok());
            let feedback = state
                .devices
                .lock()
                .await
                .get(&device_id)
                .map(|device| device.feedback.clone())
                .unwrap_or_default();
            let events = state
                .events
                .lock()
                .await
                .iter()
                .filter(|event| since.is_none_or(|since| event.timestamp > since))
                .take(200)
                .cloned()
                .map(|mut event| {
                    if let Some(state) = feedback.get(&event.id) {
                        event.device_state = Some(state.clone());
                    }
                    event
                })
                .collect();
            send(
                writer,
                ServerMessage::Events {
                    v: 1,
                    request_id,
                    events,
                },
            )
            .await
        }
        ClientMessage::UpdatePushToken {
            request_id,
            device_id,
            push,
            ..
        } => {
            if session.device_id.as_deref() != Some(device_id.as_str()) {
                return send_error(writer, Some(request_id), "forbidden", "wrong device").await;
            }
            let mut devices = state.devices.lock().await;
            let Some(device) = devices.get_mut(&device_id) else {
                return send_error(writer, Some(request_id), "device_revoked", "unknown device")
                    .await;
            };
            device.push_provider = Some(format!("{:?}", push.push_provider).to_lowercase());
            device.push_token = Some(push.push_token);
            drop(devices);
            send(
                writer,
                ServerMessage::OperationSucceeded { v: 1, request_id },
            )
            .await
        }
        ClientMessage::UnregisterDevice {
            request_id,
            device_id,
            ..
        } => {
            if session.device_id.as_deref() != Some(device_id.as_str()) {
                return send_error(writer, Some(request_id), "forbidden", "wrong device").await;
            }
            state.devices.lock().await.remove(&device_id);
            session.device_id = None;
            send(
                writer,
                ServerMessage::OperationSucceeded { v: 1, request_id },
            )
            .await
        }
        ClientMessage::Hello {
            platform,
            app_version,
            capabilities,
            ..
        } => {
            session.supports_api_token_rotation = capabilities
                .iter()
                .any(|capability| capability == CAP_API_TOKEN_ROTATION);
            println!("client hello: {platform:?} v{app_version}");
            Ok(())
        }
        ClientMessage::ApiTokenRotationAck { rotation_id, .. } => {
            println!("API token rotation acknowledged: {rotation_id}");
            Ok(())
        }
        ClientMessage::Pong { .. } => Ok(()),
        ClientMessage::Ack { ids, .. } => {
            println!("ack: {}", ids.join(","));
            Ok(())
        }
        ClientMessage::NotificationFeedback {
            event_id,
            action,
            occurred_at,
            ..
        } => {
            let Some(device_id) = &session.device_id else {
                return Ok(());
            };
            let mut devices = state.devices.lock().await;
            let Some(device) = devices.get_mut(device_id) else {
                return Ok(());
            };
            let timestamp = chrono::DateTime::parse_from_rfc3339(&occurred_at)
                .map(|value| value.with_timezone(&Local))
                .unwrap_or_else(|_| Local::now());
            let state = device.feedback.entry(event_id.clone()).or_default();
            match action {
                NotificationFeedbackAction::Opened => {
                    state.opened_at.get_or_insert(timestamp);
                }
                NotificationFeedbackAction::Closed => {
                    state.closed_at.get_or_insert(timestamp);
                }
            }
            println!("feedback: {device_id} {event_id} {action:?}");
            Ok(())
        }
    }
}
