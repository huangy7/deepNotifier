use tauri::Emitter;

use crate::notifier::dispatcher::{NotificationEvent, NotificationSource};
use crate::state::AppState;
use crate::todo::models::{TodoItem, TodoSource};

pub async fn ingest_notification<R: tauri::Runtime>(
    app_handle: &tauri::AppHandle<R>,
    state: &AppState,
    event: &NotificationEvent,
    transport: &str,
) -> Option<TodoItem> {
    let data = event.todo.clone()?;
    if !state.config.read().await.todo.auto_add {
        return None;
    }

    let text = if data.text.trim().is_empty() {
        event.title.trim().to_string()
    } else {
        data.text.trim().to_string()
    };
    if text.is_empty() {
        return None;
    }

    let source = if transport == "poll" || matches!(event.source, NotificationSource::Poll { .. }) {
        TodoSource::Pull
    } else {
        TodoSource::Push {
            remote_addr: transport.to_string(),
        }
    };
    let item = TodoItem {
        id: data.id,
        text,
        completed: data.completed.unwrap_or(false),
        due_date: data.due_date,
        created_at: event.timestamp.to_rfc3339(),
        source,
        pomodoro_count: 0,
    };
    let (item, changed) = state
        .todo_store
        .write()
        .await
        .upsert(item, data.completed.is_some());
    if changed {
        let _ = app_handle.emit("todos-updated", ());
    }
    Some(item)
}
