import { localFields } from "@/games/local";
import type { Game } from "@/lib/hub/model";

export type HelpGame = Game;

type Pair = readonly [title: string, text: string];
export type Help = {
	title: string;
	players: string;
	equipment: string;
	lead?: string;
	steps?: readonly Pair[];
	faqs: readonly Pair[];
};

/** Every line here is checked against the rules in games/<slug>. Update both together. */
export const help: Record<HelpGame, Help> = {
	...localFields("help"),
	// The supplied About text already covers the rules, so only the gaps are here.
	"manic-minute": {
		title: "Before you play Manic Minute",
		players: "3 or more. The scoreboard holds 10.",
		equipment: "One phone in the middle of the table",
		faqs: [
			[
				"Does the clock restart when someone takes over?",
				"No. They keep the same topic and only have to talk for the time that’s left.",
			],
			["What if the vote on a bell is tied?", "A tie goes to the speaker. They carry on from where the clock stopped."],
			[
				"How do we keep score?",
				"Add your names under Groups & scores. After each round, tap whoever won the card and they get a point. You can also play without a scoreboard.",
			],
			[
				"When does the game end?",
				"Whenever you like. There’s no target score, so agree on a stopping point. Whoever has the most cards wins.",
			],
			["Can we skip a card?", "Yes. If nobody likes either topic, tap Skip this card before you start."],
			[
				"What if someone gets a call during a round?",
				"Leaving the page pauses the timer. Come back and tap Resume to keep going with the time that was left.",
			],
		],
	},
	mafia: {
		title: "How to play Mafia",
		players: "5 to 50",
		equipment: "One phone with the volume up",
		lead: "A few of you are secretly Mafia. Everyone else has to work out who before it’s too late.",
		steps: [
			[
				"Take a secret role",
				"Pass the phone around. Hold the screen to see your card, let go to hide it, then hand the phone on.",
			],
			[
				"Close your eyes",
				"The phone calls each role in turn. On the first night the Mafia only find each other. After that they choose a victim every night.",
			],
			[
				"Talk, then point",
				"Everyone still in the game argues it out. Count to three and point. The player with the most fingers is out.",
			],
			[
				"Repeat until a side wins",
				"The Town wins when every Mafia is out. The Mafia win when they equal or outnumber the other living players.",
			],
		],
		faqs: [
			[
				"Do we need a narrator?",
				"No. In Auto the phone narrates the first night, so everyone gets a role. The first player voted out then runs the rest of the game. If you’d rather have a person from the start, choose Human in setup.",
			],
			[
				"How many Mafia should we have?",
				"Setup picks a number for you. That’s one Mafia for 5 to 8 players and two for 9 or 10. Bigger groups get more, and you can change it.",
			],
			[
				"Which roles can we add?",
				"Detective, Doctor, Jester, Vigilante, Godfather and Bodyguard. If it’s your first game, start with Mafia and Civilians. Add a Detective once you have seven players.",
			],
			[
				"What if the vote is tied?",
				"Let the tied players speak once more, then vote between just them. In Auto, the first vote has to send someone out.",
			],
			[
				"Can we stop and come back?",
				"Yes. The game stays on this phone for 24 hours after your last move. Open it again and tap Resume game.",
			],
			[
				"Does it work offline?",
				"Yes, once this phone has opened the game online and finished saving it. Try it in airplane mode before you leave home.",
			],
		],
	},
	"night-shift": {
		title: "How to play Night Shift",
		players: "5 to 10",
		equipment: "One phone and seats in a circle",
		lead: "Guards are protecting a museum. Some of them are thieves. The first side to take three galleries wins.",
		steps: [
			[
				"Learn your side",
				"Pass the phone around and check your role alone. Thieves see each other’s names. Guards don’t learn anything about anyone else.",
			],
			[
				"Build two crews",
				"The lead picks Crew A. The next player clockwise copies it and swaps one person to make Crew B.",
			],
			["Vote by hand", "Talk it over and count down. Raise one hand for Crew A or two for Crew B."],
			[
				"Send the winning crew",
				"Each crew member takes the phone in private. Guards have to guard. Thieves can guard or steal, and one theft is enough to take the gallery.",
			],
		],
		faqs: [
			[
				"How many thieves are there?",
				"Two with 5 to 7 players, and three with 8 to 10. Crews have two people with 5 or 6 players, and three with 7 or more.",
			],
			["What if the vote is tied?", "Crew A goes. One of the two crews always does the job, so no round is wasted."],
			["Does anyone get knocked out?", "No. Everyone plays until one side has three galleries, which takes 3 to 5 rounds."],
			[
				"Why would a thief choose to guard?",
				"To look trustworthy. A safe gallery is a point for the guards, but it can get a thief onto a crew that matters more.",
			],
			[
				"Can we look back at earlier rounds?",
				"That’s up to you. In Settings, choose Memory to hide past rounds, Optional to tuck them away or Visible to keep them on screen. It applies to your next game.",
			],
			[
				"Does it work offline?",
				"Yes. Open the game online first and wait for “Ready to play offline” to appear under the menu.",
			],
		],
	},
	impostor: {
		title: "How to play Impostor",
		players: "3 to 12",
		equipment: "One phone to pass around, or a phone each",
		lead: "Everyone at the table knows the secret except the impostor, who has to bluff. Work out who’s faking it.",
		steps: [
			[
				"Look in secret",
				"Pass the phone around. Hold the button to see your card, let go to hide it, then hand the phone on.",
			],
			[
				"Clue or answer",
				"With a secret word, take turns saying one word that hints at it. With a secret question, type your answer in private and the phone shows them all together.",
			],
			["Talk it over", "Ask people to explain themselves. The vaguest clue or the oddest answer is a good place to start."],
			[
				"Vote",
				"Count to three and point, or vote in secret. In a word round, impostors who are all caught get one guess at the word. If they’re right, they win anyway.",
			],
		],
		faqs: [
			[
				"How do we keep score?",
				"Catch every impostor and each crew member gets a point. Miss one and each impostor gets two.",
			],
			[
				"How many impostors are there?",
				"One for 3 to 6 players and two from 7 up. You can change it under Change the rules, but the impostors are always outnumbered. They aren’t told about each other.",
			],
			[
				"Does the impostor know it’s them?",
				"With a word, yes. With a question, you choose. They can get a different question and not know, or get no question and have to bluff.",
			],
			[
				"What if the vote is tied?",
				"Nobody in the tie is accused. When you point, you can talk it out and point again first.",
			],
			[
				"Can we use our own words and questions?",
				"Yes. Add them under Change the rules when you’re sharing one phone. You can mix them in or play with only yours.",
			],
			[
				"What if someone gets a call or the phone locks?",
				"Secrets hide right away. Open the game again and tap Resume round to pick up on the same turn.",
			],
			[
				"Does it work offline?",
				"Sharing one phone does. Open the game online first and wait for “One-phone play is ready offline” to appear. Separate phones need an internet connection.",
			],
		],
	},
	paircast: {
		title: "How to play Paircast",
		players: "4 or more",
		equipment: "At least 3 phones and an internet connection",
		lead: "Two teams share one board of words. Each team’s operator knows which words belong to whom and has one clue to point the way.",
		steps: [
			[
				"Open a room",
				"One person creates it and everyone else scans the QR code. Split into Red and Blue, with one operator on each team.",
			],
			[
				"Give a clue",
				"Each operator thinks of one word and a number, such as “night, 2.” When both are ready, they say their clues aloud.",
			],
			[
				"Guess together",
				"Both teams pick at the same time, starting with the word they’re surest about. You can pick fewer words than the number.",
			],
			[
				"Open the board",
				"Your team’s words score a point each. A wrong word ends your list, and a hazard cancels all of it. The first team to five points wins.",
			],
		],
		faqs: [
			[
				"What if we don’t have enough phones?",
				"The two operators need their own. Everyone else can share a third. The host sets it as the Pass-around device in the lobby.",
			],
			[
				"Can we put the board on a TV?",
				"Yes. Open this page on the TV or a connected laptop and choose Open a room screen. Everyone then joins from their phones.",
			],
			[
				"How long is each turn?",
				"You get 60 seconds for clues and another 60 for guesses. The host can change the timer or turn it off in the lobby.",
			],
			[
				"What if both teams reach five together?",
				"The higher score wins. If the scores are equal, it’s a draw.",
			],
			[
				"What if someone loses connection?",
				"Open the room link again in the same browser. You’ll be back in the same seat.",
			],
			["Do we need accounts?", "No. Type a nickname and you’re in."],
		],
	},
};
