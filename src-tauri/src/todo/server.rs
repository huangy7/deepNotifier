use axum::{extract::State, Json};
use std::sync::Arc;

use crate::state::AppState;
use crate::todo::models::{TodoItem, TodoSource};

pub async fn start(_app_handle: tauri::AppHandle, state: AppState, port: u16) {
    use axum::{routing::post, Router};

    let app = Router::new()
        .route("/todos", post(handle_push))
        .route("/todos/", post(handle_push))
        .with_state(Arc::new(state));

    let addr = format!("127.0.0.1:{}", port);
    tracing::info!("Legacy todo compatibility server listening on {}", addr);

    let listener = match tokio::net::TcpListener::bind(&addr).await {
        Ok(l) => l,
        Err(e) => {
            tracing::warn!("Failed to bind legacy todo server on {}: {}", addr, e);
            return;
        }
    };

    if let Err(e) = axum::serve(listener, app).await {
        tracing::warn!("Legacy todo server stopped: {}", e);
    }
}

pub async fn handle_push(
    State(state): State<Arc<AppState>>,
    Json(mut payload): Json<serde_json::Value>,
) -> Json<TodoItem> {
    payload["type"] = serde_json::Value::String("todo".into());
    let mut event = crate::webhook::custom::parse_custom_event(&payload, "title", "body", "Info");
    let todo = event.todo.as_mut().expect("todo payload");
    if todo.id.is_empty() {
        todo.id = uuid::Uuid::new_v4().to_string();
    }
    let item = TodoItem {
        id: todo.id.clone(),
        text: todo.text.clone(),
        completed: todo.completed.unwrap_or(false),
        due_date: todo.due_date.clone(),
        created_at: event.timestamp.to_rfc3339(),
        source: TodoSource::Push {
            remote_addr: "http".into(),
        },
        pomodoro_count: 0,
    };
    let _ = state.notification_tx.send(event).await;
    Json(item)
}
