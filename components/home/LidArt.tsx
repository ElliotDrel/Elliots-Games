import type { ReactNode } from "react";
import type { Game } from "@/lib/hub/model";

// The picture on each box lid.
const art: Partial<Record<Game, ReactNode>> = {
  "manic-minute": (
    <>
      <rect width="300" height="175" fill="#ffc22e" />
      <path
        fill="#ffd977"
        d="M150 95 470 95 459 177ZM150 95 427 255 377 321ZM150 95 310 372 233 404ZM150 95 150 415 68 404ZM150 95 -10 372 -76 322ZM150 95 -127 255 -159 178ZM150 95 -170 95 -159 13ZM150 95 -127 -65 -77 -131ZM150 95 -10 -182 67 -214ZM150 95 150 -225 232 -214ZM150 95 310 -182 376 -132ZM150 95 427 -65 459 12Z"
      />
      <path
        d="M18 24h104q14 0 14 14v44q0 14-14 14H70l-26 26 4-26H32q-14 0-14-14V38q0-14 14-14z"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="5"
      />
      <path
        d="M36 48h78M36 62h60M36 76h70"
        stroke="#e8432e"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M190 40h82q12 0 12 12v32q0 12-12 12h-4l6 24-26-24h-58q-12 0-12-12V52q0-12 12-12z"
        fill="#1f63d6"
        stroke="#1b2350"
        strokeWidth="5"
      />
      <path d="M196 60h70M196 76h50" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(150 118)">
        <path d="M-48 36a48 44 0 0 1 96 0z" fill="#e8432e" stroke="#1b2350" strokeWidth="5" />
        <rect x="-60" y="34" width="120" height="14" rx="5" fill="#1b2350" />
        <circle cy="-13" r="9" fill="#1b2350" />
        <path
          d="M-26 22a27 25 0 0 1 16-20"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </>
  ),
  mafia: (
    <>
      <rect width="300" height="175" fill="#a81f35" />
      <circle cx="216" cy="62" r="78" fill="#f0603f" />
      <circle cx="216" cy="62" r="50" fill="#f6d9c4" />
      <path d="M0 175V112h34V82h40v30h26V64h46v111zM232 175V98h30V74h38v101z" fill="#5b1233" />
      <g fill="#f6d9c4">
        <path d="M44 94h7v9h-7zM58 94h7v9h-7zM110 78h8v10h-8zM126 98h8v10h-8zM270 88h8v10h-8z" />
      </g>
      <path d="M92 175c6-34 26-42 58-42s52 8 58 42z" fill="#232a5c" />
      <path d="M132 133l18 26 18-26-18 8z" fill="#fff" />
      <path d="M150 143l-7 32h14z" fill="#e8432e" />
      <path d="M122 88h56v24c0 20-14 30-28 30s-28-10-28-30z" fill="#e9b594" />
      <path d="M122 88h56v16h-56z" fill="#232a5c" opacity=".55" />
      <path d="M96 92q54-16 108 0 8 3 0 6-54 12-108 0-8-3 0-6z" fill="#232a5c" />
      <path
        d="M114 86c0-34 10-44 22-42 8 1 10 6 14 6s8-5 14-6c14-2 22 8 22 42q-36-10-72 0z"
        fill="#232a5c"
      />
      <path d="M113 86q37-11 74 0l-1-13q-36-10-72 0z" fill="#e8432e" />
      <path
        d="M137 125q13 5 24-3"
        stroke="#5b1233"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  "night-shift": (
    <>
      <rect width="300" height="175" fill="#1b2350" />
      <circle cx="62" cy="46" r="24" fill="#ffe9b0" />
      <circle cx="72" cy="40" r="21" fill="#1b2350" />
      <path d="M0 175V96l34-20v20l34-20v20l34-20v99z" fill="#313c80" />
      <rect x="116" y="18" width="16" height="90" fill="#313c80" />
      <path
        d="M124 14q16-14 34-4t40-6"
        stroke="#6470bd"
        strokeWidth="12"
        fill="none"
        strokeLinecap="round"
      />
      <g fill="#ffc22e">
        <path d="M14 118h16v16H14zM42 118h16v16H42zM70 118h16v16H70z" />
      </g>
      <path d="M210 78 134 175h152z" fill="#ffc22e" opacity=".28" />
      <g transform="translate(210 74)">
        <path d="M-54 14a54 50 0 0 1 108 0z" fill="#ffc22e" />
        <path d="M-10-36h20v50h-20z" fill="#f09a1c" />
        <rect x="-66" y="10" width="132" height="13" rx="6" fill="#ffc22e" />
        <circle r="13" fill="#fff" stroke="#f09a1c" strokeWidth="5" />
        <path d="M-40 23h80v26q0 34-40 34t-40-34z" fill="#c98a62" />
        <path
          d="M-24 42q8-7 16 0M8 42q8-7 16 0"
          stroke="#1b2350"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M-10 62q12 6 20-4"
          stroke="#1b2350"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </>
  ),
  impostor: (
    <>
      <rect width="300" height="175" fill="#17745a" />
      <ellipse cx="150" cy="182" rx="190" ry="62" fill="#0f5a45" />
      <g stroke="#1b2350" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        {[44, 112, 262].map((x) => (
          <g key={x} transform={`translate(${x} 78)`}>
            <path d="M-29 82q0-52 29-52t29 52z" fill="#ffc22e" />
            <circle r="27" fill="#ffc22e" />
            <path d="M-9-6v5M9-6v5M-12 9q12 10 24 0" fill="none" />
          </g>
        ))}
        <g transform="translate(192 70)">
          <path d="M-31 92q0-56 31-56t31 56z" fill="#e8432e" />
          <circle r="31" fill="#e8432e" />
          <path d="m6-13 15 5M10-2h6" fill="none" />
          <path d="M-19 34-27 78" fill="none" />
          <g transform="translate(-19 9) rotate(-10)">
            <circle r="26" fill="#ffc22e" />
            <path d="M-9-6v5M9-6v5M-12 9q12 10 24 0" fill="none" />
          </g>
        </g>
      </g>
    </>
  ),
  paircast: (
    <>
      <rect width="300" height="175" fill="#dcebf3" />
      <rect
        x="22"
        y="16"
        width="46"
        height="42"
        rx="5"
        fill="#e8432e"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M33 37h14" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="75"
        y="16"
        width="46"
        height="42"
        rx="5"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M86 37h21" stroke="#8aa3bd" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="128"
        y="16"
        width="46"
        height="42"
        rx="5"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M139 37h17" stroke="#8aa3bd" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="181"
        y="16"
        width="46"
        height="42"
        rx="5"
        fill="#1f63d6"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M192 37h24" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="234"
        y="16"
        width="46"
        height="42"
        rx="5"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M245 37h20" stroke="#8aa3bd" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="22"
        y="66"
        width="46"
        height="42"
        rx="5"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M33 87h16" stroke="#8aa3bd" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="75"
        y="66"
        width="46"
        height="42"
        rx="5"
        fill="#1f63d6"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M86 87h23" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="128"
        y="66"
        width="46"
        height="42"
        rx="5"
        fill="#e8432e"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M139 87h19" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="181"
        y="66"
        width="46"
        height="42"
        rx="5"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M192 87h15" stroke="#8aa3bd" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="234"
        y="66"
        width="46"
        height="42"
        rx="5"
        fill="#1b2350"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M249 79l16 16m0-16-16 16" stroke="#ffc22e" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="22"
        y="116"
        width="46"
        height="42"
        rx="5"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M33 137h18" stroke="#8aa3bd" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="75"
        y="116"
        width="46"
        height="42"
        rx="5"
        fill="#e8432e"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M86 137h14" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="128"
        y="116"
        width="46"
        height="42"
        rx="5"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M139 137h21" stroke="#8aa3bd" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="181"
        y="116"
        width="46"
        height="42"
        rx="5"
        fill="#1f63d6"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M192 137h17" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <rect
        x="234"
        y="116"
        width="46"
        height="42"
        rx="5"
        fill="#fff"
        stroke="#1b2350"
        strokeWidth="4"
      />
      <path d="M245 137h24" stroke="#8aa3bd" strokeWidth="6" strokeLinecap="round" />
      <path
        d="M45 37C80 90 130 50 154 87S110 130 98 137"
        stroke="#e8432e"
        strokeWidth="5"
        strokeDasharray="2 10"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
};

export default function LidArt({ game }: { game: Game }) {
  return (
    <svg viewBox="0 0 300 175" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {art[game] ?? (
        <>
          <rect width="300" height="175" fill="#c9eee2" />
          <image href={`/home/${game}.svg`} x="80" y="17" width="140" height="140" />
        </>
      )}
    </svg>
  );
}
