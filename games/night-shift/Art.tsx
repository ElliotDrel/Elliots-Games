const NAVY = "#0f1a38";
const GOLD = "#c9a24a";
const IVORY = "#f4ead2";
const RED = "#d4432a";
const TEAL = "#1f6f73";
const INK = "#070c1c";
const SKIN = "#e6b98a";
const RAYS = Array.from({ length: 24 }, (_, i) => i * 10);

export function Emblem({ thief }: { thief: boolean }) {
	return (
		<svg className="emblem" viewBox="0 0 200 200" role="img" aria-label={thief ? "Thief" : "Guard"}>
			<circle cx="100" cy="100" r="96" fill={thief ? RED : TEAL} />
			{RAYS.slice(0, 24).map((angle) => (
				<path key={angle} d="M100 100 96 6h8Z" fill={GOLD} opacity=".35" transform={`rotate(${angle * 1.5} 100 100)`} />
			))}
			<circle cx="100" cy="100" r="96" fill="none" stroke={GOLD} strokeWidth="6" />
			<circle cx="100" cy="100" r="86" fill="none" stroke={IVORY} strokeWidth="1.5" />
			{thief ? (
				<>
					<path d="M46 180c4-38 26-52 54-52s50 14 54 52a96 96 0 0 1-108 0Z" fill={INK} />
					<path d="M56 154h88M50 170h100" stroke={IVORY} strokeWidth="6" />
					<circle cx="100" cy="100" r="40" fill={SKIN} />
					<path d="M58 88q42-12 84 0l-4 24q-20 10-38-6-18 16-38 6Z" fill={INK} />
					<path d="M71 99q10-9 20 0-10 7-20 0ZM109 99q10-9 20 0-10 7-20 0Z" fill={IVORY} />
					<circle cx="83" cy="99" r="3" fill={INK} />
					<circle cx="121" cy="99" r="3" fill={INK} />
					<path d="M58 80c0-52 84-52 84 0q-42-16-84 0Z" fill={NAVY} />
					<circle cx="100" cy="40" r="7" fill={NAVY} />
					<path d="M87 124q16 8 28-4" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
				</>
			) : (
				<>
					<path d="M46 180c4-38 26-52 54-52s50 14 54 52a96 96 0 0 1-108 0Z" fill={NAVY} />
					<path d="m86 130 14 24 14-24Z" fill={IVORY} />
					<path d="m97 140h6l3 30-6 8-6-8Z" fill={RED} />
					<circle cx="100" cy="102" r="36" fill={SKIN} />
					<circle cx="86" cy="100" r="4" fill={INK} />
					<circle cx="114" cy="100" r="4" fill={INK} />
					<path d="M76 116q12-10 24 0 12-10 24 0-12 12-24 3-12 9-24-3Z" fill={INK} />
					<path d="M60 76 50 50q50-30 100 0l-10 26Z" fill={NAVY} />
					<path d="M60 76h80v10H60Z" fill={GOLD} />
					<path d="M62 86q38-8 76 0-8 14-38 8-30 6-38-8Z" fill={INK} />
					<path d="m100 42 14 8-3 16-11 7-11-7-3-16Z" fill={GOLD} stroke={IVORY} strokeWidth="2" />
					<path d="m130 158 8-9 9 2 3 9-8 8-9-2Z" fill={GOLD} />
				</>
			)}
		</svg>
	);
}

const GLYPHS: Record<string, { w: number; d: string }> = {
	N: { w: 60, d: "M8 100V4L52 96V0" },
	I: { w: 18, d: "M9 0V100" },
	G: { w: 62, d: "M55 20Q47 6 33 6Q8 6 8 50T33 94Q54 94 54 68V58H32" },
	H: { w: 58, d: "M8 0V100M50 0V100M8 38H50" },
	T: { w: 54, d: "M0 7H54M27 7V100" },
	S: { w: 56, d: "M49 19Q43 6 29 6Q9 6 9 27C9 50 48 49 48 73Q48 94 28 94Q13 94 7 80" },
	F: { w: 46, d: "M8 100V7H46M8 45H38" },
};

/** Hand-drawn deco lettering, so the title looks the same on every phone. */
export function Lettering({ word }: { word: string }) {
	let x = 4;
	const letters = [...word].map((char) => {
		const glyph = GLYPHS[char];
		const at = x;
		x += glyph.w + 14;
		return { char, at, d: glyph.d };
	});
	const width = x - 6;
	const layer = (stroke: string, strokeWidth: number) =>
		letters.map(({ char, at, d }) => (
			<path
				key={at}
				data-char={char}
				d={d}
				transform={`translate(${at} 0)`}
				stroke={stroke}
				strokeWidth={strokeWidth}
			/>
		));
	return (
		<svg viewBox={`0 -2 ${width + 4} 168`} style={{ flexGrow: width }} fill="none" aria-hidden="true">
			<g transform="scale(1 1.6)" strokeLinejoin="bevel">
				<g transform="translate(5 3)">{layer(RED, 14)}</g>
				{layer(IVORY, 14)}
				{layer(NAVY, 2.5)}
			</g>
		</svg>
	);
}

/** Floor tiles in one-point perspective, vanishing at (200, 220). */
const ROWS = [346, 360, 379, 404, 437, 480, 540];
const floorX = (base: number, y: number) => 200 + ((base - 200) * (y - 220)) / 260;
const TILES = ROWS.slice(0, -1)
	.flatMap((top, row) =>
		Array.from({ length: 16 }, (_, col) => col)
			.filter((col) => (row + col) % 2 === 0)
			.map((col) => {
				const left = -440 + col * 80;
				const bottom = ROWS[row + 1];
				return `M${floorX(left, top)} ${top}H${floorX(left + 80, top)}L${floorX(left + 80, bottom)} ${bottom}H${floorX(left, bottom)}Z`;
			}),
	)
	.join("");

const sparkle = (x: number, y: number, r: number) =>
	`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

export function Poster() {
	return (
		<svg
			className="poster-art"
			viewBox="0 0 400 480"
			preserveAspectRatio="xMidYMax slice"
			role="img"
			aria-label="A masked thief tiptoes over a laser beam toward a glowing ruby in a moonlit museum"
		>
			<defs>
				<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#123b56" />
					<stop offset="1" stopColor="#4aa39a" />
				</linearGradient>
				<radialGradient id="glow">
					<stop offset="0" stopColor="#ffd8a0" stopOpacity=".85" />
					<stop offset="1" stopColor={RED} stopOpacity="0" />
				</radialGradient>
				<clipPath id="pane">
					<path d="M92 340V150a108 108 0 0 1 216 0v190Z" />
				</clipPath>
				<clipPath id="torso">
					<path d="M181 235q28 8 20 32l-28 62-42-14 20-58q9-28 30-22Z" />
				</clipPath>
			</defs>
			<rect x="-200" y="-200" width="800" height="900" fill={NAVY} />

			{/* sunburst and arched moon window */}
			<g stroke={GOLD} opacity=".22" strokeWidth="2">
				{RAYS.slice(0, 19).map((angle) => (
					<path key={angle} d="M200 150H-120" transform={`rotate(${angle} 200 150)`} />
				))}
			</g>
			<path d="M80 346V150a120 120 0 0 1 240 0v196Z" fill={NAVY} stroke={GOLD} strokeWidth="2" />
			<g clipPath="url(#pane)">
				<rect x="92" y="40" width="216" height="300" fill="url(#sky)" />
				<circle cx="240" cy="128" r="60" fill={IVORY} opacity=".14" />
				<circle cx="240" cy="128" r="42" fill={IVORY} />
				<path d="M228 108a9 9 0 1 0 1 0ZM254 134a13 13 0 1 0 1 0Z" fill="#e4d6b4" />
				<path
					d={[
						[122, 110, 6],
						[160, 76, 4],
						[196, 162, 3],
						[284, 80, 5],
						[128, 186, 3],
					]
						.map(([x, y, r]) => sparkle(x, y, r))
						.join("")}
					fill={IVORY}
				/>
				<path
					d="M92 340V262h22v-24h10v-14h4v14h10v36h20v-20h24v30h18v-52h12l6-18 6 18h12v46h22v-28h26v20h24v70Z"
					fill="#15324a"
				/>
				<path d="M104 276h6v8h-6zm44 6h6v8h-6zm68-14h6v8h-6zm0 22h6v8h-6zm52-12h6v8h-6zm20 24h6v8h-6z" fill={GOLD} />
			</g>
			<g fill="none" stroke={GOLD} strokeWidth="4">
				<path d="M92 340V150a108 108 0 0 1 216 0v190" />
				<path d="M164 340V69M236 340V69M92 196h216" strokeWidth="2.5" />
			</g>

			{/* fluted columns */}
			{[18, 340].map((x) => (
				<g key={x}>
					<rect x={x} y="56" width="42" height="300" fill={TEAL} />
					<path
						d={`M${x + 9} 70V336M${x + 21} 70V336M${x + 33} 70V336`}
						stroke={NAVY}
						strokeWidth="4"
						strokeLinecap="round"
					/>
					<path d={`M${x - 10} 30h62v9h-6v8h-6v10h-38V47h-6v-8h-6Z`} fill={GOLD} />
					<path d={`M${x - 4} 346h50v10h6v10h-62v-10h6Z`} fill={GOLD} />
				</g>
			))}

			{/* security camera */}
			<path d="M340 98l-30 12 6 16 30-12Z" fill={IVORY} />
			<circle cx="312" cy="119" r="6" fill={INK} />
			<circle className="blink" cx="332" cy="109" r="3" fill={RED} />

			{/* floor */}
			<rect x="-200" y="346" width="800" height="300" fill="#182a54" />
			<path d={TILES} fill={INK} />
			<path d="M-200 346H600" stroke={GOLD} strokeWidth="3" />
			<path d="M108 346h184l66 134H6Z" fill={IVORY} opacity=".13" />

			{/* jewel on its plinth */}
			<circle cx="314" cy="270" r="66" fill="url(#glow)" />
			<path d="M286 312h56v10h-6v94h6v14h-56v-14h6v-94h-6Z" fill={IVORY} />
			<path d="M302 328v82M314 328v82M326 328v82" stroke={GOLD} strokeWidth="3" />
			<path d="M294 312v-44a20 26 0 0 1 40 0v44" fill="#bfeae0" fillOpacity=".16" stroke={IVORY} strokeWidth="2" />
			<path d="M294 306q20-12 40 0v6h-40Z" fill={TEAL} />
			<path d="m314 298-18-22 8-12h20l8 12Z" fill={RED} stroke={IVORY} strokeWidth="1.5" />
			<path d="M296 276h36M304 264l10 34 10-34M304 264l10 12 10-12" stroke="#ffb29c" fill="none" />
			<path d={sparkle(334, 250, 12) + sparkle(292, 288, 7) + sparkle(314, 228, 6)} fill={IVORY} />

			{/* museum cat, unimpressed */}
			<g fill={INK} stroke={GOLD} strokeWidth="1.5">
				<path d="M60 432q-34 2-26-30" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
				<path d="M54 436q-6-30 12-42l-4-22 12 9h8l11-10-2 24q12 16 4 41Z" />
			</g>
			<path d="M69 388q5-5 8 0-4 4-8 0Zm14 0q4-5 8 0-4 4-8 0Z" fill={GOLD} />

			{/* laser tripwire */}
			<path d="M60 385H292" stroke={RED} strokeWidth="7" opacity=".25" />
			<path d="M60 385H292" stroke="#ff6a4d" strokeWidth="1.8" />

			{/* thief */}
			<ellipse cx="128" cy="441" rx="52" ry="8" fill="#000" opacity=".5" />
			<g fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
				<path d="M144 314 124 368 108 428" strokeWidth="21" />
				<path d="M164 318 220 330 208 362" strokeWidth="20" />
			</g>
			<path d="m100 420 19 6-2 9 20 4v6h-34Z" fill={INK} />
			<path d="m199 355 20 7-3 8 18 9-5 7-30-16Z" fill={INK} />
			<path d="m108 428 9 3M208 362l8 3" stroke={RED} strokeWidth="6" />
			{/* loot sack */}
			<path
				d="M134 232q-10 2-12 14-44 6-42 46 4 28 40 26 36-6 30-42-2-16-10-26 10-10-6-18Z"
				fill="#b8894a"
				stroke={INK}
				strokeWidth="3"
			/>
			<path d="m124 248 20-4" stroke={RED} strokeWidth="6" />
			<path d="m111 266 13 17-13 17-13-17Z" fill={IVORY} />
			<path d="M181 235q28 8 20 32l-28 62-42-14 20-58q9-28 30-22Z" fill={INK} />
			<g clipPath="url(#torso)" stroke={IVORY} strokeWidth="7">
				<path d="m120 248 100 32M112 270l100 32M104 292l100 32" />
			</g>
			<path d="m130 314 43 14" stroke={GOLD} strokeWidth="7" />
			{/* scarf */}
			<path className="scarf" d="M180 236q-30-22-56-8t-52-6q14 30 48 24t58 6Z" fill={RED} />
			<g fill="none" strokeLinecap="round" strokeLinejoin="round" stroke={INK}>
				<path d="M178 250 150 262 134 238" strokeWidth="13" />
				<path d="M188 252 228 281 265 267" strokeWidth="14" />
			</g>
			<path d="m261 260 13-4 10-6 3 4-9 8 13-1v5l-13 3 11 4-3 5-19-4Z" fill={IVORY} />
			{/* head */}
			<circle cx="196" cy="214" r="24" fill={SKIN} />
			<path d="m217 211 9 10-10 3Z" fill={SKIN} />
			<path d="M172 205q24-8 49 1l-2 15q-13 5-22-5-11 8-23 1Z" fill={INK} />
			<path d="M201 213q7-7 14 0-7 5-14 0Z" fill={IVORY} />
			<circle cx="211" cy="213" r="2.4" fill={INK} />
			<path d="M205 229q7 1 11-3" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
			<path d="M170 204c-4-36 46-40 52-4l12 3q-32-12-64 1Z" fill={INK} stroke={GOLD} strokeWidth="1.5" />
			<circle cx="190" cy="177" r="6" fill={RED} />
		</svg>
	);
}
