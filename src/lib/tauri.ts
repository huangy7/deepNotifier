import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AppConfig, AppInfo, CliStatus, KokoroPackageStatus, NotificationEvent, ServerConfig, ServerStatus, TimerState, TodoItem, HookInstallResult } from "@/types";

export const api = {
  getConfig: () => invoke<AppConfig>("get_config"),
  saveConfig: (config: AppConfig) => invoke<void>("save_config", { config }),
  resetConfig: () => invoke<AppConfig>("reset_config"),
  getAppInfo: () => invoke<AppInfo>("get_app_info"),
  openUserGuide: (language: string) =>
    invoke<void>("open_user_guide", { language }),

  getNotifications: (limit?: number) =>
    invoke<NotificationEvent[]>("get_notifications", { limit }),
  clearNotifications: () => invoke<void>("clear_notifications"),
  previewCliAlert: (eventType: "stop" | "notification" | "posttooluse", title: string, body: string) =>
    invoke<void>("cli_alert_preview", { eventType, title, body }),

  stopTimer: () => invoke<TimerState>("stop_timer"),
  pauseTimer: () => invoke<TimerState>("pause_timer"),
  resumeTimer: () => invoke<TimerState>("resume_timer"),
  getTimerState: () => invoke<TimerState>("get_timer_state"),
  startPomodoro: (opts?: {
    work_mins?: number;
    short_break_mins?: number;
    long_break_mins?: number;
    rounds?: number;
    todo_id?: string;
  }) =>
    invoke<TimerState>("start_pomodoro", {
      workMins: opts?.work_mins ?? null,
      shortBreakMins: opts?.short_break_mins ?? null,
      longBreakMins: opts?.long_break_mins ?? null,
      rounds: opts?.rounds ?? null,
      todoId: opts?.todo_id ?? null,
    }),

  toggleDnd: () => invoke<boolean>("toggle_dnd"),
  getDndStatus: () => invoke<boolean>("get_dnd_status"),

  showMarquee: (text: string) => invoke<void>("show_marquee", { text }),
  previewMarquee: (text: string) => invoke<void>("preview_marquee", { text }),
  hideMarquee: () => invoke<void>("hide_marquee"),
  refreshMarqueeConfig: () => invoke<void>("refresh_marquee_config"),

  getTodos: () => invoke<TodoItem[]>("get_todos"),
  addTodo: (text: string, dueDate?: string) =>
    invoke<TodoItem>("add_todo", { text, dueDate }),
  toggleTodo: (id: string) => invoke<void>("toggle_todo", { id }),
  deleteTodo: (id: string) => invoke<void>("delete_todo", { id }),
  importPomodoroCounts: (counts: Record<string, number>) =>
    invoke<void>("import_pomodoro_counts", { counts }),

  getHostIp: () => invoke<string>("get_host_ip"),
  getWanIp: () => invoke<string>("get_wan_ip"),

  listSounds: () => invoke<string[]>("list_sounds"),
  importSound: (path: string) => invoke<string>("import_sound", { path }),
  previewSound: (soundFile: string) => invoke<void>("preview_sound", { soundFile }),
  previewTts: (text: string) => invoke<void>("preview_tts", { text }),
  getKokoroPackageStatus: () => invoke<KokoroPackageStatus>("get_kokoro_package_status"),
  downloadKokoroPackage: () => invoke<KokoroPackageStatus>("download_kokoro_package"),

  previewToast: () => invoke<void>("toast_preview"),

  installHooks: (cliIds?: string[]) =>
    invoke<HookInstallResult[]>("install_hooks", { cliIds: cliIds ?? null }),
  uninstallHooks: (cliIds?: string[]) =>
    invoke<HookInstallResult[]>("uninstall_hooks", { cliIds: cliIds ?? null }),
  checkCliStatus: () =>
    invoke<CliStatus[]>("check_cli_status"),

  focusPendingPid: () => invoke<void>("focus_pending_pid"),

  getMobileServerStatus: () => invoke<ServerStatus>("mobile_server_status"),
  mobileServerRegister: (
    serverUrl: string,
    authMethod: ServerConfig["auth_method"],
    apiToken: string,
    username: string,
    password: string,
  ) =>
    invoke<void>("mobile_server_register", { serverUrl, authMethod, apiToken, username, password }),
  mobileServerConnect: (serverUrl?: string) =>
    invoke<ServerConfig["auth_method"] | null>("mobile_server_connect", { serverUrl: serverUrl ?? null }),
  mobileServerDisconnect: () => invoke<void>("mobile_server_disconnect"),
  mobileServerUnregister: () => invoke<void>("mobile_server_unregister"),
  mobilePushTokenUpdate: (token: string) =>
    invoke<void>("mobile_push_token_update", { token }),

  // Debug / test
  debugFocusPid: (pid: number) =>
    invoke<{
      pid: number;
      direct_window_found: boolean;
      parent_chain: number[];
      window_found_via_parent: number | null;
      success: boolean;
    }>("debug_focus_pid", { pid }),
  debugGetPendingPid: () => invoke<number | null>("debug_get_pending_pid"),
};

export function onEvent<T>(
  event: string,
  handler: (payload: T) => void,
): Promise<UnlistenFn> {
  return listen<T>(event, (e) => handler(e.payload));
}
