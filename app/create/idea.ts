export const repo = "https://github.com/ElliotDrel/Elliots-Games";

export const blank = { name: "", rules: "", players: "", devices: "", win: "", vibe: "" };
export type Idea = typeof blank;
export type Draft = { idea: Idea; step: number };

export const lastStep = 3;

/** Reads a saved draft, ignoring anything that isn't one. */
export function readDraft(saved: string | null): Draft {
  const idea = { ...blank };
  let step = 0;
  try {
    const draft = JSON.parse(saved ?? "null");
    for (const key of Object.keys(blank) as (keyof Idea)[]) {
      const value = draft?.idea?.[key];
      if (typeof value === "string") idea[key] = value;
    }
    // Only the rules are required, so nothing past the first step makes sense without them.
    if (idea.rules.trim() && Number.isInteger(draft.step))
      step = Math.min(Math.max(draft.step, 0), lastStep);
  } catch {}
  return { idea, step };
}

const labels: [keyof Idea, string][] = [
  ["rules", "How it plays"],
  ["players", "Players"],
  ["devices", "Devices"],
  ["win", "How it ends"],
  ["vibe", "Vibe"],
];

// GitHub rejects very long addresses, so a long idea has to be pasted instead.
const longest = 6000;

/** A new GitHub issue with the idea filled in. `fits` is false when the idea was too long to include. */
export function suggestion(idea: Idea) {
  const name = idea.name.trim();
  const link = (body: string) =>
    `${repo}/issues/new?${new URLSearchParams({
      title: `Game idea: ${name.slice(0, 100)}`.trim(),
      body,
    })}`;
  const url = link(
    labels
      .filter(([key]) => idea[key].trim())
      .map(([key, label]) => `### ${label}\n\n${idea[key].trim()}`)
      .join("\n\n"),
  );
  return url.length <= longest ? { url, fits: true } : { url: link(""), fits: false };
}
