import { useId } from "react";
import type { MarqueeStyle } from "../types";

const STROKE = { vectorEffect: "non-scaling-stroke" } as const;

function Flower({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {Array.from({ length: 6 }, (_, index) => (
        <ellipse key={index} cy="-3.4" rx="1.8" ry="3.3" transform={`rotate(${index * 60})`} fill="#f7e8c6" stroke="#b69662" strokeWidth="0.4" />
      ))}
      <circle r="1.2" fill="#c89c54" />
      <circle r="0.45" fill="#fff4cf" />
    </g>
  );
}

function Sparkle({ x, y, scale = 1, color = "#fff4c4" }: { x: number; y: number; scale?: number; color?: string }) {
  return (
    <path
      d="M0-7 1.5-1.5 7 0 1.5 1.5 0 7-1.5 1.5-7 0-1.5-1.5Z"
      transform={`translate(${x} ${y}) scale(${scale})`}
      fill={color}
    />
  );
}

export function MarqueeFinish({ style }: { style: MarqueeStyle }) {
  const uid = useId().replace(/:/g, "");
  const id = (name: string) => `finish-${style}-${uid}-${name}`;
  let content: React.ReactNode;

  switch (style) {
    case "neon":
      content = (
        <g fill="none">
          <path d="M19 25h18l8-8h43m-69 30h26l9 9h54m447-31h29l8-8h42m-40 38h31l9-9h36" stroke="#5cf2ff" strokeOpacity="0.55" strokeWidth="0.65" {...STROKE} />
          <path d="M108 6v5m9-5v5m9-5v5m9-5v5m9-5v5M488 61v5m9-5v5m9-5v5m9-5v5m9-5v5" stroke="#b0faff" strokeOpacity="0.62" {...STROKE} />
          <path d="M8 20v13m0 8v11M632 20v13m0 8v11" stroke="#ff5ed3" strokeWidth="2.4" filter={`url(#${id("glow")})`} {...STROKE} />
          <path d="M154 12h172M317 60h167" stroke="#8df7ff" strokeOpacity="0.25" filter={`url(#${id("glow")})`} {...STROKE} />
          {[[45, 17], [106, 47], [548, 17], [585, 55]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="#c9ffff" stroke="none" />)}
          <path d="m37 29 5 7-5 7m566-14-5 7 5 7" stroke="#fff" strokeOpacity="0.8" {...STROKE} />
        </g>
      );
      break;
    case "cream":
      content = (
        <g>
          <rect x="7" y="6" width="626" height="58" rx="29" filter={`url(#${id("grain")})`} opacity="0.2" />
          <path d="M87 11h352" stroke={`url(#${id("sheen")})`} strokeWidth="2" {...STROKE} />
          <path d="M21 49c12-1 21-6 29-15m-15 7-8-2m16-1 1-8M585 52c13-4 19-11 25-21" fill="none" stroke="#b58067" strokeWidth="0.65" {...STROKE} />
          <Flower x={31} y={51} scale={0.55} />
          <Flower x={48} y={35} scale={0.48} />
          <Flower x={58} y={26} scale={0.38} />
          <path d="M598 19c4-5 10 0 5 5l-5 5-5-5c-5-5 1-10 5-5Z" fill="#e88f94" opacity="0.65" />
          <path d="M609 42c3-4 8 0 4 4l-4 4-4-4c-4-4 1-8 4-4Z" fill="#efb3a8" />
          <circle cx="108" cy="57" r="1" fill="#d4a47c" />
          <circle cx="539" cy="15" r="1.3" fill="#fff" />
          <Sparkle x={548} y={24} scale={0.4} color="#d6ae7d" />
        </g>
      );
      break;
    case "minimal":
      content = (
        <g>
          <path d="M44 8h215l-38 4H24Z" fill={`url(#${id("sheen")})`} opacity="0.5" />
          <path d="M371 64h197l36-4H405Z" fill={`url(#${id("sheen")})`} opacity="0.24" />
          <path d="M45 17 33 53M595 17l-12 36" stroke="#fff" strokeOpacity="0.12" strokeWidth="0.55" {...STROKE} />
          <path d="M282 7h76" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.2" filter={`url(#${id("glow")})`} {...STROKE} />
          <Sparkle x={523} y={12} scale={0.38} color="#ffffff" />
          <circle cx="96" cy="62" r="0.8" fill="#fff" opacity="0.5" />
        </g>
      );
      break;
    case "game":
      content = (
        <g>
          <circle cx="49" cy="36" r="17.5" fill="#d9b49c" stroke="#162b3a" strokeWidth="1" {...STROKE} />
          <path d="M32 35c-2-17 9-24 19-21 13 2 17 13 13 26l-6-12-4 7-5-11-5 9-5-7Z" fill="#172b43" stroke="#7fa8bd" strokeWidth="0.7" {...STROKE} />
          <path d="m35 32 4 13 6 7m19-20-4 13-6 7" fill="#243d56" />
          <path d="M40 37h5m8 0h5" stroke="#162a39" strokeWidth="1.4" {...STROKE} />
          <path d="M42 36h2m10 0h2" stroke="#b9ffce" strokeWidth="1.5" filter={`url(#${id("glow")})`} {...STROKE} />
          <path d="m46 45 4 2 4-2" fill="none" stroke="#945f58" strokeWidth="0.8" {...STROKE} />
          <path d="M31 30c-5 1-5 14 0 15m36-15c5 1 5 14 0 15" fill="none" stroke="#93c760" strokeWidth="2" {...STROKE} />
          <path d="m32 44-4 8 7 1" fill="none" stroke="#b5e278" {...STROKE} />
          <path d="m593 26 5-5 5 5v12l-5 6-5-6Z" fill="#4b5fc0" stroke="#ffe59a" strokeWidth="0.7" {...STROKE} />
          <path d="m595 31 3-3 3 3-3 7Z" fill="#d8f2ff" />
          <path d="M101 54h86m-82 3h51M503 17h57" stroke="#b7ec69" strokeOpacity="0.3" strokeWidth="0.6" {...STROKE} />
          <path d="m109 21 5-5 5 5-5 5Zm399 27 4-4 4 4-4 4Z" fill="#8fc761" opacity="0.5" />
        </g>
      );
      break;
    case "chinese":
      content = (
        <g fill="none">
          <path d="M81 53h35M85 48h27M89 43h19M92 38h13M97 27v29m-9-13 5-4 5 4m-13 9 9-5 9 5" stroke="#bda063" strokeOpacity="0.55" strokeWidth="0.7" {...STROKE} />
          <path d="M34 18c13 1 21 6 26 18m-17-12 1 10m7-4 9-2M570 54c12-7 20-17 23-30m-13 17 10 1m-6-9-1-8" stroke="#8c7949" strokeWidth="0.8" {...STROKE} />
          <path d="M123 54c12-6 25-6 38 0m-31-4c8-5 17-5 25 0M480 17c12-5 24-5 36 0" stroke="#c6aa66" strokeOpacity="0.42" strokeWidth="0.65" {...STROKE} />
          <path d="m160 20 5-2 5 2m-2-5 4-1 4 1M470 53l5-2 5 2" stroke="#c9b77c" strokeWidth="0.65" {...STROKE} />
          <circle cx="588" cy="20" r="13" stroke="#d9c381" strokeOpacity="0.18" strokeWidth="0.6" {...STROKE} />
          <path d="M143 11h293" stroke={`url(#${id("gold")})`} strokeOpacity="0.4" {...STROKE} />
        </g>
      );
      break;
    case "playful":
      content = (
        <g>
          <path d="M65 10h205" stroke={`url(#${id("sheen")})`} strokeWidth="3" strokeLinecap="round" {...STROKE} />
          <path d="M42 29c4-6 12-1 8 5l-8 8-8-8c-4-6 4-11 8-5Z" fill="#fff0a0" opacity="0.55" />
          <Sparkle x={578} y={18} scale={0.48} color="#ffffff" />
          <Sparkle x={610} y={48} scale={0.55} color="#82f2ff" />
          <Sparkle x={71} y={54} scale={0.35} color="#ffe66d" />
          <circle cx="604" cy="17" r="6" fill="none" stroke="#a7f4ff" strokeOpacity="0.6" {...STROKE} />
          <circle cx="602" cy="15" r="2" fill="#fff" opacity="0.75" />
          <circle cx="25" cy="52" r="4" fill="#ff9ed4" stroke="#ffd4ed" {...STROKE} />
          <path d="m548 50 7 4 8-3" fill="none" stroke="#ffb8dd" strokeWidth="1.2" {...STROKE} />
        </g>
      );
      break;
    case "pixel":
      content = (
        <g shapeRendering="crispEdges">
          <path d="M20 20h6v6h-6Zm0 32h6v6h-6ZM614 20h6v6h-6Zm0 32h6v6h-6Z" fill="#c3d4ff" opacity="0.75" />
          <path d="M74 16h8v8h-8Zm4-4h4v4h-4Zm0 12h4v4h-4Z" fill="#f8d659" />
          <path d="M550 45h7v7h-7Zm7-7h7v7h-7Zm0 14h7v7h-7Z" fill="#426fc4" />
          <path d="M103 12h112M426 60h111" stroke="#d5e0ff" strokeOpacity="0.35" strokeWidth="2" {...STROKE} />
          <path d="M42 25h5v5h-5Zm8 0h5v5h-5Z" fill="#ffccd5" opacity="0.8" />
          <path d="M586 22h6v5h-6Zm-4 9h5v5h-5Z" fill="#fff2a4" opacity="0.85" />
          <path d="M112 53h36v3h-36Zm389-35h28v3h-28Z" fill="#1e4285" />
        </g>
      );
      break;
    case "glass":
      content = (
        <g>
          <path d="M7 45c90-25 148 22 236 3s145-23 206-4 118 7 184-9v28H7Z" fill="#a3e7ff" opacity="0.08" />
          <path d="M7 51c91-20 154 17 239 2s152-16 215-1 111 3 172-9" fill="none" stroke="#d5f7ff" strokeOpacity="0.32" strokeWidth="0.8" {...STROKE} />
          <path d="M45 11h174l-34 5H38Z" fill={`url(#${id("sheen")})`} opacity="0.8" />
          <circle cx="77" cy="24" r="4" fill="#fff" opacity="0.18" stroke="#fff" strokeOpacity="0.45" {...STROKE} />
          <circle cx="566" cy="50" r="6" fill="#b9edff" opacity="0.12" stroke="#fff" strokeOpacity="0.35" {...STROKE} />
          <circle cx="594" cy="23" r="3" fill="#fff" opacity="0.5" />
          <path d="m522 16 41-5m-30 9 24-3" stroke="#fff" strokeOpacity="0.38" strokeWidth="0.7" {...STROKE} />
          <Sparkle x={535} y={49} scale={0.35} color="#e7fbff" />
        </g>
      );
      break;
    case "newspaper":
      content = (
        <g>
          <path d="M18 11h77v48H18Z" filter={`url(#${id("grain")})`} opacity="0.32" />
          <path d="M536 11h76v48h-76Z" filter={`url(#${id("grain")})`} opacity="0.32" />
          <text x="22" y="17" fill="#383329" opacity="0.42" fontFamily="serif" fontSize="5" fontWeight="700">THE DAILY NEWS</text>
          <path d="M22 20h68M22 23h68M22 26h68M22 29h68M22 32h68M22 35h68M22 38h68M22 41h68M22 44h68M22 47h68M22 50h68" stroke="#393329" strokeOpacity="0.2" strokeWidth="0.55" {...STROKE} />
          <rect x="538" y="12" width="30" height="24" fill="#8b806d" opacity="0.18" />
          <path d="M540 33l8-9 5 5 6-10 7 14" fill="#4a453b" opacity="0.25" />
          <path d="M573 14h34M573 18h34M573 22h34M573 26h34M573 30h34M573 34h34M573 38h34M573 42h34M573 46h34M573 50h34" stroke="#393329" strokeOpacity="0.18" strokeWidth="0.55" {...STROKE} />
          <path d="M113 11h326M107 59h339" stroke="#736853" strokeOpacity="0.25" strokeWidth="0.5" {...STROKE} />
        </g>
      );
      break;
    case "botanical":
      content = (
        <g>
          <rect x="10" y="10" width="620" height="51" filter={`url(#${id("grain")})`} opacity="0.18" />
          <path d="m23 48 13-7m-4-6 13 2m4-13 9-6m-1 39 11-8m539-1-13-7m4-6-13 2m-4-13-9-6m1 39-11-8" stroke="#d2d6ac" strokeWidth="0.55" {...STROKE} />
          <path d="M29 45l5-3m9-10 5 1m9-10 3-3m543 25-5-3m-9-10-5 1m-9-10-3-3" stroke="#556d46" strokeWidth="0.55" {...STROKE} />
          <path d="M71 56h20m-18 0v-7c0-7 14-7 14 0v7m-9-13v13" fill="#d8c3a0" stroke="#89775c" strokeWidth="0.65" {...STROKE} />
          <path d="M72 49c2-10 17-10 17 0Z" fill="#b58264" stroke="#85654f" strokeWidth="0.65" {...STROKE} />
          <circle cx="78" cy="44" r="1" fill="#ead9b8" />
          <circle cx="84" cy="42" r="1.2" fill="#ead9b8" />
          <Flower x={559} y={53} scale={0.45} />
          <Flower x={77} y={18} scale={0.42} />
          <path d="M94 12h343" stroke={`url(#${id("sheen")})`} opacity="0.45" {...STROKE} />
        </g>
      );
      break;
    case "industrial":
      content = (
        <g>
          {/* Worn paint, hairline scratches and small impact marks. */}
          <path d="m30 19 14-3m-8 8 19-4m-29 21 11-2m21 13 17-3m-44 6 9-2m500-34 15-3m-4 10 20-5m-30 23 13-3m16 13 18-4m-42 6 10-2" stroke="#f5d479" strokeOpacity="0.34" strokeWidth="0.7" {...STROKE} />
          <path d="m43 14 7 3-5 3 9 2m-22 25 12-3 4 4-8 3m31-31 8 2-4 5m-21 29 14-2m499-38 9 3-5 4 8 2m-17 24 11-3 5 4-9 3m22-31 10 3-6 4" fill="none" stroke="#101416" strokeOpacity="0.68" strokeWidth="1.15" {...STROKE} />
          <path d="m121 24 38-2m-21 6 57-2m-65 22 29-1m312-24 44-2m-61 29 55-3m-294 7 46-2m-79-35 18-1m218 34 31-2" stroke="#f6f7f0" strokeOpacity="0.19" strokeWidth="0.55" {...STROKE} />
          <path d="m155 18-20 7m45 19-31 4m61-29-13 3m305 8-26 5m-6 17-18 3m-263 1-14 2m287-43-9 2" stroke="#242926" strokeOpacity="0.28" strokeWidth="0.75" {...STROKE} />
          <path d="M126 12h378" stroke={`url(#${id("sheen")})`} strokeWidth="1.4" opacity="0.72" {...STROKE} />
          <path d="M127 60h374" stroke="#090c0d" strokeOpacity="0.74" strokeWidth="1.1" {...STROKE} />
          <path d="m119 32 3-2 3 1m376 14 4-2 3 1m-362-18 2-1m333 27 3-1" stroke="#202522" strokeOpacity="0.5" strokeWidth="1" {...STROKE} />
          <path d="M24 9h58M558 9h58M24 63h58M558 63h58" stroke="#fff0b0" strokeOpacity="0.24" strokeWidth="0.65" {...STROKE} />
          <circle cx="127" cy="20" r="0.65" fill="#202522" opacity="0.48" />
          <circle cx="507" cy="49" r="0.8" fill="#171c19" opacity="0.45" />
          <circle cx="476" cy="19" r="0.55" fill="#fff" opacity="0.38" />
          <circle cx="161" cy="52" r="0.6" fill="#fff" opacity="0.3" />
        </g>
      );
      break;
    case "starry":
      content = (
        <g>
          <path d="m116 22 35 13 31-17 37 14 32-9" fill="none" stroke="#9aaadd" strokeOpacity="0.35" strokeWidth="0.55" {...STROKE} />
          {[[116, 22], [151, 35], [182, 18], [219, 32], [251, 23]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" fill="#e4e9ff" />)}
          <path d="M425 57c48-17 94-19 145-8" fill="none" stroke="#b6c4f0" strokeOpacity="0.25" strokeWidth="0.65" {...STROKE} />
          <ellipse cx="70" cy="37" rx="50" ry="26" fill="none" stroke="#d4c38d" strokeOpacity="0.2" strokeWidth="0.55" {...STROKE} />
          <Sparkle x={101} y={50} scale={0.35} />
          <Sparkle x={505} y={18} scale={0.42} color="#c9d8ff" />
          <Sparkle x={559} y={50} scale={0.3} />
          <circle cx="46" cy="23" r="1.2" fill="#a89668" opacity="0.55" />
          <circle cx="51" cy="39" r="2" fill="#a89668" opacity="0.35" />
          <path d="M144 11h238" stroke={`url(#${id("sheen")})`} opacity="0.4" {...STROKE} />
        </g>
      );
      break;
    case "ink":
      content = (
        <g>
          <path d="M35 11h571v50H35Z" filter={`url(#${id("grain")})`} opacity="0.24" />
          <path d="M49 55c25-13 45-12 67-3s42 4 65-5m-121 9c30-6 55-3 78 3M457 53c26-11 48-9 69-2s42 5 65-4" fill="none" stroke="#ece7d6" strokeOpacity="0.65" strokeWidth="2" {...STROKE} />
          <path d="m61 50 22-16 13 7 26-22 25 31m-75-6 11 4 13-7m12-8 14-14 8 12m-2-4 7 6M491 49l23-19 13 9 26-20 30 30m-54-10 12-8 9 5" fill="none" stroke="#46564d" strokeOpacity="0.45" strokeWidth="0.75" {...STROKE} />
          <path d="M48 19c16 2 25 8 34 19m-21-12-13 2m21 3-2 10m5-7 12-1m-25-8-7-7" fill="none" stroke="#263b32" strokeWidth="0.8" {...STROKE} />
          <path d="m45 18 7-4m-4 8 9-3m-2 8 10-2m-5 7 9 1" stroke="#263b32" strokeWidth="1.4" {...STROKE} />
          <path d="m185 20 5-3 5 3m7-5 4-2 4 2M438 28l5-3 5 3" fill="none" stroke="#4c564c" strokeWidth="0.8" {...STROKE} />
          <path d="M553 52h10m-10 3h10m-10 3h10m-10 3h10" stroke="#d2a58d" strokeWidth="0.45" {...STROKE} />
          <path d="M139 12h286" stroke={`url(#${id("sheen")})`} opacity="0.38" {...STROKE} />
        </g>
      );
      break;
    case "azure":
      content = (
        <g>
          <path d="M30 10h580v52H30Z" filter={`url(#${id("grain")})`} opacity="0.13" />
          <path d="m37 55 24-24 12 11 25-29 28 42m-73-12 8-12 7 8m12-11 18-15 9 18m-7-8 6 9M509 57l24-25 13 12 23-30 32 43m-52-13 9-10 8 6m7-11 9-9 8 12" fill="none" stroke="#d0b469" strokeOpacity="0.58" strokeWidth="0.65" {...STROKE} />
          <path d="M90 54h31M94 49h23M98 44h15M102 39h7M106 27v27m-11-11 7-5 7 5m-15 10 9-5 9 5" fill="none" stroke="#d0b469" strokeOpacity="0.72" strokeWidth="0.65" {...STROKE} />
          <path d="M570 55c11-14 22-20 40-25m-24 14-3-11m9 7 13 1m-7-6 4-9m-16 18-10-1" fill="none" stroke="#172f28" strokeWidth="0.85" {...STROKE} />
          <path d="m587 33 8-4m-10 8 11-2m-15 7 10 1m-17 3 9 3m-14 0 8 5" stroke="#172f28" strokeWidth="1.1" {...STROKE} />
          <path d="M134 53c12-5 24-5 36 0m-29-4c8-4 16-4 24 0M466 18c12-5 24-5 36 0" fill="none" stroke="#f0d993" strokeOpacity="0.55" strokeWidth="0.6" {...STROKE} />
          <circle cx="565" cy="23" r="20" fill="none" stroke="#fff0b9" strokeOpacity="0.18" strokeWidth="0.7" {...STROKE} />
          <path d="M151 10h250" stroke={`url(#${id("sheen")})`} opacity="0.36" {...STROKE} />
        </g>
      );
      break;
    case "moonwindow":
      content = (
        <g>
          <path d="M31 9h578v54H31Z" filter={`url(#${id("grain")})`} opacity="0.14" />
          <circle cx="82" cy="27" r="24" fill="none" stroke="#b99a5e" strokeWidth="0.7" {...STROKE} />
          <path d="M58 27h48M82 3v48M64 10l36 34M100 10 64 44" fill="none" stroke="#b99a5e" strokeOpacity="0.42" strokeWidth="0.6" {...STROKE} />
          <path d="M536 59c14-22 30-30 58-39m-43 28-2-17m13 10 17 1m-8-8 4-12m-23 26-14-2" fill="none" stroke="#4b3b30" strokeWidth="0.75" {...STROKE} />
          <Flower x={545} y={31} scale={0.5} />
          <Flower x={559} y={43} scale={0.45} />
          <Flower x={575} y={33} scale={0.55} />
          <Flower x={586} y={23} scale={0.38} />
          <Flower x={533} y={48} scale={0.36} />
          <path d="M111 53c14-7 28-7 42 0m-34-5c9-4 18-4 27 0M425 18c14-6 28-6 42 0" fill="none" stroke="#a88e55" strokeOpacity="0.48" strokeWidth="0.6" {...STROKE} />
          <path d="M148 10h262" stroke={`url(#${id("sheen")})`} opacity="0.42" {...STROKE} />
          <circle cx="75" cy="19" r="1.4" fill="#c3b58e" opacity="0.45" />
          <circle cx="88" cy="31" r="2.2" fill="#c3b58e" opacity="0.28" />
        </g>
      );
      break;
  }

  return (
    <svg className="marquee-art marquee-finish" viewBox="0 0 640 72" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id={id("grain")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" seed="17" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer><feFuncA type="table" tableValues="0 0.18" /></feComponentTransfer>
        </filter>
        <filter id={id("glow")} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="1.4" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <linearGradient id={id("sheen")} x1="0" x2="1">
          <stop stopColor="#fff" stopOpacity="0" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("gold")} x1="0" x2="1">
          <stop stopColor="#806631" stopOpacity="0" />
          <stop offset="0.5" stopColor="#eed594" />
          <stop offset="1" stopColor="#806631" stopOpacity="0" />
        </linearGradient>
      </defs>
      {content}
    </svg>
  );
}
