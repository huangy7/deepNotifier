use crate::poller::client;
use crate::state::AppState;
use std::collections::{HashMap, HashSet};
use tracing::error;

pub fn start(state: AppState) {
    tauri::async_runtime::spawn(async move {
        let endpoints = state.config.read().await.poll.endpoints.clone();

        for endpoint in endpoints {
            if !endpoint.enabled {
                continue;
            }
            let interval_secs = endpoint.interval_secs.max(10);

            let tx = state.notification_tx.clone();

            tauri::async_runtime::spawn(async move {
                let mut last_hash: u64 = 0;
                let mut event_hashes: HashMap<String, u64> = HashMap::new();
                let mut interval =
                    tokio::time::interval(tokio::time::Duration::from_secs(interval_secs));
                loop {
                    interval.tick().await;
                    match client::poll_endpoint(&endpoint).await {
                        Ok(result) => {
                            if result.content_hash == last_hash {
                                continue;
                            }
                            last_hash = result.content_hash;
                            let mut current_keys = HashSet::new();
                            for event in result.events {
                                let (key, fingerprint) = if let Some(todo) = &event.todo {
                                    let identity = if todo.id.is_empty() {
                                        format!("{}:{}", todo.text, todo.due_date)
                                    } else {
                                        todo.id.clone()
                                    };
                                    (
                                        format!("todo:{identity}"),
                                        serde_json::to_string(todo).unwrap_or_default(),
                                    )
                                } else {
                                    ("response".into(), result.content_hash.to_string())
                                };
                                current_keys.insert(key.clone());
                                let event_hash = client::compute_hash(&fingerprint);
                                if event_hashes.get(&key) == Some(&event_hash) {
                                    continue;
                                }
                                event_hashes.insert(key, event_hash);
                                let _ = tx.send(event).await;
                            }
                            event_hashes.retain(|key, _| current_keys.contains(key));
                        }
                        Err(e) => {
                            error!("Poll error for {}: {}", endpoint.name, e);
                        }
                    }
                }
            });
        }
    });
}
