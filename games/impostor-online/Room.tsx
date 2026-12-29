"use client";

import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { useGameBar } from "@/components/hub/useGameBar";
import { useConceal, useWakeLock } from "@/games/impostor/device";
import { ANSWER_MAX, impostorCount, MAX, MIN, maxImpostors } from "@/games/impostor/engine";
import { Face } from "@/games/impostor/Face";
import { Fresh, HoldToSee } from "@/games/impostor/Private";
import { keepGroup } from "@/lib/hub/scope";
import styles from "./room.module.css";
import type { Action, Settings, View } from "./types";
import { useRoom } from "./useRoom";

type Send = (action: Action) => Promise<boolean>;
type Props = { view: View; send: Send; busy: boolean };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const listed = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
// A player can leave after a round, so its own list comes first.
const nameOf = (view: View, id: string | null) =>
  [...view.players, ...view.seats].find((p) => p.id === id)?.name ?? "Someone";
const isLive = (view: View | null) => !!view && view.phase !== "lobby" && view.phase !== "results";
const long = (text: string) => (text.length > 24 ? "im-long" : undefined);

/* ---------- joining ---------- */

function Home({
  invite,
  busy,
  enter,
}: {
  invite: string;
  busy: boolean;
  enter: (name: string, code?: string) => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState(invite);
  const [joining, setJoining] = useState(!!invite);
  return (
    <>
      <header className="im-title">
        <div className="im-lineup">
          <Face />
          <Face />
          <Face impostor />
          <Face />
        </div>
        <h1>Impostor</h1>
        <p>
          A phone each, for {MIN} to {MAX} players.
        </p>
      </header>
      <form
        className="im-panel im-stack"
        onSubmit={(event) => {
          event.preventDefault();
          enter(name, joining ? code : undefined);
        }}
      >
        <label>
          Your name
          <input
            required
            maxLength={16}
            autoComplete="nickname"
            autoCapitalize="words"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        {joining && (
          <label>
            Room code
            <input
              className={styles.codeInput}
              required
              maxLength={5}
              pattern="[A-Za-z2-9]{5}"
              title="Five letters and numbers"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </label>
        )}
        <button type="submit" className="im-main" disabled={busy}>
          {joining ? "Join room" : "Start a room"}
        </button>
        <button type="button" className="im-quiet" onClick={() => setJoining(!joining)}>
          {joining ? "Start a new room instead" : "Join with a code"}
        </button>
      </form>
      <a className="im-link" href={keepGroup("/impostor")}>
        Play on one phone
      </a>
    </>
  );
}

function Rules() {
  return (
    <div className="im-rules">
      <h2>How to play</h2>
      <p>
        One of you is an impostor, and everyone else has to work out who. Start a room, then let
        everyone scan the code. Impostor takes {MIN} to {MAX} players.
      </p>
      <h3>Secret word</h3>
      <p>
        Your phone shows the same word as everyone else’s, unless you’re the impostor. Take turns
        saying a one-word clue. Prove you know the word, but don’t make it easy to guess.
      </p>
      <h3>Secret question</h3>
      <p>
        Everyone types an answer at the same time. The impostor answered a different question, or
        didn’t get one at all. The answers appear together, and everyone explains theirs.
      </p>
      <h3>Vote and score</h3>
      <p>
        Vote on your own phone. Everyone sees who was accused, never who voted for them. Catch every
        impostor and each crew member gets a point. Miss one and each impostor gets two. In Secret
        word, impostors who are all caught get one guess at the word. If they’re right, they win
        anyway.
      </p>
      <h3>If something interrupts you</h3>
      <p>
        Lock your phone or close the page whenever you need to. Open the same link in the same
        browser and you’re back in your seat. Rooms need an internet connection.
      </p>
    </div>
  );
}

/* ---------- lobby ---------- */

function Invite({ code }: { code: string }) {
  const [note, setNote] = useState("");
  const url = `${location.origin}/impostor/room?room=${code}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNote("Link copied");
    } catch {
      setNote(`Couldn’t copy. Tell them the code ${code}.`);
    }
  }
  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "Join my Impostor game", url });
    } catch (error) {
      if ((error as Error).name !== "AbortError") await copy();
    }
  }
  return (
    <section className={`im-panel ${styles.invite}`} aria-label="Invite players">
      <QRCode
        className={styles.qr}
        value={url}
        bgColor="#ffffff"
        fgColor="#1b2350"
        role="img"
        aria-label={`QR code to join room ${code}`}
      />
      <div className={styles.join}>
        <p>Scan to join, or enter</p>
        <p className={styles.code}>{code}</p>
        <button type="button" onClick={share}>
          Share link
        </button>
        <p role="status">{note}</p>
      </div>
    </section>
  );
}

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: [value: T, label: string, note: string][];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="im-choice">
      <legend>{legend}</legend>
      {options.map(([option, label, note]) => (
        <label key={option}>
          <input
            type="radio"
            name={name}
            checked={value === option}
            onChange={() => onChange(option)}
          />
          <span>
            <b>{label}</b>
            <small>{note}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function Options({ view, send }: Props) {
  const { settings, seats } = view;
  const table = Math.max(MIN, seats.length);
  const most = maxImpostors(table);
  const set = (patch: Partial<Settings>) =>
    void send({ type: "settings", settings: { ...settings, ...patch } });
  return (
    <div className="im-stack" id="impostor-options">
      <Choice
        legend="Pick a game"
        value={settings.mode}
        onChange={(mode) => set({ mode })}
        options={[
          ["word", "Secret word", "Say one-word clues. The impostor has to fake it."],
          ["question", "Secret question", "Type an answer. One of them won’t fit."],
        ]}
      />
      {settings.mode === "question" && (
        <Choice
          legend="The impostor gets"
          value={settings.blind}
          onChange={(blind) => set({ blind })}
          options={[
            ["different", "A different question", "They won’t know they’re the impostor."],
            ["none", "No question", "They know, and have to bluff an answer."],
          ]}
        />
      )}
      <label>
        Impostors
        <select
          value={settings.impostors === null ? "" : Math.min(settings.impostors, most)}
          onChange={(e) => set({ impostors: e.target.value ? Number(e.target.value) : null })}
        >
          <option value="">Automatic ({impostorCount(table, null)})</option>
          {Array.from({ length: most }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function Lobby(props: Props) {
  const { view, send, busy } = props;
  const { seats, settings } = view;
  const host = view.me === view.host;
  const missing = MIN - seats.length;
  const need = `${missing} more ${missing === 1 ? "player" : "players"}`;
  return (
    <>
      <h1>{seats.length === 1 ? "Get everyone in" : `${seats.length} in the room`}</h1>
      <Invite code={view.code} />
      <section className="im-panel">
        <h2>Players</h2>
        <ul>
          {seats.map(({ id, name, score }) => (
            <li key={id} className={styles.person}>
              <Face />
              <b>{name}</b>
              {(id === view.host || id === view.me) && (
                <span>{id === view.host ? "Host" : "You"}</span>
              )}
              {score > 0 && <span>{plural(score, "point")}</span>}
              {host && id !== view.me && (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Remove ${name}`}
                  onClick={() => void send({ type: "remove", id })}
                >
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
      {host ? (
        <>
          <button
            type="button"
            className="im-main"
            disabled={busy || missing > 0}
            onClick={() => void send({ type: "start" })}
          >
            {missing > 0 ? `Waiting for ${need}` : `Play with ${seats.length}`}
          </button>
          <Options {...props} />
        </>
      ) : (
        <p className={styles.note} role="status">
          {missing > 0
            ? `Waiting for ${need}. `
            : `${nameOf(view, view.host)} starts when everyone’s in. `}
          You’re playing {settings.mode === "word" ? "Secret word" : "Secret question"} with{" "}
          {plural(view.impostors, "impostor")}.
        </p>
      )}
    </>
  );
}

/* ---------- a live round ---------- */

function Card({ view, onHeld }: { view: View; onHeld?: (held: boolean) => void }) {
  const [held, setHeld] = useState(false);
  const { card, settings, impostors } = view;
  if (!card) return null;
  const word = settings.mode === "word";
  const others = impostors - 1;
  return (
    <div className={`im-stack ${styles.private}`}>
      <HoldToSee
        name={nameOf(view, view.me)}
        held={held}
        onHeld={(next) => {
          setHeld(next);
          onHeld?.(next);
        }}
      >
        <strong className={card.text ? long(card.text) : undefined}>
          {card.impostor ? "You’re the impostor" : card.text}
        </strong>
        {card.hint && <p>{word ? `Category: ${card.hint}` : `Answer with ${card.hint}.`}</p>}
        {card.impostor && (
          <p>
            {word
              ? "Listen to the clues and blend in."
              : "Everyone else got a question. Write something that could pass."}
            {others > 0 && ` There ${others === 1 ? "is 1 other" : `are ${others} others`}.`}
          </p>
        )}
      </HoldToSee>
    </div>
  );
}

function Waiting({ view }: { view: View }) {
  const left = view.players.filter((p) => !view.sent.includes(p.id)).map((p) => p.name);
  return (
    <p className={styles.note} role="status">
      {view.sent.length} of {view.players.length} answered.
      {left.length > 0 && left.length <= 3 && ` Waiting for ${listed(left)}.`}
    </p>
  );
}

function Answer({ view, send, busy }: Props) {
  const [text, setText] = useState(view.answer ?? "");
  const [seen, setSeen] = useState(false);
  const [held, setHeld] = useState(false);
  const [editing, setEditing] = useState(view.answer === null);
  // A half-written answer can give the question away, so it hides with the card.
  useConceal(() => {
    if (editing) setSeen(false);
  });
  const host = view.me === view.host;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await send({ type: "answer", text })) setEditing(false);
  };
  return (
    <>
      <h1>{editing || !view.card ? "Answer in secret" : "Your answer is in"}</h1>
      {view.card &&
        (editing ? (
          <form className="im-stack" onSubmit={submit}>
            <Card
              view={view}
              onHeld={(next) => {
                setHeld(next);
                // Release makes a blank field available. A draft stays covered
                // until its author deliberately resumes typing.
                if (next || text) setSeen(next);
              }}
            />
            {!seen && text && (
              <button type="button" onClick={() => setSeen(true)}>
                Continue my answer
              </button>
            )}
            {seen && !held && (
              <label>
                Your answer
                <input
                  required
                  value={text}
                  maxLength={ANSWER_MAX}
                  autoComplete="off"
                  enterKeyHint="send"
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
            )}
            <button
              type="submit"
              className="im-main"
              disabled={busy || held || !seen || !text.trim()}
            >
              Lock in my answer
            </button>
          </form>
        ) : (
          <>
            <p>They all appear together, once everyone has answered.</p>
            <button
              type="button"
              onClick={() => {
                setSeen(true);
                setEditing(true);
              }}
            >
              Change my answer
            </button>
          </>
        ))}
      <Waiting view={view} />
      {host && view.sent.length > 0 && (
        <button type="button" disabled={busy} onClick={() => void send({ type: "advance" })}>
          Show answers without the rest
        </button>
      )}
    </>
  );
}

function Answers({ view }: { view: View }) {
  if (!view.answers.length) return null;
  return (
    <ul className="im-answers">
      {view.answers.map(({ id, text }) => (
        <li key={id}>
          <span>{nameOf(view, id)}</span>
          {text === null ? <span>Didn’t answer</span> : <b>{text}</b>}
        </li>
      ))}
    </ul>
  );
}

function Talk({ view, send, busy }: Props) {
  const { settings, impostors, card } = view;
  const host = view.me === view.host;
  const count = impostors === 1 ? "1 impostor" : `${impostors} impostors`;
  return (
    <>
      {settings.mode === "word" ? (
        <>
          <h1>
            {view.first === view.me ? "You go first" : `${nameOf(view, view.first)} goes first`}
          </h1>
          <Card view={view} />
          <p>
            Go around the table. Everyone says one word that hints at the secret without giving it
            away. Then talk it out.
          </p>
          <p>
            <b>
              {impostors === 1 ? "There is" : "There are"} {count}.
              {card?.hint && ` The category is ${card.hint}.`}
            </b>
          </p>
        </>
      ) : (
        <>
          <h1 className="im-question">{view.secret}</h1>
          <p>
            {count}{" "}
            {settings.blind === "none"
              ? "never saw this question."
              : `answered a different question${impostors > 1 ? "" : ", and may only be finding out now"}.`}{" "}
            Ask people to explain themselves.
          </p>
          <Answers view={view} />
          <Card view={view} />
        </>
      )}
      {host ? (
        <button
          type="button"
          className="im-main"
          disabled={busy}
          onClick={() => void send({ type: "advance" })}
        >
          Time to vote
        </button>
      ) : (
        <p className={styles.note}>{nameOf(view, view.host)} opens the vote when you’re done.</p>
      )}
    </>
  );
}

function Vote({ view, send, busy }: Props) {
  const [picked, setPicked] = useState(view.votes);
  const [editing, setEditing] = useState(!view.votes.length);
  const max = view.impostors;
  const host = view.me === view.host;
  const voting = view.card && editing;
  return (
    <>
      <h1>
        {!view.card
          ? "Voting now"
          : !editing
            ? "Your vote is in"
            : max > 1
              ? `Pick ${max} suspects`
              : "Who’s the impostor?"}
      </h1>
      {voting && (
        <>
          <p>The room never shows who picked whom.</p>
          <div className="im-suspects">
            {view.players
              .filter(({ id }) => id !== view.me)
              .map(({ id, name }) => {
                const answer = view.answers.find((a) => a.id === id)?.text;
                const on = picked.includes(id);
                return (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={on}
                    disabled={max > 1 && picked.length >= max && !on}
                    onClick={() => {
                      if (on) setPicked(picked.filter((p) => p !== id));
                      else setPicked(max === 1 ? [id] : [...picked, id]);
                    }}
                  >
                    {name}
                    {answer && <small>{answer}</small>}
                  </button>
                );
              })}
          </div>
          <button
            type="button"
            className="im-main"
            disabled={busy || picked.length !== max}
            onClick={async () => {
              if (await send({ type: "vote", ids: picked })) setEditing(false);
            }}
          >
            Lock in my vote
          </button>
        </>
      )}
      {view.card && !editing && (
        <button type="button" onClick={() => setEditing(true)}>
          Change my vote
        </button>
      )}
      <p className={styles.note} role="status">
        {view.voted} of {view.players.length} voted.
      </p>
      {host && view.canCount && (
        <button type="button" disabled={busy} onClick={() => void send({ type: "advance" })}>
          Count without the rest
        </button>
      )}
    </>
  );
}

function Guess({ view, send, busy }: Props) {
  const caught = view.caught ?? [];
  const mine = caught.includes(view.me);
  const names = listed(caught.map((id) => nameOf(view, id)));
  return (
    <>
      <h1>{mine ? "They caught you" : `You caught ${names}`}</h1>
      <p>
        {mine
          ? `${caught.length > 1 ? `Agree on one guess with the other ${caught.length > 2 ? "impostors" : "impostor"} and say it` : "Say one last guess"} out loud. Name the word and you still win.`
          : `${caught.length > 1 ? "They get one guess between them." : "They get one last guess."} If they can name the word, they win.`}
      </p>
      {view.me === view.host ? (
        <>
          <p>Hear the guess before you show it.</p>
          <button
            type="button"
            className="im-main"
            disabled={busy}
            onClick={() => void send({ type: "advance" })}
          >
            Show everyone the word
          </button>
        </>
      ) : (
        <p className={styles.note}>{nameOf(view, view.host)} shows the word after the guess.</p>
      )}
    </>
  );
}

function Judge({ view, send, busy }: Props) {
  return (
    <>
      <h1>Did they get it?</h1>
      <div className="im-card">
        <strong>{view.secret}</strong>
      </div>
      {view.me === view.host ? (
        <div className="im-pair">
          <button
            type="button"
            disabled={busy}
            onClick={() => void send({ type: "judge", guessed: true })}
          >
            They got it
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void send({ type: "judge", guessed: false })}
          >
            They missed
          </button>
        </div>
      ) : (
        <p className={styles.note}>{nameOf(view, view.host)} enters what the table decides.</p>
      )}
    </>
  );
}

function Results({ view, send, busy }: Props) {
  const { result, players, caught, secret, seats, card } = view;
  if (!result || !caught) return null;
  const host = view.me === view.host;
  const several = caught.length > 1;
  const names = (ids: string[]) => listed(ids.map((id) => nameOf(view, id)));
  const crewWon = result.winner === "Crew";
  const why = crewWon
    ? "The table caught them."
    : result.guessed
      ? "Caught, but they guessed the word."
      : result.accused.length
        ? `The table accused ${names(result.accused)}.`
        : "The vote was split, so nobody was accused.";
  const won = (id: string) =>
    !players.some((p) => p.id === id) || caught.includes(id) === crewWon ? 0 : crewWon ? 1 : 2;
  const missing = MIN - seats.length;
  return (
    <>
      <div className="im-lineup">
        {players.map(({ id }) => (
          <Face key={id} impostor={caught.includes(id)} />
        ))}
      </div>
      <h1>{crewWon ? "The crew wins" : several ? "The impostors win" : "The impostor wins"}</h1>
      <p>
        <b>
          {names(caught)} {several ? "were the impostors" : "was the impostor"}.
        </b>{" "}
        {why}
      </p>
      <div className="im-card">
        <strong className={secret ? long(secret) : undefined}>{secret}</strong>
        {result.decoy && <p>Impostors got: {result.decoy}</p>}
      </div>
      {host ? (
        <>
          <button
            type="button"
            className="im-main"
            disabled={busy || missing > 0}
            onClick={() => void send({ type: "start" })}
          >
            {missing > 0
              ? `Waiting for ${missing} more ${missing === 1 ? "player" : "players"}`
              : "Play again"}
          </button>
          <button type="button" disabled={busy} onClick={() => void send({ type: "lobby" })}>
            Change players or rules
          </button>
        </>
      ) : (
        <p className={styles.note}>{nameOf(view, view.host)} can start the next round.</p>
      )}
      <section className="im-panel">
        <h2>Scores</h2>
        <ol className="im-scores">
          {[...seats]
            .sort((a, b) => b.score - a.score)
            .map(({ id, name, score }) => (
              <li key={id}>
                <span>{name}</span>
                {won(id) > 0 && <small>+{won(id)}</small>}
                <b>{score}</b>
              </li>
            ))}
        </ol>
      </section>
      <Answers view={view} />
      {!card && <p className={styles.note}>You joined after this round started.</p>}
    </>
  );
}

const screens = {
  lobby: Lobby,
  answer: Answer,
  talk: Talk,
  vote: Vote,
  guess: Guess,
  judge: Judge,
  results: Results,
};

function Table(props: Props) {
  const { view, send, busy } = props;
  const [ending, setEnding] = useState(false);
  const Screen = screens[view.phase];
  const live = isLive(view);
  return (
    <>
      {/* Each phase starts from a clean screen, with the card covered and stray taps ignored. */}
      <Fresh key={`${view.round}:${view.phase}`}>
        {live && !view.card && <p>This round started without you. You’re in the next one.</p>}
        <Screen {...props} />
      </Fresh>
      {view.canTakeHost && (
        <section className="im-panel">
          <p>{nameOf(view, view.host)} seems to be gone. Someone else can run the room.</p>
          <button type="button" disabled={busy} onClick={() => void send({ type: "takeHost" })}>
            Become the host
          </button>
        </section>
      )}
      {!live && (
        <button
          type="button"
          className="im-quiet"
          disabled={busy}
          onClick={() => void send({ type: "leave" })}
        >
          Leave room
        </button>
      )}
      {live &&
        view.me === view.host &&
        (ending ? (
          <section className="im-panel">
            <p>End it now for everyone? Nobody scores.</p>
            <div className="im-pair">
              <button type="button" onClick={() => setEnding(false)}>
                Keep playing
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await send({ type: "lobby" })) setEnding(false);
                }}
              >
                End round
              </button>
            </div>
          </section>
        ) : (
          <button type="button" className="im-quiet im-leave" onClick={() => setEnding(true)}>
            End this round
          </button>
        ))}
    </>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p className={`im-notice ${styles.notice}`} role="alert">
      {children}
    </p>
  );
}

export default function Room() {
  const { room, code, loading, waiting, giveUp, busy, connected, error, setError, enter, send } =
    useRoom();
  const help = useRef<HTMLDialogElement>(null);
  const live = isLive(room);
  useWakeLock(live);
  useGameBar({
    help: () => help.current?.showModal(),
    settings:
      room?.phase === "lobby" && room.me === room.host
        ? () => document.getElementById("impostor-options")?.scrollIntoView()
        : undefined,
  });
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 8000);
    return () => clearTimeout(timer);
  }, [error, setError]);
  return (
    <>
      {room && !connected ? (
        <Notice>Reconnecting. Your seat is saved.</Notice>
      ) : (
        error && <Notice>{error}</Notice>
      )}
      <main
        className={`im-page im-stack ${live ? "im-round" : ""}`}
        data-live-round={live || undefined}
      >
        {loading ? (
          <>
            <p role="status">
              {waiting
                ? "Can’t reach your room. Your seat is saved, and this phone will keep trying."
                : "Opening your room…"}
            </p>
            {waiting && (
              <button type="button" onClick={giveUp}>
                Stop waiting
              </button>
            )}
          </>
        ) : room ? (
          <Table view={room} send={send} busy={busy} />
        ) : (
          <Home key={code} invite={code} busy={busy} enter={enter} />
        )}
      </main>
      {!loading && !room && <Rules />}
      <dialog ref={help} className="im-dialog" aria-label="How to play">
        <Rules />
        <form method="dialog">
          <button type="submit" className="im-main">
            Got it
          </button>
        </form>
      </dialog>
    </>
  );
}
