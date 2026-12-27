import type { Config } from "./game";

export type Cue = { line: string; hint: string; clips: string[]; wait: number };

function cue(line: string, clips: string[], hint = "", wait = 1200): Cue {
	return { line, clips, hint, wait };
}

// The spoken cue and its private reminder also form the human narrator's script.
export function nightScript(config: Config, round: number): Cue[] {
	const { counts, selfProtect, repeatProtect } = config;
	const attack = round > 1 || config.firstKill;
	const investigate = round > 1 || config.firstInvestigate;
	const script = [cue("Everyone, close your eyes.", ["close"])];
	const mafia = attack
		? cue("Mafia, open your eyes. Agree on one victim and point to them.", ["kill"], "Remember their target.")
		: cue("Mafia, open your eyes. Find one another.", ["meet"], "", 5000);
	if (counts.Godfather) {
		mafia.line += " Godfather, raise your thumb.";
		mafia.clips.push("boss");
	}
	script.push(mafia);

	// Close the previous role's eyes before calling the next one with the same tap.
	function call(line: string, clips: string[], hint: string) {
		script.push(cue(`Close your eyes. ${line}`, ["sleep", ...clips], hint));
	}
	function individual(role: "Detective" | "Doctor", task: string, clip: string, hint: string) {
		for (let i = 1; i <= counts[role]; i++) {
			const name = counts[role] === 1 ? [role] : [role, String(i)];
			call(`${name.join(" ")}, open your eyes. ${task}`, [...name, clip], hint);
		}
	}
	if (investigate) {
		individual(
			"Detective",
			"Point to someone to investigate.",
			"investigate",
			`Thumbs up for Mafia, down for everyone else.${counts.Godfather ? " The Godfather gets a thumbs down." : ""}`,
		);
	}
	if (attack) {
		individual(
			"Doctor",
			"Point to someone to protect.",
			"protect",
			[
				"Block all attacks on their choice.",
				!selfProtect && "No self-protection.",
				!repeatProtect && "No repeat targets two nights in a row.",
			]
				.filter(Boolean)
				.join(" "),
		);
		if (counts.Bodyguard) {
			call(
				"Bodyguard, open your eyes. Point to another player to guard.",
				["guard"],
				"The Bodyguard takes one unblocked attack in their place.",
			);
		}
		if (counts.Vigilante) {
			call(
				"Vigilante, open your eyes. Use your one shot or pass.",
				["shoot"],
				"Remember the target. One shot per game.",
			);
		}
	}
	script.push(cue("Close your eyes.", ["sleep"]));
	return script;
}

export function dawn(config: Config, round: number): Cue {
	if (round === 1 && !config.firstKill) {
		return cue("Everyone, open your eyes. It’s time to discuss.", ["wake", "discuss"]);
	}
	return cue(
		"Everyone, open your eyes.",
		["wake"],
		config.counts.Doctor && config.counts.Bodyguard
			? "Apply Doctor protection first. The Bodyguard takes one remaining attack on their target."
			: "",
	);
}
