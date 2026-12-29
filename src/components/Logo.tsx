import React from 'react';

interface LogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  glow?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 48, glow = true, className, ...props }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${glow ? 'filter drop-shadow-[0_0_8px_rgba(249,115,22,0.35)]' : ''} ${className || ''}`}
      {...props}
    >
      <defs>
        {/* Gradients matching the logo */}
        <linearGradient id="shieldGrad" x1="100" y1="10" x2="100" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#475569" /> {/* slate-600 */}
          <stop offset="50%" stopColor="#1e293b" /> {/* slate-800 */}
          <stop offset="100%" stopColor="#0f172a" /> {/* slate-900 */}
        </linearGradient>

        <linearGradient id="borderGrad" x1="100" y1="10" x2="100" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#cbd5e1" /> {/* slate-300 */}
          <stop offset="40%" stopColor="#94a3b8" /> {/* slate-400 */}
          <stop offset="100%" stopColor="#475569" /> {/* slate-600 */}
        </linearGradient>

        <linearGradient id="blueGlow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0ea5e9" /> {/* sky-500 */}
          <stop offset="100%" stopColor="#2563eb" /> {/* blue-600 */}
        </linearGradient>

        <linearGradient id="goldGlow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fbbf24" /> {/* amber-400 */}
          <stop offset="100%" stopColor="#b45309" /> {/* amber-700 */}
        </linearGradient>

        <radialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#b45309" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#b45309" stopOpacity="0" />
        </radialGradient>
      </defs>

      {glow && (
        <circle cx="100" cy="100" r="80" fill="url(#centerGlow)" />
      )}

      {/* 1. OUTER METALLIC HEX SHIELD */}
      {/* Outer Hexagon with rounded corner look */}
      <path
        d="M 100 12 L 178 52 L 178 148 L 100 188 L 22 148 L 22 52 Z"
        fill="url(#shieldGrad)"
        stroke="url(#borderGrad)"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Inner thin silver border */}
      <path
        d="M 100 20 L 170 56 L 170 144 L 100 180 L 30 144 L 30 56 Z"
        stroke="#64748b"
        strokeWidth="1.5"
        strokeOpacity="0.5"
        fill="none"
        strokeLinejoin="round"
      />

      {/* 2. GLOWING GAUGE ARC AT THE TOP */}
      {/* Blue active segment of the gauge (left) */}
      <path
        d="M 52 50 A 62 62 0 0 1 100 38"
        stroke="url(#blueGlow)"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Orange/Amber active segment of the gauge (right) */}
      <path
        d="M 100 38 A 62 62 0 0 1 148 50"
        stroke="url(#goldGlow)"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Outer thin dash index markers for gauge */}
      <path
        d="M 45 55 A 72 72 0 0 1 155 55"
        stroke="#475569"
        strokeWidth="2"
        strokeDasharray="2 4"
        fill="none"
      />

      {/* Gauge node pins (glowing pins at ends) */}
      <circle cx="52" cy="50" r="3.5" fill="#38bdf8" />
      <circle cx="100" cy="38" r="3" fill="#cbd5e1" />
      <circle cx="148" cy="50" r="3.5" fill="#fb923c" />

      {/* 3. ROTATING CIRCULAR ARROWS WRAPPING THE CAR */}
      {/* Top Clockwise Arrow */}
      <path
        d="M 65 72 A 50 50 0 0 1 148 80"
        stroke="#1e293b"
        strokeWidth="6"
        fill="none"
      />
      <path
        d="M 65 72 A 50 50 0 0 1 148 80"
        stroke="#cbd5e1"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Bottom Counter-Clockwise/Clockwise Arrow loop */}
      <path
        d="M 135 128 A 50 50 0 0 1 52 120"
        stroke="#1e293b"
        strokeWidth="6"
        fill="none"
      />
      <path
        d="M 135 128 A 50 50 0 0 1 52 120"
        stroke="#334155"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Arrow Heads */}
      {/* Top right arrowhead */}
      <path d="M 144 74 L 152 82 L 142 85 Z" fill="#cbd5e1" />
      {/* Bottom left arrowhead */}
      <path d="M 56 126 L 48 118 L 58 115 Z" fill="#334155" />

      {/* 4. SLEEK CAR SILHOUETTE */}
      {/* Car Body Outer Line */}
      <path
        d="M 36 108 L 40 102 C 45 96, 52 94, 62 94 C 70 94, 78 86, 88 80 C 98 74, 110 74, 124 77 C 138 80, 146 88, 154 94 C 160 98, 164 100, 168 104 L 172 108"
        stroke="#0284c7"
        strokeWidth="4.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 30 114 L 36 108 M 172 108 L 176 114"
        stroke="#0284c7"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Bottom shadow of the car */}
      <line x1="42" y1="126" x2="158" y2="126" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />

      {/* Car Windows/Cabin divider */}
      <path
        d="M 88 82 C 96 79, 108 79, 118 81 C 124 82, 130 87, 134 92 C 122 93, 105 93, 88 93 Z"
        fill="#1e293b"
        stroke="#0ea5e9"
        strokeWidth="1.5"
      />
      {/* Cabin vertical pillar */}
      <line x1="110" y1="80" x2="110" y2="93" stroke="#0ea5e9" strokeWidth="1.5" />

      {/* 5. TECH DETAILS & CIRCUIT LINES (under the car) */}
      {/* Wheel Arches */}
      <path d="M 50 126 A 14 14 0 0 1 78 126" stroke="#0ea5e9" strokeWidth="3" fill="none" />
      <path d="M 126 126 A 14 14 0 0 1 154 126" stroke="#0ea5e9" strokeWidth="3" fill="none" />

      {/* Circuit lines inside the body */}
      <path d="M 86 104 H 102 L 108 110 H 122" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M 94 112 H 106 L 110 116" stroke="#0284c7" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      
      {/* Tiny circuit dots */}
      <circle cx="122" cy="110" r="2" fill="#38bdf8" />
      <circle cx="110" cy="116" r="1.5" fill="#38bdf8" />
      <circle cx="86" cy="104" r="2" fill="#38bdf8" />

      {/* 6. MINI ICONS UNDERNEATH / INTEGRATED */}
      {/* Mini Wrench (Tech / Repair indicator) */}
      <g transform="translate(74, 98) scale(0.65)">
        <path
          d="M19.7 2.3c-2.3-2.3-5.7-2.3-8 0a6 6 0 0 0-1.1 6.8L2 17.7a2 2 0 0 0 0 2.8l2.8 2.8a2 2 0 0 0 2.8 0l8.6-8.6a6 6 0 0 0 6.8-1.1c2.3-2.3 2.3-5.7 0-8c-.3-.2-.6-.3-.9-.2a1 1 0 0 0-.8.8 3.5 3.5 0 0 1-5 0c-.3-.3-.4-.7-.4-1.1 0-.4.2-.8.5-1.1.3-.3.4-.7.3-1.1a1 1 0 0 0-.8-.8c-.3-.1-.6 0-.9.2z"
          fill="url(#goldGlow)"
        />
      </g>

      {/* Mini Clipboard / Checkmark */}
      <g transform="translate(116, 98) scale(0.65)">
        <rect x="3" y="5" width="14" height="15" rx="2" fill="#1e293b" stroke="#fb923c" strokeWidth="1.5" />
        <path d="M 7 13 L 9 15 L 13 11" stroke="#fb923c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <rect x="7" y="3" width="6" height="3" rx="1" fill="#fb923c" />
      </g>

      {/* QR Code Style Grid Accents in rear/front wheels */}
      <rect x="61" y="122" width="6" height="6" fill="#fb923c" rx="1" opacity="0.8" />
      <rect x="137" y="122" width="6" height="6" fill="#38bdf8" rx="1" opacity="0.8" />
    </svg>
  );
};
