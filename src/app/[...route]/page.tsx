import { paths } from "../../paths";
import Page from "../page";

export const dynamicParams = false;
export function generateStaticParams() {
	return paths.filter((path) => path !== "/").map((path) => ({ route: path.slice(1).split("/") }));
}
export default function Route() {
	return <Page />;
}
