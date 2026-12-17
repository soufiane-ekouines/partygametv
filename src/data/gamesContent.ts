export interface TriviaQuestion {
  category: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  funFact: string;
}

export interface WhoKnowsPrompt {
  questionTemplate: string;
  options: [string, string, string, string];
}

export interface WouldYouRatherPrompt {
  category: string;
  optionA: string;
  optionB: string;
}

export interface CharadesPrompt {
  word: string;
  category: string;
}

export interface WordBattlePrompt {
  category: string;
  letters: string[];
}

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    category: 'Science & Space',
    question: 'Which planet in our solar system spins clockwise on its axis?',
    options: ['Mars', 'Venus', 'Neptune', 'Mercury'],
    correctIndex: 1,
    funFact: 'Venus rotates backward compared to most planets, so the sun rises in the west!',
  },
  {
    category: 'Pop Culture',
    question: 'In Pixar’s "Ratatouille", what is the name of the little chef rat?',
    options: ['Linguini', 'Emile', 'Remy', 'Gusteau'],
    correctIndex: 2,
    funFact: 'Patton Oswalt voiced Remy in the 2007 Academy Award-winning film.',
  },
  {
    category: 'Food & Drink',
    question: 'Which fruit was originally called a "Chinese gooseberry" before being renamed?',
    options: ['Kiwi', 'Lychee', 'Dragonfruit', 'Passionfruit'],
    correctIndex: 0,
    funFact: 'New Zealand exporters renamed it kiwifruit in the 1950s after their national bird.',
  },
  {
    category: 'Geography',
    question: 'Which country has the longest coastline in the entire world?',
    options: ['Russia', 'Indonesia', 'Australia', 'Canada'],
    correctIndex: 3,
    funFact: 'Canada’s coastline stretches over 202,000 kilometers thanks to its thousands of islands.',
  },
  {
    category: 'Music',
    question: 'Which instrument does a "lutist" play?',
    options: ['Flute', 'Lute', 'Tuba', 'Harp'],
    correctIndex: 1,
    funFact: 'The lute was one of the most popular plucked string instruments of the Renaissance.',
  },
  {
    category: 'Nature',
    question: 'How many hearts does an octopus have?',
    options: ['1', '2', '3', '4'],
    correctIndex: 2,
    funFact: 'Two hearts pump blood to the gills, and the third circulates it to the rest of the body.',
  },
  {
    category: 'History',
    question: 'In which city was the Titanic built?',
    options: ['Liverpool', 'Belfast', 'Southampton', 'Glasgow'],
    correctIndex: 1,
    funFact: 'Harland and Wolff built the Titanic in Belfast, Northern Ireland, starting in 1909.',
  },
  {
    category: 'Cinema',
    question: 'Which animated film was the first to be nominated for a Best Picture Oscar?',
    options: ['The Lion King', 'Toy Story', 'Beauty and the Beast', 'Shrek'],
    correctIndex: 2,
    funFact: 'Disney’s Beauty and the Beast earned the historic nomination in 1992.',
  },
  {
    category: 'Everyday Tech',
    question: 'What does "HTTP" stand for at the start of web addresses?',
    options: [
      'HyperText Transfer Protocol',
      'High Tech Transmission Process',
      'Host Tracking Text Path',
      'Hybrid Terminal Transport Port',
    ],
    correctIndex: 0,
    funFact: 'Tim Berners-Lee proposed the protocol at CERN in 1989.',
  },
  {
    category: 'Sports',
    question: 'In bowling, what is the term for three consecutive strikes?',
    options: ['Hat Trick', 'Turkey', 'Eagle', 'Triple Crown'],
    correctIndex: 1,
    funFact: 'Back in the late 1800s, bowling alleys awarded an actual Thanksgiving turkey for three strikes!',
  },
  {
    category: 'World Wonders',
    question: 'Which ancient wonder was located in the city of Alexandria?',
    options: ['Hanging Gardens', 'Colossus of Rhodes', 'Great Lighthouse', 'Temple of Artemis'],
    correctIndex: 2,
    funFact: 'The Pharos of Alexandria guided sailors safely into port for over a thousand years.',
  },
  {
    category: 'Animals',
    question: 'Which mammal is capable of true sustained flight?',
    options: ['Flying Squirrel', 'Bat', 'Sugar Glider', 'Colugo'],
    correctIndex: 1,
    funFact: 'Bats are the only mammals that can actively flap and fly rather than just glide.',
  },
  {
    category: 'Food & Drink',
    question: 'What is the main ingredient in traditional Japanese miso soup?',
    options: ['Fermented soybeans', 'Seaweed paste', 'Rice vinegar', 'Sesame oil'],
    correctIndex: 0,
    funFact: 'Miso is fermented with salt and a fungus called koji for months or even years.',
  },
  {
    category: 'Board Games',
    question: 'In standard Monopoly, which property is the most expensive on the board?',
    options: ['Park Place', 'Boardwalk', 'Marvin Gardens', 'Pennsylvania Avenue'],
    correctIndex: 1,
    funFact: 'Boardwalk (or Mayfair in the UK edition) costs $400 and sits right before GO.',
  },
  {
    category: 'Language',
    question: 'Which letter is the only one that does not appear in any U.S. state name?',
    options: ['X', 'Z', 'Q', 'J'],
    correctIndex: 2,
    funFact: 'J appears in New Jersey, X in New Mexico and Texas, and Z in Arizona — only Q is missing!',
  },
  {
    category: 'Science',
    question: 'At what temperature are Celsius and Fahrenheit exactly equal?',
    options: ['0°', '-40°', '-32°', '100°'],
    correctIndex: 1,
    funFact: '-40°C is the exact same temperature as -40°F.',
  },
  {
    category: 'Movies',
    question: 'What color pill does Neo take in "The Matrix"?',
    options: ['Blue', 'Green', 'Red', 'Gold'],
    correctIndex: 2,
    funFact: 'Morpheus offers Neo the blue pill to stay asleep or the red pill to see the truth.',
  },
  {
    category: 'Mythology',
    question: 'Who is the Greek goddess of wisdom and strategic warfare?',
    options: ['Hera', 'Artemis', 'Athena', 'Aphrodite'],
    correctIndex: 2,
    funFact: 'Athena’s symbols include the owl and the olive tree.',
  },
  {
    category: 'Music',
    question: 'How many keys are on a standard full-size piano?',
    options: ['76', '84', '88', '92'],
    correctIndex: 2,
    funFact: 'There are 52 white keys and 36 black keys, totaling 88.',
  },
  {
    category: 'Ocean Life',
    question: 'Which sea creature holds hands while sleeping so they do not drift apart?',
    options: ['Sea Otter', 'Dolphin', 'Penguin', 'Seal'],
    correctIndex: 0,
    funFact: 'Sea otters also wrap themselves in kelp forests like a natural anchor.',
  },
];

export const WHO_KNOWS_WHO_PROMPTS: WhoKnowsPrompt[] = [
  {
    questionTemplate: 'If {player} won $1,000,000 tomorrow, what would they do first?',
    options: [
      'Book a luxury trip around the world',
      'Invest it quietly & tell nobody',
      'Throw an epic party for everyone here',
      'Buy their dream house or car immediately',
    ],
  },
  {
    questionTemplate: 'What is {player}’s ideal Friday night?',
    options: [
      'Cozy pajamas, takeout, and binge-watching',
      'Out at a loud restaurant or concert with friends',
      'Hosting board game night at home',
      'Spontaneous road trip or late-night adventure',
    ],
  },
  {
    questionTemplate: 'If {player} was stuck on a deserted island, what one comfort item would they bring?',
    options: [
      'An endless supply of coffee or tea',
      'A solar-powered music speaker',
      'A hammock and pillows',
      'Hot sauce and gourmet spices',
    ],
  },
  {
    questionTemplate: 'What kind of movie does {player} secretly love the most?',
    options: [
      'Cheesy romantic comedies',
      'Explosive action blockbusters',
      'Mind-bending thrillers & mysteries',
      'Animated family classics',
    ],
  },
  {
    questionTemplate: 'How does {player} usually react when running 15 minutes late?',
    options: [
      'Text "5 mins away!" while still getting dressed',
      'Sprint frantically and apologize ten times',
      'Show up totally calm with iced coffee in hand',
      'Never late — always arrives 10 minutes early',
    ],
  },
  {
    questionTemplate: 'If {player} opened a restaurant, what would it serve?',
    options: [
      'Authentic street tacos & spicy comfort food',
      'Artisanal brunch & pastries all day',
      'Wood-fired pizza & pasta',
      'Sushi & ramen bar',
    ],
  },
  {
    questionTemplate: 'What superpower would {player} pick without hesitating?',
    options: [
      'Teleportation to skip all traffic',
      'Reading people’s minds',
      'Stopping time for extra sleep',
      'Invisibility for sneaky fun',
    ],
  },
  {
    questionTemplate: 'When {player} orders food, how adventurous are they?',
    options: [
      'Always orders the exact same favorite dish',
      'Picks the weirdest item on the menu',
      'Orders three appetizers for the whole table',
      'Reads reviews for 20 minutes before deciding',
    ],
  },
  {
    questionTemplate: 'What is {player}’s most-used phone habit?',
    options: [
      'Has 47 browser tabs open at all times',
      'Replies to texts three days later',
      'Takes 50 photos of food and pets',
      'Plays mobile puzzle games at midnight',
    ],
  },
  {
    questionTemplate: 'If {player} went on a reality TV show, which one would they win?',
    options: [
      'A cooking competition show',
      'An outdoor survival challenge',
      'A trivia or game show',
      'A talent or comedy show',
    ],
  },
  {
    questionTemplate: 'How does {player} handle assembling flat-pack furniture?',
    options: [
      'Reads every single instruction twice',
      'Throws away the manual and wings it',
      'Asks someone else to do it while supervising',
      'Ends up with three mystery leftover screws',
    ],
  },
  {
    questionTemplate: 'What keeps {player} awake at 2:00 AM?',
    options: [
      'Watching random documentaries or videos',
      'Planning tomorrow’s schedule in detail',
      'Snacking in the kitchen quietly',
      'Nothing — asleep by 10:30 PM sharp',
    ],
  },
];

export const WOULD_YOU_RATHER_PROMPTS: WouldYouRatherPrompt[] = [
  {
    category: 'Superpowers',
    optionA: 'Be able to talk to all animals',
    optionB: 'Speak every human language fluently',
  },
  {
    category: 'Daily Life',
    optionA: 'Never have to wait in traffic or lines again',
    optionB: 'Never need more than 3 hours of sleep to feel fully rested',
  },
  {
    category: 'Food Chaos',
    optionA: 'Eat only spicy food for the rest of your life',
    optionB: 'Eat only sweet food for the rest of your life',
  },
  {
    category: 'Time & Travel',
    optionA: 'Travel 100 years into the past with no return',
    optionB: 'Travel 100 years into the future with no return',
  },
  {
    category: 'Living Room Dilemma',
    optionA: 'Always have someone watching over your shoulder while texting',
    optionB: 'Have every phone call automatically put on speakerphone',
  },
  {
    category: 'Adventure',
    optionA: 'Spend a year living in a luxury treehouse in the jungle',
    optionB: 'Spend a year living in a glass submarine under the ocean',
  },
  {
    category: 'Weird Magic',
    optionA: 'Every time you sneeze, confetti explodes out of your pockets',
    optionB: 'Every time you laugh, dramatic movie music plays out loud',
  },
  {
    category: 'Money & Luck',
    optionA: 'Find $50 in your pocket every Monday morning',
    optionB: 'Get free first-class flights anywhere, anytime',
  },
  {
    category: 'Tech Freeze',
    optionA: 'Give up music for an entire year',
    optionB: 'Give up movies and TV shows for an entire year',
  },
  {
    category: 'Social',
    optionA: 'Sing everything you say instead of speaking for a week',
    optionB: 'Dance everywhere instead of walking for a week',
  },
  {
    category: 'Weather',
    optionA: 'Live where it is always 75°F and sunny',
    optionB: 'Experience all four seasons with epic snowstorms and crisp autumns',
  },
  {
    category: 'Mystery',
    optionA: 'Know the exact date you will meet your best surprise',
    optionB: 'Have a personal chef cook any meal on demand forever',
  },
];

export const MOST_LIKELY_TO_PROMPTS: string[] = [
  'Who is most likely to survive a zombie apocalypse using pure luck?',
  'Who is most likely to text "On my way!" while still in the shower?',
  'Who is most likely to adopt five stray animals in one weekend?',
  'Who is most likely to accidentally become internet famous?',
  'Who is most likely to laugh during a super serious moment?',
  'Who is most likely to forget where they parked at the grocery store?',
  'Who is most likely to spend $100 on snacks before a 2-hour movie?',
  'Who is most likely to win a heated argument about completely trivial facts?',
  'Who is most likely to pack three suitcases for a two-day trip?',
  'Who is most likely to talk their way into a VIP backstage pass?',
  'Who is most likely to cry at a heartwarming dog food commercial?',
  'Who is most likely to start a group chat and mute it five minutes later?',
  'Who is most likely to beat everyone else at Mario Kart or Monopoly?',
  'Who is most likely to sleep through three loud alarms in a row?',
];

export const CHARADES_PROMPTS: CharadesPrompt[] = [
  { word: 'Making a giant pizza', category: 'Food & Kitchen' },
  { word: 'Swimming away from a shark', category: 'Action' },
  { word: 'T-Rex trying to make a bed', category: 'Funny Animal' },
  { word: 'Astronaut walking on the moon', category: 'Space' },
  { word: 'Parallel parking a huge truck', category: 'Everyday Life' },
  { word: 'Walking a stubborn dog in the wind', category: 'Pets' },
  { word: 'DJ dropping the beat at a club', category: 'Music' },
  { word: 'Eating super spicy tacos', category: 'Food & Kitchen' },
  { word: 'Taking a family photo with a timer', category: 'Everyday Life' },
  { word: 'Catching a giant fish in a rowboat', category: 'Outdoors' },
  { word: 'Trying to swat a mosquito in the dark', category: 'Funny Action' },
  { word: 'Ice skating for the very first time', category: 'Sports' },
  { word: 'Riding a roller coaster in the front row', category: 'Theme Park' },
  { word: 'Building flat-pack furniture without instructions', category: 'Everyday Life' },
  { word: 'Rock star playing an electric guitar solo', category: 'Music' },
  { word: 'Sneaking to the fridge at 3 AM', category: 'Funny Action' },
  { word: 'Tightrope walking over a canyon', category: 'Circus & Stunts' },
  { word: 'Juggling invisible bowling balls', category: 'Circus & Stunts' },
  { word: 'Singing opera in the shower', category: 'Music' },
  { word: 'Chasing a runaway shopping cart', category: 'Everyday Life' },
];

export const WORD_BATTLE_PROMPTS: WordBattlePrompt[] = [
  { category: 'Fruits or Vegetables', letters: ['A', 'B', 'C', 'M', 'P', 'S', 'T'] },
  { category: 'Countries of the World', letters: ['B', 'C', 'F', 'G', 'I', 'J', 'M', 'P', 'S'] },
  { category: 'Things in a Kitchen', letters: ['B', 'C', 'F', 'K', 'M', 'P', 'S', 'T'] },
  { category: 'Animals', letters: ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'L', 'M', 'P', 'S', 'T'] },
  { category: 'Movie or TV Titles', letters: ['A', 'B', 'D', 'F', 'G', 'H', 'M', 'S', 'T'] },
  { category: 'Foods You Eat at a Party', letters: ['B', 'C', 'D', 'N', 'P', 'S', 'T'] },
  { category: 'Things You Pack for Vacation', letters: ['B', 'C', 'H', 'P', 'S', 'T'] },
  { category: 'Sports or Games', letters: ['B', 'C', 'F', 'G', 'H', 'P', 'S', 'T'] },
  { category: 'Occupations & Jobs', letters: ['A', 'B', 'C', 'D', 'E', 'F', 'M', 'P', 'T'] },
  { category: 'Things That Are Cold', letters: ['G', 'I', 'M', 'P', 'S', 'W'] },
  { category: 'Musical Instruments or Genres', letters: ['B', 'C', 'D', 'F', 'G', 'J', 'P', 'R', 'S', 'T'] },
  { category: 'Things Found at the Beach', letters: ['B', 'C', 'F', 'S', 'T', 'U', 'W'] },
];
