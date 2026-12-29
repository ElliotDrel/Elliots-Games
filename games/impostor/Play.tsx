"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { alarm, unlockAudio, useConceal } from "./device";
import {
  ANSWER_MAX,
  cardFor,
  type Move,
  points,
  type Round,
  type Save,
  secondsLeft,
} from "./engine";
import { Face } from "./Face";
import { Fresh, HoldToSee } from "./Private";

type Step = { round: Round; move: (move: Move) => void };

const plural = (n: number) => (n === 1 ? "1 impostor" : `${n} impostors`);
const listed = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Card({ round, seat }: { round: Round; seat: number }) {
  const { impostor, text } = cardFor(round, seat);
  const { hint } = round.prompt;
  const word = round.mode === "word";
  const others = round.impostors.length - 1;
  return (
    <>
      <strong className={text && text.length > 24 ? "im-long" : undefined}>
        {impostor ? "You’re the impostor" : text}
      </strong>
      {hint && <p>{word ? `Category: ${hint}` : `Answer with ${hint}.`}</p>}
      {impostor && (
        <p>
          {word
            ? "Listen to the clues and blend in."
            : "Everyone else got a question. Write something that could pass."}
          {others > 0 && ` There ${others === 1 ? "is 1 other" : `are ${others} others`}.`}
        </p>
      )}
    </>
  );
}

function Deal({ round, move }: Step) {
  const { seat, players, mode } = round;
  const { name } = players[seat];
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(false);
  const [answer, setAnswer] = useState("");
  const last = seat === players.length - 1;
  const word = mode === "word";
  const onHeld = useCallback((next: boolean) => {
    setHeld(next);
    if (next) setSeen(true);
  }, []);
  // A half-written answer goes back under cover too. It returns once they look at their card again.
  useConceal(useCallback(() => setSeen(false), []));
  return (
    <form
      className="im-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (seen && !held) move({ type: "seen", seat, answer: word ? undefined : answer });
      }}
    >
      <div>
        <p>
          Player {seat + 1} of {players.length}. Pass the phone to
        </p>
        <h1>{name}</h1>
      </div>
      <HoldToSee name={name} held={held} onHeld={onHeld}>
        <Card round={round} seat={seat} />
      </HoldToSee>
      {!word && seen && (
        <label>
          Your answer
          <input
            value={answer}
            maxLength={ANSWER_MAX}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => setAnswer(e.target.value)}
          />
        </label>
      )}
      <button
        type="submit"
        className="im-main"
        disabled={!seen || held || (!word && !answer.trim())}
      >
        {last ? (word ? "Everyone’s ready" : "Lock in the last answer") : "Done, pass it on"}
      </button>
    </form>
  );
}

function Timer({ round, move }: Step) {
  const { endsAt } = round.timer;
  const [now, setNow] = useState(() => Date.now());
  const announced = useRef<number | null>(null);
  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      setNow(Date.now());
      if (announced.current === endsAt || Date.now() < endsAt) return;
      announced.current = endsAt;
      // Persist zero with no running deadline so later resumes stay quiet.
      move({ type: "timer", run: false });
      alarm();
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [endsAt, move]);
  const left = secondsLeft(round, now);
  const running = endsAt !== null && left > 0;
  return (
    <div className="im-timer">
      <strong role="timer">
        {left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Time’s up"}
      </strong>
      <button
        type="button"
        onClick={() => {
          unlockAudio();
          move({ type: "timer", run: !running });
        }}
      >
        {running ? "Pause" : !left ? "Restart" : left < round.seconds ? "Resume" : "Start timer"}
      </button>
    </div>
  );
}

function Answers({ round }: { round: Round }) {
  return (
    <ul className="im-answers">
      {round.players.map(({ id, name }, seat) => (
        <li key={id}>
          <span>{name}</span>
          <b>{round.answers[seat]}</b>
        </li>
      ))}
    </ul>
  );
}

function Talk({ round, move }: Step) {
  const word = round.mode === "word";
  const several = round.impostors.length > 1;
  return (
    <>
      {word ? (
        <>
          <h1>{round.players[round.first].name} goes first</h1>
          <p>
            Go around the table. Everyone says one word that hints at the secret without giving it
            away. Then talk it out.
          </p>
          <p>
            <b>
              {capital(plural(round.impostors.length))}.
              {round.prompt.hint && ` The category is ${round.prompt.hint}.`}
            </b>
          </p>
        </>
      ) : (
        <>
          <h1 className="im-question">{round.prompt.text}</h1>
          <p>
            {capital(plural(round.impostors.length))}{" "}
            {round.blind === "none"
              ? "never saw this question."
              : `answered a different question${several ? "" : ", and may only be finding out now"}.`}{" "}
            Ask people to explain themselves.
          </p>
          <Answers round={round} />
        </>
      )}
      {round.seconds > 0 && <Timer round={round} move={move} />}
      <button type="button" className="im-main" onClick={() => move({ type: "next" })}>
        Time to vote
      </button>
    </>
  );
}

function Suspects({
  round,
  picked,
  onPick,
  voter,
}: {
  round: Round;
  picked: number[];
  onPick: (seats: number[]) => void;
  voter?: number;
}) {
  const max = round.impostors.length;
  return (
    <div className="im-suspects">
      {round.players.map(({ id, name }, seat) =>
        seat === voter ? null : (
          <button
            type="button"
            key={id}
            aria-pressed={picked.includes(seat)}
            disabled={max > 1 && picked.length >= max && !picked.includes(seat)}
            onClick={() => {
              if (picked.includes(seat)) onPick(picked.filter((s) => s !== seat));
              else onPick(max === 1 ? [seat] : [...picked, seat]);
            }}
          >
            {name}
            {round.answers[seat] && <small>{round.answers[seat]}</small>}
          </button>
        ),
      )}
    </div>
  );
}

function Point({ round, move }: Step) {
  const [picked, setPicked] = useState<number[]>([]);
  const several = round.impostors.length > 1;
  return (
    <>
      <h1>Point on three</h1>
      <p>
        Count down together, then everyone points at who they suspect. Tap whoever got the most
        fingers{several && `, up to ${round.impostors.length} people`}.
      </p>
      <Suspects round={round} picked={picked} onPick={setPicked} />
      <button
        type="button"
        className="im-main"
        disabled={!picked.length}
        onClick={() => move({ type: "accuse", seats: picked })}
      >
        {picked.length
          ? `Accuse ${listed(picked.map((s) => round.players[s].name))}`
          : "Pick who to accuse"}
      </button>
      <button
        type="button"
        className="im-quiet"
        onClick={() => move({ type: "accuse", seats: [] })}
      >
        We can’t agree, so accuse nobody
      </button>
    </>
  );
}

function Ballot({ round, move }: Step) {
  const { seat, players, impostors } = round;
  const { name } = players[seat];
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  useConceal(
    useCallback(() => {
      setOpen(false);
      setPicked([]);
    }, []),
  );
  if (!open)
    return (
      <>
        <div>
          <p>
            Player {seat + 1} of {players.length}. Pass the phone to
          </p>
          <h1>{name}</h1>
        </div>
        <p>Vote in private. Everyone sees the votes at the end.</p>
        <button type="button" className="im-main" onClick={() => setOpen(true)}>
          I’m {name}
        </button>
      </>
    );
  return (
    <Fresh>
      <h1>{impostors.length > 1 ? `Pick ${impostors.length} suspects` : "Who’s the impostor?"}</h1>
      <Suspects round={round} picked={picked} onPick={setPicked} voter={seat} />
      <button
        type="button"
        className="im-main"
        disabled={picked.length !== impostors.length}
        onClick={() => move({ type: "ballot", seat, votes: picked })}
      >
        Lock in my vote
      </button>
    </Fresh>
  );
}

function Middle({ title, action, move }: { title: string; action: string; move: Step["move"] }) {
  return (
    <>
      <h1>{title}</h1>
      <p>Put the phone in the middle where everyone can see it.</p>
      <button type="button" className="im-main" onClick={() => move({ type: "next" })}>
        {action}
      </button>
    </>
  );
}

function Result({ save, round, children }: { save: Save; round: Round; children: ReactNode }) {
  const { players, impostors, accused, prompt, mode, ballots } = round;
  const names = (seats: number[]) => listed(seats.map((s) => players[s].name));
  const several = impostors.length > 1;
  const caught = impostors.every((seat) => accused.includes(seat));
  const crewWon = round.winner === "Crew";
  const why = caught
    ? crewWon
      ? "You caught them."
      : "Caught, but they guessed the word."
    : accused.length
      ? `You accused ${names(accused)}.`
      : "Nobody was accused.";
  const board = save.players.filter((p) => p.playing || p.score).sort((a, b) => b.score - a.score);
  return (
    <>
      <div className="im-lineup">
        {players.map(({ id }, seat) => (
          <Face key={id} impostor={impostors.includes(seat)} />
        ))}
      </div>
      <h1>{crewWon ? "The crew wins" : several ? "The impostors win" : "The impostor wins"}</h1>
      <p>
        <b>
          {names(impostors)} {several ? "were the impostors" : "was the impostor"}.
        </b>{" "}
        {why}
      </p>
      <div className="im-card">
        <strong className={prompt.text.length > 24 ? "im-long" : undefined}>{prompt.text}</strong>
        {mode === "question" && round.blind === "different" && <p>Impostors got: {prompt.alt}</p>}
      </div>
      {children}
      <section className="im-panel">
        <h2>Scores</h2>
        <ol className="im-scores">
          {board.map(({ id, name, score }) => {
            const seat = players.findIndex((p) => p.id === id);
            const won = seat < 0 ? 0 : points(round, seat);
            return (
              <li key={id}>
                <span>{name}</span>
                {won > 0 && <small>+{won}</small>}
                <b>{score}</b>
              </li>
            );
          })}
        </ol>
      </section>
      {ballots.length > 0 && (
        <section className="im-panel">
          <h2>Votes</h2>
          <ul className="im-votes">
            {ballots.map((votes, seat) => (
              <li key={players[seat].id}>
                {players[seat].name} voted for {names(votes)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {mode === "question" && <Answers round={round} />}
    </>
  );
}

function Screen({ round, move }: Step) {
  const several = round.impostors.length > 1;
  switch (round.phase) {
    case "deal":
      return <Deal round={round} move={move} />;
    case "ready":
      return <Middle title="All answers are in" action="Show the answers" move={move} />;
    case "talk":
      return <Talk round={round} move={move} />;
    case "vote":
      return <Point round={round} move={move} />;
    case "ballot":
      return <Ballot round={round} move={move} />;
    case "sealed":
      return <Middle title="All votes are in" action="Show the result" move={move} />;
    case "guess":
      return (
        <>
          <h1>You caught {listed(round.impostors.map((s) => round.players[s].name))}</h1>
          <p>
            {several ? "They get one guess between them." : "They get one last guess."} If they can
            name the word, they win. Hear the guess before you show it.
          </p>
          <button type="button" className="im-main" onClick={() => move({ type: "next" })}>
            Show the word
          </button>
        </>
      );
    case "judge":
      return (
        <>
          <h1>Did they get it?</h1>
          <div className="im-card">
            <strong>{round.prompt.text}</strong>
          </div>
          <div className="im-pair">
            <button type="button" onClick={() => move({ type: "judge", guessed: true })}>
              They got it
            </button>
            <button type="button" onClick={() => move({ type: "judge", guessed: false })}>
              They missed
            </button>
          </div>
        </>
      );
    default:
      return null;
  }
}

export default function Play({
  save,
  round,
  move,
  again,
  menu,
}: Step & { save: Save; again: () => void; menu: () => void }) {
  const over = round.phase === "result";
  const table = save.players.filter((p) => p.playing).length;
  return (
    // The site header steps aside until the result, so a stray tap can't leave the table.
    <main className="im-page im-round" data-live-round={over ? undefined : ""}>
      <Fresh key={`${round.id}-${round.phase}-${round.seat}`}>
        {over ? (
          <Result save={save} round={round}>
            <button type="button" className="im-main" onClick={again}>
              Play again{table !== round.players.length && ` with ${table}`}
            </button>
            <button type="button" className="im-quiet" onClick={menu}>
              Change players or rules
            </button>
          </Result>
        ) : (
          <Screen round={round} move={move} />
        )}
      </Fresh>
      {!over && (
        <button type="button" className="im-quiet im-leave" onClick={menu}>
          Pause and go to the menu
        </button>
      )}
    </main>
  );
}
