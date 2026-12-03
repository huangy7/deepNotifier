use chrono::{DateTime, Local};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TimerState {
    pub mode: TimerMode,
    pub status: TimerStatus,
    pub remaining_secs: u64,
    pub total_secs: u64,
    pub pomodoro_round: u32,
    pub pomodoro_phase: Option<PomodoroPhase>,
    pub started_at: Option<DateTime<Local>>,
    pub phase_ends_at: Option<DateTime<Local>>,
    pub current_task_id: Option<String>,
}

impl Default for TimerState {
    fn default() -> Self {
        Self {
            mode: TimerMode::Countdown,
            status: TimerStatus::Idle,
            remaining_secs: 0,
            total_secs: 0,
            pomodoro_round: 0,
            pomodoro_phase: None,
            started_at: None,
            phase_ends_at: None,
            current_task_id: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TimerMode {
    Countdown,
    Pomodoro,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum TimerStatus {
    Idle,
    Running,
    Paused,
    Completed,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PomodoroPhase {
    Work,
    ShortBreak,
    LongBreak,
}

pub fn remaining_seconds(deadline: &DateTime<Local>, now: &DateTime<Local>) -> u64 {
    let milliseconds = (*deadline - *now).num_milliseconds().max(0);
    (milliseconds / 1000 + i64::from(milliseconds % 1000 != 0)) as u64
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn remaining_seconds_uses_deadline_and_never_underflows() {
        let now = chrono::Local::now();
        assert_eq!(
            remaining_seconds(&(now + chrono::Duration::seconds(90)), &now),
            90
        );
        assert_eq!(
            remaining_seconds(&(now - chrono::Duration::seconds(5)), &now),
            0
        );
    }
}
