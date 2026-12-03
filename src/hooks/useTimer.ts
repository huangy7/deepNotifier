import { useState, useEffect, useCallback } from "react";
import { api, onEvent } from "@/lib/tauri";
import type { TimerState } from "@/types";

const defaultTimer: TimerState = {
  mode: "pomodoro",
  status: "idle",
  remaining_secs: 0,
  total_secs: 0,
  pomodoro_round: 0,
};

export function useTimer() {
  const [timer, setTimer] = useState<TimerState>(defaultTimer);

  useEffect(() => {
    api.getTimerState().then(setTimer).catch(() => {});
    const unlisten1 = onEvent<number>("timer-tick", (remaining_secs) => {
      setTimer((prev) => ({ ...prev, remaining_secs }));
    });
    const unlisten2 = onEvent<void>("timer-completed", () => {
      setTimer((prev) => ({ ...prev, status: "completed" as const }));
    });
    const unlisten3 = onEvent<TimerState>("timer-state", setTimer);
    return () => {
      unlisten1.then((fn) => fn());
      unlisten2.then((fn) => fn());
      unlisten3.then((fn) => fn());
    };
  }, []);

  const startPomodoro = useCallback(
    async (opts?: {
      work_mins?: number;
      short_break_mins?: number;
      long_break_mins?: number;
      rounds?: number;
      todo_id?: string;
    }) => {
      const next = await api.startPomodoro(opts);
      setTimer(next);
      return next;
    },
    [],
  );

  const pause = useCallback(async () => {
    const next = await api.pauseTimer();
    setTimer(next);
  }, []);

  const stop = useCallback(async () => {
    const next = await api.stopTimer();
    setTimer(next);
  }, []);

  const resume = useCallback(async () => {
    const next = await api.resumeTimer();
    setTimer(next);
  }, []);

  return { timer, startPomodoro, pause, resume, stop };
}
