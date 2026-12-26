"use client";

import Groups from "../Groups";
import { Rules, Settings } from "../Options";
import Play from "../Play";
import Setup from "../Setup";
import Shell from "../Shell";
import { useSession } from "../session";
import type { PageProps, Screen } from "../types";

const PAGES: Record<Exclude<Screen, "home">, (props: PageProps) => React.ReactNode> = {
	setup: Setup,
	play: Play,
	groups: Groups,
	settings: Settings,
	rules: Rules,
};

export default function Page() {
	const { save, update, go, back, screen, offline, issue, recover, startFresh } = useSession();

	if (issue === "conflict")
		return (
			<main className="content stack" role="alert">
				<h1>Saved data changed</h1>
				<p>Night Shift was updated in another tab or window. Reload to continue with the latest save.</p>
				<button type="button" className="primary" onClick={() => window.location.reload()}>
					Reload
				</button>
			</main>
		);

	if (issue === "invalid")
		return (
			<main className="content stack" role="alert">
				<h1>Your save is damaged</h1>
				<p>
					The data stored on this device is corrupt or unreadable, so it can&apos;t be loaded. Download the original to
					keep a copy, check that the file saved, then start fresh.
				</p>
				<button type="button" className="primary" onClick={recover}>
					Download original
				</button>
				<button
					type="button"
					className="secondary"
					onClick={() => {
						if (window.confirm("Start fresh? This erases the damaged save. Check your downloaded copy first."))
							startFresh();
					}}
				>
					Start fresh
				</button>
			</main>
		);

	if (!save)
		return (
			<main className="content">
				<p role="status">Loading…</p>
			</main>
		);

	const Active = screen === "home" ? null : PAGES[screen];
	const props = { save, update, go };

	return (
		<div data-motion={save.settings.motion ? "on" : "off"}>
			{issue === "unsaved" && (
				<p className="panel" role="alert">
					<strong>Not saving.</strong> Changes are in memory only and will be lost when you close the app. Export a
					backup from Settings.
				</p>
			)}
			<Shell {...props} screen={screen} back={back} offline={offline}>
				{Active && <Active {...props} />}
			</Shell>
		</div>
	);
}
