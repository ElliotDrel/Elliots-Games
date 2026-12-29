"use client";

import { type ComponentType, type ReactNode, useEffect, useRef, useState } from "react";
import { roles } from "@/games/mafia/game";
import { Emblem } from "@/games/night-shift/Art";
import {
  boards,
  lineAt,
  mysteries,
  names,
  openBoard,
  sampleSeconds,
  speeches,
  swapCrew,
  table,
  tile,
  vote,
  words,
} from "@/lib/discovery/demo";
import styles from "./demos.module.css";

/** Moves focus to the new screen's first control when the last one took the focused button away. */
function Stage({ step, children }: { step: string | number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const last = useRef(step);
  useEffect(() => {
    if (last.current === step) return;
    last.current = step;
    if (document.activeElement === document.body)
      box.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [step]);
  return (
    <div ref={box} className={styles.stage}>
      {children}
    </div>
  );
}
function Outcome({ title, bad, children }: { title: string; bad?: boolean; children: ReactNode }) {
  return (
    <div className={styles.out} data-bad={bad || undefined} role="status">
      <b>{title}</b>
      <p>{children}</p>
    </div>
  );
}
function Go({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="button" className={styles.go} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

/** Shows a secret only while it's held, like the real games. */
function Hold({
  onSeen,
  back,
  children,
}: {
  onSeen: () => void;
  back: string;
  children: ReactNode;
}) {
  const [up, setUp] = useState(false);
  const show = () => {
    setUp(true);
    onSeen();
  };
  const hide = () => setUp(false);
  return (
    <button
      type="button"
      className={styles.card}
      aria-pressed={up}
      onPointerDown={(event) => event.button === 0 && show()}
      onPointerUp={hide}
      onPointerCancel={hide}
      onPointerLeave={hide}
      onBlur={hide}
      onContextMenu={(event) => event.preventDefault()}
      // Screen readers and keyboards send a click with no pointer, so they toggle instead.
      onClick={(event) => event.detail === 0 && (up ? hide() : show())}
    >
      {up ? (
        <span className={styles.face}>{children}</span>
      ) : (
        <span className={styles.back}>
          <b>{back}</b>
          <small>Let go to hide it</small>
        </span>
      )}
    </button>
  );
}

function ManicMinute() {
  const [topic, setTopic] = useState<string | null>(null);
  const [left, setLeft] = useState(sampleSeconds);
  const [rung, setRung] = useState(false);
  const talking = topic !== null && !rung && left > 0;
  useEffect(() => {
    if (!talking) return;
    const timer = setInterval(() => setLeft((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [talking]);

  const again = () => {
    setTopic(null);
    setLeft(sampleSeconds);
    setRung(false);
  };
  if (topic === null)
    return (
      <Stage step="pick">
        <p className={styles.say}>Pick a topic for the speaker.</p>
        <div className={styles.topics}>
          {Object.keys(speeches).map((name) => (
            <button type="button" key={name} onClick={() => setTopic(name)}>
              {name}
            </button>
          ))}
        </div>
      </Stage>
    );

  const line = lineAt(topic, left);
  const clock = `0:${String(left).padStart(2, "0")}`;
  if (left === 0)
    return (
      <Stage step="over">
        <Outcome title="Time’s up">The speaker was still talking, so they win the card.</Outcome>
        <Go onClick={again}>Try another topic</Go>
      </Stage>
    );
  if (rung)
    return (
      <Stage step="rung">
        {line.slip ? (
          <>
            <Outcome title="Right call">
              {line.slip} You take over on the same topic with {left} seconds left.
            </Outcome>
            <Go onClick={again}>Try another topic</Go>
          </>
        ) : (
          <>
            <Outcome title="Wrong call">
              That was fine, so the speaker keeps going from {clock}.
            </Outcome>
            <Go onClick={() => setRung(false)}>Resume</Go>
          </>
        )}
      </Stage>
    );
  return (
    <Stage step="talk">
      <p className={styles.bubble} aria-live="polite">
        {line.text}
      </p>
      <span className={styles.hidden} role="timer" id="sample-clock">
        {left} {left === 1 ? "second" : "seconds"} left
      </span>
      <button
        type="button"
        className={styles.clock}
        aria-describedby="sample-clock"
        onClick={() => setRung(true)}
      >
        <b aria-hidden="true">{clock}</b>
        <span>Tap to ring the bell</span>
        <progress aria-hidden="true" max={sampleSeconds} value={left} />
      </button>
    </Stage>
  );
}

const hands = [
  ["Civilian", "Mafia", "Detective"],
  ["Mafia", "Detective", "Civilian"],
  ["Detective", "Civilian", "Mafia"],
] as const;
function Mafia() {
  const [deal, setDeal] = useState(0);
  const [seat, setSeat] = useState(0);
  const [seen, setSeen] = useState(false);
  const hand = hands[deal % hands.length];
  if (seat === hand.length)
    return (
      <Stage step={`night${deal}`}>
        <div className={styles.night} role="status">
          <p>That’s the end of the sample. At night, the phone says</p>
          <b>“Mafia, open your eyes. Find one another.”</b>
          <p>In the morning, the arguing starts.</p>
        </div>
        <Go
          onClick={() => {
            setDeal(deal + 1);
            setSeat(0);
          }}
        >
          Deal again
        </Go>
      </Stage>
    );
  const role = hand[seat];
  return (
    <Stage step={`${deal}-${seat}`}>
      <p className={styles.say}>
        Sample card {seat + 1} of {hand.length}. Make sure nobody else can see.
      </p>
      <Hold key={seat} back="Hold to see your card" onSeen={() => setSeen(true)}>
        {/* biome-ignore lint/performance/noImgElement: This is a static SVG, so there's nothing to optimize. */}
        <img src={`/mafia/art/${role}.svg`} alt="" draggable={false} />
        <span>
          <b>{role}</b>
          <small>{roles[role].ability}</small>
        </span>
      </Hold>
      <Go
        disabled={!seen}
        onClick={() => {
          setSeen(false);
          setSeat(seat + 1);
        }}
      >
        {seat < hand.length - 1 ? "Pass the phone" : "Start the night"}
      </Go>
    </Stage>
  );
}

type Heist =
  | { at: "pick" }
  | { at: "vote"; out: number; into: number; crewB: number[] }
  | { at: "act"; crew: string; votes: number }
  | { at: "end"; robbed: boolean; text: string };
const lower = (seat: number) => (seat ? table[seat] : "you");
function NightShift() {
  const [crewA, setCrewA] = useState<number[]>([]);
  const [heist, setHeist] = useState<Heist>({ at: "pick" });

  if (heist.at === "end")
    return (
      <Stage step="end">
        <Outcome title={heist.robbed ? "Gallery robbed" : "Gallery safe"} bad={heist.robbed}>
          {heist.text}
        </Outcome>
        <Go
          onClick={() => {
            setCrewA([]);
            setHeist({ at: "pick" });
          }}
        >
          Run another job
        </Go>
      </Stage>
    );
  if (heist.at === "act") {
    const finish = (robbed: boolean, text: string) => setHeist({ at: "end", robbed, text });
    return (
      <Stage step="act">
        <p className={styles.say}>
          Crew {heist.crew} wins {heist.votes} to {5 - heist.votes}, and you’re on it. Nobody can
          see your screen.
        </p>
        <div className={styles.pair}>
          <button
            type="button"
            onClick={() =>
              finish(
                false,
                "The guards get a point, and you look like someone to trust next round.",
              )
            }
          >
            <Emblem thief={false} />
            <b>Guard</b>
            <small>Look trustworthy</small>
          </button>
          <button
            type="button"
            onClick={() =>
              finish(
                true,
                "The table knows someone on the crew stole it. They don’t know it was you.",
              )
            }
          >
            <Emblem thief />
            <b>Steal</b>
            <small>Take the gallery</small>
          </button>
        </div>
      </Stage>
    );
  }
  if (heist.at === "vote") {
    const { out, into, crewB } = heist;
    const cast = (yours: "A" | "B") => {
      const { crew, votes } = vote(yours);
      const going = crew === "A" ? crewA : crewB;
      if (going.includes(0)) return setHeist({ at: "act", crew, votes });
      const robbed = going.includes(1 + Math.floor(Math.random() * 4)) && Math.random() < 0.7;
      setHeist({
        at: "end",
        robbed,
        text: `Crew ${crew} won the vote ${votes} to ${5 - votes}, without you on it. ${
          robbed
            ? "The other thief was, though, and one theft is enough."
            : "Nobody stole, so the guards get this gallery."
        }`,
      });
    };
    return (
      <Stage step="vote">
        <p className={styles.say}>
          The next player clockwise swaps {lower(out)} out.{" "}
          {into ? `${table[into]} takes` : "You take"} the spot. Which crew gets your vote?
        </p>
        <div className={styles.pair}>
          <button type="button" onClick={() => cast("A")}>
            <b>Crew A</b>
            <span>{names(crewA)}</span>
            <small>One hand</small>
          </button>
          <button type="button" onClick={() => cast("B")}>
            <b>Crew B</b>
            <span>{names(crewB)}</span>
            <small>Two hands</small>
          </button>
        </div>
      </Stage>
    );
  }
  return (
    <Stage step="pick">
      <p className={styles.say}>
        You’re the lead, and secretly a thief. Pick two people for Crew A.
      </p>
      <div className={styles.seats}>
        {table.map((name, seat) => (
          <button
            type="button"
            key={name}
            aria-pressed={crewA.includes(seat)}
            onClick={() =>
              setCrewA(
                crewA.includes(seat) ? crewA.filter((s) => s !== seat) : [...crewA, seat].slice(-2),
              )
            }
          >
            {name}
          </button>
        ))}
      </div>
      <Go
        disabled={crewA.length < 2}
        onClick={() => {
          const { crew, ...swap } = swapCrew(crewA);
          setHeist({ at: "vote", ...swap, crewB: crew });
        }}
      >
        Send in Crew A
      </Go>
    </Stage>
  );
}

function Paircast() {
  const [game, setGame] = useState(0);
  const [picks, setPicks] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const board = boards[game % boards.length];
  if (open) {
    const { red, blue, shown, note } = openBoard(board, picks);
    return (
      <Stage step={`open${game}`}>
        <Outcome title={`Red +${red}, Blue +${blue}`}>
          {note} Blue’s clue was “{board.otherClue}.”
        </Outcome>
        <ul className={styles.board}>
          {words(board).map((word) => (
            <li key={word} data-kind={shown.has(word) ? tile(board, word) : undefined}>
              {word}
              {shown.has(word) && <span className={styles.hidden}>, {tile(board, word)}</span>}
            </li>
          ))}
        </ul>
        <Go
          onClick={() => {
            setGame(game + 1);
            setPicks([]);
            setOpen(false);
          }}
        >
          Try another board
        </Go>
      </Stage>
    );
  }
  return (
    <Stage step={`pick${game}`}>
      <p className={styles.say}>
        Red’s clue is <b>{board.clue}</b>
      </p>
      <div className={styles.board}>
        {words(board).map((word) => {
          const place = picks.indexOf(word) + 1;
          return (
            <button
              type="button"
              key={word}
              aria-pressed={place > 0}
              aria-label={place ? `${word}, pick ${place}` : undefined}
              onClick={() =>
                setPicks(
                  place
                    ? picks.filter((p) => p !== word)
                    : picks.length < 3
                      ? [...picks, word]
                      : picks,
                )
              }
            >
              {word}
              {place > 0 && <i>{place}</i>}
            </button>
          );
        })}
      </div>
      <Go disabled={!picks.length} onClick={() => setOpen(true)}>
        Open the board
      </Go>
    </Stage>
  );
}

function Impostor() {
  const [game, setGame] = useState(0);
  const [step, setStep] = useState<"look" | "talk" | "end">("look");
  const [seen, setSeen] = useState(false);
  const [accused, setAccused] = useState("");
  const mystery = mysteries[game % mysteries.length];
  const asked = mystery.mode === "Questions";
  if (step === "end") {
    const caught = accused === mystery.impostor;
    return (
      <Stage step={`end${game}`}>
        <Outcome title={caught ? "Caught" : `It was ${mystery.impostor}`} bad={!caught}>
          {mystery.why}
          {!asked && caught && ` ${accused} still gets one guess at the word.`}
        </Outcome>
        <Go
          onClick={() => {
            setGame(game + 1);
            setStep("look");
            setSeen(false);
          }}
        >
          {mysteries[(game + 1) % mysteries.length].mode === "Questions"
            ? "Try a question"
            : "Try another word"}
        </Go>
      </Stage>
    );
  }
  if (step === "talk")
    return (
      <Stage step={`talk${game}`}>
        <p className={styles.say}>
          {asked ? "Everyone’s answers are in." : "Everyone’s given a clue."} Who’s the impostor?
        </p>
        <div className={styles.suspects}>
          {mystery.said.map(([name, clue]) => (
            <button
              type="button"
              key={name}
              onClick={() => {
                setAccused(name);
                setStep("end");
              }}
            >
              <span>“{clue}”</span>
              <b>{name}</b>
            </button>
          ))}
        </div>
      </Stage>
    );
  return (
    <Stage step={`look${game}`}>
      <p className={styles.say}>
        Four of you are playing. Three get the same {asked ? "question" : "word"}.
      </p>
      <Hold
        key={game}
        back={`Hold to see your ${asked ? "question" : "word"}`}
        onSeen={() => setSeen(true)}
      >
        <span className={styles.secret}>
          <b>{mystery.secret}</b>
          {!asked && <small>Category: {mystery.fake}</small>}
        </span>
      </Hold>
      <Go disabled={!seen} onClick={() => setStep("talk")}>
        {asked ? "See the answers" : "Hear the clues"}
      </Go>
    </Stage>
  );
}

const demos: Partial<Record<string, ComponentType>> = {
  "manic-minute": ManicMinute,
  mafia: Mafia,
  "night-shift": NightShift,
  impostor: Impostor,
  paircast: Paircast,
};

export default function Demo({ slug }: { slug: string }) {
  const Sample = demos[slug];
  if (!Sample) return null;
  return (
    <div className={styles.demo} data-demo={slug}>
      <Sample />
    </div>
  );
}
