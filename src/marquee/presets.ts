import type { MarqueeStyle } from "@/types";

export interface MarqueePreset {
  style: MarqueeStyle;
  height: number;
  bg_color: string;
  text_color: string;
  font_size: number;
  font_family: string;
  opacity: number;
}

export const MARQUEE_PRESETS: Record<string, MarqueePreset> = {
  poster: {
    style: "neon",
    height: 52,
    bg_color: "#070817",
    text_color: "#20d9f2",
    font_size: 20,
    font_family: "'Noto Sans SC', sans-serif",
    opacity: 0.9,
  },
  kawaii: {
    style: "cream",
    height: 52,
    bg_color: "#f5e6c7",
    text_color: "#9b512d",
    font_size: 20,
    font_family: "'Noto Serif SC', Georgia, serif",
    opacity: 0.94,
  },
  professional: {
    style: "minimal",
    height: 52,
    bg_color: "#090a0d",
    text_color: "#f5f5f2",
    font_size: 17,
    font_family: "'Noto Sans SC', sans-serif",
    opacity: 0.76,
  },
  game: {
    style: "game",
    height: 52,
    bg_color: "#06152f",
    text_color: "#c9ff68",
    font_size: 20,
    font_family: "Arial, 'Noto Sans SC', sans-serif",
    opacity: 0.94,
  },
  chinese: {
    style: "chinese",
    height: 52,
    bg_color: "#071e1a",
    text_color: "#eed9a0",
    font_size: 20,
    font_family: "'Noto Serif SC', 'KaiTi', serif",
    opacity: 0.92,
  },
  anime: {
    style: "playful",
    height: 52,
    bg_color: "#32149b",
    text_color: "#ffffff",
    font_size: 20,
    font_family: "'ZCOOL KuaiLe', 'Noto Sans SC', cursive",
    opacity: 0.9,
  },
  pixel: {
    style: "pixel",
    height: 52,
    bg_color: "#061739",
    text_color: "#fff7d6",
    font_size: 20,
    font_family: "'JetBrains Mono', 'SimHei', monospace",
    opacity: 0.94,
  },
  transparent: {
    style: "glass",
    height: 52,
    bg_color: "#183c70",
    text_color: "#f4fbff",
    font_size: 19,
    font_family: "'Noto Sans SC', sans-serif",
    opacity: 0.82,
  },
  newspaper: {
    style: "newspaper",
    height: 52,
    bg_color: "#cfc3aa",
    text_color: "#1c1a16",
    font_size: 20,
    font_family: "'Noto Serif SC', Georgia, serif",
    opacity: 0.95,
  },
  botanical: {
    style: "botanical",
    height: 52,
    bg_color: "#e9e5cd",
    text_color: "#405038",
    font_size: 20,
    font_family: "Georgia, 'KaiTi', serif",
    opacity: 0.94,
  },
  alert: {
    style: "industrial",
    height: 52,
    bg_color: "#202324",
    text_color: "#17191b",
    font_size: 20,
    font_family: "Impact, 'SimHei', sans-serif",
    opacity: 0.96,
  },
  starry: {
    style: "starry",
    height: 52,
    bg_color: "#080e33",
    text_color: "#f4edd2",
    font_size: 20,
    font_family: "'Noto Serif SC', Georgia, serif",
    opacity: 0.92,
  },
  ink: {
    style: "ink",
    height: 56,
    bg_color: "#c9c2b1",
    text_color: "#222923",
    font_size: 20,
    font_family: "'Noto Serif SC', 'KaiTi', serif",
    opacity: 0.96,
  },
  azure: {
    style: "azure",
    height: 56,
    bg_color: "#061f20",
    text_color: "#203e35",
    font_size: 20,
    font_family: "'Noto Serif SC', 'KaiTi', serif",
    opacity: 0.96,
  },
  moonwindow: {
    style: "moonwindow",
    height: 52,
    bg_color: "#071a25",
    text_color: "#182c33",
    font_size: 22,
    font_family: "'Noto Serif SC', 'KaiTi', serif",
    opacity: 0.96,
  },
};
