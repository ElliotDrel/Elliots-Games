import { storageKey } from "@/lib/hub/scope";
import { isUuid } from "@/lib/hub/model";
import {
  ANSWER_MAX,
  fresh,
  impostorCount,
  MAX,
  maxImpostors,
  MIN,
  type Prompt,
  PROMPT_MAX,
  type Round,
  type Save,
  tally,
  TIMERS,
} from "./engine";

export const KEY = storageKey("impostor");

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error("Unreadable Impostor save.");
}
const text = (value: unknown, max: number) =>
  typeof value === "string" && value.trim() !== "" && value.length <= max;
const whole = (value: unknown, max: number) =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
const time = (value: unknown) => whole(value, 8.64e15 - 1);
const unique = (items: unknown[]) => new Set(items).size === items.length;
const modes = ["word", "question"];
const blinds = ["different", "none"];
const votes = ["point", "ballot"];

function prompt(p: Prompt) {
  check(text(p?.text, PROMPT_MAX));
  check(p.alt === undefined || text(p.alt, PROMPT_MAX));
  check(p.hint === undefined || text(p.hint, PROMPT_MAX));
}

function round(r: Round) {
  check(isUuid(r.id) && time(r.startedAt));
  check(modes.includes(r.mode) && blinds.includes(r.blind) && votes.includes(r.vote));
  prompt(r.prompt);
  check(r.mode === "word" || r.blind === "none" || r.prompt.alt);
  check(Array.isArray(r.players) && r.players.length >= MIN && r.players.length <= MAX);
  for (const p of r.players)
    check(text(p?.id, 128) && text(p.name, 100) && typeof p.linked === "boolean");
  check(unique(r.players.map((p) => p.id)));
  const n = r.players.length;
  const seats = (list: number[], max: number) =>
    check(
      Array.isArray(list) &&
        list.length <= max &&
        unique(list) &&
        list.every((s) => whole(s, n - 1)),
    );
  seats(r.impostors, maxImpostors(n));
  const k = r.impostors.length;
  check(k > 0);
  seats(r.accused, k);
  check(whole(r.first, n - 1) && whole(r.seat, n - 1));
  check(TIMERS.includes(r.seconds) && whole(r.timer?.left, r.seconds));
  check(r.timer.endsAt === null || (r.seconds > 0 && time(r.timer.endsAt)));

  check(Array.isArray(r.answers) && r.answers.every((a) => text(a, ANSWER_MAX)));
  check(Array.isArray(r.ballots));
  r.ballots.forEach((ballot, voter) => {
    seats(ballot, k);
    check(ballot.length === k && !ballot.includes(voter));
  });
  // The turn has to match what's recorded, or someone could answer or vote twice.
  const answered = r.mode === "word" ? 0 : r.phase === "deal" ? r.seat : n;
  check(r.answers.length === answered);
  const early = ["deal", "ready", "talk", "vote"].includes(r.phase);
  const voted = early || r.vote === "point" ? 0 : r.phase === "ballot" ? r.seat : n;
  check(r.ballots.length === voted);

  const decided = ["guess", "judge", "result"].includes(r.phase);
  check(decided || ["deal", "ready", "talk", "vote", "ballot", "sealed"].includes(r.phase));
  check(decided || !r.accused.length);
  check(r.phase !== "ready" || r.mode === "question");
  check(r.phase !== "vote" || r.vote === "point");
  check(!["ballot", "sealed"].includes(r.phase) || r.vote === "ballot");
  if (decided && r.vote === "ballot") {
    const expected = tally(r.ballots, n, k);
    check(expected.length === r.accused.length && expected.every((s) => r.accused.includes(s)));
  }
  const caught = r.impostors.every((s) => r.accused.includes(s));
  if (r.phase === "guess" || r.phase === "judge") check(r.mode === "word" && caught);
  check(r.phase === "result" ? ["Crew", "Impostors"].includes(r.winner ?? "") : r.winner === null);
  if (r.winner === "Crew") check(caught);
  if (r.mode === "question" && r.phase === "result" && caught) check(r.winner === "Crew");
  check(Array.isArray(r.events) && r.events.length > 0);
  for (const e of r.events)
    check(
      time(e?.at) &&
        e.at >= r.startedAt &&
        typeof e.label === "string" &&
        typeof e.detail === "string",
    );
}

export function parseSave(json: string): Save {
  const save: Save = JSON.parse(json);
  check(save?.version === 1 && Array.isArray(save.players));
  for (const p of save.players) {
    check(text(p?.id, 128) && text(p.name, 100) && whole(p.score, Number.MAX_SAFE_INTEGER));
    check(typeof p.playing === "boolean" && typeof p.linked === "boolean");
  }
  check(unique(save.players.map((p) => p.id)));
  check(unique(save.players.map((p) => p.name.toLowerCase())));
  check(save.players.filter((p) => p.playing).length <= MAX);
  const s = save.settings;
  check(modes.includes(s?.mode) && blinds.includes(s.blind) && votes.includes(s.vote));
  check(TIMERS.includes(s.seconds) && typeof s.onlyCustom === "boolean");
  check(s.impostors === null || (whole(s.impostors, impostorCount(MAX, MAX)) && s.impostors > 0));
  check(Array.isArray(save.custom?.word) && Array.isArray(save.custom.question));
  for (const p of [...save.custom.word, ...save.custom.question]) prompt(p);
  check(Array.isArray(save.used) && save.used.every((k) => typeof k === "string"));
  if (save.round !== null) round(save.round);
  return save;
}

/** Reads the save. A damaged one is copied aside before anything can replace it. */
export function load(): { save: Save; raw: string | null; damaged: boolean } {
  const raw = localStorage.getItem(KEY);
  if (raw === null) return { save: fresh(), raw, damaged: false };
  try {
    return { save: parseSave(raw), raw, damaged: false };
  } catch {
    localStorage.setItem(`${KEY}:damaged`, raw);
    return { save: fresh(), raw, damaged: true };
  }
}
