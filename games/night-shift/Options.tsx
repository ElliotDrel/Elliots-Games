import { type ChangeEvent, useEffect, useState } from "react";
import { crewSize, score, thiefCount, winner } from "./engine";
import { fresh, parseSave } from "./storage";
import type { Game, HistoryMode, PageProps, Settings as Preferences, Save } from "./types";
import "./options.css";

function help(game: Game): [string, string] {
	const size = crewSize(game.names.length);
	const lead = game.names[game.lead];
	const neighbor = game.names[(game.lead + 1) % game.names.length];
	switch (game.phase) {
		case "intro":
			return ["Before the heist", "Gather in a circle and seat everyone in the order shown. Then deal the roles."];
		case "roles":
			return [
				"Secret roles",
				"Pass the phone. Only the named player looks, then hides the role before handing it on. Thieves see who the other thieves are.",
			];
		case "lead":
			return ["Pick Crew A", `${lead} is the lead and picks ${size} players. The lead may pick themselves.`];
		case "swap":
			return ["Make Crew B", `${neighbor} swaps one person in Crew A for someone outside it.`];
		case "vote":
			return [
				"Vote by hand",
				"On zero, everyone raises one hand for A or two for B. Record whichever crew got fewer votes. A tie sends Crew A.",
			];
		case "decision":
			return ["Check the crew", "Make sure the winning crew matches the hands. Vote again if it was recorded wrong."];
		case "action":
			return [
				"The job",
				"Each crew member takes the phone alone. Guards must guard. Thieves may guard or steal. Return the phone before anyone sees the result.",
			];
		case "result":
			return ["The result", "One theft or more gives the gallery to the thieves. Otherwise the guards hold it."];
		case "over":
			return ["Case closed", "A side has taken three galleries. Talk it over, then deal again."];
	}
}

export function Rules({ save }: PageProps) {
	const game = save.game;
	const n = game?.names.length;
	const current = game && game.phase !== "over" ? help(game) : null;
	const tally = game && score(game.rounds);
	const lead = game?.names[game.lead];
	const next = game?.names[(game.lead + 1) % game.names.length];
	return (
		<div className="options stack">
			<h1>How to play</h1>
			{game && current && tally && (
				<section className="panel options-now">
					<h2>Now: {current[0]}</h2>
					<p>{current[1]}</p>
					<p>
						{game.phase === "intro" || game.phase === "roles" ? (
							<>{lead} leads first.</>
						) : (
							<>
								This round&apos;s lead: <strong>{lead}</strong>.
								{!winner(game.rounds) && (
									<>
										{" "}
										Next clockwise: <strong>{next}</strong>, who makes Crew B this round and leads the next.
									</>
								)}
							</>
						)}
					</p>
					<p className="muted">
						Guards {tally.guards}, Thieves {tally.thieves}. First to 3.
					</p>
				</section>
			)}

			<section>
				<h2>The goal</h2>
				<p>
					Guards against Thieves, for 5 to 10 players. Each round is a fight for one gallery. The first side to take 3
					galleries wins.
				</p>
				<p>Thieves see who the other thieves are when they check their role. Guards don&apos;t know anyone&apos;s.</p>
				<table>
					<thead>
						<tr>
							<th scope="col">Players</th>
							<th scope="col">Thieves</th>
							<th scope="col">Crew size</th>
						</tr>
					</thead>
					<tbody>
						{[
							["5–6", 5],
							["7", 7],
							["8–10", 8],
						].map(([label, count]) => (
							<tr key={label}>
								<th scope="row">{label}</th>
								<td>{thiefCount(Number(count))}</td>
								<td>{crewSize(Number(count))}</td>
							</tr>
						))}
					</tbody>
				</table>
				{n && (
					<p className="muted">
						Your table of {n}: {thiefCount(n)} thieves, crews of {crewSize(n)}.
					</p>
				)}
			</section>

			<section>
				<h2>A round</h2>
				<ol>
					<li>
						<strong>Crew A.</strong> The lead picks it.
					</li>
					<li>
						<strong>Crew B.</strong> The lead&apos;s clockwise neighbor copies Crew A and replaces one person.
					</li>
					<li>
						<strong>Vote.</strong> Talk, then count down. On zero, everyone raises one hand for A or two for B. Record
						whichever crew got fewer votes. A tie sends Crew A.
					</li>
					<li>
						<strong>The job.</strong> The winning crew act one at a time, in private. Guards can only guard. Thieves
						choose to guard or steal.
					</li>
					<li>
						<strong>Result.</strong> Any theft gives the gallery to the thieves. No theft gives it to the guards.
					</li>
				</ol>
				<p>Then the lead passes one seat clockwise, to the player who just made Crew B.</p>
			</section>
		</div>
	);
}

const historyText: Record<HistoryMode, [string, string]> = {
	memory: ["Memory", "No round history during play. Remember it yourselves."],
	optional: ["Optional", "History stays tucked away until someone opens it."],
	visible: ["Visible", "History stays on screen during play."],
};

const toggles = [
	["sound", "Sound", "Play sound cues."],
	["haptics", "Haptics", "Vibrate on actions, on phones that support it."],
	["awake", "Keep screen awake", "Stop the screen sleeping, where the browser allows."],
	["motion", "Motion", "Animations. Your device's reduce motion setting still applies."],
] as const;

type Pending = { title: string; detail: string; action: string; done: string; patch: Partial<Save> };

// Native modal: traps focus, closes on Escape and returns focus to the opener on close().
function openDialog(dialog: HTMLDialogElement | null) {
	if (!dialog || dialog.open) return;
	dialog.showModal();
	dialog.querySelector<HTMLButtonElement>("[data-cancel]")?.focus();
}

export function Settings({ save, update }: PageProps) {
	const [pending, setPending] = useState<Pending | null>(null);
	const [status, setStatus] = useState("");
	// Feedback is a toast so it shows wherever the page is scrolled.
	useEffect(() => {
		if (!status) return;
		const timeout = setTimeout(() => setStatus(""), 8000);
		return () => clearTimeout(timeout);
	}, [status]);
	const settings = save.settings;
	const set = (patch: Partial<Preferences>) => update({ settings: { ...settings, ...patch } });
	const activeWarning = save.game && save.game.phase !== "over" ? " The game in progress will be lost." : "";

	function ask(next: Pending) {
		setStatus("");
		setPending(next);
	}

	function exportBackup() {
		const url = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: "application/json" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = `night-shift-backup-${new Date().toISOString().slice(0, 10)}.json`;
		link.click();
		// Some mobile browsers start the download after click() returns.
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
		setStatus("Backup exported. Keep it private.");
	}

	async function importBackup(event: ChangeEvent<HTMLInputElement>) {
		const input = event.target;
		const file = input.files?.[0];
		if (!file) return;
		setPending(null);
		setStatus("");
		try {
			const next = parseSave(await file.text());
			ask({
				title: "Replace everything with this backup?",
				detail: `Your groups, players, records, settings and current game will be overwritten by ${file.name}.${activeWarning}`,
				action: "Replace my data",
				done: "Backup imported.",
				patch: next,
			});
		} catch {
			setStatus("Couldn't read that file. Choose a JSON backup exported from Night Shift. Nothing was changed.");
		}
		// Allow the same file to be chosen again.
		input.value = "";
	}

	return (
		<div className="options stack">
			<h1>Settings</h1>

			<fieldset>
				<legend>Round history</legend>
				<p className="muted">Applies to the next game. A game in progress keeps its current mode.</p>
				{(Object.keys(historyText) as HistoryMode[]).map((mode) => (
					<label key={mode} className="options-choice">
						<input
							type="radio"
							name="history"
							checked={settings.history === mode}
							onChange={() => set({ history: mode })}
						/>
						<span>
							<strong>{historyText[mode][0]}</strong>
							<small className="muted">{historyText[mode][1]}</small>
						</span>
					</label>
				))}
			</fieldset>

			<fieldset>
				<legend>Discussion timer</legend>
				<div className="options-timer">
					{[0, 1, 2, 3, 5].map((minutes) => (
						<label key={minutes}>
							<input
								type="radio"
								name="timer"
								checked={settings.timer === minutes}
								onChange={() => set({ timer: minutes })}
							/>
							<span>{minutes ? `${minutes} min` : "Off"}</span>
						</label>
					))}
				</div>
			</fieldset>

			<fieldset>
				<legend>This phone</legend>
				{toggles.map(([key, name, detail]) => (
					<label key={key} className="options-choice">
						<input type="checkbox" checked={settings[key]} onChange={(e) => set({ [key]: e.target.checked })} />
						<span>
							<strong>{name}</strong>
							<small className="muted">{detail}</small>
						</span>
					</label>
				))}
			</fieldset>

			<details className="options-install">
				<summary>Install and play offline</summary>
				<div className="stack">
					<p>
						<strong>iPhone or iPad:</strong> in Safari, tap Share, then Add to Home Screen.
					</p>
					<p>
						<strong>Android:</strong> in Chrome, open the menu, then tap Install app or Add to Home screen.
					</p>
					<p>
						Before game night, open the installed app once while online. Then try it in airplane mode. The installed app
						may not share data with your browser, so check your groups and import a backup if they&apos;re missing.
					</p>
				</div>
			</details>

			<section className="stack">
				<h2>Your data</h2>
				<p>
					Local backups are available between games. Completed games include private actions in the hub replay. Browsers
					can clear local data, so export a backup periodically.
				</p>
				<p className="options-warning">
					<strong>Backups are not private.</strong> The file is readable text with player names, records and the current
					game, including hidden roles, so it reveals who the thieves are. Don&apos;t open or share it at the table.
				</p>
				<button type="button" className="secondary" disabled={!!activeWarning} onClick={exportBackup}>
					Export backup
				</button>
				<label className="options-file">
					Import backup
					<input type="file" accept=".json,application/json" onChange={importBackup} />
				</label>
				<button
					type="button"
					className="quiet"
					onClick={() =>
						ask({
							title: "Reset settings?",
							detail: "Settings return to their defaults. Groups, records and the current game stay.",
							action: "Reset settings",
							done: "Settings reset.",
							patch: { settings: fresh().settings },
						})
					}
				>
					Reset settings
				</button>
				<button
					type="button"
					className="quiet options-danger"
					onClick={() =>
						ask({
							title: "Clear all local data?",
							detail: `All groups, players, records and settings on this device will be deleted. This can't be undone without a backup.${activeWarning}`,
							action: "Delete everything",
							done: "All local data cleared.",
							patch: fresh(),
						})
					}
				>
					Clear all local data
				</button>
			</section>

			<p role="status" className="options-status">
				{status}
			</p>

			{pending && (
				<dialog
					ref={openDialog}
					role="alertdialog"
					aria-labelledby="options-confirm"
					aria-describedby="options-confirm-detail"
					className="options-dialog panel"
					onClose={() => setPending(null)}
				>
					<div className="stack">
						<h2 id="options-confirm">{pending.title}</h2>
						<p id="options-confirm-detail">{pending.detail}</p>
						<button
							type="button"
							className="primary"
							onClick={(event) => {
								update(pending.patch);
								setStatus(pending.done);
								event.currentTarget.closest("dialog")?.close();
							}}
						>
							{pending.action}
						</button>
						<button
							type="button"
							className="secondary"
							data-cancel
							onClick={(e) => e.currentTarget.closest("dialog")?.close()}
						>
							Cancel
						</button>
					</div>
				</dialog>
			)}
		</div>
	);
}
