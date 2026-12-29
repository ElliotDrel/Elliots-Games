"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { listed } from "@/components/hub/format";
import { playLink } from "@/components/hub/links";
import type { Game } from "@/lib/hub/model";
import box from "./box-stack.module.css";
import { catalog } from "./games";
import styles from "./machine.module.css";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const show = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });

// Where each capsule rests in the dome, as center x and y out of 322 by 252.
const pile = [
  [33, 219],
  [97, 220],
  [161, 218],
  [225, 220],
  [289, 219],
  [64, 163],
  [128, 162],
  [194, 164],
  [258, 162],
  [98, 107],
  [162, 105],
  [225, 108],
  [128, 51],
  [193, 52],
];

// How far capsule `i` travels to another resting place, in its own widths. Tumbling between those
// places keeps every capsule inside the glass.
const hop = (i: number, to: number, axis: 0 | 1) =>
  `${Math.round(((pile[to % pile.length][axis] - pile[i][axis]) / 64) * 100)}%`;

/** Drops a random game from `pool`, never the same one twice in a row if there is a choice. */
export default function Machine({ pool }: { pool: Game[] }) {
  const [turns, setTurns] = useState(0);
  const [turning, setTurning] = useState(false);
  const [dropped, setDropped] = useState<Game | null>(null);
  const [prize, setPrize] = useState<Game | null>(null);
  const stand = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (prize && !turning) show(result.current);
  }, [prize, turning]);

  function turn() {
    if (turning) return;
    const others = pool.filter((game) => game !== prize);
    const choices = others.length ? others : pool;
    const next = choices[Math.floor(Math.random() * choices.length)];
    const wait = calm() ? 0 : 1;
    setTurning(true);
    setTurns((count) => count + 1);
    setDropped(null);
    show(stand.current);
    timers.current = [
      window.setTimeout(() => setDropped(next), 650 * wait),
      window.setTimeout(() => {
        setPrize(next);
        setTurning(false);
      }, 1300 * wait),
    ];
  }

  const won = catalog.find(({ game }) => game === prize && pool.includes(game));
  const names = catalog.filter(({ game }) => pool.includes(game)).map(({ name }) => name);
  return (
    <section className={styles.machine} aria-labelledby="machine">
      <div className={styles.intro}>
        <h2 id="machine" className={styles.heading}>
          Let the machine pick
        </h2>
        <p>
          {names.length < catalog.length
            ? `Your search is still on, so only ${listed(names)} can drop.`
            : "Turn the crank and play whatever drops out."}
        </p>
      </div>

      <div className={styles.stand} ref={stand}>
        <div className={styles.cabinet}>
          <div className={styles.dome} data-turning={turning || undefined} aria-hidden="true">
            {pile.map(([x, y], i) => {
              // A stride of three would skip two thirds of the games on a shelf of six.
              const stride = catalog.length % 3 === 0 ? 1 : 3;
              const { game } = catalog[(i * stride) % catalog.length];
              return (
                <div
                  key={`${x}-${y}`}
                  className={styles.ball}
                  data-capsule={game}
                  data-out={!pool.includes(game) || undefined}
                  style={
                    {
                      left: `${(x / 322) * 100}%`,
                      top: `${(y / 252) * 100}%`,
                      "--tilt": `${((i * 47) % 70) - 35}deg`,
                      "--ax": hop(i, i * 5 + 3, 0),
                      "--ay": hop(i, i * 5 + 3, 1),
                      "--bx": hop(i, i * 9 + 5, 0),
                      "--by": hop(i, i * 9 + 5, 1),
                    } as CSSProperties
                  }
                >
                  {/* biome-ignore lint/performance/noImgElement: a tiny local SVG */}
                  <img src={`/home/${game}.svg`} alt="" loading="lazy" />
                </div>
              );
            })}
          </div>
          <div className={styles.body}>
            <p className={styles.plate} aria-hidden="true">
              Can’t decide? Turn it.
            </p>
            <button
              type="button"
              className={styles.crank}
              data-idle={turns === 0 || undefined}
              style={{ "--turns": turns } as CSSProperties}
              aria-label="Turn the crank for a random game"
              aria-disabled={turning}
              onClick={turn}
            >
              <svg viewBox="0 0 112 112" aria-hidden="true">
                <g stroke="#1b2350" strokeWidth="4">
                  <circle cx="56" cy="56" r="44" fill="#dcebf3" />
                  <rect x="8" y="41" width="96" height="30" rx="15" fill="#ffc22e" />
                </g>
                <circle cx="56" cy="56" r="8" fill="#1b2350" />
              </svg>
            </button>
            <div className={styles.slot}>
              {dropped && <div className={styles.capsule} data-capsule={dropped} />}
            </div>
            <p className={styles.hint} aria-hidden="true">
              {won ? "Not feeling it? Turn again" : "Every capsule is a good one"}
            </p>
          </div>
          <div className={styles.legs}>
            <i />
            <i />
          </div>
        </div>
        <div className={box.shelf} />
      </div>

      <div className={styles.result} ref={result}>
        <p className={box.quiet} role="status">
          {turning ? "Turning…" : won && `You got ${won.name}. ${won.tagline} ${won.people}.`}
        </p>
        {won && (
          <div
            className={`${box.game} ${styles.prize}`}
            data-box={won.game}
            data-capsule={won.game}
          >
            {/* biome-ignore lint/performance/noImgElement: a tiny local SVG */}
            <img key={won.game} src={`/home/${won.game}.svg`} alt="" width="96" height="96" />
            <div key={won.name}>
              <h3>{won.name}</h3>
              <p>
                {won.tagline} <span>{won.people}.</span>
              </p>
            </div>
            <div className={styles.choices}>
              <a className={box.play} href={playLink(won.game)}>
                Play {won.name}
              </a>
              <button type="button" className={styles.again} aria-disabled={turning} onClick={turn}>
                {turning ? "Turning…" : "Turn again"}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
