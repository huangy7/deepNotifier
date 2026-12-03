use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TodoItem {
    pub id: String,
    pub text: String,
    pub completed: bool,
    #[serde(default)]
    pub due_date: String,
    pub created_at: String,
    #[serde(default)]
    pub source: TodoSource,
    #[serde(default)]
    pub pomodoro_count: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum TodoSource {
    #[default]
    Manual,
    Pull,
    Push {
        remote_addr: String,
    },
}
