//! Minimal reference implementation of the deepNotifier protocol v1.
//!
//! This is a local-integration demo ONLY. It deliberately does NOT implement
//! device persistence, FCM/APNs push, or the `since` back-fill endpoint —
//! see `docs/protocol-v1.md` for the full contract.
//!
//! Run:  cargo run -p dn-core --example demo_server
//! Push:  curl -X POST localhost:3930/push \
//!          -H "Content-Type: application/json" \
//!          -d '{"title":"Deploy finished","body":"Build #42 passed","severity":"Info"}'

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    http::{header::AUTHORIZATION, HeaderMap, StatusCode},
    response::Response,
    routing::{get, post},
    Json, Router,
};
use chrono::Local;
use dn_core::{
    AuthTokenResponse, ClientMessage, NotificationEvent, NotificationSource, Platform,
    RegisterDeviceResponse, ServerAuthMethod, ServerMessage, Severity, TodoEvent, UserInfo,
};
use futures_util::{sink::SinkExt, stream::StreamExt};
use std::collections::HashMap;

use tokio::sync::broadcast;

const PORT: u16 = 3930;
const PING_INTERVAL_SECS: u64 = 25;

#[derive(Clone)]
struct AppState {
    /// Serialized `ServerMessage::Notification` JSON broadcast to all clients.
    events_tx: broadcast::Sender<String>,
    auth_method: ServerAuthMethod,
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
        auth_method,
    };

    let app = Router::new()
        .route("/api/v1/ws", get(ws_handler))
        .route("/api/v1/auth/token", post(issue_token))
        .route("/api/v1/devices", post(register_device))
        .route("/push", post(push))
        .route("/healthz", get(|| async { "ok" }))
        .with_state(state);

    let addr = format!("0.0.0.0:{PORT}");
    println!("demo-server listening on {addr}");
    println!("demo: any ?token= accepted, any bearer token accepted");
    println!("demo: unauthenticated clients receive auth_required method={auth_method:?}");
    println!("demo: any non-empty basic credentials accepted at /api/v1/auth/token");
    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

async fn issue_token(headers: HeaderMap) -> Result<Json<AuthTokenResponse>, StatusCode> {
    let authenticated = headers
        .get(AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Basic "))
        .is_some_and(|value| !value.trim().is_empty());
    if !authenticated {
        return Err(StatusCode::UNAUTHORIZED);
    }
    Ok(Json(AuthTokenResponse {
        api_token: "demo-api-token".into(),
    }))
}

async fn register_device() -> Json<RegisterDeviceResponse> {
    Json(RegisterDeviceResponse {
        device_id: "demo-device".into(),
        ws_token: "demo-ws-token".into(),
        user: Some(UserInfo {
            username: "demo-user".into(),
            display_name: Some("Demo User".into()),
        }),
    })
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
    Query(query): Query<HashMap<String, String>>,
) -> Response {
    let authenticated = query.get("token").is_some_and(|token| !token.is_empty());
    ws.on_upgrade(move |socket| async move {
        if authenticated {
            handle_socket(socket, state).await;
        } else {
            advertise_auth_method(socket, state.auth_method).await;
        }
    })
}

async fn advertise_auth_method(mut socket: WebSocket, method: ServerAuthMethod) {
    let message = ServerMessage::AuthRequired { v: 1, method };
    let _ = socket
        .send(Message::Text(
            serde_json::to_string(&message).unwrap().into(),
        ))
        .await;
}

async fn handle_socket(socket: WebSocket, state: AppState) {
    let (mut sender, mut receiver) = socket.split();
    let mut events_rx = state.events_tx.subscribe();

    // Server speaks first: hello.
    let hello = ServerMessage::Hello {
        v: 1,
        server_time: Local::now().to_rfc3339(),
        missed_events: 0,
    };
    if sender
        .send(Message::Text(serde_json::to_string(&hello).unwrap().into()))
        .await
        .is_err()
    {
        return;
    }

    let mut ping_timer = tokio::time::interval(std::time::Duration::from_secs(PING_INTERVAL_SECS));
    ping_timer.tick().await; // skip the immediate first tick

    loop {
        tokio::select! {
            // Forward broadcast notifications to this client.
            msg = events_rx.recv() => {
                match msg {
                    Ok(text) => {
                        if sender.send(Message::Text(text.into())).await.is_err() { break; }
                    }
                    Err(broadcast::error::RecvError::Lagged(n)) => {
                        println!("client lagged, {n} events skipped");
                    }
                    Err(_) => break,
                }
            }
            // Heartbeat.
            _ = ping_timer.tick() => {
                let ping = ServerMessage::Ping {
                    v: 1,
                    ts: Local::now().timestamp() as u64,
                };
                if sender
                    .send(Message::Text(serde_json::to_string(&ping).unwrap().into()))
                    .await
                    .is_err()
                { break; }
            }
            // Client messages: hello / pong / ack.
            item = receiver.next() => {
                match item {
                    Some(Ok(Message::Text(text))) => {
                        match serde_json::from_str::<ClientMessage>(&text) {
                            Ok(ClientMessage::Hello { platform, app_version, .. }) => {
                                let pf = match platform {
                                    Platform::Android => "android",
                                    Platform::Ios => "ios",
                                };
                                println!("client hello: {pf} v{app_version}");
                            }
                            Ok(ClientMessage::Pong { .. }) => {}
                            Ok(ClientMessage::Ack { ids, .. }) => {
                                println!("ack: {} event(s)", ids.len());
                            }
                            Err(e) => println!("bad client message: {e}"),
                        }
                    }
                    Some(Ok(Message::Close(_))) | None => break,
                    Some(Err(_)) => break,
                    _ => {}
                }
            }
        }
    }
    println!("client disconnected");
}

async fn push(
    State(state): State<AppState>,
    Json(body): Json<serde_json::Value>,
) -> Json<serde_json::Value> {
    let get = |k: &str| {
        body.get(k)
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string()
    };
    let severity = match get("severity").to_lowercase().as_str() {
        "warning" => Severity::Warning,
        "critical" => Severity::Critical,
        _ => Severity::Info,
    };
    let is_todo = get("type") == "todo" || get("event_type") == "todo";
    let todo = is_todo.then(|| TodoEvent {
        id: body
            .get("todo_id")
            .or_else(|| body.get("id"))
            .and_then(|value| value.as_str())
            .unwrap_or("")
            .to_string(),
        text: {
            let text = get("text");
            if text.is_empty() {
                get("title")
            } else {
                text
            }
        },
        due_date: body
            .get("due_date")
            .or_else(|| body.get("due_at"))
            .and_then(|value| value.as_str())
            .unwrap_or("")
            .to_string(),
        completed: body.get("completed").and_then(|value| value.as_bool()),
    });
    let title = {
        let title = get("title");
        if title.is_empty() {
            get("text")
        } else {
            title
        }
    };
    let event = NotificationEvent {
        id: uuid::Uuid::new_v4().to_string(),
        source: NotificationSource::Custom,
        event_type: if todo.is_some() {
            "todo".into()
        } else {
            get("event_type")
        },
        title,
        body: get("body"),
        severity,
        timestamp: Local::now(),
        raw_payload: None,
        url: body.get("url").and_then(|v| v.as_str()).map(Into::into),
        pid: None,
        todo,
    };
    let msg = ServerMessage::Notification { v: 1, event };
    let n = state
        .events_tx
        .send(serde_json::to_string(&msg).unwrap())
        .unwrap_or(0);
    println!("pushed to {n} client(s)");
    Json(serde_json::json!({ "delivered_to": n }))
}
