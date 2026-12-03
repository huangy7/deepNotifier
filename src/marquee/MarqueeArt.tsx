import { useId } from "react";
import type { MarqueeStyle } from "../types";

const STROKE = { vectorEffect: "non-scaling-stroke" } as const;

function Blossom({ x, y, scale = 1, color = "#f5dfb5" }: { x: number; y: number; scale?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={color} stroke="#b99b68" strokeWidth="0.45">
      <ellipse cy="-3.2" rx="2.1" ry="3.1" />
      <ellipse cy="-3.2" rx="2.1" ry="3.1" transform="rotate(72)" />
      <ellipse cy="-3.2" rx="2.1" ry="3.1" transform="rotate(144)" />
      <ellipse cy="-3.2" rx="2.1" ry="3.1" transform="rotate(216)" />
      <ellipse cy="-3.2" rx="2.1" ry="3.1" transform="rotate(288)" />
      <circle r="1.35" fill="#c79c52" stroke="none" />
    </g>
  );
}

function Cloud({ x, y, scale = 1, color = "#c9ad6a" }: { x: number; y: number; scale?: number; color?: string }) {
  return (
    <path
      d="M0 8h28c7 0 7-7 1-7-1-7-12-8-15-2-5-5-13-1-12 5-7-1-9 4-2 4Z"
      transform={`translate(${x} ${y}) scale(${scale})`}
      fill="none"
      stroke={color}
      strokeWidth="1.15"
      {...STROKE}
    />
  );
}

function Mountains({ color = "#356b62", gold = "#a68c4f" }: { color?: string; gold?: string }) {
  return (
    <g>
      <path d="M0 61 25 30 38 45 65 10 91 47 108 27 139 61Z" fill={color} opacity="0.88" />
      <path d="m13 61 28-25 14 12 17-28 25 41 17-18 25 18Z" fill="#153f3d" opacity="0.72" />
      <path d="m25 30 8 12 5 3m27-35 9 21 7 6m27-10 8 13" fill="none" stroke={gold} strokeWidth="1" {...STROKE} />
      <path d="M8 61h126" stroke={gold} strokeWidth="1" {...STROKE} />
    </g>
  );
}

export function MarqueeArt({ style }: { style: MarqueeStyle }) {
  const uid = useId().replace(/:/g, "");
  const id = (name: string) => `${style}-${uid}-${name}`;
  const svgProps = {
    className: "marquee-art",
    viewBox: "0 0 640 72",
    preserveAspectRatio: "none",
    "aria-hidden": true,
  } as const;

  switch (style) {
    case "neon":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("line")} x1="0" x2="1">
              <stop stopColor="#22e8ff" />
              <stop offset="0.52" stopColor="#8b6cff" />
              <stop offset="1" stopColor="#ff4fc8" />
            </linearGradient>
            <linearGradient id={id("fill")} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#172c50" stopOpacity="0.96" />
              <stop offset="0.5" stopColor="#090f29" stopOpacity="0.96" />
              <stop offset="1" stopColor="#130d32" stopOpacity="0.96" />
            </linearGradient>
          </defs>
          <path d="M22 3h574l22 12v15l13 9-13 9v10l-22 11H22L3 55V16Z" fill={`url(#${id("fill")})`} stroke={`url(#${id("line")})`} strokeWidth="1.6" {...STROKE} />
          <path d="M30 9h244l9 5h272l14 7M585 63H342l-9-5H30l-17-7" fill="none" stroke="#4beeff" strokeOpacity="0.68" strokeWidth="0.8" {...STROKE} />
          <path d="M3 27h16l8-8m-24 31h17l7 7m586-38 12 8h12m-24 22 12-8h12" fill="none" stroke="#ff54d4" strokeWidth="2" {...STROKE} />
          <path d="M42 3v7m553-7v7M31 62v7m575-7v7" stroke="#a2f8ff" strokeWidth="2" {...STROKE} />
          <path d="m565 29 8 7-8 7m12-14 8 7-8 7m12-14 8 7-8 7" fill="none" stroke="#ff60d5" strokeWidth="1.4" {...STROKE} />
          <path d="M50 15h90M50 18h46" stroke="#3bdff8" strokeOpacity="0.26" strokeWidth="1" {...STROKE} />
          <circle cx="25" cy="36" r="2.3" fill="#a9ffff" />
        </svg>
      );
    case "cream":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("paper")} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#fffdf0" />
              <stop offset="0.55" stopColor="#fff1d2" />
              <stop offset="1" stopColor="#eec89f" />
            </linearGradient>
          </defs>
          <rect x="5" y="5" width="630" height="60" rx="30" fill={`url(#${id("paper")})`} stroke="#ca956f" strokeWidth="1.2" {...STROKE} />
          <rect x="10" y="9" width="620" height="50" rx="25" fill="none" stroke="#fff" strokeOpacity="0.9" {...STROKE} />
          <path d="M27 48c22-3 35-15 47-30m-25 14-12-9m25 1 10-9" fill="none" stroke="#bd8d69" strokeWidth="1" {...STROKE} />
          <Blossom x={40} y={42} scale={1.1} color="#f2b7b0" />
          <Blossom x={60} y={27} scale={0.8} color="#f7c8bd" />
          <Blossom x={74} y={19} scale={0.55} color="#efaaa7" />
          <path d="M568 17c6-8 15 0 8 7l-8 7-8-7c-7-7 2-15 8-7Z" fill="#eba6a0" opacity="0.85" />
          <path d="M590 46c22-1 27-9 33-18" fill="none" stroke="#d4ad81" {...STROKE} />
          <circle cx="595" cy="25" r="2" fill="#fff" />
          <circle cx="552" cy="54" r="1.4" fill="#d7aa7d" />
          <path d="M151 11h280" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.5" {...STROKE} />
        </svg>
      );
    case "minimal":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("silver")}>
              <stop stopColor="#777b83" stopOpacity="0.2" />
              <stop offset="0.45" stopColor="#fff" stopOpacity="0.95" />
              <stop offset="1" stopColor="#777b83" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          <path d="M18 7h604l-12 58H6Z" fill="#111318" fillOpacity="0.44" stroke="#d9dadd" strokeOpacity="0.38" strokeWidth="0.8" {...STROKE} />
          <path d="M64 7h198l16 3h192" stroke={`url(#${id("silver")})`} strokeWidth="1.3" {...STROKE} />
          <path d="M6 65h170m286 0h148" stroke="#fff" strokeOpacity="0.26" {...STROKE} />
          <path d="M24 15 13 56m603-41-11 41" stroke="#fff" strokeOpacity="0.5" {...STROKE} />
          <path d="M525 7v9m-4-4h8" stroke="#fff" strokeOpacity="0.75" {...STROKE} />
          <circle cx="525" cy="11" r="5" fill="#fff" opacity="0.08" />
        </svg>
      );
    case "game":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("metal")} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#294a5d" />
              <stop offset="0.45" stopColor="#0b243c" />
              <stop offset="1" stopColor="#071529" />
            </linearGradient>
            <linearGradient id={id("lime")}>
              <stop stopColor="#6bffbc" />
              <stop offset="0.55" stopColor="#d4ff62" />
              <stop offset="1" stopColor="#69d897" />
            </linearGradient>
          </defs>
          <path d="M48 3h543l37 33-37 33H48L9 36Z" fill={`url(#${id("metal")})`} stroke={`url(#${id("lime")})`} strokeWidth="1.5" {...STROKE} />
          <path d="M83 9h477l29 27-29 27H83L55 36Z" fill="none" stroke="#5e9a68" strokeWidth="0.8" {...STROKE} />
          <path d="M28 12 9 36l19 24h46l15-24-15-24Z" fill="#112b3e" stroke="#c5ed67" strokeWidth="1.4" {...STROKE} />
          <circle cx="49" cy="36" r="20" fill="#1a4051" stroke="#5d9c72" {...STROKE} />
          <path d="m38 45 2-23 10-7 12 8 3 22-9 9H45Z" fill="#263d54" stroke="#a6d9b0" {...STROKE} />
          <path d="m40 27 10-6 12 6-3 10-8 5-11-6Z" fill="#82d9bc" opacity="0.75" />
          <path d="m44 29 6 2 7-2m-11 16 5 3 5-3" fill="none" stroke="#d6ffb7" {...STROKE} />
          <path d="m598 19 7 10 12 2-8 9 2 13-13-6-12 6 2-13-8-9 12-2Z" fill="#d6a846" stroke="#fff0a0" {...STROKE} />
          <path d="m598 27 3 6 7 1-5 5 1 7-6-3-7 3 2-7-5-5 7-1Z" fill="#5f7be3" />
          <path d="M106 13h144m-136 5h78" stroke="#c8ff68" strokeOpacity="0.22" {...STROKE} />
        </svg>
      );
    case "chinese":
      return (
        <svg {...svgProps}>
          <path d="M18 7h604v58H18l-8-9V16Z" fill="#09251f" fillOpacity="0.8" stroke="#b99a58" strokeWidth="1.1" {...STROKE} />
          <path d="M23 12h594v48H23" fill="none" stroke="#77673e" strokeWidth="0.7" {...STROKE} />
          <g transform="translate(5 2) scale(.72)"><Mountains color="#264d40" gold="#aa9057" /></g>
          <g transform="translate(635 2) scale(-.72 .72)"><Mountains color="#264d40" gold="#aa9057" /></g>
          <Cloud x={117} y={14} scale={0.8} />
          <Cloud x={473} y={48} scale={0.8} />
          <path d="M10 23h15V10h19m582 49h-15V12h-19" fill="none" stroke="#d0b66f" {...STROKE} />
          <circle cx="590" cy="20" r="9" fill="#d8c78f" opacity="0.3" />
        </svg>
      );
    case "playful":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("bubble")} x1="0" y1="0" x2="0.8" y2="1">
              <stop stopColor="#ff8fc6" />
              <stop offset="0.48" stopColor="#ff55a6" />
              <stop offset="1" stopColor="#b739c5" />
            </linearGradient>
          </defs>
          <path d="M36 4h568c18 0 31 13 31 30s-13 29-31 29h-34l-18 9 3-10H36C18 62 5 50 5 33S18 4 36 4Z" fill={`url(#${id("bubble")})`} stroke="#ffd5ef" strokeWidth="1.8" {...STROKE} />
          <path d="M41 9h520c15 0 23 4 28 10" fill="none" stroke="#fff" strokeOpacity="0.72" strokeWidth="3" strokeLinecap="round" {...STROKE} />
          <path d="M47 16h164" stroke="#fff" strokeOpacity="0.34" strokeWidth="4" strokeLinecap="round" {...STROKE} />
          <path d="M50 25c8-13 25-2 15 10L50 49 35 35c-10-12 7-23 15-10Z" fill="#ffcf58" stroke="#fff0a6" {...STROKE} />
          <path d="m588 20 4 9 10 1-8 7 2 10-8-5-9 5 2-10-8-7 11-1Z" fill="#ffe369" stroke="#fff4ae" {...STROKE} />
          <circle cx="614" cy="17" r="4" fill="#7ce8ff" opacity="0.9" />
          <circle cx="27" cy="15" r="2.5" fill="#fff" opacity="0.85" />
          <circle cx="550" cy="54" r="3" fill="#ff9ed4" />
        </svg>
      );
    case "pixel":
      return (
        <svg {...svgProps}>
          <path d="M14 4h612v4h6v8h4v40h-4v8h-6v4H14v-4H8v-8H4V16h4V8h6Z" fill="#0c2454" stroke="#789dff" strokeWidth="2" {...STROKE} />
          <path d="M18 10h604v4h4v44h-4v4H18v-4h-4V14h4Z" fill="none" stroke="#294f9d" strokeWidth="2" {...STROKE} />
          <path d="M23 14h105m-105 4h62" stroke="#b8ceff" strokeOpacity="0.5" strokeWidth="2" {...STROKE} />
          <path d="M39 22h6v-6h12v6h6v12h-6v6h-6v6h-6v-6h-6v-6h-6V22Z" fill="#ff607d" stroke="#ffc0c9" strokeWidth="1" {...STROKE} />
          <path d="m589 14 5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1Z" fill="#ffd64f" stroke="#fff0a0" strokeWidth="1.2" {...STROKE} />
          <path d="M25 55h7v7h-7zm586-43h7v7h-7zM75 10h5v5h-5z" fill="#6d97ff" />
        </svg>
      );
    case "glass":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("glass")} x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#fff" stopOpacity="0.38" />
              <stop offset="0.4" stopColor="#b6eaff" stopOpacity="0.09" />
              <stop offset="0.72" stopColor="#8d9fff" stopOpacity="0.16" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.3" />
            </linearGradient>
          </defs>
          <rect x="5" y="5" width="630" height="60" rx="17" fill={`url(#${id("glass")})`} stroke="#e4faff" strokeOpacity="0.82" strokeWidth="1.1" {...STROKE} />
          <rect x="10" y="10" width="620" height="48" rx="13" fill="none" stroke="#fff" strokeOpacity="0.24" {...STROKE} />
          <path d="M31 9h238c-42 12-83 22-129 27H26c-8-9-7-20 5-27Z" fill="#fff" opacity="0.12" />
          <path d="M28 12h204" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.5" strokeLinecap="round" {...STROKE} />
          <circle cx="55" cy="47" r="12" fill="#a4edff" opacity="0.14" stroke="#e5fbff" {...STROKE} />
          <circle cx="48" cy="40" r="4" fill="#fff" opacity="0.55" />
          <circle cx="584" cy="30" r="16" fill="#a9c5ff" opacity="0.12" stroke="#e5fbff" {...STROKE} />
          <circle cx="579" cy="23" r="5" fill="#fff" opacity="0.4" />
          <path d="m552 49 24-25" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" {...STROKE} />
        </svg>
      );
    case "newspaper":
      return (
        <svg {...svgProps}>
          <path d="M5 8 29 4l23 3 28-5 25 4 24-3 30 4 29-5 28 4 27-3 25 4 31-5 24 4 29-3 25 5 28-4 29 3 26-4 27 5 26-3 28 4 24-5 26 4 23-2 19 5-3 53-27 4-24-3-29 5-25-4-28 3-25-4-30 5-25-4-28 3-25-5-27 4-28-3-26 4-28-5-25 4-29-3-25 5-27-4-28 3-24-4-28 5-26-4-27 3-25-4-26 5Z" fill="#eee6d2" stroke="#b8ab91" strokeWidth="0.8" {...STROKE} />
          <path d="M19 15h75M19 19h75M19 23h75M19 27h75M19 31h75M19 35h75M19 39h75M19 43h75M19 47h75M19 51h75" stroke="#4b4437" strokeOpacity="0.13" {...STROKE} />
          <path d="M536 13h75M536 17h75M536 21h75M536 25h75M536 29h75M536 33h75M536 37h75M536 41h75M536 45h75M536 49h75" stroke="#4b4437" strokeOpacity="0.13" {...STROKE} />
          <g transform="rotate(-7 580 37)">
            <rect x="551" y="23" width="60" height="28" fill="none" stroke="#a44138" strokeWidth="2" {...STROKE} />
            <rect x="555" y="27" width="52" height="20" fill="none" stroke="#a44138" strokeWidth="0.7" {...STROKE} />
            <text x="581" y="41" textAnchor="middle" fill="#a44138" fontFamily="serif" fontSize="13" fontWeight="700">直播中</text>
          </g>
          <path d="M118 10h300M109 60h330" stroke="#fff" strokeOpacity="0.35" {...STROKE} />
        </svg>
      );
    case "botanical":
      return (
        <svg {...svgProps}>
          <path d="M8 9h624v53H8Z" fill="#f4f0d9" stroke="#84936a" strokeWidth="1" {...STROKE} />
          <path d="M14 14h612v43H14" fill="none" stroke="#c0bd94" strokeWidth="0.7" {...STROKE} />
          <path d="M15 60c29-21 37-32 48-49m-29 29-1-15m13 2 15 1m-5-10-2-9M625 59c-28-17-38-31-48-48m28 28 1-15m-13 2-15 1m5-10 2-9" fill="none" stroke="#647851" strokeWidth="1.2" {...STROKE} />
          <g fill="#94a476" stroke="#667a53" strokeWidth="0.5">
            <ellipse cx="29" cy="44" rx="9" ry="4" transform="rotate(-35 29 44)" />
            <ellipse cx="43" cy="30" rx="9" ry="4" transform="rotate(28 43 30)" />
            <ellipse cx="54" cy="20" rx="8" ry="3.5" transform="rotate(-48 54 20)" />
            <ellipse cx="611" cy="44" rx="9" ry="4" transform="rotate(35 611 44)" />
            <ellipse cx="597" cy="30" rx="9" ry="4" transform="rotate(-28 597 30)" />
            <ellipse cx="586" cy="20" rx="8" ry="3.5" transform="rotate(48 586 20)" />
          </g>
          <Blossom x={65} y={48} scale={0.85} color="#e5c4b2" />
          <Blossom x={573} y={48} scale={0.85} color="#e5c4b2" />
          <path d="M548 17c7-8 17-6 21 1-8-2-14 1-17 8-6 0-9-4-4-9Z" fill="#77866b" />
          <circle cx="559" cy="16" r="1" fill="#f4f0d9" />
          <path d="m570 18 8 2-8 2" fill="#b4945c" />
        </svg>
      );
    case "industrial":
      return (
        <svg {...svgProps} shapeRendering="geometricPrecision">
          <defs>
            <linearGradient id={id("edge")} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#f1f1ec" />
              <stop offset="0.08" stopColor="#737775" />
              <stop offset="0.2" stopColor="#c8cac6" />
              <stop offset="0.48" stopColor="#484c4b" />
              <stop offset="0.56" stopColor="#181b1c" />
              <stop offset="0.86" stopColor="#858986" />
              <stop offset="1" stopColor="#d7d8d2" />
            </linearGradient>
            <linearGradient id={id("steel")} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#c9cbc7" />
              <stop offset="0.1" stopColor="#858a87" />
              <stop offset="0.32" stopColor="#b0b3ae" />
              <stop offset="0.49" stopColor="#6c716e" />
              <stop offset="0.53" stopColor="#484d4b" />
              <stop offset="0.8" stopColor="#929792" />
              <stop offset="1" stopColor="#515653" />
            </linearGradient>
            <linearGradient id={id("face")} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#d0d1cd" />
              <stop offset="0.09" stopColor="#a3a6a2" />
              <stop offset="0.43" stopColor="#7b7f7b" />
              <stop offset="0.52" stopColor="#626762" />
              <stop offset="0.86" stopColor="#979b95" />
              <stop offset="1" stopColor="#696e69" />
            </linearGradient>
            <linearGradient id={id("lip")} x1="0" y1="0" x2="1" y2="0">
              <stop stopColor="#fff" stopOpacity="0" />
              <stop offset="0.18" stopColor="#fff" stopOpacity="0.7" />
              <stop offset="0.52" stopColor="#fff" stopOpacity="0.28" />
              <stop offset="0.84" stopColor="#fff" stopOpacity="0.64" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={id("bolt")} cx="32%" cy="25%" r="76%">
              <stop stopColor="#f4f4ed" />
              <stop offset="0.28" stopColor="#b9bcb7" />
              <stop offset="0.63" stopColor="#626763" />
              <stop offset="0.86" stopColor="#252927" />
              <stop offset="1" stopColor="#101312" />
            </radialGradient>
            <pattern id={id("hazard")} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="22" height="22" fill="#d9a333" />
              <rect width="10" height="22" fill="#1b1e20" />
              <path d="M10 0v22" stroke="#f0c45c" strokeOpacity="0.28" strokeWidth="1" />
            </pattern>
            <filter id={id("brushed")} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.012 0.82" numOctaves="2" seed="31" />
              <feColorMatrix type="saturate" values="0" />
              <feComponentTransfer><feFuncA type="table" tableValues="0 0.32" /></feComponentTransfer>
            </filter>
          </defs>

          {/* Dark machined housing and polished outer bevel. */}
          <path d="M21 2h598l18 17v34l-18 17H21L3 53V19Z" fill="#0b0e0f" stroke="#050708" strokeWidth="2" {...STROKE} />
          <path d="M22 4h596l16 16v32l-16 16H22L6 52V20Z" fill={`url(#${id("edge")})`} stroke="#b9bcb7" strokeWidth="1.1" {...STROKE} />
          <path d="M25 8h590l14 14v28l-14 14H25L10 50V22Z" fill="#252927" stroke="#090b0c" strokeWidth="1.4" {...STROKE} />
          <path d="M27 11h586l12 12v26l-12 12H27L14 49V23Z" fill={`url(#${id("steel")})`} stroke="#d4d5cf" strokeOpacity="0.62" strokeWidth="0.8" {...STROKE} />

          {/* Inset hazard panels, separated from the brushed centre plate. */}
          <path d="M27 13h77v46H27l-11-11V24Z" fill={`url(#${id("hazard")})`} stroke="#141719" strokeWidth="1.2" {...STROKE} />
          <path d="M536 13h77l11 11v24l-11 11h-77Z" fill={`url(#${id("hazard")})`} stroke="#141719" strokeWidth="1.2" {...STROKE} />
          <path d="M106 13h428v46H106Z" fill={`url(#${id("face")})`} stroke="#262a28" strokeWidth="1.4" {...STROKE} />
          <rect x="110" y="16" width="420" height="40" fill="#888" filter={`url(#${id("brushed")})`} opacity="0.42" />
          <path d="M107 13v46M533 13v46" stroke="#080b0c" strokeWidth="2.2" {...STROKE} />
          <path d="M110 14v44M530 14v44" stroke="#eef0e9" strokeOpacity="0.44" strokeWidth="0.7" {...STROKE} />

          {/* Fine lathe lines and machined highlights. */}
          {[19, 22, 26, 30, 34, 38, 42, 46, 50, 53].map((y) => (
            <path key={y} d={`M116 ${y}h404`} stroke={y % 3 ? "#f4f5ef" : "#151917"} strokeOpacity={y % 3 ? "0.075" : "0.11"} strokeWidth="0.45" {...STROKE} />
          ))}
          <path d="M30 5h584l12 11M22 67h596l11-12" fill="none" stroke={`url(#${id("lip")})`} strokeWidth="1.2" {...STROKE} />
          <path d="M113 14h413M114 57h411" stroke="#f5f6ef" strokeOpacity="0.46" strokeWidth="0.75" {...STROKE} />
          <path d="M114 16h410M114 55h410" stroke="#171b19" strokeOpacity="0.42" strokeWidth="0.65" {...STROKE} />
          <path d="M16 24l11-11h72M552 13h61l11 11M16 48l11 11h72M552 59h61l11-11" fill="none" stroke="#f0d17b" strokeOpacity="0.28" strokeWidth="0.65" {...STROKE} />

          {/* Raised hex-head rivets with a recessed socket and specular nick. */}
          {[[20, 20], [20, 52], [620, 20], [620, 52], [113, 14], [113, 58], [527, 14], [527, 58]].map(([x, y], index) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r="4.7" fill="#111514" stroke="#d0d2cb" strokeOpacity="0.5" strokeWidth="0.65" {...STROKE} />
              <circle cx={x} cy={y} r="3.55" fill={`url(#${id("bolt")})`} stroke="#1d211f" strokeWidth="0.65" {...STROKE} />
              <path d={`M${x - 1.9} ${y + 1.25}l3.8-2.5`} stroke="#151917" strokeWidth="1.05" strokeLinecap="round" {...STROKE} />
              <path d={`M${x - 1.65} ${y + 0.55}l2.7-1.75`} stroke="#e2e3dc" strokeOpacity="0.5" strokeWidth="0.45" {...STROKE} />
              <circle cx={x - 1.25} cy={y - 1.35} r="0.65" fill="#fff" opacity={index % 2 ? "0.5" : "0.72"} />
            </g>
          ))}
        </svg>
      );
    case "starry":
      return (
        <svg {...svgProps}>
          <defs>
            <radialGradient id={id("moon")}>
              <stop stopColor="#fff9d9" />
              <stop offset="0.7" stopColor="#e8d89f" />
              <stop offset="1" stopColor="#aa9a71" />
            </radialGradient>
          </defs>
          <rect x="5" y="7" width="630" height="58" rx="29" fill="#101941" fillOpacity="0.7" stroke="#c8b77f" strokeWidth="1" {...STROKE} />
          <path d="M35 11h570" stroke="#fff" strokeOpacity="0.15" {...STROKE} />
          <ellipse cx="70" cy="37" rx="45" ry="23" fill="none" stroke="#879bd6" strokeOpacity="0.45" {...STROKE} />
          <circle cx="55" cy="34" r="18" fill={`url(#${id("moon")})`} />
          <circle cx="63" cy="28" r="17" fill="#111a43" />
          <circle cx="47" cy="27" r="2" fill="#b9a97e" opacity="0.5" />
          <path d="M92 14v12m-6-6h12M569 42v14m-7-7h14M590 18v8m-4-4h8" stroke="#ffefb5" strokeWidth="1.2" {...STROKE} />
          <path d="m543 19 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" fill="#e7d398" opacity="0.8" />
          <path d="M110 52c140-24 273-25 412-3" fill="none" stroke="#798bc7" strokeOpacity="0.24" {...STROKE} />
          <circle cx="113" cy="24" r="1.4" fill="#fff4c6" />
          <circle cx="521" cy="53" r="1.2" fill="#c9d8ff" />
        </svg>
      );
    case "ink":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("paper")} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#f4efdf" />
              <stop offset="0.55" stopColor="#e6dfcc" />
              <stop offset="1" stopColor="#c9c0aa" />
            </linearGradient>
            <linearGradient id={id("roller")}>
              <stop stopColor="#292a25" />
              <stop offset="0.25" stopColor="#c2b99e" />
              <stop offset="0.55" stopColor="#e0d8bd" />
              <stop offset="0.8" stopColor="#736d5c" />
              <stop offset="1" stopColor="#191b19" />
            </linearGradient>
          </defs>
          <path d="M29 8h582v56H29Z" fill={`url(#${id("paper")})`} stroke="#766f5d" {...STROKE} />
          <path d="M34 12h572v48H34" fill="none" stroke="#b3a990" strokeWidth="0.65" {...STROKE} />
          <path d="M38 58 77 29l19 13 40-31 43 47m-122 0 41-20 19 8 29-19 33 31M480 58l34-32 19 15 30-28 42 45" fill="#788178" opacity="0.34" />
          <path d="M41 58 83 40l18 9 39-25 33 34m315 0 32-17 19 7 29-20 34 30" fill="#414d48" opacity="0.32" />
          <path d="M44 18c18 4 26 0 39 8m-29-4-8 15m20-12 14-7m-7 5 8 9" fill="none" stroke="#37443c" strokeWidth="2" {...STROKE} />
          <path d="M549 49h17v17h-17Z" fill="#a04436" opacity="0.8" />
          <path d="M552 52h11m-11 4h11m-8-4v10m5-10v10" stroke="#e0cbaa" strokeWidth="1" {...STROKE} />
          <rect x="13" y="5" width="19" height="62" rx="7" fill={`url(#${id("roller")})`} stroke="#393b34" {...STROKE} />
          <rect x="608" y="5" width="19" height="62" rx="7" fill={`url(#${id("roller")})`} stroke="#393b34" {...STROKE} />
          <path d="M17 1h11v7H17Zm0 66h11v7H17ZM612 1h11v7h-11Zm0 66h11v7h-11Z" fill="#292c27" stroke="#77715e" {...STROKE} />
          <path d="M20 12v47m592-47v47" stroke="#f0e6ca" strokeOpacity="0.55" {...STROKE} />
        </svg>
      );
    case "azure":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("silk")} x1="0" x2="1">
              <stop stopColor="#184f4b" />
              <stop offset="0.28" stopColor="#809e85" />
              <stop offset="0.48" stopColor="#ece5c9" />
              <stop offset="0.73" stopColor="#e7dfc2" />
              <stop offset="1" stopColor="#1a5650" />
            </linearGradient>
            <radialGradient id={id("moon")}>
              <stop stopColor="#fff9d7" />
              <stop offset="1" stopColor="#d9ce9f" />
            </radialGradient>
          </defs>
          <path d="M22 4h596l18 18v28l-18 18H22L4 50V22Z" fill={`url(#${id("silk")})`} stroke="#d2b66c" strokeWidth="1.5" {...STROKE} />
          <path d="M28 9h584l18 16v22l-18 16H28L10 47V25Z" fill="none" stroke="#8f793f" strokeWidth="0.75" {...STROKE} />
          <g transform="translate(18 0) scale(.95)"><Mountains color="#2c7168" gold="#c1a85d" /></g>
          <g transform="translate(635 0) scale(-.9 .9)"><Mountains color="#235e58" gold="#c1a85d" /></g>
          <circle cx="565" cy="23" r="17" fill={`url(#${id("moon")})`} opacity="0.95" />
          <circle cx="559" cy="18" r="3" fill="#b7ae8a" opacity="0.35" />
          <Cloud x={132} y={44} scale={1.05} color="#e0c77b" />
          <Cloud x={454} y={13} scale={0.8} color="#c5a95e" />
          <Cloud x={520} y={49} scale={0.7} color="#e0c77b" />
          <path d="M5 23h16V9h22V20H31v14H18v15H5m630-26h-16V9h-22V20h12v14h13v15h13" fill="none" stroke="#e0c277" strokeWidth="1.3" {...STROKE} />
          <path d="M567 57c14-15 26-18 43-18m-23 8 3-14m-3 14 16 4m-8-8 12-10" fill="none" stroke="#263c30" strokeWidth="2" {...STROKE} />
          <path d="M587 31v9m0 0-8-4m8 4 8-5" stroke="#263c30" strokeWidth="2" {...STROKE} />
        </svg>
      );
    case "moonwindow":
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={id("paper")} x1="0" x2="1">
              <stop stopColor="#142c3c" />
              <stop offset="0.25" stopColor="#e9e1cc" />
              <stop offset="0.72" stopColor="#eee5d0" />
              <stop offset="1" stopColor="#122a3b" />
            </linearGradient>
          </defs>
          <path d="M24 3h592l20 20v26l-20 20H24L4 49V23Z" fill={`url(#${id("paper")})`} stroke="#d5b673" strokeWidth="1.5" {...STROKE} />
          <path d="M30 8h580l19 18v20l-19 18H30L11 46V26Z" fill="none" stroke="#9b814e" strokeWidth="0.8" {...STROKE} />
          <path d="M10 24h30V9h28v12H55v13H42v14H28v15H10m620-39h-30V9h-28v12h13v13h13v14h14v15h18" fill="none" stroke="#e0c17b" strokeWidth="1.4" {...STROKE} />
          <path d="M22 17h22m-22 8h22m-9-12v32m-13-8h33M596 17h22m-22 8h22m-9-12v32m-13-8h33" fill="none" stroke="#b99a5e" strokeWidth="0.8" {...STROKE} />
          <circle cx="82" cy="27" r="19" fill="#f4e9bf" stroke="#d4ba7e" {...STROKE} />
          <circle cx="76" cy="21" r="4" fill="#cbbd95" opacity="0.35" />
          <path d="M530 61c14-24 31-32 65-42m-42 27-3-20m13 12 20 2m-8-9 4-14m-25 29-17-2" fill="none" stroke="#3f352e" strokeWidth="2" {...STROKE} />
          <Blossom x={550} y={26} scale={1.05} />
          <Blossom x={574} y={38} scale={0.9} />
          <Blossom x={591} y={21} scale={0.75} />
          <Blossom x={534} y={45} scale={0.7} />
          <Cloud x={100} y={46} scale={0.85} color="#a88e55" />
          <Cloud x={422} y={12} scale={0.85} color="#a88e55" />
          <path d="M142 10h260" stroke="#fff8e7" strokeOpacity="0.5" {...STROKE} />
        </svg>
      );
  }
}
