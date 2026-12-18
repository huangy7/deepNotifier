use chrono::Datelike;

use crate::config::schema::{DndConfig, DndSchedule, WeekDay};

fn is_schedule_active_at(schedules: &[DndSchedule], now: chrono::DateTime<chrono::Local>) -> bool {
    let current_time = now.format("%H:%M").to_string();
    let current_weekday = to_chrono_weekday(&now.weekday());

    for schedule in schedules {
        if !schedule.enabled {
            continue;
        }

        if !schedule
            .days
            .iter()
            .any(|d| same_weekday(d, &current_weekday))
        {
            continue;
        }

        if current_time >= schedule.start_time && current_time < schedule.end_time {
            return true;
        }
    }
    false
}

pub fn is_effective(config: &DndConfig) -> bool {
    is_effective_at(config, chrono::Local::now())
}

fn is_effective_at(config: &DndConfig, now: chrono::DateTime<chrono::Local>) -> bool {
    config.enabled || is_schedule_active_at(&config.schedules, now)
}

fn to_chrono_weekday(wd: &chrono::Weekday) -> String {
    match wd {
        chrono::Weekday::Mon => "Mon".into(),
        chrono::Weekday::Tue => "Tue".into(),
        chrono::Weekday::Wed => "Wed".into(),
        chrono::Weekday::Thu => "Thu".into(),
        chrono::Weekday::Fri => "Fri".into(),
        chrono::Weekday::Sat => "Sat".into(),
        chrono::Weekday::Sun => "Sun".into(),
    }
}

fn same_weekday(config_day: &WeekDay, chrono_day: &str) -> bool {
    let day_str = match config_day {
        WeekDay::Mon => "Mon",
        WeekDay::Tue => "Tue",
        WeekDay::Wed => "Wed",
        WeekDay::Thu => "Thu",
        WeekDay::Fri => "Fri",
        WeekDay::Sat => "Sat",
        WeekDay::Sun => "Sun",
    };
    day_str == chrono_day
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::TimeZone;

    fn schedule(enabled: bool) -> DndSchedule {
        DndSchedule {
            id: "workday".into(),
            name: "Workday".into(),
            start_time: "09:00".into(),
            end_time: "17:00".into(),
            days: vec![WeekDay::Mon],
            enabled,
        }
    }

    fn monday(hour: u32, minute: u32) -> chrono::DateTime<chrono::Local> {
        chrono::Local
            .with_ymd_and_hms(2026, 12, 14, hour, minute, 0)
            .single()
            .unwrap()
    }

    #[test]
    fn manual_switch_controls_effective_state_without_schedules() {
        let mut config = DndConfig::default();
        assert!(!is_effective_at(&config, monday(12, 0)));
        config.enabled = true;
        assert!(is_effective_at(&config, monday(12, 0)));
    }

    #[test]
    fn schedule_uses_weekday_and_start_inclusive_end_exclusive_bounds() {
        let schedules = vec![schedule(true)];
        assert!(is_schedule_active_at(&schedules, monday(9, 0)));
        assert!(is_schedule_active_at(&schedules, monday(16, 59)));
        assert!(!is_schedule_active_at(&schedules, monday(8, 59)));
        assert!(!is_schedule_active_at(&schedules, monday(17, 0)));

        let tuesday = chrono::Local
            .with_ymd_and_hms(2026, 12, 15, 12, 0, 0)
            .single()
            .unwrap();
        assert!(!is_schedule_active_at(&schedules, tuesday));
    }

    #[test]
    fn effective_state_combines_manual_switch_and_enabled_schedules() {
        let mut config = DndConfig {
            enabled: false,
            schedules: vec![schedule(true)],
        };
        assert!(is_effective_at(&config, monday(12, 0)));
        assert!(!is_effective_at(&config, monday(18, 0)));

        config.schedules[0].enabled = false;
        assert!(!is_effective_at(&config, monday(12, 0)));
        config.enabled = true;
        assert!(is_effective_at(&config, monday(18, 0)));
    }
}
