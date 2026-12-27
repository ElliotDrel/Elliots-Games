// The same lightweight app handles these URLs, including offline reloads.
export const paths = [
	"/home",
	"/setup",
	"/setup/rules",
	"/deal",
	"/game",
	"/game/sound",
	"/how-to-play",
	"/learn",
	"/settings",
] as const;
export type Path = (typeof paths)[number];
