import { redirect } from "next/navigation";

// Keep the offline entry inside the worker scope, including its trailing slash.
export default async function Mafia({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	// The selected group travels in the query, so it has to survive the redirect.
	const query = new URLSearchParams();
	for (const [key, value] of Object.entries(await searchParams))
		for (const item of [value ?? []].flat()) query.append(key, item);
	redirect(`/mafia/home${query.size ? `?${query}` : ""}`);
}
