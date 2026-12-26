import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource/bodoni-moda/latin-700.css";
import "../style.css";

export const metadata: Metadata = {
	title: "Mafia",
	description: "One phone for the whole table. Deal secret roles and let the phone narrate.",
	manifest: "/manifest.webmanifest",
	icons: { apple: "/icon-192.png", icon: "/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#101426", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<body>
				<main>{children}</main>
			</body>
		</html>
	);
}
