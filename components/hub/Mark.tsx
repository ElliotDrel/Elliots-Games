import type { ReactNode } from "react";
import type { Game } from "@/lib/hub/model";

// Two flat colors, so every design can recolor the set with --m1 and --m2.
const art: Partial<Record<Game, ReactNode>> = {
  "manic-minute": (
    <>
      <path fill="var(--m1)" d="M10 8h38q8 0 8 8v18q0 8-8 8H30L17 54l2-12h-9q-8 0-8-8V16q0-8 8-8z" />
      <circle cx="47" cy="44" r="15" fill="var(--m2)" />
      <path d="M47 36v9l6 4" fill="none" stroke="var(--m1)" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  mafia: (
    <>
      <path fill="var(--m1)" d="M15 33V20q0-11 10-9l7 3 7-3q10-2 10 9v13z" />
      <path fill="var(--m2)" d="M15 25h34v8H15z" />
      <rect x="4" y="32" width="56" height="9" rx="4.5" fill="var(--m1)" />
      <path fill="var(--m1)" d="M32 50c-4-5-10-5-12-1-2 3-5 3-7 1 1 8 10 9 15 5l4-3 4 3c5 4 14 3 15-5-2 2-5 2-7-1-2-4-8-4-12 1z" />
    </>
  ),
  "night-shift": (
    <>
      <circle cx="46" cy="16" r="11" fill="var(--m2)" />
      <path fill="var(--m1)" d="M4 30 30 14l26 16v5H4zM8 39h8v13H8zM21 39h8v13h-8zM34 39h8v13h-8zM46 39h8v13h-8zM4 54h52v6H4z" />
    </>
  ),
  impostor: (
    <>
      <path fill="var(--m2)" d="M20 58q0-20 19-20t19 20zM39 6a17 17 0 1 1-5 33 21 21 0 0 0 1-32z" />
      <circle cx="24" cy="26" r="18" fill="var(--m1)" />
      <path d="M18 21v4M30 21v4M16 31q8 7 16 0" fill="none" stroke="var(--c)" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  paircast: (
    <>
      <rect x="6" y="12" width="24" height="42" rx="6" fill="var(--m1)" transform="rotate(-8 18 33)" />
      <rect x="34" y="12" width="24" height="42" rx="6" fill="var(--m2)" transform="rotate(8 46 33)" />
      <circle cx="17" cy="32" r="6" fill="var(--m2)" />
      <path fill="var(--m1)" d="M41 27h11v11H41z" transform="rotate(8 46 33)" />
    </>
  ),
};

export default function Mark({ game }: { game: Game }) {
  return (
    <svg className="hub-mark" viewBox="0 0 64 64" aria-hidden="true">
      {art[game] ?? (
        <>
          <rect x="6" y="6" width="52" height="52" rx="10" fill="var(--m1)" />
          <path d="M20 20h.1M32 32h.1M44 44h.1" stroke="var(--m2)" strokeWidth="9" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
