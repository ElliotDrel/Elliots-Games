import { redirect } from "next/navigation";
// Keep the offline entry inside the worker scope, including its trailing slash.
export default function Mafia() {
	redirect("/mafia/home");
}
