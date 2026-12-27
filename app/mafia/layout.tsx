import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/bodoni-moda/latin-700.css";
import "@/games/mafia/style.css";

export const metadata: Metadata = {
	title: "Mafia",
	description: "One phone for the whole table. Deal secret roles and let the phone narrate.",
	manifest: "/mafia/manifest.webmanifest",
	icons: { apple: "/mafia/icon-192.png", icon: "/mafia/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#101426", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
	return (
		<div className="mafia-shell">
			<main>{children}</main>
		</div>
	);
}
