import React, { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import type { MarqueeConfig, MarqueeStyle } from "../types";
import { MARQUEE_PRESETS } from "./presets";
import { MarqueeArt } from "./MarqueeArt";
import { MarqueeFinish } from "./MarqueeFinish";
import { MoonwindowArt } from "./MoonwindowArt";
import "./marquee.css";

interface MarqueeSnapshot {
  tracks: (string | null)[];
  config: MarqueeConfig;
}

const DEFAULT_CONFIG: MarqueeConfig = {
  style: "minimal",
  position: "Top",
  speed: 100,
  height: 52,
  font_size: 16,
  font_family: "'Noto Sans SC', sans-serif",
  bg_color: "#090a0d",
  text_color: "#f5f5f2",
  opacity: 0.76,
  duration_secs: 30,
  tracks: 2,
};

const STYLES: MarqueeStyle[] = [
  "neon",
  "cream",
  "minimal",
  "game",
  "chinese",
  "playful",
  "pixel",
  "glass",
  "newspaper",
  "botanical",
  "industrial",
  "starry",
  "ink",
  "azure",
  "moonwindow",
];

function normalizeStyle(style: string | undefined): MarqueeStyle {
  return STYLES.includes(style as MarqueeStyle) ? (style as MarqueeStyle) : "minimal";
}

function MarqueeItem({ text, style }: { text: string; style: MarqueeStyle }) {
  return (
    <span className="marquee-item">
      <span className="marquee-visuals" aria-hidden="true">
        {style === "moonwindow" ? (
          <MoonwindowArt />
        ) : (
          <>
            <MarqueeArt style={style} />
            <MarqueeFinish style={style} />
          </>
        )}
      </span>
      <span className="marquee-arrow marquee-arrow-left" aria-hidden="true" />
      <span className="marquee-text">{text}</span>
      <span className="marquee-arrow marquee-arrow-right" aria-hidden="true" />
    </span>
  );
}

function TrackRow({
  text,
  config,
  style,
  heightPct,
}: {
  text: string;
  config: MarqueeConfig;
  style: MarqueeStyle;
  heightPct: number;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const sequenceRef = useRef<HTMLSpanElement>(null);

  // JS-driven scrolling via `left` (NO CSS transform/animation). CSS
  // transform animations get their own compositor layer, which fails to
  // composite on the dGPU-driven monitor of hybrid-GPU laptops: the strip
  // background paints but the animated text layer never appears. Updating
  // `left` on an interval stays on the plain paint path and renders anywhere.
  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    let start: number | null = null;
    const timer = setInterval(() => {
      const now = performance.now();
      if (start === null) start = now;
      const cycle = sequenceRef.current?.offsetWidth ?? el.scrollWidth / 3;
      const viewport = el.parentElement?.clientWidth ?? window.innerWidth;
      const traveled = ((now - start) / 1000) * Math.max(config.speed, 1);
      const left = traveled <= viewport
        ? viewport - traveled
        : -((traveled - viewport) % cycle);
      el.style.left = `${left}px`;
    }, 33);
    return () => clearInterval(timer);
  }, [text, config.speed]);

  return (
    <div className="marquee-track" style={{ height: `${heightPct}%` }}>
      <div ref={innerRef} className="marquee-scroll">
        {[0, 1, 2].map((index) => (
          <span
            className="marquee-sequence"
            ref={index === 0 ? sequenceRef : undefined}
            aria-hidden={index > 0 ? "true" : undefined}
            key={index}
          >
            <MarqueeItem text={text} style={style} />
            <span className="marquee-gap" aria-hidden="true" />
          </span>
        ))}
      </div>
    </div>
  );
}

function Marquee() {
  const [snapshot, setSnapshot] = useState<MarqueeSnapshot | null>(null);

  // State acquisition: push events + 1s polling. On hybrid-GPU machines the
  // webview hosted on the dGPU-driven monitor can silently stop receiving
  // Tauri events, so polling get_marquee_state is the reliable channel there.
  useEffect(() => {
    const demoParams = new URLSearchParams(window.location.search);
    const demoStyle = demoParams.get("demo");
    if (demoStyle) {
      const preset = Object.values(MARQUEE_PRESETS).find((item) => item.style === demoStyle);
      if (preset) {
        const demoOpacity = Number(demoParams.get("opacity"));
        setSnapshot({
          tracks: ["欢迎来到直播间"],
          config: {
            ...DEFAULT_CONFIG,
            ...preset,
            opacity: Number.isFinite(demoOpacity) && demoParams.has("opacity")
              ? Math.min(1, Math.max(0, demoOpacity))
              : preset.opacity,
          },
        });
        return;
      }
    }

    // Keep object identity when unchanged: a fresh snapshot every poll would
    // retrigger the scroll effects and restart the animations every second.
    const apply = (next: MarqueeSnapshot | null) =>
      setSnapshot((prev) =>
        JSON.stringify(prev) === JSON.stringify(next) ? prev : next,
      );

    const pull = () => {
      invoke<MarqueeSnapshot | null>("get_marquee_state", {
        dpr: window.devicePixelRatio,
        w: window.innerWidth,
        h: window.innerHeight,
      })
        .then(apply)
        .catch(() => {});
    };
    pull();
    const pollTimer = setInterval(pull, 1000);

    const unlisten = listen<MarqueeSnapshot>("marquee-state", (e) => apply(e.payload));
    return () => {
      clearInterval(pollTimer);
      unlisten.then((f) => f());
    };
  }, []);

  const config = snapshot?.config ?? DEFAULT_CONFIG;
  const style = normalizeStyle(config.style);
  // Only active tracks are rendered. The container fills the whole window
  // (100vh) and the tracks split it evenly, rather than sizing content from
  // config.height: on mixed-DPI multi-monitor setups the backend's physical
  // pixel sizing and the webview's CSS viewport can disagree by a few pixels
  // (e.g. a 40px client holding 50px of content), which used to squash the
  // bar into a thin clipped line on the secondary monitor.
  const active = (snapshot?.tracks ?? []).filter((t): t is string => !!t);

  if (active.length === 0) return null;

  const sceneStyle = {
    "--marquee-opacity": config.opacity,
    "--user-bg": config.bg_color,
    "--user-text": config.text_color,
    "--user-font": config.font_family,
    "--user-font-size": `${config.font_size}px`,
  } as React.CSSProperties;

  return (
    <div className={`marquee-scene marquee-${style}`} style={sceneStyle}>
      <div className="marquee-backdrop" aria-hidden="true">
        <div className="marquee-ambient" />
      </div>
      {active.map((text, i) => (
        // Index in the key guards against duplicate texts on two tracks.
        <TrackRow
          key={`${i}:${text}`}
          text={text}
          config={config}
          style={style}
          heightPct={100 / active.length}
        />
      ))}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("marquee-root")!).render(
  <React.StrictMode>
    <Marquee />
  </React.StrictMode>,
);
