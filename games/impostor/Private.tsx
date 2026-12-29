"use client";

import {
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useConceal } from "./device";

const ASSISTED_MS = 8000;

/** The secret is in the page only while the button is held. */
export function HoldToSee({
  name,
  children,
  held,
  onHeld,
}: {
  name: string;
  children: ReactNode;
  held: boolean;
  onHeld: (held: boolean) => void;
}) {
  // Screen readers send a bare click and can't hold. They activate twice, and it hides by itself.
  const [armed, setArmed] = useState(false);
  const timer = useRef<number>(undefined);
  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    setArmed(false);
    onHeld(false);
  }, [onHeld]);
  useConceal(hide);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <>
      {/* Crew and impostors get the same card, so nobody can read it from across the table. */}
      <div className="im-card" aria-live="polite">
        {held ? children : <p>Only {name} should look.</p>}
      </div>
      <button
        type="button"
        className="im-hold"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          onHeld(true);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect();
          if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
            hide();
        }}
        onPointerUp={hide}
        onPointerCancel={hide}
        onLostPointerCapture={hide}
        onBlur={hide}
        onKeyDown={(e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          e.preventDefault();
          onHeld(true);
        }}
        onKeyUp={(e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          e.preventDefault();
          hide();
        }}
        onClick={(e) => {
          if (e.detail !== 0) return;
          if (held) return hide();
          if (!armed) return setArmed(true);
          onHeld(true);
          timer.current = window.setTimeout(hide, ASSISTED_MS);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {held ? "Let go to hide" : armed ? "Activate again to see it" : "Hold to see your card"}
      </button>
    </>
  );
}

/** A new screen ignores actions for a moment, so a double tap can't act for the next player. */
export function Fresh({ children }: { children: ReactNode }) {
  const shown = useRef(Number.POSITIVE_INFINITY);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    shown.current = performance.now();
    window.scrollTo(0, 0);
    box.current?.focus({ preventScroll: true });
  }, []);
  function guard(e: SyntheticEvent) {
    // Choosing a name does nothing until it's confirmed, so that works right away.
    const choice = (e.target as Element).closest("button[aria-pressed]");
    if (choice || performance.now() - shown.current > 350) return;
    e.preventDefault();
    e.stopPropagation();
  }
  return (
    <div
      ref={box}
      className="im-stack"
      tabIndex={-1}
      onPointerDownCapture={(e) => {
        if ((e.target as Element).closest(".im-hold")) guard(e);
      }}
      onClickCapture={guard}
    >
      {children}
    </div>
  );
}
