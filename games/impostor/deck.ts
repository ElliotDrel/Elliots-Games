/** Shown to everyone, so an impostor who has to go first still has something to work with. */
export const words: Record<string, string> = {
  Food: "Pizza, Sushi, Pancakes, Popcorn, Watermelon, Burrito, Ice cream, Garlic bread, Cheeseburger, Pickle, Spaghetti, Birthday cake, Hot sauce, Peanut butter, Avocado, Croissant, Lollipop, Omelette",
  Animals:
    "Penguin, Octopus, Giraffe, Hedgehog, Shark, Flamingo, Sloth, Raccoon, Goldfish, Kangaroo, Peacock, Bat, Camel, Owl, Lobster, Panda, Snail, Horse",
  Places:
    "Airport, Library, Beach, Casino, Train station, Museum, Gym, Hotel, Farm, Cinema, Supermarket, Zoo, Lighthouse, Hospital, Car wash, Haunted house, Campsite, Ski resort",
  "Around the house":
    "Toaster, Pillow, Ladder, Mirror, Vacuum cleaner, Doorbell, Candle, Fridge, Bathtub, Remote control, Umbrella, Scissors, Alarm clock, Washing machine, Curtains, Toothbrush, Stapler, Couch",
  Jobs: "Pilot, Firefighter, Magician, Lifeguard, Astronaut, Chef, Judge, Hairdresser, Plumber, Spy, Teacher, Detective, Referee, Farmer, Dentist, Tattoo artist, Clown, Beekeeper",
  Activities:
    "Bowling, Karaoke, Yoga, Fishing, Surfing, Chess, Skydiving, Knitting, Ice skating, Baking, Camping, Boxing, Gardening, Hide and seek, Mini golf, Scuba diving, Juggling, Ballet",
  Things:
    "Volcano, Rainbow, Pirate ship, Submarine, Trampoline, Snowman, Passport, Bagpipes, Robot, Treasure map, Tent, Skateboard, Fireworks, Telescope, Hot air balloon, Trophy, Drum kit, Dinosaur",
  Occasions:
    "Wedding, First date, Job interview, Halloween, Road trip, Graduation, Snow day, Family reunion, New Year's Eve, Moving day, Sleepover, Picnic, Exam, Concert, Power cut, Barbecue, Traffic jam, Birthday party",
};

/** The two questions want the same kind of answer, so a mismatched one is odd rather than absurd. */
export const questions: Record<string, [question: string, impostors: string][]> = {
  "a number": [
    ["How many hours of sleep do you need?", "How many cups of coffee is too many in a day?"],
    ["How many pairs of shoes do you own?", "How many people would you invite to your birthday?"],
    ["How many slices of pizza can you eat?", "How many pets would be too many?"],
    ["How many times have you moved house?", "How many countries have you visited?"],
    ["What age do you think is old?", "What temperature is too hot, in Fahrenheit?"],
    ["How many minutes late is rude?", "How many minutes should a shower take?"],
    ["How many unread messages do you have?", "How many photos are on your phone?"],
    ["How many days could you go without your phone?", "How many days should a vacation last?"],
    [
      "What would you pay for a concert ticket, in dollars?",
      "What would you pay for shoes, in dollars?",
    ],
    ["How many alarms do you set in the morning?", "How many times do you snack in a day?"],
  ],
  "someone at this table": [
    ["Who would survive a zombie apocalypse?", "Who would win a game show?"],
    ["Who is most likely to be late?", "Who is most likely to get lost?"],
    ["Who would you call to bail you out of jail?", "Who would you bring on a road trip?"],
    ["Who would be the worst roommate?", "Who would you never let cook dinner?"],
    ["Who is most likely to become famous?", "Who tells the best stories?"],
    ["Who would cry first at a movie?", "Who gives the best advice?"],
    ["Who would make the best spy?", "Who would make the best teacher?"],
    ["Who would laugh at a funeral?", "Who would forget their own birthday?"],
  ],
  "a food or drink": [
    ["What would you eat for your last meal?", "What do you order when you're hungover or sick?"],
    ["What food do you hate?", "What food did you eat most as a kid?"],
    ["What pizza topping should be banned?", "What do you always put on a sandwich?"],
    ["What snack do you buy for a road trip?", "What snack do you buy at the movies?"],
    ["What would you bring to a potluck?", "What would you cook to impress a date?"],
    ["What do you eat straight from the container?", "What do you eat for breakfast?"],
  ],
  "a place": [
    ["Where would you hide from the police?", "Where would you go for a quiet afternoon?"],
    ["Where would you go on a dream vacation?", "Where would you never want to live?"],
    ["Where is the worst place to fall asleep?", "Where is the worst place for a first date?"],
    ["Where would you hide a treasure?", "Where do you lose your keys?"],
    ["Where would you hate to be stuck for a day?", "Where do you go to clear your head?"],
  ],
  "an object": [
    ["What would you grab if your house was on fire?", "What do you take everywhere with you?"],
    ["What would you bring to a desert island?", "What would you bring camping?"],
    ["What is the worst birthday gift?", "What is the worst thing to step on barefoot?"],
    ["What would you use to fight a bear?", "What would you use to open a stuck jar?"],
    ["What do you own too many of?", "What did you last buy online?"],
    ["What would you steal from a hotel room?", "What would you borrow from a neighbor?"],
  ],
  "an animal": [
    ["What animal would you like to be?", "What animal would you hate to find in your kitchen?"],
    ["What animal would make the worst pet?", "What animal would win a race?"],
    ["What animal do you act like in the morning?", "What animal is the cutest?"],
    ["What animal would you ride to work?", "What animal would you never go near?"],
  ],
  "a few words": [
    ["What would you do with a day off?", "What did you want to be as a kid?"],
    ["What is your worst habit?", "What is the first thing you do in the morning?"],
    ["What chore do you hate most?", "What are you doing this weekend?"],
    ["What superpower would you choose?", "What talent do you wish you had?"],
    ["What is the best excuse for leaving a party?", "What is the best excuse for being late?"],
    ["What would get you fired?", "What would get you kicked out of a library?"],
    ["What are you irrationally afraid of?", "What do you find annoying about flying?"],
    ["What would you do first as president?", "What would you do first after winning the lottery?"],
  ],
};
