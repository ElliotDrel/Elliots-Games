"use client";

import { storageKey } from "@/lib/hub/scope";
import { type CSSProperties, type FormEvent, type PointerEvent, useRef, useState } from "react";
import { newGame, thiefCount } from "./engine";
import type { Group, PageProps } from "./types";
import "./groups.css";

export const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Guests are tonight only: listed until removed, never added to the roster.
type Draft = { table: string[]; guests: string[]; instructions: boolean | null };
const has = (names: string[], name: string) => names.some((n) => sameName(n, name));

// The unstarted table survives detours and, mirrored to this tab's session, a reload.
const DRAFTS = storageKey("night-shift-draft:");
const drafts = new Map<string, Draft>();

const isNames = (names: unknown) =>
	Array.isArray(names) &&
	names.every((n) => typeof n === "string" && n !== "" && n.length <= 20 && n === n.trim()) &&
	new Set(names.map((n) => n.toLowerCase())).size === names.length;

function readDraft(id: string) {
	const cached = drafts.get(id);
	if (cached) return cached;
	try {
		const draft = JSON.parse(sessionStorage.getItem(DRAFTS + id) ?? "null");
		const valid =
			isNames(draft?.table) &&
			draft.table.length <= 10 &&
			isNames(draft.guests) &&
			[true, false, null].includes(draft.instructions);
		return valid ? (draft as Draft) : undefined;
	} catch {
		return undefined;
	}
}

function writeDraft(id: string, draft: Draft) {
	drafts.set(id, draft);
	try {
		sessionStorage.setItem(DRAFTS + id, JSON.stringify(draft));
	} catch {
		// Storage blocked: the draft still lasts until reload.
	}
}

export function clearDrafts() {
	drafts.clear();
	try {
		for (const key of Object.keys(sessionStorage)) if (key.startsWith(DRAFTS)) sessionStorage.removeItem(key);
	} catch {
		// Storage blocked: nothing was saved there.
	}
}

/** Follows a regular's rename, or unseats them when `to` is omitted. */
export function editDraft(id: string, from: string, to?: string) {
	const draft = readDraft(id);
	if (!draft) return;
	const apply = (names: string[]) => names.flatMap((n) => (!sameName(n, from) ? [n] : to ? [to] : []));
	writeDraft(id, { ...draft, table: apply(draft.table), guests: apply(draft.guests) });
}

export const isTonightsGuest = (group: Group, name: string) => has(restore(group).guests, name);

// Anyone seated who is not a regular is a guest.
const withGuests = (draft: Draft, roster: string[]): Draft => ({
	...draft,
	guests: [...draft.guests, ...draft.table.filter((n) => !has(draft.guests, n))].filter((n) => !has(roster, n)),
});

export function seedTable(group: Group, names: string[]) {
	if (!names.length || !isNames(names)) return;
	const draft = readDraft(group.id);
	if (draft?.table.length) return;
	writeDraft(
		group.id,
		withGuests({ table: names.slice(0, 10), guests: names, instructions: draft?.instructions ?? null }, group.players),
	);
}

function restore(group: Group): Draft {
	return withGuests(readDraft(group.id) ?? { table: [], guests: [], instructions: null }, group.players);
}

export default function Setup({ save, update, go }: PageProps) {
	const group = save.groups.find((g) => g.id === save.current) ?? save.groups[0];
	const [{ table, guests, instructions }, setDraft] = useState(() => restore(group));
	const [picked, setPicked] = useState<number | null>(null);
	const [name, setName] = useState("");
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const input = useRef<HTMLInputElement>(null);

	const count = table.length;
	const full = count >= 10;
	const ready = count >= 5 && count <= 10;
	const guided = instructions ?? group.games.length === 0;
	const everyone = [...group.players, ...guests];
	const seatOf = (player: string) => table.findIndex((n) => sameName(n, player));

	function change(next: Partial<Draft>, roster = group.players) {
		const draft = withGuests({ table, guests, instructions, ...next }, roster);
		writeDraft(group.id, draft);
		setDraft(draft);
		setNotice("");
	}

	const setTable = (next: string[]) => change({ table: next });

	function toggle(player: string) {
		const seat = seatOf(player);
		setPicked(null);
		if (seat >= 0) setTable(table.filter((_, i) => i !== seat));
		else if (!full) setTable([...table, player]);
	}

	function add(permanent: boolean) {
		const player = name.trim();
		if (!player) return setError("Type a name first.");
		if (everyone.some((n) => sameName(n, player)))
			return setError(`${player} is already listed. Tap the name to seat them.`);
		const next = full ? table : [...table, player];
		if (permanent) {
			const players = [...group.players, player];
			update({ groups: save.groups.map((g) => (g.id === group.id ? { ...g, players } : g)) });
			change({ table: next }, players);
		} else change({ table: next, guests: [...guests, player] });
		if (permanent && full) setNotice(`${player} is saved to the group but not seated. The table is full.`);
		setName("");
		setError("");
		// Keep the keyboard up for the next person clockwise.
		input.current?.focus();
	}

	function submit(event: FormEvent) {
		event.preventDefault();
		add(true);
	}

	function start() {
		writeDraft(group.id, { table, guests, instructions: null });
		update({
			groups: save.groups.map((g) => (g.id === group.id ? { ...g, seats: table } : g)),
			game: newGame(table, guided, save.settings.history),
		});
		go("play");
	}

	return (
		<div className="stack ns-crew">
			<h1>Who’s on tonight?</h1>

			<div className="ns-inline">
				<select
					aria-label="Group"
					value={group.id}
					onChange={(e) => {
						const next = save.groups.find((g) => g.id === e.target.value);
						if (!next) return;
						update({ current: next.id });
						setDraft(restore(next));
						setPicked(null);
						setError("");
						setNotice("");
					}}
				>
					{save.groups.map((g) => (
						<option key={g.id} value={g.id}>
							{g.name}
						</option>
					))}
				</select>
				<button type="button" className="quiet" onClick={() => go("groups")}>
					Manage group
				</button>
			</div>

			{group.seats.length >= 5 && group.seats.join("\n") !== table.join("\n") && (
				<button
					type="button"
					className="secondary ns-replay"
					onClick={() => {
						setTable(group.seats);
						setPicked(null);
					}}
				>
					Seat the same table as last time
					<small>{group.seats.join(", ")}</small>
				</button>
			)}

			<p>
				{everyone.length ? "Tap" : "Add"} names <strong>clockwise around the table</strong>. Start with anyone, then the
				person on their left.
			</p>

			{everyone.length > 0 && (
				<div className="ns-names">
					{everyone.map((player) => {
						const seat = seatOf(player);
						const guest = guests.includes(player);
						const chip = (
							<button
								type="button"
								key={player}
								aria-pressed={seat >= 0}
								disabled={seat < 0 && full}
								onClick={() => toggle(player)}
							>
								<span className="ns-num">{seat >= 0 ? seat + 1 : "+"}</span>
								<span>{player}</span>
								{guest && <small>guest</small>}
							</button>
						);
						if (!guest) return chip;
						return (
							<span key={player} className="ns-guest">
								{chip}
								<button
									type="button"
									className="quiet"
									aria-label={`Remove guest ${player}`}
									onClick={() => {
										setPicked(null);
										change({
											table: table.filter((n) => n !== player),
											guests: guests.filter((n) => n !== player),
										});
									}}
								>
									✕
								</button>
							</span>
						);
					})}
				</div>
			)}

			<form className="ns-add" onSubmit={submit}>
				<input
					ref={input}
					aria-label="New player’s name"
					placeholder={full ? "New player’s name" : `Name for seat ${count + 1}`}
					maxLength={20}
					autoComplete="off"
					autoCapitalize="words"
					enterKeyHint="done"
					value={name}
					onChange={(e) => {
						setName(e.target.value);
						setError("");
					}}
				/>
				<button type="submit" className="secondary">
					Add to group
				</button>
				<button type="button" className="quiet" disabled={full} onClick={() => add(false)}>
					Add as guest
				</button>
			</form>
			{notice && <p role="status">{notice}</p>}
			{error && (
				<p role="alert" className="ns-error">
					{error}
				</p>
			)}

			{count > 0 && (
				<SeatRing
					table={table}
					picked={picked}
					onPick={setPicked}
					onMove={(from, to) => {
						const next = [...table];
						next.splice(to, 0, ...next.splice(from, 1));
						setTable(next);
						setPicked(null);
					}}
				/>
			)}

			{picked !== null && table[picked] ? (
				<div className="panel stack" aria-live="polite">
					<p>
						<strong>{table[picked]}</strong> is in seat {picked + 1}.
					</p>
					<div className="ns-inline">
						{[-1, 1].map((step) => (
							<button
								type="button"
								className="secondary"
								key={step}
								onClick={() => {
									const to = (picked + step + count) % count;
									const next = [...table];
									[next[picked], next[to]] = [next[to], next[picked]];
									setTable(next);
									setPicked(to);
								}}
							>
								{step < 0 ? "Move counterclockwise" : "Move clockwise"}
							</button>
						))}
					</div>
					<div className="ns-inline">
						<button type="button" className="quiet" onClick={() => toggle(table[picked])}>
							Remove from table
						</button>
						<button type="button" className="quiet" onClick={() => setPicked(null)}>
							Done
						</button>
					</div>
				</div>
			) : (
				count > 1 && <p className="muted">Wrong seat? Drag a plaque, or tap it to move it.</p>
			)}

			<label className="ns-switch">
				<span>Show instructions</span>
				<input
					type="checkbox"
					// biome-ignore lint/a11y/useAriaPropsForRole: A native checkbox already exposes its checked state to role="switch"; aria-checked would only duplicate it.
					role="switch"
					checked={guided}
					onChange={(e) => change({ instructions: e.target.checked })}
				/>
			</label>

			<button type="button" className="primary" disabled={!ready} onClick={start}>
				{ready ? `Start the night with ${count}` : count < 5 ? `Seat ${5 - count} more to start` : "10 players maximum"}
			</button>
		</div>
	);
}

function SeatRing(props: {
	table: string[];
	picked: number | null;
	onPick: (seat: number | null) => void;
	onMove: (from: number, to: number) => void;
}) {
	const { table, picked, onPick, onMove } = props;
	const drag = useRef<{ from: number; x: number; y: number; moved: boolean } | null>(null);
	const slots = Math.max(5, table.length);

	function release(element: HTMLElement) {
		element.style.translate = "";
		delete element.dataset.dragging;
	}

	function move(e: PointerEvent<HTMLButtonElement>) {
		const d = drag.current;
		if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
		const x = e.clientX - d.x;
		const y = e.clientY - d.y;
		if (!d.moved && Math.hypot(x, y) < 8) return;
		d.moved = true;
		e.currentTarget.dataset.dragging = "true";
		e.currentTarget.style.translate = `${x}px ${y}px`;
	}

	function drop(e: PointerEvent<HTMLButtonElement>) {
		const d = drag.current;
		release(e.currentTarget);
		if (!d?.moved) return;
		for (const element of document.elementsFromPoint(e.clientX, e.clientY)) {
			const seat = element.closest<HTMLElement>("[data-seat]")?.dataset.seat;
			if (seat !== undefined && Number(seat) !== d.from) return onMove(d.from, Number(seat));
		}
	}

	return (
		// biome-ignore lint/a11y/useSemanticElements: A <fieldset> is unreliable as the containing block for this absolutely positioned, aspect-ratio ring across browsers; a labelled role="group" keeps the layout unchanged.
		<div role="group" className="ns-ring" aria-label="Seats, clockwise">
			<div className="ns-rotunda">
				<strong>{table.length}</strong>
				<span>{table.length >= 5 ? `${thiefCount(table.length)} will be thieves` : "at the table"}</span>
				<span aria-hidden="true">↻ clockwise</span>
			</div>
			{Array.from({ length: slots }, (_, i) => {
				const angle = (i / slots) * 2 * Math.PI - Math.PI / 2;
				const place = {
					left: `${50 + 40 * Math.cos(angle)}%`,
					top: `${50 + 41 * Math.sin(angle)}%`,
				} as CSSProperties;
				const player = table[i];
				if (!player)
					return <span key={`empty-${angle}`} className="ns-seat ns-empty" style={place} aria-hidden="true" />;
				return (
					<button
						type="button"
						key={player}
						className="ns-seat"
						style={place}
						data-seat={i}
						aria-pressed={picked === i}
						aria-label={`Seat ${i + 1}, ${player}`}
						onPointerDown={(e) => {
							drag.current = { from: i, x: e.clientX, y: e.clientY, moved: false };
							e.currentTarget.setPointerCapture(e.pointerId);
						}}
						onPointerMove={move}
						onPointerUp={drop}
						onPointerCancel={(e) => release(e.currentTarget)}
						onClick={(e) => {
							// detail is 0 for keyboard and screen reader activation.
							if (e.detail && drag.current?.moved) return;
							onPick(picked === i ? null : i);
						}}
					>
						<b>{i + 1}</b>
						<span>{player}</span>
					</button>
				);
			})}
		</div>
	);
}
