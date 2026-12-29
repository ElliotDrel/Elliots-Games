"use client";

import { type FormEvent, type MouseEvent, useEffect, useRef, useState } from "react";
import { gamePrompt } from "@/lib/game-prompt";
import { blank, type Draft, type Idea, lastStep, readDraft, repo, suggestion } from "./idea";
import styles from "./create.module.css";

const storageKey = "create-game-draft";
const apps = [
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Claude", url: "https://claude.ai/new" },
  { name: "Gemini", url: "https://gemini.google.com/app" },
];
type App = (typeof apps)[number];

const titles = [
  "What’s the game?",
  "Who’s playing?",
  "How should it feel?",
  "Your prompt is ready",
];
const devices = [
  ["", "Not sure yet"],
  ["One phone in the middle of the table", "One phone in the middle"],
  ["One phone that players pass around", "One phone, passed around"],
  ["Everyone uses their own phone", "Everyone’s own phone"],
];

function Suggestions({ values, pick }: { values: string[]; pick: (value: string) => void }) {
  return (
    <div className={styles.suggestions}>
      {values.map((value) => (
        <button key={value} type="button" onClick={() => pick(value)}>
          {value}
        </button>
      ))}
    </div>
  );
}

export default function Wizard() {
  const [{ idea, step }, setDraft] = useState<Draft>({ idea: blank, step: 0 });
  const [loaded, setLoaded] = useState(false);
  const [missing, setMissing] = useState(false);
  const [cleared, setCleared] = useState<Idea | null>(null);
  const [handoff, setHandoff] = useState<{ copied: boolean; app?: App } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const rules = useRef<HTMLTextAreaElement>(null);
  const output = useRef<HTMLTextAreaElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    try {
      setDraft(readDraft(localStorage.getItem(storageKey)));
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ idea, step }));
    } catch {} // Private browsing can block storage. The wizard still works without a saved draft.
  }, [loaded, idea, step]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: focus follows the step
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [step]);

  const set = (key: keyof Idea) => (value: string) => {
    setDraft((draft) => ({ ...draft, idea: { ...draft.idea, [key]: value } }));
    setCleared(null);
    if (key === "rules") setMissing(false);
  };

  function go(next: number) {
    moved.current = next !== step;
    setHandoff(null);
    setDraft((draft) => ({ ...draft, step: next }));
  }

  function advance(next: number) {
    if (idea.rules.trim()) return go(next);
    setMissing(true);
    rules.current?.focus();
  }

  function startOver() {
    go(0);
    setCleared(idea);
    setDraft({ idea: blank, step: 0 });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      return true;
    } catch {
      // Leaves the prompt selected, so it can still be copied by hand if this fails too.
      output.current?.focus();
      output.current?.setSelectionRange(0, prompt.length);
      try {
        return document.execCommand("copy");
      } catch {
        return false;
      }
    }
  }

  // Reserve a tab during the tap, before the clipboard permission prompt can
  // consume the browser's user activation. Only navigate after copying succeeds.
  async function open(event: MouseEvent, app: App) {
    event.preventDefault();
    const copying = copy();
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    const copied = await copying;
    if (tab && !tab.closed) {
      if (copied) tab.location.replace(app.url);
      else tab.close();
    }
    setHandoff({ copied, app });
  }

  const prompt = step === lastStep ? gamePrompt(idea) : "";
  const suggest = suggestion(idea);

  return (
    <>
      {step === 0 && (
        <p>
          Tell me how it plays and you’ll get a prompt that gets an AI app started on it. You don’t
          need to know how to code to start.
        </p>
      )}

      <div className={styles.shelf} aria-hidden="true">
        <div className={styles.spine}>
          <b>{idea.name.trim() || "Your game"}</b>
          <small>{idea.players.trim()}</small>
        </div>
      </div>

      <section className={`hub-panel ${styles.wizard}`} aria-labelledby="create-step">
        <div className={styles.head}>
          {step < lastStep && (
            <p>
              Step {step + 1} of {lastStep}
            </p>
          )}
          <h2 id="create-step" ref={heading} tabIndex={-1}>
            {titles[step]}
          </h2>
        </div>

        {step < lastStep ? (
          <form
            noValidate
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              advance(step + 1);
            }}
          >
            {step === 0 && (
              <>
                <label>
                  How do you play?
                  <span id="rules-hint" className={styles.hint}>
                    Type it or paste what you have: rough notes, full rules, a group chat. Messy is
                    fine.
                  </span>
                  <textarea
                    ref={rules}
                    rows={7}
                    required
                    value={idea.rules}
                    placeholder="Everyone gets the same secret word except one person…"
                    aria-invalid={missing}
                    aria-describedby={missing ? "rules-hint rules-error" : "rules-hint"}
                    onChange={(event) => set("rules")(event.target.value)}
                  />
                </label>
                {missing && (
                  <p id="rules-error" className="hub-error" role="alert">
                    Add a sentence or two about how it plays to continue.
                  </p>
                )}
                <label>
                  <span>
                    Name <span className={styles.hint}>(optional)</span>
                  </span>
                  <input
                    value={idea.name}
                    autoComplete="off"
                    enterKeyHint="next"
                    onChange={(event) => set("name")(event.target.value)}
                  />
                </label>
              </>
            )}

            {step === 1 && (
              <>
                <div className={styles.field}>
                  <label>
                    How many players?
                    <input
                      value={idea.players}
                      autoComplete="off"
                      enterKeyHint="next"
                      onChange={(event) => set("players")(event.target.value)}
                    />
                  </label>
                  <Suggestions
                    values={["2 players", "3 to 6 players", "4 to 10 players"]}
                    pick={set("players")}
                  />
                </div>
                <fieldset className={styles.devices}>
                  <legend>What do they play on?</legend>
                  {devices.map(([value, label]) => (
                    <label key={value} className={styles.choice}>
                      <input
                        type="radio"
                        name="devices"
                        value={value}
                        checked={idea.devices === value}
                        onChange={() => set("devices")(value)}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
              </>
            )}

            {step === 2 && (
              <>
                <div className={styles.field}>
                  <label>
                    How does someone win?
                    <input
                      value={idea.win}
                      autoComplete="off"
                      enterKeyHint="next"
                      onChange={(event) => set("win")(event.target.value)}
                    />
                  </label>
                  <Suggestions
                    values={["Most points wins", "Last one standing", "The group wins together"]}
                    pick={set("win")}
                  />
                </div>
                <div className={styles.field}>
                  <label>
                    What’s the vibe?
                    <input
                      value={idea.vibe}
                      autoComplete="off"
                      enterKeyHint="done"
                      onChange={(event) => set("vibe")(event.target.value)}
                    />
                  </label>
                  <Suggestions
                    values={["Loud and silly", "Sneaky and tense", "Calm and clever"]}
                    pick={set("vibe")}
                  />
                </div>
              </>
            )}

            <div className={styles.actions}>
              <button type="submit" className="hub-btn">
                {step === lastStep - 1 ? "Make my prompt" : "Next"}
              </button>
              {step > 0 && (
                <button type="button" className="hub-btn" data-quiet onClick={() => go(step - 1)}>
                  Back
                </button>
              )}
            </div>
            {step < lastStep - 1 && (
              <button type="button" className={styles.text} onClick={() => advance(lastStep)}>
                Skip to my prompt
              </button>
            )}
            <p role="status">
              {cleared && (
                <>
                  Your answers were cleared.{" "}
                  <button
                    type="button"
                    className={styles.text}
                    onClick={() => {
                      setDraft({ idea: cleared, step: 0 });
                      setCleared(null);
                    }}
                  >
                    Undo
                  </button>
                </>
              )}
            </p>
          </form>
        ) : (
          <>
            <label>
              Read it over before you send it
              <textarea ref={output} className={styles.output} readOnly rows={11} value={prompt} />
            </label>
            <button
              type="button"
              className="hub-btn"
              onClick={async () => setHandoff({ copied: await copy() })}
            >
              {handoff?.copied ? "Prompt copied" : "Copy prompt"}
            </button>
            <div className={styles.field}>
              <p>
                <strong>Or copy it and open an AI app.</strong> You’ll paste it into a new chat
                there.
              </p>
              <div className={styles.apps}>
                {apps.map((app) => (
                  <a
                    key={app.name}
                    className="hub-btn"
                    data-quiet
                    href={app.url}
                    target="_blank"
                    rel="noopener"
                    onClick={(event) => open(event, app)}
                  >
                    {app.name}
                  </a>
                ))}
              </div>
            </div>
            <p role="status">
              {handoff &&
                (handoff.copied
                  ? "Prompt copied. "
                  : "Your browser blocked copying. The prompt is selected above, so copy it from there. ")}
              {handoff?.app && (
                <>
                  {handoff.copied
                    ? `Paste it into ${handoff.app.name}. If it didn’t open, `
                    : "Then "}
                  <a href={handoff.app.url} target="_blank" rel="noopener">
                    open {handoff.app.name}
                  </a>
                  .
                </>
              )}
            </p>
            <div className={styles.actions}>
              <button type="button" className="hub-btn" data-quiet onClick={() => go(0)}>
                Change answers
              </button>
              <button type="button" className={styles.text} onClick={startOver}>
                Start over
              </button>
            </div>
          </>
        )}
      </section>

      {step === lastStep && (
        <section className="hub-panel" aria-labelledby="create-next">
          <h2 id="create-next">Get it on this site</h2>
          <p>
            A regular chat may give you polished rules and notes for a coding tool instead of a
            finished game. Once you have a game that runs, you can offer it to this site with a free
            GitHub account.
          </p>
          <ol className={styles.steps}>
            <li>
              <strong>Review what it made.</strong> Ask how to run it, then play a full round on a
              phone. AI apps make mistakes, so check the rules against yours and ask for fixes.
            </li>
            <li>
              <strong>Fork the code.</strong>{" "}
              <a href={`${repo}/fork`} target="_blank" rel="noopener">
                Make a fork on GitHub
              </a>
              . That’s your own copy, so you can’t break this site.
            </li>
            <li>
              <strong>Add your game.</strong> Ask the AI app which files go where, then add them to
              your fork.
            </li>
            <li>
              <strong>Open a pull request.</strong> In your fork, choose Contribute, then Open pull
              request. Say how to play and what you tried on a phone. I review it before anything
              goes live.
            </li>
          </ol>
        </section>
      )}

      <section className={styles.suggest} aria-labelledby="create-suggest">
        <h2 id="create-suggest">Rather not build it?</h2>
        <p>
          <a href={suggest.url} target="_blank" rel="noopener">
            Suggest your idea on GitHub
          </a>
          .{" "}
          {suggest.fits
            ? "Anything you’ve written here comes with you."
            : "Your idea is too long to bring along, so copy it and paste it there."}{" "}
          It’s public once you submit it, and you need a free account.
        </p>
        <p>
          <small>
            Your answers are saved in this browser. This site doesn’t send them anywhere.
          </small>
        </p>
      </section>
    </>
  );
}
