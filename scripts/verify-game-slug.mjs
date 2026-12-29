export function gameSlug(command) {
  const [slug, ...extra] = process.argv.slice(2);
  if (extra.length || !slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`Usage: npm run ${command} -- <lowercase-kebab-case-slug>`);
  }
  if (
    ["constructor", "registry", "local", "offline", "home", "create", "games", "share"].includes(
      slug,
    )
  )
    throw new Error(`Reserved game slug: ${slug}`);
  return slug;
}
