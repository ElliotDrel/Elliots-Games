"use client";

import { type FormEvent, useId, useState } from "react";
import { keepGroup } from "@/lib/hub/scope";
import {
  addPlayers,
  impostorCount,
  MAX,
  maxImpostors,
  MIN,
  type Prompt,
  PROMPT_MAX,
  type Save,
  type Settings,
  TIMERS,
  usableCustom,
} from "./engine";
import { Face } from "./Face";
import type { Edit } from "./session";

type Props = { save: Save; update: (edit: Edit) => void };

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: [value: T, label: string, note?: string][];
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
            {note && <small>{note}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function Players({ save, update }: Props) {
  const [names, setNames] = useState("");
  const [editing, setEditing] = useState(false);
  const count = save.players.filter((p) => p.playing).length;
  const guests = save.players.some((p) => !p.linked);
  const scored = save.players.some((p) => p.score);
  const add = (event: FormEvent) => {
    event.preventDefault();
    const list = names.split(/[,\n]/).filter((n) => n.trim());
    if (!list.length) return;
    update((s) => addPlayers(s, list));
    setNames("");
  };
  return (
    <section className="im-panel">
      <h2>Who’s playing?</h2>
      {save.players.length > 0 && (
        <>
          <p role="status">
            {count} of up to {MAX}. Tap a name to sit them in or out.
          </p>
          <ul className="im-chips">
            {save.players.map(({ id, name, playing, score, linked }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={playing}
                  disabled={!playing && count >= MAX}
                  onClick={() =>
                    update((s) => ({
                      ...s,
                      players: s.players.map((p) =>
                        p.id === id ? { ...p, playing: !playing } : p,
                      ),
                    }))
                  }
                >
                  {name}
                  {scored && <small>{score}</small>}
                </button>
                {editing && !linked && (
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() =>
                      update((s) => ({ ...s, players: s.players.filter((p) => p.id !== id) }))
                    }
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <form className="im-add" onSubmit={add}>
        <input
          aria-label="Player names"
          placeholder={save.players.length ? "Add someone" : "Alex, Bea, Cal"}
          value={names}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          onChange={(e) => setNames(e.target.value)}
        />
        <button type="submit">Add</button>
      </form>
      {(guests || scored) && (
        <div className="im-pair">
          {guests && (
            <button type="button" className="im-quiet" onClick={() => setEditing(!editing)}>
              {editing ? "Done removing" : "Remove names"}
            </button>
          )}
          {scored && (
            <button
              type="button"
              className="im-quiet"
              onClick={() =>
                update((s) => ({ ...s, players: s.players.map((p) => ({ ...p, score: 0 })) }))
              }
            >
              Reset scores
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Custom({ save, update }: Props) {
  const { mode, blind } = save.settings;
  const [text, setText] = useState("");
  const [alt, setAlt] = useState("");
  const [shown, setShown] = useState(false);
  const list = save.custom[mode];
  const word = mode === "word";
  const set = (edit: (prompts: Prompt[]) => Prompt[]) =>
    update((s) => ({ ...s, custom: { ...s.custom, [mode]: edit(s.custom[mode]) } }));
  const add = (event: FormEvent) => {
    event.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    const prompt: Prompt = alt.trim() && !word ? { text: clean, alt: alt.trim() } : { text: clean };
    set((prompts) => [
      ...prompts.filter((p) => p.text.toLowerCase() !== clean.toLowerCase()),
      prompt,
    ]);
    setText("");
    setAlt("");
  };
  return (
    <section>
      <h3>{word ? "Your own words" : "Your own questions"}</h3>
      <form className="im-stack" onSubmit={add}>
        <label>
          {word ? "Word" : "Question"}
          <input
            value={text}
            maxLength={PROMPT_MAX}
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {!word && (
          <label>
            Impostor’s question
            <input
              value={alt}
              maxLength={PROMPT_MAX}
              autoComplete="off"
              required={blind === "different"}
              onChange={(e) => setAlt(e.target.value)}
            />
          </label>
        )}
        <button type="submit" disabled={!text.trim()}>
          {word ? "Add word" : "Add question"}
        </button>
      </form>
      {list.length > 0 && (
        <>
          <button type="button" className="im-quiet" onClick={() => setShown(!shown)}>
            {shown ? "Hide the list" : `Show the ${list.length} you added`}
          </button>
          {shown && (
            <ul className="im-prompts">
              {list.map((p) => (
                <li key={p.text}>
                  <span>
                    {p.text}
                    {p.alt && <small>Impostors get: {p.alt}</small>}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${p.text}`}
                    onClick={() => set((prompts) => prompts.filter((q) => q.text !== p.text))}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          {usableCustom(save).length > 0 && (
            <label className="im-check">
              <input
                type="checkbox"
                checked={save.settings.onlyCustom}
                onChange={(e) => {
                  const onlyCustom = e.target.checked;
                  update((s) => ({ ...s, settings: { ...s.settings, onlyCustom } }));
                }}
              />
              Only use ours
            </label>
          )}
        </>
      )}
    </section>
  );
}

function Options({
  save,
  update,
  open,
  onOpen,
}: Props & { open: boolean; onOpen: (open: boolean) => void }) {
  const { settings } = save;
  const set = (patch: Partial<Settings>) =>
    update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const count = save.players.filter((p) => p.playing).length;
  const most = maxImpostors(Math.max(MIN, count));
  const chosen = settings.impostors === null ? null : Math.min(settings.impostors, most);
  return (
    <details
      id="impostor-options"
      className="im-panel"
      open={open}
      onToggle={(e) => onOpen(e.currentTarget.open)}
    >
      <summary>Change the rules</summary>
      <div className="im-stack">
        <label>
          Impostors
          <select
            value={chosen ?? ""}
            onChange={(e) => set({ impostors: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">Automatic ({impostorCount(Math.max(MIN, count), null)})</option>
            {Array.from({ length: most }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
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
        <Choice
          legend="Voting"
          value={settings.vote}
          onChange={(vote) => set({ vote })}
          options={[
            ["point", "Point together", "Count to three and tap who got the most."],
            ["ballot", "Secret vote", "Pass the phone around once more."],
          ]}
        />
        <label>
          Discussion timer
          <select
            value={settings.seconds}
            onChange={(e) => set({ seconds: Number(e.target.value) })}
          >
            {TIMERS.map((s) => (
              <option key={s} value={s}>
                {s ? `${s / 60} ${s === 60 ? "minute" : "minutes"}` : "Off"}
              </option>
            ))}
          </select>
        </label>
        <Custom key={settings.mode} save={save} update={update} />
      </div>
    </details>
  );
}

export default function Home({
  save,
  update,
  offline,
  start,
  resume,
  options,
  onOptions,
}: Props & {
  offline: boolean;
  start: () => void;
  resume: () => void;
  options: boolean;
  onOptions: (open: boolean) => void;
}) {
  const [ending, setEnding] = useState(false);
  const live = save.round !== null && save.round.phase !== "result";
  const count = save.players.filter((p) => p.playing).length;
  const missing = MIN - count;
  return (
    <main className="im-page im-stack">
      <header className="im-title">
        <div className="im-lineup">
          <Face />
          <Face />
          <Face impostor />
          <Face />
        </div>
        <h1>Impostor</h1>
        <p>Everyone knows the secret except one of you.</p>
      </header>
      {live ? (
        <section className="im-panel im-stack">
          <h2>You have a round going</h2>
          <p>Everything secret is covered. It picks up on the same turn.</p>
          <button type="button" className="im-main" onClick={resume}>
            Resume round
          </button>
          {ending ? (
            <>
              <p>End it now? Nobody scores.</p>
              <div className="im-pair">
                <button type="button" onClick={() => setEnding(false)}>
                  Keep it
                </button>
                <button type="button" onClick={() => update((s) => ({ ...s, round: null }))}>
                  End round
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="im-quiet" onClick={() => setEnding(true)}>
              End this round
            </button>
          )}
        </section>
      ) : (
        <>
          <Players save={save} update={update} />
          <Choice
            legend="Pick a game"
            value={save.settings.mode}
            onChange={(mode) => update((s) => ({ ...s, settings: { ...s.settings, mode } }))}
            options={[
              ["word", "Secret word", "Give one-word clues. The impostor has to fake it."],
              ["question", "Secret question", "Type an answer. One of them won’t fit."],
            ]}
          />
          <button type="button" className="im-main" disabled={missing > 0} onClick={start}>
            {missing > 0
              ? `Add ${missing} more ${missing === 1 ? "player" : "players"}`
              : `Play with ${count}`}
          </button>
          <Options save={save} update={update} open={options} onOpen={onOptions} />
        </>
      )}
      {/* A new document, because a page's account and group are fixed when it loads. */}
      <a className="im-link" href={keepGroup("/impostor/room")}>
        Play on separate phones
      </a>
      {offline && (
        <p className="im-offline" role="status">
          One-phone play is ready offline
        </p>
      )}
    </main>
  );
}
