"use client";

import { type FormEvent, useEffect, useState } from "react";
import { winner } from "./engine";
import { Timeline } from "./Play";
import { editDraft, isTonightsGuest, sameName } from "./Setup";
import type { Group, PageProps, Result } from "./types";

// One open editor at a time: what is being added, renamed or removed.
type Task =
	| { type: "new-group" | "rename-group" | "delete-group" | "new-player" }
	| { type: "rename-player" | "delete-player"; player: string };

export default function Groups({ save, update, go }: PageProps) {
	const group = save.groups.find((g) => g.id === save.current) ?? save.groups[0];
	const [task, setTask] = useState<Task | null>(null);
	const close = () => setTask(null);
	const patch = (changes: Partial<Group>) =>
		update({ groups: save.groups.map((g) => (g.id === group.id ? { ...g, ...changes } : g)) });

	const groupTaken = (name: string, except?: string) =>
		save.groups.some((g) => g.id !== except && sameName(g.name, name)) ? "Another group already has that name." : "";

	// Past guests count as taken on rename, so two people's records never merge.
	const playerTaken = (name: string, current?: string) => {
		if (current && sameName(name, current)) return "";
		if (current && isTonightsGuest(group, name)) return `${name} is a guest tonight. Remove that guest first.`;
		const known = [...group.players, ...group.seats, ...(current ? group.games.flatMap((r) => r.names) : [])];
		return known.some((n) => sameName(n, name)) ? "Someone in this group already uses that name." : "";
	};

	function renamePlayer(from: string, to: string) {
		editDraft(group.id, from, to);
		const swap = (names: string[]) => names.map((n) => (sameName(n, from) ? to : n));
		patch({
			players: swap(group.players),
			seats: swap(group.seats),
			games: group.games.map((r) => ({ ...r, names: swap(r.names) })),
		});
		close();
	}

	const games = [...group.games].sort((a, b) => b.ended - a.ended);

	return (
		<div className="stack ns-crew">
			<h1>Groups</h1>

			<div className="ns-names">
				{save.groups.map((g) => (
					<button
						type="button"
						key={g.id}
						aria-pressed={g.id === group.id}
						onClick={() => {
							update({ current: g.id });
							close();
						}}
					>
						<span>{g.name}</span>
					</button>
				))}
				<button type="button" className="quiet" onClick={() => setTask({ type: "new-group" })}>
					New group
				</button>
			</div>

			{task?.type === "new-group" && (
				<NameForm
					label="New group name"
					action="Create group"
					max={32}
					check={groupTaken}
					onCancel={close}
					onSave={(name) => {
						const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
						update({
							current: id,
							groups: [...save.groups, { id, name, players: [], seats: [], games: [] }],
						});
						close();
					}}
				/>
			)}

			<h2 className="ns-title">{group.name}</h2>
			<div className="ns-inline">
				<button type="button" className="secondary" onClick={() => go("setup")}>
					Set up a game
				</button>
				<button type="button" className="quiet" onClick={() => setTask({ type: "rename-group" })}>
					Rename
				</button>
				<button type="button" className="quiet" onClick={() => setTask({ type: "delete-group" })}>
					Delete
				</button>
			</div>

			{task?.type === "rename-group" && (
				<NameForm
					key={group.id}
					label="Group name"
					action="Rename group"
					initial={group.name}
					max={32}
					check={(name) => groupTaken(name, group.id)}
					onCancel={close}
					onSave={(name) => {
						patch({ name });
						close();
					}}
				/>
			)}
			{task?.type === "delete-group" &&
				(save.groups.length === 1 ? (
					<Confirm
						question="This is your only group. Create another one before deleting it."
						keep="Keep group"
						onCancel={close}
					/>
				) : (
					<Confirm
						question={`Delete ${group.name}? Its players and ${games.length} recorded ${games.length === 1 ? "game" : "games"} are gone for good.`}
						action="Delete group"
						keep="Keep group"
						onCancel={close}
						onConfirm={() => {
							const groups = save.groups.filter((g) => g.id !== group.id);
							update({ groups, current: groups[0].id });
							close();
						}}
					/>
				))}

			<section className="stack">
				<h3>Players</h3>
				{group.players.length === 0 && <p className="muted">No regulars yet. Add the people who play most.</p>}
				<ul className="ns-list">
					{group.players.map((player) => (
						<li key={player}>
							{task?.type === "rename-player" && task.player === player ? (
								<NameForm
									label={`New name for ${player}`}
									action="Rename player"
									initial={player}
									max={20}
									check={(name) => playerTaken(name, player)}
									onCancel={close}
									onSave={(name) => renamePlayer(player, name)}
								/>
							) : task?.type === "delete-player" && task.player === player ? (
								<Confirm
									question={`Remove ${player} from this group? Past games keep their name.`}
									action="Remove player"
									keep="Keep player"
									onCancel={close}
									onConfirm={() => {
										editDraft(group.id, player);
										patch({
											players: group.players.filter((p) => p !== player),
											seats: group.seats.filter((p) => !sameName(p, player)),
										});
										close();
									}}
								/>
							) : (
								<div className="ns-player">
									<span>{player}</span>
									<button
										type="button"
										className="quiet"
										aria-label={`Rename ${player}`}
										onClick={() => setTask({ type: "rename-player", player })}
									>
										Rename
									</button>
									<button
										type="button"
										className="quiet"
										aria-label={`Remove ${player}`}
										onClick={() => setTask({ type: "delete-player", player })}
									>
										Remove
									</button>
								</div>
							)}
						</li>
					))}
				</ul>
				{task?.type === "new-player" ? (
					<NameForm
						label="Player’s name"
						action="Add player"
						max={20}
						check={(name) =>
							group.players.some((p) => sameName(p, name)) ? "That player is already in this group." : ""
						}
						onCancel={close}
						onSave={(name) => {
							patch({ players: [...group.players, name] });
							close();
						}}
					/>
				) : (
					<button type="button" className="secondary" onClick={() => setTask({ type: "new-player" })}>
						Add player
					</button>
				)}
			</section>

			<Standings games={games} />

			<section className="stack">
				<h3>Past games</h3>
				{games.length === 0 && <p className="muted">Finish a game and it shows up here.</p>}
				{games.map((result) => (
					<PastGame key={`${group.id}-${result.started}-${result.ended}`} result={result} />
				))}
			</section>
		</div>
	);
}

function NameForm(props: {
	label: string;
	action: string;
	initial?: string;
	max: number;
	check: (name: string) => string;
	onSave: (name: string) => void;
	onCancel: () => void;
}) {
	const [value, setValue] = useState(props.initial ?? "");
	const [error, setError] = useState("");

	function submit(event: FormEvent) {
		event.preventDefault();
		const name = value.trim();
		const problem = name ? props.check(name) : "Type a name first.";
		if (problem) setError(problem);
		else props.onSave(name);
	}

	return (
		<form className="panel stack" onSubmit={submit}>
			<label className="stack">
				{props.label}
				<input
					// biome-ignore lint/a11y/noAutofocus: This form only appears after the user chose to add or rename a group; focus (and the phone keyboard) must follow that choice.
					autoFocus
					maxLength={props.max}
					autoComplete="off"
					autoCapitalize="words"
					value={value}
					onChange={(e) => {
						setValue(e.target.value);
						setError("");
					}}
				/>
			</label>
			{error && (
				<p role="alert" className="ns-error">
					{error}
				</p>
			)}
			<div className="ns-inline">
				<button type="submit" className="primary">
					{props.action}
				</button>
				<button type="button" className="quiet" onClick={props.onCancel}>
					Cancel
				</button>
			</div>
		</form>
	);
}

function Confirm(props: {
	question: string;
	action?: string;
	keep: string;
	onConfirm?: () => void;
	onCancel: () => void;
}) {
	const { onCancel } = props;
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => event.key === "Escape" && onCancel();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onCancel]);

	return (
		<div className="panel stack ns-danger" role="alert">
			<p>{props.question}</p>
			<div className="ns-inline">
				{props.action && (
					<button type="button" className="ns-delete" onClick={props.onConfirm}>
						{props.action}
					</button>
				)}
				{/* biome-ignore lint/a11y/noAutofocus: Focus guard for a destructive prompt. The safe "keep" action takes focus so a stray Enter or tap cannot confirm the deletion. */}
				<button type="button" className="secondary" autoFocus onClick={props.onCancel}>
					{props.keep}
				</button>
			</div>
		</div>
	);
}

type Tally = { name: string; guardWins: number; guardGames: number; thiefWins: number; thiefGames: number };

const rate = (wins: number, games: number) => (games ? `${Math.round((wins / games) * 100)}%` : "–");

function Standings({ games }: { games: Result[] }) {
	const tallies = new Map<string, Tally>();
	for (const result of games) {
		const won = winner(result.rounds);
		result.names.forEach((name, seat) => {
			const key = name.toLowerCase();
			const t = tallies.get(key) ?? { name, guardWins: 0, guardGames: 0, thiefWins: 0, thiefGames: 0 };
			if (result.thieves.includes(seat)) {
				t.thiefGames++;
				if (won === "Thieves") t.thiefWins++;
			} else {
				t.guardGames++;
				if (won === "Guards") t.guardWins++;
			}
			tallies.set(key, t);
		});
	}
	if (!tallies.size) return null;
	const wins = (t: Tally) => t.guardWins + t.thiefWins;
	const played = (t: Tally) => t.guardGames + t.thiefGames;
	const rows = [...tallies.values()].sort((a, b) => wins(b) - wins(a) || played(a) - played(b));

	return (
		<section className="stack">
			<h3>Wins</h3>
			<table className="ns-stats">
				<thead>
					<tr>
						<th scope="col">Player</th>
						<th scope="col">All</th>
						<th scope="col">As guard</th>
						<th scope="col">As thief</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((t) => (
						<tr key={t.name.toLowerCase()}>
							<th scope="row">{t.name}</th>
							{[
								["all", wins(t), played(t)] as const,
								["guard", t.guardWins, t.guardGames] as const,
								["thief", t.thiefWins, t.thiefGames] as const,
							].map(([column, w, n]) => (
								<td key={column}>
									{rate(w, n)}
									{n > 0 && (
										<small>
											{w} of {n}
										</small>
									)}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</section>
	);
}

function PastGame({ result }: { result: Result }) {
	const [open, setOpen] = useState(false);
	const minutes = Math.max(1, Math.round((result.ended - result.started) / 60000));
	const thieves = result.names.filter((_, seat) => result.thieves.includes(seat));
	const guards = result.names.filter((_, seat) => !result.thieves.includes(seat));

	return (
		<details className="panel ns-game" onToggle={(e) => setOpen(e.currentTarget.open)}>
			<summary>
				<strong>{winner(result.rounds)} won</strong>
				<small>
					{new Date(result.ended).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })},{" "}
					{minutes} min, {result.names.length} players
				</small>
			</summary>
			{open && (
				<div className="stack">
					<dl>
						<dt>Thieves</dt>
						<dd>{thieves.join(", ")}</dd>
						<dt>Guards</dt>
						<dd>{guards.join(", ")}</dd>
					</dl>
					<Timeline rounds={result.rounds} names={result.names} />
				</div>
			)}
		</details>
	);
}
