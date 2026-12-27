import type { Metadata } from "next";
import Page from "@/games/mafia/Page";
import { paths } from "@/games/mafia/paths";

export const dynamicParams = false;
export function generateStaticParams() {
	return paths.map((path) => ({ route: path.slice(1).split("/") }));
}
// /mafia redirects, so the home screen is the canonical page. Only the two guides stand on their own.
export async function generateMetadata({ params }: { params: Promise<{ route: string[] }> }): Promise<Metadata> {
	const path = (await params).route.join("/");
	const page = path === "how-to-play" || path === "learn" ? path : "home";
	return { alternates: { canonical: `https://games.elliotdrel.com/mafia/${page}` } };
}
export default function Route() {
	return <Page />;
}
