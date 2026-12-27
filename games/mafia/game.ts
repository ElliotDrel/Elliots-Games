export const roles = {
	Mafia: {
		team: "Mafia",
		goal: "Equal or outnumber the other players.",
		ability: "Wake with the Mafia and agree on one victim.",
	},
	Detective: {
		team: "Town",
		goal: "Eliminate all Mafia.",
		ability: "When called, investigate one player to learn if they're Mafia.",
	},
	Doctor: {
		team: "Town",
		goal: "Eliminate all Mafia.",
		ability: "When called, protect one player from all attacks that night.",
	},
	Civilian: {
		team: "Town",
		goal: "Eliminate all Mafia.",
		ability: "Discuss and vote by day. Stay asleep at night.",
	},
	Jester: {
		team: "Solo",
		goal: "Get voted out to win.",
		ability: "Stay asleep at night. You lose if killed at night.",
	},
	Vigilante: {
		team: "Town",
		goal: "Eliminate all Mafia.",
		ability: "Once per game, choose one player to shoot at night.",
	},
	Godfather: {
		team: "Mafia",
		goal: "Equal or outnumber the other players.",
		ability: "Wake with the Mafia. You appear innocent to Detectives.",
	},
	Bodyguard: {
		team: "Town",
		goal: "Eliminate all Mafia.",
		ability: "Choose another player each night. Take one attack in their place.",
	},
	Narrator: {
		team: "Neutral",
		goal: "Run the game.",
		ability: "Guide each night and announce the results. You don't vote.",
	},
};

export type Role = keyof typeof roles;
export type Config = {
	players: number;
	auto: boolean;
	narrator: boolean;
	counts: Record<Role, number>;
	firstKill: boolean;
	firstInvestigate: boolean;
	reveal: boolean;
	selfProtect: boolean;
	repeatProtect: boolean;
	lastWords: boolean;
	timer: number;
};

export const maxPlayers = 50;
export const defaults: Config = {
	players: 10,
	auto: true,
	narrator: false,
	counts: {
		Mafia: 2,
		Detective: 1,
		Doctor: 0,
		Civilian: 7,
		Jester: 0,
		Vigilante: 0,
		Godfather: 0,
		Bodyguard: 0,
		Narrator: 0,
	},
	firstKill: false,
	firstInvestigate: false,
	reveal: true,
	selfProtect: true,
	repeatProtect: false,
	lastWords: true,
	timer: 0,
};

function seats(config: Config) {
	return config.players - Number(config.narrator) - Number(config.firstKill);
}

// Aim for three votes, with at most a third of larger tables on the Mafia team.
function recommended(config: Config) {
	return Math.max(1, Math.min(Math.floor((seats(config) - 5) / 2), Math.floor(seats(config) / 3)));
}

// At five or six, one wrong vote and one kill leave only three or four
// players. Save the Detective for tables with a third baseline vote.
function detective(config: Config) {
	return Number(config.players - Number(config.narrator) >= 7);
}

function fill(config: Config) {
	const counts = { ...config.counts, Narrator: Number(config.narrator), Civilian: 0 };
	counts.Civilian = Math.max(0, config.players - Object.values(counts).reduce((n, count) => n + count, 0));
	return { ...config, counts };
}

export function update(config: Config, changes: Partial<Omit<Config, "counts">>): Config {
	const next = { ...config, ...changes };
	next.players = Math.max(5, Math.min(maxPlayers, next.players));
	if (next.auto) {
		next.firstKill = false;
		next.narrator = false;
	}
	if (config.counts.Detective === detective(config)) {
		next.counts = { ...next.counts, Detective: detective(next) };
	}
	if (next.auto || !next.counts.Detective) next.firstInvestigate = false;
	if (!config.counts.Godfather && config.counts.Mafia === recommended(config)) {
		next.counts = { ...next.counts, Mafia: recommended(next) };
	}
	return fill(next);
}

export function setRole(config: Config, role: Role, count: number): Config {
	if (role === "Narrator") return config;
	if (role === "Civilian") {
		// Editing a specific role keeps every other card in the deck.
		const players = config.players + count - config.counts.Civilian;
		return players < 5 || players > maxPlayers || count < 0 ? config : fill({ ...config, players });
	}
	const multiple = role === "Mafia" || role === "Doctor" || role === "Detective";
	const limit = config.counts[role] + config.counts.Civilian;
	const value = Math.max(0, Math.min(count, multiple ? limit : Math.min(1, limit)));
	const counts = { ...config.counts, [role]: value };
	return fill({ ...config, counts, firstInvestigate: config.firstInvestigate && counts.Detective > 0 });
}

function fix(players: number, needed: number, remove: string) {
	if (players + needed > maxPlayers) return `Remove ${remove}.`;
	return `Add ${needed} player${needed === 1 ? "" : "s"}${remove ? ` or remove ${remove}` : ""}.`;
}

export function balance(config: Config) {
	const { players, counts } = config;
	const mafia = counts.Mafia + counts.Godfather;
	const extra = Object.values(counts).reduce((n, count) => n + count, 0) - players;
	if (extra > 0) return { rounds: 0, error: fix(players, extra, `${extra} role${extra === 1 ? "" : "s"}`) };
	if (!mafia) return { rounds: 0, error: "Include at least one Mafia or Godfather." };

	// Each wrong vote and successful night kill closes the gap to parity by two.
	const gap = seats(config) - 2 * mafia;
	const rounds = Math.max(0, Math.ceil(gap / 2));
	if (rounds >= 2) return { rounds, error: "" };

	const need = 3 - gap;
	const remove = Math.ceil(need / 2);
	return { rounds, error: fix(players, need, remove < mafia ? `${remove} Mafia` : "") };
}

// Reject the incomplete last group so every index has equally many outcomes.
function randomIndex(size: number) {
	const range = 2 ** 32;
	const limit = range - (range % size);
	const value = new Uint32Array(1);
	do {
		crypto.getRandomValues(value);
	} while (value[0] >= limit);
	return value[0] % size;
}

export type Card = { role: Role; name: string };

// Number before shuffling so even Doctor 1 and Doctor 2 can land in any seat.
// A saved deal from before this change keeps its original reveal order.
export function cards(roles: Role[]): Card[] {
	const seen = { Detective: 0, Doctor: 0 };
	return roles.map((role) => {
		const numbered = (role === "Detective" || role === "Doctor") && roles.indexOf(role) !== roles.lastIndexOf(role);
		return { role, name: numbered ? `${role} ${++seen[role]}` : role };
	});
}

export function deal(config: Config): Card[] {
	const { error } = balance(config);
	if (error) throw new Error(error);
	const deck = cards((Object.keys(roles) as Role[]).flatMap((role) => Array<Role>(config.counts[role]).fill(role)));
	for (let i = deck.length - 1; i > 0; i--) {
		const j = randomIndex(i + 1);
		[deck[i], deck[j]] = [deck[j], deck[i]];
	}
	return deck;
}
