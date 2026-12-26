import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
	title: "Night Shift",
	description: "A museum heist for 5 to 10 players and one phone",
	manifest: "/manifest.webmanifest",
	icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
	appleWebApp: { capable: true, title: "Night Shift", statusBarStyle: "default" },
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
	themeColor: "#0f1a38",
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	);
}
