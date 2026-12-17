// Monochrome landscape used as the sample print.
export default function PlateArt({ sheen = false, ...props }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" {...props}>
      <defs>
        <linearGradient id="plate-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#18181B"/>
          <stop offset="0.55" stopColor="#71717A"/>
          <stop offset="1" stopColor="#D4D4D8"/>
        </linearGradient>
        <linearGradient id="plate-ridge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#52525B"/>
          <stop offset="1" stopColor="#27272A"/>
        </linearGradient>
        <linearGradient id="plate-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.3" stopColor="#FFFFFF" stopOpacity="0"/>
          <stop offset="0.46" stopColor="#FFFFFF" stopOpacity="0.32"/>
          <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0"/>
        </linearGradient>
      </defs>
      <rect width="300" height="400" fill="url(#plate-sky)"/>
      <circle cx="205" cy="150" r="34" fill="#F4F4F5"/>
      <path d="M0 260 L48 200 L82 232 L130 168 L170 220 L214 176 L262 236 L300 210 L300 400 L0 400 Z" fill="url(#plate-ridge)"/>
      <path d="M130 168 L146 186 L136 184 L124 196 L118 184 Z" fill="#E4E4E7"/>
      <path d="M214 176 L228 192 L218 190 L208 200 L204 188 Z" fill="#E4E4E7"/>
      <path d="M0 300 L60 262 L120 296 L190 252 L250 290 L300 270 L300 400 L0 400 Z" fill="#18181B"/>
      <path d="M0 350 L80 330 L170 352 L240 334 L300 346 L300 400 L0 400 Z" fill="#09090B"/>
      {sheen && <rect width="300" height="400" fill="url(#plate-sheen)"/>}
    </svg>
  );
}
