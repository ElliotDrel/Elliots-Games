export type HistoryMode = "memory" | "optional" | "visible";
export type Settings = {
	history: HistoryMode;
	sound: boolean;
	haptics: boolean;
	awake: boolean;
	timer: number;
	motion: boolean;
};
export type Round = { lead: number; a: number[]; b: number[]; votesB: number[]; thefts: number };
export type Result = { names: string[]; thieves: number[]; rounds: Round[]; started: number; ended: number };
export type Game = Omit<Result, "ended"> & {
	guided: boolean;
	history: HistoryMode;
	phase: "intro" | "roles" | "lead" | "swap" | "vote" | "decision" | "action" | "result" | "over";
	lead: number;
	index: number;
	a: number[];
	b: number[];
	votesB: number[];
	thefts: number;
};
export type Group = { id: string; name: string; players: string[]; seats: string[]; games: Result[] };
export type Save = { version: 1; current: string; groups: Group[]; settings: Settings; game: Game | null };
export type Update = (patch: Partial<Save>) => void;
export type Screen = "home" | "setup" | "play" | "groups" | "settings" | "rules";
export type Nav = (screen: Screen) => void;
export type PageProps = { save: Save; update: Update; go: Nav };
