// Plain data. lib/preview.ts reads it to make a card for every guide, so don't import that here.
export interface Guide {
  path: `/games/${"for" | "like"}/${string}`;
  group: "How many of you" | "What you have" | "Games you know";
  /** Short label for links. */
  label: string;
  title: string;
  description: string;
  intro: string;
  /** Best first. The reason is specific to this page. */
  picks: readonly (readonly [slug: string, why: string])[];
  /** Exact group size, so tests can check every pick fits. */
  players?: number;
  compare?: {
    other: string;
    ours: string;
    rows: readonly (readonly [topic: string, other: string, ours: string])[];
  };
  tips: { heading: string; items: readonly (readonly [title: string, text: string])[] };
}

export const guides: readonly Guide[] = [
  {
    path: "/games/for/3-players",
    group: "How many of you",
    label: "3 people",
    players: 3,
    title: "Party games for 3 people",
    description:
      "Games that still work with three friends and one phone, and how to keep votes fair when there are only three of you.",
    intro:
      "Most party games fall apart with three. There’s nobody to hide behind and every vote is two against one. These don’t need a crowd.",
    picks: [
      [
        "manic-minute",
        "One of you talks and two listen, so someone’s always ready to ring the bell. Turns come around fast.",
      ],
      [
        "impostor",
        "Two of you know the word and one doesn’t. You only have two suspects, so give clues that don’t make it obvious.",
      ],
    ],
    tips: {
      heading: "Making three work",
      items: [
        [
          "Ties happen",
          "In Manic Minute a tied vote goes to the speaker. If the speaker votes too, both listeners have to agree on a slip.",
        ],
        [
          "Waiting for a fourth?",
          "Start Manic Minute now. Anyone can join between cards without a new setup.",
        ],
        [
          "At four, things open up",
          "Paircast needs two teams of two. With five you can play Mafia and Night Shift.",
        ],
      ],
    },
  },
  {
    path: "/games/for/4-players",
    group: "How many of you",
    label: "4 people",
    players: 4,
    title: "Party games for 4 people",
    description:
      "What to play with four friends: a two-against-two word game, a sixty-second talking game and a quick bluffing game.",
    intro:
      "Four splits cleanly into two pairs, so this is the smallest group that can play in teams.",
    picks: [
      [
        "paircast",
        "Two against two. One of each pair gives the clue and the other guesses, so everybody is busy the whole round.",
      ],
      [
        "impostor",
        "Three people know the word and one is faking it. That’s enough doubt to argue about.",
      ],
      [
        "manic-minute",
        "Three people are listening for a slip while you talk. It only needs one phone.",
      ],
    ],
    tips: {
      heading: "Choosing between them",
      items: [
        [
          "Count your phones",
          "Paircast needs a phone for each operator and a third for the guessers to share. The others need one between you.",
        ],
        [
          "Swap partners",
          "In Paircast, change who gives the clues after each game. Being the operator is a different job.",
        ],
        [
          "One short for hidden teams",
          "Mafia and Night Shift both start at five. With four, one liar is too easy to corner.",
        ],
      ],
    },
  },
  {
    path: "/games/for/5-players",
    group: "How many of you",
    label: "5 people",
    players: 5,
    title: "Party games for 5 people",
    description:
      "Five is enough for secret roles. See how Night Shift, Mafia and the rest play with exactly five people.",
    intro:
      "Five is where secret teams start to work. It’s also an awkward number for even teams, so start with the games that don’t need them.",
    picks: [
      [
        "night-shift",
        "Two thieves against three guards, with two people on each crew. Nobody is knocked out, which matters when there are only five of you.",
      ],
      [
        "impostor",
        "Four people know the word and one doesn’t. Rounds are short, so everyone gets a turn at bluffing.",
      ],
      ["paircast", "Play three against two. The bigger team has two guessers to agree on a list."],
      [
        "mafia",
        "One Mafia against four. The Town can survive one wrong vote, but not two, so games are short and tense.",
      ],
      ["manic-minute", "Four people are listening for a slip while you talk."],
    ],
    tips: {
      heading: "With exactly five",
      items: [
        [
          "Keep everyone in",
          "In Mafia, someone is out after the first vote. With five that’s a fifth of the table, so pick Night Shift if you’d hate to sit out.",
        ],
        [
          "Skip the extra roles",
          "Mafia adds a Detective by default at seven. Below that, one Mafia and four Civilians is plenty.",
        ],
        [
          "If someone leaves",
          "Four can’t start Mafia or Night Shift. Switch to Paircast, Impostor or Manic Minute.",
        ],
      ],
    },
  },
  {
    path: "/games/for/6-players",
    group: "How many of you",
    label: "6 people",
    players: 6,
    title: "Party games for 6 people",
    description:
      "Six friends and nothing planned? Compare team games and secret-role games, with the exact teams you’d get at six.",
    intro:
      "Six makes two even teams, and it’s enough for proper secrets. Every game here works, so choose by mood.",
    picks: [
      [
        "paircast",
        "Three against three. Each operator has two guessers, so there’s a real conversation about which word to pick first.",
      ],
      [
        "night-shift",
        "Two thieves against four guards. Crews have two people, so one theft leaves only two suspects.",
      ],
      [
        "impostor",
        "Five people know the word and one doesn’t. Good for ten minutes before food arrives.",
      ],
      [
        "mafia",
        "One Mafia against five. It works, but at seven you also get a Detective, which gives the Town more to go on.",
      ],
      ["manic-minute", "Easy to dip in and out of, and it needs no teams at all."],
    ],
    tips: {
      heading: "Pick by mood",
      items: [
        [
          "You want to lie",
          "Night Shift. The thieves know each other and nobody gets knocked out.",
        ],
        ["You want to be clever", "Paircast. Find one word that links three others."],
        [
          "You want noise",
          "Manic Minute. Someone is always talking and someone is always objecting.",
        ],
      ],
    },
  },
  {
    path: "/games/for/8-players",
    group: "How many of you",
    label: "8 people",
    players: 8,
    title: "Party games for 8 people",
    description:
      "Games that keep eight people busy at one table, with the teams, crews and roles you’d get with eight.",
    intro:
      "With eight, the danger is half the table waiting for a turn. These keep everybody talking at the same time.",
    picks: [
      [
        "night-shift",
        "Three thieves against five guards, with crews of three. A robbed gallery leaves three suspects, and nobody is ever out.",
      ],
      [
        "mafia",
        "One Mafia, one Detective and six Civilians by default. The Town can get two votes wrong and still win.",
      ],
      [
        "paircast",
        "Four against four. Both teams guess at once, so there’s no sitting through the other side’s turn.",
      ],
      [
        "impostor",
        "Six of you know the word and two don’t. The impostors aren’t told about each other, so they might end up accusing each other.",
      ],
      ["manic-minute", "You might not get to speak every round, but you can always ring the bell."],
    ],
    tips: {
      heading: "Keeping eight people together",
      items: [
        [
          "Sit in a circle",
          "Night Shift passes the lead clockwise and Mafia needs everyone to see each other point.",
        ],
        [
          "Give Paircast a screen",
          "Open the room on a TV or laptop so four guessers aren’t crowding one phone.",
        ],
        [
          "Expecting more?",
          "Night Shift stops at 10 and Impostor at 12. Mafia takes up to 50, so it’s the safe choice if people keep arriving.",
        ],
      ],
    },
  },
  {
    path: "/games/for/large-groups",
    group: "How many of you",
    label: "Big groups",
    players: 20,
    title: "Party games for large groups",
    description:
      "Games for 11 to 50 people in one room, with how many Mafia you need at each size and how to run it without a narrator.",
    intro:
      "Past ten people, anything where you take turns gets slow. You want a game where the whole room acts at once.",
    picks: [
      [
        "mafia",
        "Built for this. It takes 5 to 50 people, and one phone deals the roles and narrates the first night out loud.",
      ],
      [
        "paircast",
        "Split the room in two. Put the board on a TV and let each side argue over its list.",
      ],
      [
        "manic-minute",
        "There’s no upper limit on listeners. Only a few people will get to speak, so it’s better as a warm-up.",
      ],
    ],
    tips: {
      heading: "Running a big game of Mafia",
      items: [
        [
          "How many Mafia",
          "Setup suggests three for 11 or 12 people, five for 15, six for 20 and ten for 30. You can change it.",
        ],
        [
          "Dealing takes a while",
          "Everyone has to hold the phone and look. Start passing it before the last few people sit down.",
        ],
        [
          "Make sure the back can hear",
          "Turn the volume all the way up or connect a speaker. The phone has to wake each role by voice.",
        ],
        [
          "Up to 12 people",
          "Impostor also fits, and it’s much faster. Above that, stick with Mafia or split into two tables.",
        ],
      ],
    },
  },
  {
    path: "/games/for/one-phone",
    group: "What you have",
    label: "One phone",
    title: "Games to play with friends on one phone",
    description:
      "Party games where the whole table shares one phone. See when you pass it, when it stays put and how to keep secrets safe.",
    intro:
      "You don’t need everyone to download something. One person opens the game and the table shares it. What the phone does is different in each one.",
    picks: [
      [
        "manic-minute",
        "The phone stays in the middle. It’s the timer and the bell, so put it where everyone can reach.",
      ],
      [
        "mafia",
        "Pass it once so everyone can see a role, then leave it on the table with the volume up while it narrates.",
      ],
      [
        "night-shift",
        "Pass it to learn your side, then again every round so the crew can guard or steal in private.",
      ],
      [
        "impostor",
        "Pass it once to see the word. After that the phone stays down and the game happens out loud.",
      ],
    ],
    tips: {
      heading: "Passing one phone without spoiling the game",
      items: [
        [
          "Hide it before you hand it over",
          "Mafia only shows your card while you hold the screen. Let go before you pass it on.",
        ],
        [
          "Turn on Do Not Disturb",
          "A message banner is a bad surprise when somebody else is holding your phone.",
        ],
        [
          "Charge it first",
          "The screen stays busy for the whole game. Use whichever phone has the most battery.",
        ],
        [
          "Everyone takes the same time",
          "If you have nothing to do in private, wait a moment before passing. Handing it over instantly gives you away.",
        ],
      ],
    },
  },
  {
    path: "/games/for/own-phones",
    group: "What you have",
    label: "A phone each",
    title: "Party games where everyone uses their own phone",
    description:
      "Join a room by QR code and play in person with a phone each. No app or account, and what to do if someone’s battery dies.",
    intro:
      "With a phone each, everybody can make a secret choice at the same moment. You’re still in the same room, looking at each other most of the time.",
    picks: [
      [
        "paircast",
        "Both teams choose at the same time on their own screens, then the board opens for everyone. It needs at least three phones.",
      ],
      [
        "impostor",
        "Everyone checks their word at once, with no passing. In Questions, you all type your answers in private too.",
      ],
    ],
    tips: {
      heading: "Before you share the code",
      items: [
        [
          "Nobody installs anything",
          "The QR code opens a web page. Type a nickname and you’re in.",
        ],
        [
          "Everyone needs a connection",
          "Mobile data and Wi-Fi both work, and you don’t have to be on the same network.",
        ],
        [
          "Not enough phones?",
          "In Paircast the operators need their own, and everybody else can share one. Impostor can switch to a single phone.",
        ],
      ],
    },
  },
  {
    path: "/games/for/no-internet",
    group: "What you have",
    label: "No internet",
    title: "Party games that work without internet",
    description:
      "Games for a cabin, a campsite or a flight. How to save each one to your phone before you leave and test that it works.",
    intro:
      "These run on the phone itself. Open the game once while you’re online so it can save, and it keeps working when the signal goes.",
    picks: [
      [
        "mafia",
        "The narrator’s voice is saved too, so it still runs the first night. A campfire is the best place for it.",
      ],
      [
        "night-shift",
        "Wait for “Ready to play offline” under the menu before you go. Then you can play as many heists as you like.",
      ],
      [
        "manic-minute",
        "The topics, timer and bell are all on the phone. It’s easy in a car or a tent.",
      ],
      [
        "impostor",
        "Choose one phone instead of separate phones, and it doesn’t need a connection.",
      ],
    ],
    tips: {
      heading: "Before you lose signal",
      items: [
        [
          "Open the game itself",
          "Visiting this page isn’t enough. Open each game you want and give it a moment to finish saving.",
        ],
        [
          "Test it in airplane mode",
          "Turn it on, close the browser completely and open the game again. Do this at home.",
        ],
        [
          "Use the same browser",
          "The game is saved in the browser you opened it with. A private window won’t keep it.",
        ],
        [
          "Leave Paircast for later",
          "It connects several phones to one room, so it always needs internet.",
        ],
      ],
    },
  },
  {
    path: "/games/for/no-equipment",
    group: "What you have",
    label: "No equipment",
    title: "Party games with no equipment",
    description:
      "No cards, board, dice or pens. What a phone replaces in each party game, and what you can still play without one.",
    intro:
      "No box, no missing pieces and nothing to shuffle. Your phone stands in for whatever the game would normally need.",
    picks: [
      ["mafia", "Replaces the deck of role cards and the person who has to sit out and narrate."],
      ["manic-minute", "Replaces the topic cards, the sand timer and the bell."],
      [
        "impostor",
        "Replaces the slips of paper, and the person who’d have to write the word and not play.",
      ],
      [
        "night-shift",
        "Replaces the role cards and the secret mission cards. Votes are just raised hands.",
      ],
      ["paircast", "Replaces the board, the word cards and the key only operators can see."],
    ],
    tips: {
      heading: "If the phone dies too",
      items: [
        [
          "Mafia",
          "Fold up slips of paper with roles on them and choose somebody to narrate. They call each role with everyone’s eyes closed.",
        ],
        [
          "Manic Minute",
          "Take turns naming topics and use any clock with a second hand. Slap the table instead of ringing a bell.",
        ],
        [
          "Impostor",
          "One person writes the word on all the slips but one, mixes them up and sits the round out.",
        ],
      ],
    },
  },
  {
    path: "/games/like/codenames",
    group: "Games you know",
    label: "Codenames",
    title: "Games like Codenames to play on your phones",
    description:
      "Paircast is a free team word game for people who like Codenames. See what’s the same, what’s different and which to play tonight.",
    intro:
      "If you like finding one word that ties three others together, start with Paircast. The biggest difference is that both teams play at once.",
    picks: [
      [
        "paircast",
        "Two teams, one-word clues and a grid of words, without waiting for the other side.",
      ],
      [
        "impostor",
        "Also about choosing a careful one-word clue, except this time you don’t know who’s with you.",
      ],
      ["manic-minute", "For the friends who’d rather talk than think. It also works with three."],
    ],
    compare: {
      other: "Codenames",
      ours: "Paircast",
      rows: [
        ["Turns", "One team at a time", "Both teams give clues, then both guess, at once"],
        ["Board", "25 words", "16 words, or 9 to 36 if you change it"],
        ["Wrong guess", "Your turn ends", "Your list stops there"],
        [
          "The word to avoid",
          "The assassin loses you the game",
          "The hazard cancels your guesses that round",
        ],
        ["To win", "Find all your words first", "Reach five points first"],
        ["You need", "The box, or its website", "At least three phones and internet"],
      ],
    },
    tips: {
      heading: "If you already play Codenames",
      items: [
        [
          "Order matters",
          "You lock in a list before anything is revealed. Put the word you’re surest about first, because a wrong one stops everything after it.",
        ],
        [
          "There’s no bonus guess",
          "You can’t go back for a word you missed last round without a new clue pointing to it.",
        ],
        [
          "Silence is easier",
          "Both operators are busy at the same time, so nobody is watching your face for a hint.",
        ],
      ],
    },
  },
  {
    path: "/games/like/the-resistance",
    group: "Games you know",
    label: "The Resistance",
    title: "Games like The Resistance and Avalon",
    description:
      "Night Shift is a free one-phone game for people who like The Resistance. Compare the teams, votes and missions side by side.",
    intro:
      "Hidden traitors, public votes and a mission that somebody sabotaged. Night Shift keeps all of that and always sends a crew.",
    picks: [
      [
        "night-shift",
        "The closest match. Vote between two crews, then find out if somebody on the winning one stole.",
      ],
      ["mafia", "More story and more shouting. Pick it when you have more than ten people."],
      ["impostor", "The same suspicion in a few minutes, starting from three people."],
    ],
    compare: {
      other: "The Resistance",
      ours: "Night Shift",
      rows: [
        ["Players", "5 to 10", "5 to 10"],
        ["The vote", "Approve or reject one team", "Choose between two crews"],
        ["If the vote fails", "The next leader tries again", "It can’t. A tie sends Crew A"],
        ["Team size", "Changes from mission to mission", "The same every round"],
        ["To win", "Three missions", "Three galleries"],
        ["You need", "The box", "One phone"],
      ],
    },
    tips: {
      heading: "If you already play The Resistance",
      items: [
        [
          "Watch the swap",
          "The second player copies Crew A and changes one person. Who they remove says as much as who they add.",
        ],
        [
          "Every vote counts",
          "Nobody can stall by rejecting teams, so a game takes three to five rounds.",
        ],
        [
          "No special roles",
          "There’s no Merlin or Percival. Everyone’s either a guard or a thief, which makes it easier to teach.",
        ],
      ],
    },
  },
  {
    path: "/games/like/werewolf",
    group: "Games you know",
    label: "Werewolf",
    title: "Games like Werewolf that run themselves",
    description:
      "Play Mafia, the game Werewolf is based on, with your phone as the narrator. Plus faster games where nobody is knocked out.",
    intro:
      "Werewolf is Mafia with a different story, so you already know how to play. Here the phone deals the roles and opens the first night, so nobody has to sit out to start.",
    picks: [
      ["mafia", "The same nights, votes and accusations. It suggests roles for 5 to 50 people."],
      [
        "night-shift",
        "Keeps the hidden traitors and drops the eliminations. Everyone plays to the end.",
      ],
      [
        "impostor",
        "One liar and one round of clues. Good when you don’t have time for a whole village.",
      ],
    ],
    compare: {
      other: "Werewolf",
      ours: "Mafia",
      rows: [
        ["The hidden team", "Werewolves", "Mafia"],
        ["Learns someone’s side", "Seer", "Detective"],
        ["Saves someone at night", "Doctor or Bodyguard", "Doctor or Bodyguard"],
        ["Wants to be voted out", "Tanner", "Jester"],
        ["Runs the first night", "A moderator who doesn’t play", "The phone"],
        ["Runs the rest", "The same moderator", "The first player voted out"],
      ],
    },
    tips: {
      heading: "If you already run Werewolf",
      items: [
        [
          "You can still narrate",
          "Choose Human in setup and one person runs the whole game from the phone.",
        ],
        [
          "Being out first isn’t so bad",
          "In Auto, that player becomes the narrator. They see everything from then on.",
        ],
        [
          "Role names vary",
          "Werewolf sets use different names for similar jobs. Read each role once before you add it.",
        ],
      ],
    },
  },
  {
    path: "/games/like/just-a-minute",
    group: "Games you know",
    label: "Just a Minute",
    title: "Games like Just a Minute",
    description:
      "Manic Minute is a one-phone talking game for people who like the BBC radio show Just a Minute. Compare the challenges and scoring.",
    intro:
      "Talk for sixty seconds without hesitating, repeating yourself or changing the subject. If you’ve shouted at the radio, it’s your turn.",
    picks: [
      [
        "manic-minute",
        "The same idea for your own table, with topics, a timer and a bell on one phone.",
      ],
      ["impostor", "Also about what you say out loud, but every word can give you away."],
      ["paircast", "For people who like words more than speeches. It needs four of you."],
    ],
    compare: {
      other: "Just a Minute",
      ours: "Manic Minute",
      rows: [
        [
          "You can’t",
          "Hesitate, repeat or deviate",
          "Stutter, stop, repeat yourself or go off topic",
        ],
        ["Who decides", "The chair", "Everyone votes, and a tie goes to the speaker"],
        ["After a right call", "The challenger takes over", "Whoever rang takes over"],
        ["Points", "For good challenges and for finishing", "Only for talking when time runs out"],
      ],
    },
    tips: {
      heading: "House rules worth agreeing on",
      items: [
        [
          "Small words are safe",
          "Decide that “the” and “and” don’t count as repeats, or nobody gets past five seconds.",
        ],
        [
          "How long is a pause?",
          "Two seconds is generous. One is brutal. Choose before the first card.",
        ],
        [
          "Save your bell",
          "Whoever is talking at the end wins the card, so a good call with five seconds left is worth more than an early one.",
        ],
      ],
    },
  },
  {
    path: "/games/like/spyfall",
    group: "Games you know",
    label: "Spyfall",
    title: "Games like Spyfall for one phone",
    description:
      "Impostor is a free game for people who like Spyfall. Everyone knows the secret but one. Compare how each game hides it.",
    intro:
      "One person at the table has no idea what everybody’s talking about, and they’re nodding along. Impostor does it with words and questions instead of places.",
    picks: [
      [
        "impostor",
        "The closest match. Clues or answers replace the questioning, so rounds go faster.",
      ],
      [
        "night-shift",
        "Two or three traitors who know each other, and evidence that builds over several rounds.",
      ],
      ["mafia", "For more people and more drama. It takes up to 50."],
    ],
    compare: {
      other: "Spyfall",
      ours: "Impostor",
      rows: [
        ["The secret", "A location", "A word, or a question you each answer"],
        [
          "What the odd one out sees",
          "That they’re the spy",
          "That they’re the impostor, or a different question",
        ],
        ["How you probe", "Ask each other questions", "Give clues or reveal your answers together"],
        ["You need", "The box", "One phone, or a phone each with internet"],
      ],
    },
    tips: {
      heading: "If you already play Spyfall",
      items: [
        [
          "Start with words",
          "It’s closest to what you know. Try questions once everyone is comfortable bluffing.",
        ],
        [
          "Clear isn’t always good",
          "A clue that’s too obvious tells the impostor the word. Aim for one only an insider would understand.",
        ],
        [
          "You might not know it’s you",
          "In Questions, the impostor can get a different question. If your answer sounds odd next to the others, start bluffing.",
        ],
      ],
    },
  },
];

export const guideAt = (path: string) => guides.find((guide) => guide.path === path);
/** The guides that rank a game highest. */
export const guidesFor = (slug: string) =>
  [0, 1].flatMap((rank) => guides.filter(({ picks }) => picks[rank][0] === slug)).slice(0, 4);
export const guideGroups = ["How many of you", "What you have", "Games you know"] as const;
export const topics = (kind: "for" | "like") =>
  guides
    .filter(({ path }) => path.startsWith(`/games/${kind}/`))
    .map(({ path }) => path.slice(`/games/${kind}/`.length));
