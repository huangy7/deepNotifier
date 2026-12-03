import { useId } from "react";

const STROKE = { vectorEffect: "non-scaling-stroke" } as const;

function CloudScroll({ x, y, scale = 1, flip = false, color = "#a88b4f" }: { x: number; y: number; scale?: number; flip?: boolean; color?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`} fill="none" stroke={color} {...STROKE}>
      <path d="M0 20h33c13 0 15-12 5-15-2-12-21-14-27-3-9-8-25-1-23 11-15-1-18 7-8 7Z" strokeWidth="1.1" />
      <path d="M5 16h23c8 0 9-6 3-8-2-6-11-7-15-1-6-4-14 0-12 6" strokeWidth="0.65" opacity="0.7" />
      <path d="M17 23h42c8 0 11-4 8-7" strokeWidth="0.7" opacity="0.65" />
    </g>
  );
}

export function MoonwindowArt() {
  const uid = useId().replace(/:/g, "");
  const id = (name: string) => `moonwindow-${uid}-${name}`;

  const blossom = (x: number, y: number, scale: number, rotation = 0) => (
    <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${rotation}) scale(${scale})`}>
      {Array.from({ length: 5 }, (_, index) => (
        <g key={index} transform={`rotate(${index * 72})`}>
          <path d="M0 0C-5-5-5-12 0-14 5-12 5-5 0 0Z" fill={`url(#${id("petal")})`} stroke="#b89472" strokeWidth="0.55" {...STROKE} />
          <path d="M0-3V-11" stroke="#d2b494" strokeWidth="0.45" {...STROKE} />
        </g>
      ))}
      <circle r="3.2" fill="#d2a65d" stroke="#865f32" strokeWidth="0.5" {...STROKE} />
      {Array.from({ length: 8 }, (_, index) => {
        const angle = index * Math.PI / 4;
        return <circle key={index} cx={Math.cos(angle) * 4.5} cy={Math.sin(angle) * 4.5} r="0.75" fill="#f2d487" />;
      })}
      <circle r="1.25" fill="#6f482a" />
    </g>
  );

  return (
    <svg className="marquee-art moonwindow-art" viewBox="0 0 800 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="0.8" y2="1">
          <stop stopColor="#745025" />
          <stop offset="0.18" stopColor="#f2d58a" />
          <stop offset="0.38" stopColor="#a98243" />
          <stop offset="0.58" stopColor="#fff0b3" />
          <stop offset="0.78" stopColor="#b58a46" />
          <stop offset="1" stopColor="#6d4822" />
        </linearGradient>
        <linearGradient id={id("navy")} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#1b3b48" />
          <stop offset="0.48" stopColor="#0d2735" />
          <stop offset="1" stopColor="#061a27" />
        </linearGradient>
        <radialGradient id={id("paper")} cx="52%" cy="38%" r="72%">
          <stop stopColor="#fff9e8" />
          <stop offset="0.55" stopColor="#ede4cb" />
          <stop offset="0.84" stopColor="#d8ceb1" />
          <stop offset="1" stopColor="#b9ad8e" />
        </radialGradient>
        <radialGradient id={id("moon")} cx="38%" cy="32%" r="68%">
          <stop stopColor="#fffce3" />
          <stop offset="0.62" stopColor="#eee2b5" />
          <stop offset="0.86" stopColor="#cabc8d" />
          <stop offset="1" stopColor="#9b8b60" />
        </radialGradient>
        <linearGradient id={id("petal")} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#fff7df" />
          <stop offset="0.5" stopColor="#eed6bc" />
          <stop offset="1" stopColor="#c79283" />
        </linearGradient>
        <linearGradient id={id("branch")} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#2a211c" />
          <stop offset="0.5" stopColor="#6b4b35" />
          <stop offset="0.72" stopColor="#3c2b24" />
          <stop offset="1" stopColor="#171619" />
        </linearGradient>
        <filter id={id("soft")} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter id={id("grain")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.48" numOctaves="4" seed="23" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer><feFuncA type="table" tableValues="0 0.13" /></feComponentTransfer>
        </filter>
        <clipPath id={id("paperClip")}>
          <path d="M187 15h430l57 24v42l-57 24H187l-54-24V39Z" />
        </clipPath>
      </defs>

      <path d="M61 4h678l49 34v44l-49 34H61L12 82V38Z" fill="#020f19" opacity="0.5" transform="translate(0 3)" filter={`url(#${id("soft")})`} />
      <path d="M61 4h678l49 34v44l-49 34H61L12 82V38Z" fill={`url(#${id("navy")})`} stroke={`url(#${id("gold")})`} strokeWidth="2.6" {...STROKE} />
      <path d="M66 10h668l45 31v38l-45 31H66L21 79V41Z" fill="none" stroke="#d2b46d" strokeWidth="0.8" {...STROKE} />
      <path d="M72 15h656l42 28v34l-42 28H72L30 77V43Z" fill="none" stroke="#715d37" strokeWidth="0.75" {...STROKE} />
      <path d="M61 4h678l49 34" fill="none" stroke="#fff0b4" strokeOpacity="0.7" strokeWidth="0.85" {...STROKE} />

      <path d="M187 15h430l57 24v42l-57 24H187l-54-24V39Z" fill={`url(#${id("paper")})`} stroke={`url(#${id("gold")})`} strokeWidth="1.3" {...STROKE} />
      <path d="M192 20h420l51 21v38l-51 21H192l-49-21V41Z" fill="none" stroke="#fff7df" strokeOpacity="0.65" strokeWidth="0.8" {...STROKE} />
      <path d="M187 15h430l57 24v42l-57 24H187l-54-24V39Z" filter={`url(#${id("grain")})`} opacity="0.32" />

      <g clipPath={`url(#${id("paperClip")})`}>
        <path d="M126 98 183 62l29 18 47-42 49 60 45-32 34 20 48-48 65 60 42-25 52 25Z" fill="#73857a" opacity="0.12" />
        <path d="M130 102 190 77l25 12 45-28 44 41 49-24 32 13 43-31 55 42 45-17 56 17Z" fill="#425f56" opacity="0.1" />
        <path d="M149 95c73-20 128-6 194-1s119-11 189-4 92 2 132-7" fill="none" stroke="#f8f0d9" strokeOpacity="0.62" strokeWidth="3" {...STROKE} />
        <CloudScroll x={171} y={69} scale={0.9} color="#9a814d" />
        <CloudScroll x={545} y={70} scale={0.85} flip color="#9a814d" />
        <CloudScroll x={281} y={82} scale={0.55} color="#b09a66" />
        <CloudScroll x={452} y={81} scale={0.55} flip color="#b09a66" />
        <path d="M233 28c30-8 54-7 80-1m186 1c28-8 50-7 73 0" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.2" {...STROKE} />
      </g>

      <g>
        <circle cx="105" cy="60" r="49" fill="#071b27" stroke={`url(#${id("gold")})`} strokeWidth="2" {...STROKE} />
        <circle cx="105" cy="60" r="44" fill="#173743" stroke="#d3b675" strokeWidth="0.8" {...STROKE} />
        <circle cx="105" cy="60" r="38" fill="#0a2631" stroke="#826c41" strokeWidth="0.7" {...STROKE} />
        <path d="M105 16v13m0 62v13M61 60h13m62 0h13M74 29l9 9m44 44 9 9m0-62-9 9m-44 44-9 9" stroke="#c9aa64" strokeWidth="1" {...STROKE} />
        <path d="M105 22c9 0 16 7 16 16 0-9 7-16 16-16 0 9-7 16-16 16 9 0 16 7 16 16 0-9 7-16 16-16M105 98c9 0 16-7 16-16 0 9 7 16 16 16 0-9-7-16-16-16 9 0 16-7 16-16 0 9 7 16 16 16" fill="none" stroke="#b69858" strokeOpacity="0.55" strokeWidth="0.65" {...STROKE} />
        <circle cx="105" cy="57" r="27" fill={`url(#${id("moon")})`} stroke="#f4e5b0" strokeWidth="0.8" {...STROKE} />
        <circle cx="95" cy="48" r="4.5" fill="#b9ab81" opacity="0.25" />
        <circle cx="113" cy="64" r="6" fill="#b9ab81" opacity="0.18" />
        <circle cx="116" cy="43" r="2.7" fill="#b9ab81" opacity="0.22" />
        <path d="M86 61c12-6 25-5 37 0m-30 8c9-3 18-3 27 0" fill="none" stroke="#fff9db" strokeOpacity="0.45" strokeWidth="0.75" {...STROKE} />
        <circle cx="105" cy="60" r="52" fill="none" stroke="#e7ca80" strokeWidth="0.65" strokeDasharray="1 5" {...STROKE} />
      </g>

      <g fill="none" stroke={`url(#${id("gold")})`} {...STROKE}>
        <path d="M26 42h24V26h26v12H63v17H50v20H37v16H26m748-49h-24V26h-26v12h13v17h13v20h13v16h11" strokeWidth="1.1" />
        <path d="M36 44h17V31h12M36 76h12V60h12M764 44h-17V31h-12m29 45h-12V60h-12" strokeWidth="0.65" opacity="0.8" />
        <path d="M64 18h61m550 0h61M64 102h61m550 0h61" strokeWidth="0.7" opacity="0.65" />
      </g>

      <g>
        <path d="M773 108c-25-24-46-37-68-49-30-17-60-24-91-45l-8 4c28 24 59 33 88 49 27 15 48 29 70 47Z" fill={`url(#${id("branch")})`} stroke="#241d1a" strokeWidth="0.8" {...STROKE} />
        <path d="M715 66c-3-22 2-36 16-53l5 2c-12 18-14 32-12 52Zm-41-22c-14-6-27-17-34-32l4-3c10 15 20 23 35 29Zm-38-21c-4-10-3-17 2-24l3 2c-4 8-4 14 0 22Zm56 45c19-6 34-5 51 2l-2 4c-18-6-31-6-47-1Zm-74-38c-16 1-29-3-40-12l2-3c12 8 23 11 38 11Z" fill={`url(#${id("branch")})`} stroke="#2c211c" strokeWidth="0.65" {...STROKE} />
        <path d="M765 106c-31-29-56-42-84-57-24-13-45-21-67-35M717 62c0-18 5-32 15-45M676 42c-13-7-23-15-31-27" fill="none" stroke="#a0764c" strokeOpacity="0.55" strokeWidth="0.75" {...STROKE} />
        {blossom(615, 15, 0.72, -18)}
        {blossom(640, 25, 0.82, 12)}
        {blossom(661, 43, 0.64, 35)}
        {blossom(690, 45, 0.9, -8)}
        {blossom(710, 26, 0.7, 22)}
        {blossom(729, 16, 0.58, -20)}
        {blossom(716, 68, 0.78, 16)}
        {blossom(742, 70, 0.58, 40)}
        {blossom(755, 96, 0.65, -12)}
        {blossom(584, 17, 0.5, 18)}
        <path d="M602 23c-5-7-2-12 3-13 5 3 5 8-3 13Zm128 48c-4-6-1-10 3-11 5 3 4 7-3 11Z" fill="#d5a18d" stroke="#8e6550" strokeWidth="0.5" {...STROKE} />
      </g>

      <CloudScroll x={52} y={81} scale={0.55} color="#c1a261" />
      <CloudScroll x={696} y={5} scale={0.42} flip color="#c1a261" />
      <path d="M199 11h391M199 109h391" stroke={`url(#${id("gold")})`} strokeOpacity="0.55" strokeWidth="0.6" {...STROKE} />
      {[[189, 14], [617, 14], [189, 106], [617, 106]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="#f2d58a" />)}
    </svg>
  );
}
