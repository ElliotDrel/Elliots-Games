import { gameNames, type Match } from "@/lib/hub/model";

export const games = Object.keys(gameNames) as (keyof typeof gameNames)[];
export const day = (at: number) =>
  new Date(at).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: new Date(at).getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
export const clock = (at: number) =>
  new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
export function elapsed(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
export function duration(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}
export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const listed = (names: string[]) =>
  names.length < 3
    ? names.join(" and ")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export function outcome({ players }: Match) {
  const winners = players.filter((p) => p.won);
  if (winners.length) {
    const team = winners[0].team;
    if (winners.length > 1 && team && winners.every((p) => p.team === team))
      return `${upper(team)} won`;
    return winners.length > 4 ? `${winners.length} winners` : `${listed(winners.map((p) => p.name))} won`;
  }
  const scores = players.flatMap((p) => (p.score === undefined ? [] : [p.score]));
  if (!scores.length) return players.some((p) => p.won === false) ? "No winner" : "Finished";
  const top = Math.max(...scores);
  const leaders = players.filter((p) => p.score === top).map((p) => p.name);
  return leaders.length > 3 ? `Tied at ${top}` : `${listed(leaders)} on top with ${top}`;
}
