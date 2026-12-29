import {
  appendFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { require as load } from "tsx/cjs/api";
import { gameSlug } from "./verify-game-slug.mjs";

function create(slug) {
  const { gameNames } = load("../lib/hub/model.ts", import.meta.url);
  const { cards } = load("../lib/preview.ts", import.meta.url);
  const registry = "games/registry.ts";
  const source = readFileSync(registry, "utf8");
  const roots = [join("games", slug), join("app", slug), join("tests", slug)];
  for (const path of [...roots, `app/games/${slug}`, `public/${slug}`, `public/home/${slug}.svg`]) {
    if (lstatSync(path, { throwIfNoEntry: false })) throw new Error(`${path} already exists.`);
  }
  if (Object.hasOwn(gameNames, slug)) throw new Error(`${slug} is already registered.`);
  if (Object.hasOwn(cards, slug)) throw new Error(`${slug} already has a share card. Pick another slug.`);

  const title = slug
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
  const fill = (text) => text.replaceAll("__slug__", slug).replaceAll("__title__", title);
  const template = "templates/game";
  const files = readdirSync(template, { recursive: true })
    .filter((path) => path.endsWith(".tpl"))
    .map((path) => [fill(path.slice(0, -4)), fill(readFileSync(join(template, path), "utf8"))]);
  if (!files.some(([path]) => path === join("games", slug, "definition.ts")))
    throw new Error("Missing game definition template.");

  // Claim the three new directories exclusively. Publish the registration last so
  // a failed write cannot leave an import pointing at half a game.
  const created = [];
  const directories = [];
  try {
    for (const dir of roots) {
      mkdirSync(dir);
      directories.push(dir);
    }
    for (const [path, content] of files) {
      const parent = dirname(path);
      if (mkdirSync(parent, { recursive: true })) directories.push(parent);
      writeFileSync(path, content, { flag: "wx" });
      created.push(path);
    }
    const id = `game_${slug.replaceAll("-", "_")}`;
    const line = `export { default as ${id} } from "./${slug}/definition";\n`;
    appendFileSync(registry, source.endsWith("\n") ? line : `\n${line}`);
  } catch (error) {
    for (const file of created) unlinkSync(file);
    for (const dir of directories.reverse()) rmdirSync(dir);
    throw error;
  }
  console.log(`Created ${title}. Edit games/${slug}/definition.ts and games/${slug}/rules.ts.`);
  console.log(`Run npm run verify-game -- ${slug}, then npm run dev and open /${slug}.`);
  console.log(
    "Local play is ready. Before enabling cloud sync, allow the slug in a new database migration.",
  );
}

try {
  create(gameSlug("create-game"));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
