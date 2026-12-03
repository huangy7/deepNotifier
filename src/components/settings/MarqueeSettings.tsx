import { useEffect, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/cn";
import { api } from "@/lib/tauri";
import type { MarqueeConfig, MarqueePosition } from "@/types";
import { MARQUEE_PRESETS, type MarqueePreset } from "@/marquee/presets";
import { MarqueeArt } from "@/marquee/MarqueeArt";
import { MarqueeFinish } from "@/marquee/MarqueeFinish";
import { MoonwindowArt } from "@/marquee/MoonwindowArt";
import "@/marquee/marquee.css";

interface Props {
  config: MarqueeConfig;
  onChange: (config: MarqueeConfig) => void;
}

const FONT_OPTIONS = [
  { value: "sans-serif", label: "System Sans" },
  { value: "'Noto Sans SC', sans-serif", label: "Noto Sans SC" },
  { value: "'Noto Serif SC', Georgia, serif", label: "Noto Serif (Poster)" },
  { value: "'Noto Serif SC', 'KaiTi', serif", label: "Noto Serif / 楷体" },
  { value: "Impact, 'SimHei', sans-serif", label: "Impact / 黑体" },
  { value: "'Comic Sans MS', 'YouYuan', cursive", label: "Comic / 幼圆" },
  { value: "'ZCOOL KuaiLe', 'Noto Sans SC', cursive", label: "ZCOOL KuaiLe" },
  { value: "'Liu Jian Mao Cao', 'KaiTi', serif", label: "Liu Jian Mao Cao" },
  { value: "'JetBrains Mono', 'SimHei', monospace", label: "JetBrains Mono" },
  { value: "Georgia, 'KaiTi', serif", label: "Georgia / 楷体" },
];

export function MarqueeSettings({ config, onChange }: Props) {
  const t = useI18n();
  const [preview, setPreview] = useState(false);
  const [previewText, setPreviewText] = useState(t.settings.marquee.previewText);

  const activePreset = Object.entries(MARQUEE_PRESETS).find(([, preset]) =>
    (Object.keys(preset) as (keyof MarqueePreset)[]).every(
      (k) => config[k] === preset[k],
    ),
  )?.[0] ?? null;

  const applyPreset = (key: string) => {
    onChange({ ...config, ...MARQUEE_PRESETS[key] });
  };

  const patch = (partial: Partial<MarqueeConfig>) =>
    onChange({ ...config, ...partial });

  const togglePreview = (on: boolean) => {
    setPreview(on);
    if (!on) api.hideMarquee();
  };

  useEffect(() => {
    return () => {
      api.hideMarquee();
    };
  }, []);

  useEffect(() => {
    if (!preview) return;
    const timer = setTimeout(() => {
      const text = previewText.trim() || t.settings.marquee.previewText;
      api.previewMarquee(text).catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [preview, previewText, t.settings.marquee.previewText]);

  // While the preview bar is on screen, re-apply config changes live
  // (debounced: slider drags fire onChange continuously). Without this the
  // bar keeps the config from when the preview was toggled on, making e.g.
  // the transparency slider look like it does nothing.
  useEffect(() => {
    if (!preview) return;
    const timer = setTimeout(() => {
      api.refreshMarqueeConfig().catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [config, preview]);

  return (
    <div className="space-y-5">
      {/* Preview */}
      <div className="space-y-3 p-3 rounded-sm border border-border-subtle bg-white/50">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">{t.settings.marquee.preview}</p>
          <Toggle checked={preview} onChange={togglePreview} />
        </div>
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.previewContent}</p>
          <Input
            value={previewText}
            onChange={(event) => setPreviewText(event.target.value)}
            placeholder={t.settings.marquee.previewPlaceholder}
            maxLength={500}
          />
        </div>
      </div>

      {/* Preset Themes */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <p className="text-[11px] font-mono text-text-muted uppercase tracking-wider">
            {t.settings.marquee.presetThemes}
          </p>
          {activePreset !== null && (
            <span className="text-[10px] font-medium text-accent bg-accent/10 px-1.5 py-0.5 rounded-sm">
              {t.settings.marquee.presets[activePreset as keyof typeof t.settings.marquee.presets]}
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {Object.entries(MARQUEE_PRESETS).map(([key, preset]) => (
            <button
              key={key}
              onClick={() => applyPreset(key)}
              className={cn(
                "flex flex-col items-center gap-2 p-2 rounded-md border bg-white/45 transition-all duration-150",
                "hover:border-accent/40 hover:shadow-sm hover:-translate-y-0.5",
                activePreset === key
                  ? "border-accent ring-1 ring-accent/20"
                  : "border-border-subtle",
              )}
            >
              <span
                className={`marquee-theme-preview marquee-${preset.style}`}
                style={{
                  "--marquee-opacity": preset.opacity,
                  "--user-bg": preset.bg_color,
                  "--user-text": preset.text_color,
                  "--user-font": preset.font_family,
                } as React.CSSProperties}
              >
                <span className="marquee-item">
                  <span className="marquee-visuals" aria-hidden="true">
                    {preset.style === "moonwindow" ? (
                      <MoonwindowArt />
                    ) : (
                      <>
                        <MarqueeArt style={preset.style} />
                        <MarqueeFinish style={preset.style} />
                      </>
                    )}
                  </span>
                  <span className="marquee-text">滚动字幕</span>
                </span>
              </span>
              <span className="text-[11px] text-text-secondary leading-tight text-center">
                {t.settings.marquee.presets[key as keyof typeof t.settings.marquee.presets]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Position & Duration & Tracks */}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.position}</p>
          <Select
            value={config.position}
            onChange={(e) => patch({ position: e.target.value as MarqueePosition })}
            options={[
              { value: "Top", label: t.settings.marquee.top },
              { value: "Bottom", label: t.settings.marquee.bottom },
            ]}
          />
        </div>
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.duration}</p>
          <Input
            type="number"
            value={config.duration_secs}
            onChange={(e) => patch({ duration_secs: Number(e.target.value) || 30 })}
          />
        </div>
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.tracks}</p>
          <Select
            value={String(config.tracks)}
            onChange={(e) => patch({ tracks: Number(e.target.value) })}
            options={[
              { value: "1", label: "1" },
              { value: "2", label: "2" },
              { value: "3", label: "3" },
            ]}
          />
        </div>
      </div>

      {/* Speed & Height */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.speed}</p>
          <Input
            type="number"
            value={config.speed}
            onChange={(e) => patch({ speed: Number(e.target.value) || 100 })}
          />
        </div>
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.height}</p>
          <Input
            type="number"
            value={config.height}
            onChange={(e) => patch({ height: Number(e.target.value) || 40 })}
          />
        </div>
      </div>

      {/* Font Family & Font Size */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.fontFamily}</p>
          <Select
            value={config.font_family}
            onChange={(e) => patch({ font_family: e.target.value })}
            options={FONT_OPTIONS.map((f) => ({ value: f.value, label: f.label }))}
          />
        </div>
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.fontSize}</p>
          <Input
            type="number"
            value={config.font_size}
            onChange={(e) => patch({ font_size: Number(e.target.value) || 16 })}
          />
        </div>
      </div>

      {/* Colors */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.bgColor}</p>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={config.bg_color === "transparent" ? "#000000" : config.bg_color}
              onChange={(e) => patch({ bg_color: e.target.value })}
              className="w-8 h-8 rounded-sm cursor-pointer border border-border-subtle bg-transparent p-0.5"
            />
            <Input
              value={config.bg_color}
              onChange={(e) => patch({ bg_color: e.target.value })}
              className="flex-1 font-mono"
              placeholder="transparent"
            />
          </div>
        </div>
        <div>
          <p className="text-xs text-text-muted mb-1">{t.settings.marquee.textColor}</p>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={config.text_color}
              onChange={(e) => patch({ text_color: e.target.value })}
              className="w-8 h-8 rounded-sm cursor-pointer border border-border-subtle bg-transparent p-0.5"
            />
            <Input
              value={config.text_color}
              onChange={(e) => patch({ text_color: e.target.value })}
              className="flex-1 font-mono"
            />
          </div>
        </div>
      </div>

      {/* Background transparency (UI-inverted: config stores CSS opacity, but
          the slider presents "transparency" where larger = more see-through) */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{t.settings.marquee.opacity}</p>
          <p className="text-xs text-text-muted mt-0.5">{t.settings.marquee.opacityDesc}</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={parseFloat((1 - config.opacity).toFixed(2))}
            onChange={(e) =>
              patch({ opacity: parseFloat((1 - parseFloat(e.target.value)).toFixed(2)) })
            }
            className="w-24 h-1 accent-accent"
          />
          <span className="text-xs font-mono text-text-muted w-10 text-right">
            {Math.round((1 - config.opacity) * 100)}%
          </span>
        </div>
      </div>
    </div>
  );
}
