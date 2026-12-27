import Page from "@/games/mafia/Page";
import { paths } from "@/games/mafia/paths";

export const dynamicParams = false;
export function generateStaticParams() {
	return paths.map((path) => ({ route: path.slice(1).split("/") }));
}
export default function Route() {
	return <Page />;
}
