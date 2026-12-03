use crate::timer::engine::PomodoroPhase;

pub struct PomodoroMachine {
    pub phase: PomodoroPhase,
    pub round: u32,
    pub total_rounds: u32,
    pub work_mins: u32,
    pub short_break_mins: u32,
    pub long_break_mins: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PhaseAdvance {
    pub phase: Option<PomodoroPhase>,
    pub round: u32,
    pub duration_secs: u64,
    pub auto_start: bool,
    pub work_finished: bool,
}

impl PomodoroMachine {
    pub fn new(
        total_rounds: u32,
        work_mins: u32,
        short_break_mins: u32,
        long_break_mins: u32,
    ) -> Self {
        Self {
            phase: PomodoroPhase::Work,
            round: 1,
            total_rounds,
            work_mins,
            short_break_mins,
            long_break_mins,
        }
    }

    pub fn advance(&mut self, auto_start_break: bool, auto_start_work: bool) -> PhaseAdvance {
        let work_finished = self.phase == PomodoroPhase::Work;
        match self.phase {
            PomodoroPhase::Work if self.round >= self.total_rounds => {
                if self.long_break_mins == 0 {
                    self.completed(work_finished)
                } else {
                    self.phase = PomodoroPhase::LongBreak;
                    self.transition(auto_start_break, work_finished)
                }
            }
            PomodoroPhase::Work => {
                if self.short_break_mins == 0 {
                    self.begin_next_work(auto_start_work, work_finished)
                } else {
                    self.phase = PomodoroPhase::ShortBreak;
                    self.transition(auto_start_break, work_finished)
                }
            }
            PomodoroPhase::ShortBreak => self.begin_next_work(auto_start_work, work_finished),
            PomodoroPhase::LongBreak => self.completed(work_finished),
        }
    }

    fn begin_next_work(&mut self, auto_start: bool, work_finished: bool) -> PhaseAdvance {
        self.round += 1;
        self.phase = PomodoroPhase::Work;
        self.transition(auto_start, work_finished)
    }

    fn transition(&self, auto_start: bool, work_finished: bool) -> PhaseAdvance {
        PhaseAdvance {
            phase: Some(self.phase.clone()),
            round: self.round,
            duration_secs: self.current_duration_secs(),
            auto_start,
            work_finished,
        }
    }

    fn completed(&self, work_finished: bool) -> PhaseAdvance {
        PhaseAdvance {
            phase: None,
            round: self.round,
            duration_secs: 0,
            auto_start: false,
            work_finished,
        }
    }

    pub fn current_duration_secs(&self) -> u64 {
        match self.phase {
            PomodoroPhase::Work => self.work_mins as u64 * 60,
            PomodoroPhase::ShortBreak => self.short_break_mins as u64 * 60,
            PomodoroPhase::LongBreak => self.long_break_mins as u64 * 60,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn machine() -> PomodoroMachine {
        PomodoroMachine::new(2, 25, 5, 15)
    }

    #[test]
    fn work_to_break_honors_auto_start_break() {
        let mut machine = machine();
        let next = machine.advance(false, false);
        assert_eq!(next.phase, Some(PomodoroPhase::ShortBreak));
        assert_eq!(next.duration_secs, 300);
        assert!(!next.auto_start);
        assert!(next.work_finished);
    }

    #[test]
    fn break_to_work_honors_auto_start_work() {
        let mut machine = machine();
        machine.advance(true, false);
        let next = machine.advance(false, false);
        assert_eq!(next.phase, Some(PomodoroPhase::Work));
        assert_eq!(next.round, 2);
        assert_eq!(next.duration_secs, 1500);
        assert!(!next.auto_start);
        assert!(!next.work_finished);
    }

    #[test]
    fn zero_short_break_skips_directly_to_next_work() {
        let mut machine = PomodoroMachine::new(2, 25, 0, 15);
        let next = machine.advance(true, true);
        assert_eq!(next.phase, Some(PomodoroPhase::Work));
        assert_eq!(next.round, 2);
        assert!(next.auto_start);
        assert!(next.work_finished);
    }

    #[test]
    fn zero_long_break_completes_without_an_extra_notification_phase() {
        let mut machine = PomodoroMachine::new(1, 25, 5, 0);
        let next = machine.advance(true, true);
        assert_eq!(next.phase, None);
        assert_eq!(next.duration_secs, 0);
        assert!(next.work_finished);
    }

    #[test]
    fn finishing_long_break_completes_the_session() {
        let mut machine = PomodoroMachine::new(1, 25, 5, 15);
        machine.advance(true, true);
        let next = machine.advance(true, true);
        assert_eq!(next.phase, None);
        assert!(!next.work_finished);
    }
}
