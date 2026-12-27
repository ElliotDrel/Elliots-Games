import type { Metadata, Viewport } from "next";
import "@fontsource/archivo-black/latin-400.css";
import "@fontsource/space-mono/latin-400.css";
import "@fontsource/space-mono/latin-700.css";
import { APP_NAME, SITE_DESCRIPTION, SITE_URL } from "@/games/manic-minute/config";
import "@/games/manic-minute/styles/themes.css";
import "@/games/manic-minute/styles/base.css";

const TITLE = `${APP_NAME} | A free party game for one phone`;

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: TITLE,
	description: SITE_DESCRIPTION,
	alternates: { canonical: SITE_URL },
	openGraph: { type: "website", url: SITE_URL, siteName: APP_NAME, title: TITLE, description: SITE_DESCRIPTION },
	twitter: { card: "summary_large_image" },
	appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
	themeColor: "#ffe600",
	viewportFit: "cover",
};

export default function Layout({ children }: { children: React.ReactNode }) {
	return <div className="manic-minute">{children}</div>;
}
