import { ImageResponse } from "next/og";
import { cards } from "@/lib/preview";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(cards).map((card) => ({ card }));
}

function symbol(key: string, ink: string, paper: string) {
  switch (key) {
    case "manic-minute":
      return (
        <g fill="none" stroke={ink} strokeWidth="16">
          <circle cx="150" cy="169" r="102" />
          <path d="M150 65V32M113 25h74M150 105v65l48 28M225 95l25-25" />
        </g>
      );
    case "mafia":
      return (
        <path
          fill={ink}
          d="M216 32a122 122 0 1 0 52 191A113 113 0 0 1 216 32M64 50l9 26 26 9-26 9-9 26-9-26-26-9 26-9z"
        />
      );
    case "night-shift":
      return (
        <path
          fill="none"
          stroke={ink}
          strokeWidth="13"
          d="M27 116l58-60h130l58 60-123 138zM27 116h246M85 56l65 198 65-198M98 116l52-60 52 60"
        />
      );
    case "impostor":
      return (
        <g fill={ink}>
          <path d="M22 95q128 50 256 0v48q-8 100-128 44Q30 243 22 143z" />
          <path fill={paper} d="M56 137l66 13q-32 52-66-13M244 137l-66 13q32 52 66-13" />
        </g>
      );
    case "paircast":
      return (
        <g fill={ink}>
          <path d="M22 42h167v110H94l-44 36v-36H22z" />
          <path d="M113 172h96V98h69v128h-26v35l-46-35h-93z" />
        </g>
      );
    default:
      return (
        <g fill={ink}>
          {[
            [66, 66],
            [234, 66],
            [150, 150],
            [66, 234],
            [234, 234],
          ].map(([x, y]) => (
            <circle key={x + "-" + y} cx={x} cy={y} r="25" />
          ))}
        </g>
      );
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ card: string }> }) {
  const { card } = await params;
  if (!Object.hasOwn(cards, card)) return new Response(null, { status: 404 });
  const [title, line, bg, ink, accent] = cards[card as keyof typeof cards];
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: bg,
        color: ink,
        padding: 64,
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>
        Elliot’s Games / Party games
      </div>
      <div style={{ display: "flex", flexDirection: "column", width: 685 }}>
        <div
          style={{
            display: "flex",
            fontSize: title.length > 16 ? 72 : 96,
            fontWeight: 700,
            letterSpacing: -5,
            lineHeight: 1.05,
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", fontSize: 36, marginTop: 24 }}>{line}</div>
      </div>
      <div style={{ display: "flex", fontSize: 26 }}>games.elliotdrel.com</div>
      {[-12, 9].map((angle, i) => (
        <div
          key={angle}
          style={{
            display: "flex",
            position: "absolute",
            right: 95,
            top: 116,
            width: 310,
            height: 395,
            transform: "rotate(" + angle + "deg)",
            background: i ? bg : accent,
            border: "10px solid " + ink,
            borderRadius: 34,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {i === 1 ? (
            <svg aria-hidden="true" width="260" height="260" viewBox="0 0 300 300">
              {symbol(card, ink, bg)}
            </svg>
          ) : null}
        </div>
      ))}
    </div>,
    { width: 1200, height: 630 },
  );
}
