import type { ReactNode } from "react";
import { Emblem } from "@/games/night-shift/Art";
import styles from "./discovery.module.css";

const ink = "#1b2350";
const red = "#d63822";
const blue = "#1f63d6";
const line = {
  stroke: ink,
  strokeWidth: 4,
  strokeLinejoin: "round",
  strokeLinecap: "round",
} as const;

function Scene({ fill, children }: { fill: string; children: ReactNode }) {
  return (
    <svg className={styles.step} viewBox="0 0 200 130" aria-hidden="true">
      <rect width="200" height="130" fill={fill} />
      {children}
    </svg>
  );
}
function Say({
  x,
  y,
  size,
  fill = ink,
  font = "Titan One",
  children,
}: {
  x: number;
  y: number;
  size: number;
  fill?: string;
  font?: string;
  children: string;
}) {
  return (
    <text x={x} y={y} textAnchor="middle" fontFamily={font} fontSize={size} fill={fill}>
      {children}
    </text>
  );
}
const Phone = ({ x, y, fill, turn = 0 }: { x: number; y: number; fill: string; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x="-19" y="-34" width="38" height="68" rx="7" fill={fill} {...line} />
    <rect x="-12" y="-25" width="24" height="42" rx="2" fill="#fff" />
    <circle cy="25" r="2.500" fill="#fff" />
  </g>
);
const Person = ({ x, y, fill }: { x: number; y: number; fill: string }) => (
  <>
    <path d={`M${x - 19} ${y + 38}q0-24 19-24t19 24z`} fill={fill} {...line} />
    <circle cx={x} cy={y} r="14" fill="#ffd9bd" {...line} />
  </>
);
const Face = ({ x, y, fill = "#ffc22e" }: { x: number; y: number; fill?: string }) => (
  <g transform={`translate(${x} ${y})`} {...line}>
    <path d="M-24 60q0-40 24-40t24 40z" fill={fill} />
    <circle r="20" fill={fill} />
    <path d="M-6-4v3M6-4v3M-8 7q8 7 16 0" fill="none" />
  </g>
);
const Hand = ({ x, fill, flip = false }: { x: number; fill: string; flip?: boolean }) => (
  <g transform={`translate(${x} 84) scale(${flip ? -0.8 : 0.8} .8)`}>
    <path
      d="M-22 62V6l-1-26q0-7 5.500-7t5.500 7v-14q0-7 5.500-7t5.500 7v-4q0-7 5.500-7t5.500 7v8q0-6 5.500-6t5.500 6V14l8-10q5-5 9-1t0 10L24 36q-4 6-4 12v14z"
      fill="#ffd9bd"
      {...line}
    />
    <path d="M-12-18V4M-1-28V4M10-26V4" {...line} />
    <path d="M-26 46h50v18h-50z" fill={fill} {...line} />
  </g>
);
/** A mafia role card, cropped to the face. */
const Role = ({ name }: { name: string }) => (
  // biome-ignore lint/performance/noImgElement: These are static SVGs, so there's nothing to optimize.
  <img className={styles.step} src={`/mafia/art/${name}.svg`} alt="" loading="lazy" />
);

const board: Record<number, string> = { 1: red, 6: blue, 9: blue };
const art: Partial<Record<string, readonly ReactNode[]>> = {
  "manic-minute": [
    <Scene key="1" fill="#ff8f6b">
      <g transform="rotate(-5 100 65)">
        <rect x="50" y="16" width="100" height="98" rx="8" fill="#fff" {...line} />
        <rect x="58" y="24" width="84" height="38" rx="5" fill="#ffc22e" {...line} />
        <path d="M52 68h96" {...line} />
        <Say x={100} y={49} size={15}>
          Hot tubs
        </Say>
        <Say x={100} y={96} size={15} fill="#66709a">
          Mondays
        </Say>
      </g>
    </Scene>,
    <Scene key="2" fill="#ffc22e">
      <rect x="38" y="26" width="124" height="66" rx="12" fill="#fff" {...line} />
      <Say x={100} y={76} size={48}>
        48
      </Say>
      <rect x="38" y="102" width="124" height="12" rx="6" fill="#fff" {...line} />
      <rect x="40" y="104" width="96" height="8" rx="4" fill={red} />
    </Scene>,
    <Scene key="3" fill="#ffd977">
      <path d="M58 92a42 42 0 0 1 84 0z" fill={red} {...line} />
      <rect x="46" y="90" width="108" height="14" rx="5" fill={ink} />
      <circle cx="100" cy="43" r="8" fill={ink} />
      <path d="M40 52 26 42M48 34 38 20M160 52l14-10M152 34l10-14" {...line} />
    </Scene>,
    <Scene key="4" fill="#7fa6f0">
      <g transform="rotate(7 100 65)">
        <rect x="58" y="16" width="84" height="98" rx="8" fill="#ffc22e" {...line} />
        <Say x={100} y={80} size={42} fill={red}>
          +1
        </Say>
      </g>
      <path
        d="m34 34 4 10 10 4-10 4-4 10-4-10-10-4 10-4zM168 74l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"
        fill="#fff"
        {...line}
      />
    </Scene>,
  ],
  mafia: ["Civilian", "Mafia", "Detective", "Godfather"].map((name) => (
    <Role key={name} name={name} />
  )),
  "night-shift": [
    <Scene key="1" fill="#313c80">
      <svg x="18" y="22" width="86" height="86" aria-hidden="true">
        <Emblem thief={false} />
      </svg>
      <svg x="96" y="22" width="86" height="86" aria-hidden="true">
        <Emblem thief />
      </svg>
    </Scene>,
    <Scene key="2" fill="#8e9be0">
      <rect x="12" y="20" width="82" height="90" rx="8" fill="#fff" {...line} />
      <rect x="106" y="20" width="82" height="90" rx="8" fill="#ffc22e" {...line} />
      <Person x={34} y={54} fill={blue} />
      <Person x={72} y={54} fill={red} />
      <Person x={128} y={54} fill={blue} />
      <Person x={166} y={54} fill="#3fb89a" />
    </Scene>,
    <Scene key="3" fill="#313c80">
      <Hand x={56} fill={blue} />
      <Hand x={124} fill={red} />
      <Hand x={170} fill={red} flip />
      <Say x={56} y={28} size={22} fill="#fff" font="Bowlby One">
        A
      </Say>
      <Say x={147} y={28} size={22} fill="#fff" font="Bowlby One">
        B
      </Say>
    </Scene>,
    <Scene key="4" fill="#ffc22e">
      <path d="M100 104 58 58l18-26h48l18 26z" fill={red} {...line} />
      <path d="M58 58h84M76 32l8 26 16 46 16-46 8-26M84 58l16-26 16 26" {...line} fill="none" />
      <path d="m162 24 4 11 11 4-11 4-4 11-4-11-11-4 11-4z" fill="#fff" />
    </Scene>,
  ],
  impostor: [
    <Scene key="1" fill="#8fd3bd">
      <Phone x={64} y={65} fill={ink} turn={-7} />
      <Say x={64} y={64} size={7}>
        Pizza
      </Say>
      <Phone x={136} y={65} fill="#e8432e" turn={7} />
      <Say x={136} y={72} size={24}>
        ?
      </Say>
    </Scene>,
    <Scene key="2" fill="#17745a">
      <Face x={100} y={88} />
      <path
        d="M48 12h104q10 0 10 10v20q0 10-10 10h-38l-12 12-4-12H48q-10 0-10-10V22q0-10 10-10z"
        fill="#fff"
        {...line}
      />
      <Say x={100} y={39} size={20}>
        Slice
      </Say>
    </Scene>,
    <Scene key="3" fill="#ffe3a3">
      <Face x={46} y={74} />
      <Face x={154} y={74} />
      <path d="M46 14h40v24H66l-8 8v-8H46zM114 14h40v24h-12v8l-8-8h-20z" fill="#fff" {...line} />
      <Face x={100} y={84} fill="#e8432e" />
    </Scene>,
    <Scene key="4" fill="#ff9f8c">
      <Face x={100} y={62} fill="#e8432e" />
      <path d="M14 66h42M44 54l14 12-14 12M186 66h-42M156 54l-14 12 14 12" fill="none" {...line} />
    </Scene>,
  ],
  paircast: [
    <Scene key="1" fill="#dcebf3">
      <Phone x={48} y={66} fill={red} turn={-8} />
      <g transform="translate(76 40)">
        <rect width="48" height="48" rx="4" fill="#fff" {...line} />
        <path
          d="M8 8h12v12H8zM28 8h12v12H28zM8 28h12v12H8zM28 28h5v5h-5zM35 35h5v5h-5zM28 37h4v4h-4zM36 27h4v4h-4z"
          fill={ink}
        />
      </g>
      <Phone x={152} y={66} fill={blue} turn={8} />
    </Scene>,
    <Scene key="2" fill="#ffb3a6">
      <path
        d="M40 20h120q12 0 12 12v44q0 12-12 12H92l-26 24 4-24H40q-12 0-12-12V32q0-12 12-12z"
        fill="#fff"
        {...line}
      />
      <Say x={100} y={64} size={28} fill="#c02f1b" font="Righteous">
        night, 2
      </Say>
    </Scene>,
    <Scene key="3" fill="#bfd3f5">
      {Array.from({ length: 12 }, (_, i) => ({
        id: i,
        x: 16 + (i % 4) * 46,
        y: 18 + 36 * Math.floor(i / 4),
      })).map(({ id, x, y }) => (
        <g key={id}>
          <rect x={x} y={y} width="38" height="28" rx="4" fill={board[id] ?? "#fff"} {...line} />
          <path
            d={`M${x + 9} ${y + 14}h20`}
            stroke={board[id] ? "#fff" : "#8aa3bd"}
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      ))}
    </Scene>,
    <Scene key="4" fill="#ffd977">
      <rect x="20" y="28" width="74" height="74" rx="10" fill={red} {...line} />
      <rect x="106" y="28" width="74" height="74" rx="10" fill={blue} {...line} />
      <Say x={57} y={84} size={50} fill="#fff" font="Righteous">
        5
      </Say>
      <Say x={143} y={84} size={50} fill="#fff" font="Righteous">
        3
      </Say>
    </Scene>,
  ],
};

/** The picture beside a rule. Games without their own just show the text. */
export const stepArt = (slug: string, index: number): ReactNode => art[slug]?.[index] ?? null;
