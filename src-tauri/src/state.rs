use std::path::PathBuf;
use std::sync::Arc;
use std::time::Instant;
use tokio::sync::RwLock;

use crate::config::schema::AppConfig;
use crate::history::store::NotificationHistory;
use crate::notifier::dispatcher::NotificationEvent;
use crate::timer::engine::TimerState;
use crate::todo::store::TodoStore;

/// A snapshot of CLI installation status for a given project directory.
pub type CliStatusCache = Arc<RwLock<std::collections::HashMap<String, bool>>>;

/// Tracks an in-flight CLI tool approval for timeout detection.
#[derive(Debug, Clone)]
pub struct ApprovalSession {
    pub start: Instant,
    pub pid: u32,
    pub cli_id: String,
    pub cli_name: String,
}

pub type ApprovalSessions = Arc<RwLock<std::collections::HashMap<String, ApprovalSession>>>;

/// Last known display context for a CLI conversation. Prompt-only hook events
/// update this cache without creating a user-facing notification.
#[derive(Debug, Clone, Default)]
pub struct CliSessionContext {
    pub title: Option<String>,
    pub last_prompt: Option<String>,
    pub cwd: Option<String>,
    pub turn_prompts: std::collections::VecDeque<(String, String)>,
}

impl CliSessionContext {
    const MAX_TURN_PROMPTS: usize = 32;

    pub fn cache_turn_prompt(&mut self, turn_id: String, prompt: String) {
        if let Some((_, cached)) = self
            .turn_prompts
            .iter_mut()
            .find(|(cached_id, _)| cached_id == &turn_id)
        {
            *cached = prompt;
            return;
        }
        self.turn_prompts.push_back((turn_id, prompt));
        if self.turn_prompts.len() > Self::MAX_TURN_PROMPTS {
            self.turn_prompts.pop_front();
        }
    }

    pub fn prompt_for_turn(&self, turn_id: &str) -> Option<&str> {
        self.turn_prompts
            .iter()
            .find(|(cached_id, _)| cached_id == turn_id)
            .map(|(_, prompt)| prompt.as_str())
    }

    pub fn take_prompt_for_turn(&mut self, turn_id: &str) -> Option<String> {
        let index = self
            .turn_prompts
            .iter()
            .position(|(cached_id, _)| cached_id == turn_id)?;
        self.turn_prompts.remove(index).map(|(_, prompt)| prompt)
    }
}

pub type CliSessionContexts = Arc<RwLock<std::collections::HashMap<String, CliSessionContext>>>;

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<RwLock<AppConfig>>,
    pub config_dir: PathBuf,
    pub notification_tx: tokio::sync::mpsc::Sender<NotificationEvent>,
    pub notification_rx: Arc<RwLock<Option<tokio::sync::mpsc::Receiver<NotificationEvent>>>>,
    pub dnd_active: Arc<RwLock<bool>>,
    pub history: Arc<RwLock<NotificationHistory>>,
    pub timer_state: Arc<RwLock<TimerState>>,
    pub timer_cancel: Arc<RwLock<Option<tokio::sync::oneshot::Sender<()>>>>,
    /// Serializes timer commands with phase transitions and their side effects.
    pub timer_operation: Arc<tokio::sync::Mutex<()>>,
    /// Bumped on every start/stop so a superseded tick loop can detect it is stale.
    pub timer_generation: Arc<std::sync::atomic::AtomicU64>,
    pub todo_store: Arc<RwLock<TodoStore>>,
    pub cli_installed_cache: CliStatusCache,
    /// Last notification's source process PID, retained while click-to-focus is disabled.
    pub pending_pid: Arc<RwLock<Option<u32>>>,
    /// In-flight approval sessions keyed by approval_id (session_id in legacy hooks)
    pub approval_sessions: ApprovalSessions,
    /// Display metadata keyed by CLI ID and the CLI's real session ID
    pub cli_session_contexts: CliSessionContexts,
}
