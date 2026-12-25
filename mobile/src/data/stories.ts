export type MoodKey = 'warm' | 'mystery' | 'joy' | 'sad' | 'storm' | 'vintage';

export type Mood = {
  key: MoodKey;
  label: string;
  note: string;
  /** Atmospheric background gradient behind the page. */
  bg: [string, string, string];
  glow: string;
  accent: string;
  /** Paper + ink for the reading page itself. */
  paper: string;
  ink: string;
  highlight: string;
};

export const MOODS: Record<MoodKey, Mood> = {
  warm: {
    key: 'warm', label: 'Golden hour', note: 'Warm sunset tones',
    bg: ['#1E0B2E', '#7A2D1A', '#0B0614'], glow: '#FFB35C', accent: '#FFC078',
    paper: '#FFF4E3', ink: '#32210F', highlight: '#FFC56E',
  },
  mystery: {
    key: 'mystery', label: 'Midnight hush', note: 'Deep, mysterious tones',
    bg: ['#070A24', '#1E2462', '#050614'], glow: '#7C86FF', accent: '#A6AEFF',
    paper: '#EEF0FF', ink: '#1B1E3F', highlight: '#B9C0FF',
  },
  joy: {
    key: 'joy', label: 'Bright meadow', note: 'Vibrant, living colour',
    bg: ['#04231A', '#14603F', '#03130F'], glow: '#7DF0A8', accent: '#9AF5BC',
    paper: '#F1FFEF', ink: '#10301E', highlight: '#9DF2B4',
  },
  sad: {
    key: 'sad', label: 'Soft rain', note: 'Muted, gentle tones',
    bg: ['#1A2433', '#3C5670', '#0C1119'], glow: '#A9C7E8', accent: '#BBD6F2',
    paper: '#EEF4FA', ink: '#22303F', highlight: '#BBD9F5',
  },
  storm: {
    key: 'storm', label: 'Storm light', note: 'Shifting storm light',
    bg: ['#120B1C', '#4A1D2E', '#08050D'], glow: '#FF8A5B', accent: '#FFA27C',
    paper: '#FFF0E6', ink: '#32180E', highlight: '#FFB088',
  },
  vintage: {
    key: 'vintage', label: 'Old paper', note: 'Vintage paper warmth',
    bg: ['#241608', '#5E3C16', '#0E0903'], glow: '#F2C879', accent: '#F2C879',
    paper: '#F8EDD3', ink: '#3D2C11', highlight: '#EDC987',
  },
};

export type Motif = 'lantern' | 'archive' | 'storm' | 'compass';

/** One scene (chapter beat) of a book. `title` is printed in the running header. */
export type StoryPage = { mood: MoodKey; paras: string[]; title?: string };

export type StoryCharacter = {
  name: string;
  role: string;
  desc: string;
  icon: string;
  tint: string;
  /** Scene index after which this character is "reintroduced" by the narrator. */
  appearsOn: number;
};

export type StoryPlace = { name: string; detail: string; icon: string };

export type BookSource = 'local' | 'gutenberg';

export type Book = {
  id: string;
  title: string;
  author: string;
  genre: string;
  tagline: string;
  synopsis: string;
  minutes: number;
  /** Only set for the hand-written local stories — online library classics have no rating. */
  rating?: number;
  /** Only set for the hand-written local stories. */
  listeners?: string;
  cover: { from: string; via: string; to: string; accent: string; motif: Motif; image?: string };
  pages: StoryPage[];
  characters: StoryCharacter[];
  places: StoryPlace[];
  wallpaperMoods: MoodKey[];
  source?: BookSource;
};

export const BOOKS: Book[] = [
  {
    id: 'lantern',
    title: "The Lantern Keeper's Daughter",
    author: 'Amara Osei',
    genre: 'Fantasy',
    tagline: 'A light that never dies. A promise kept in salt water.',
    synopsis:
      'Wren keeps a harbour light that has burned for ninety-one years. When a man she believed lost returns from the sea, she learns the light was never for the ships at all.',
    minutes: 14,
    rating: 4.9,
    listeners: '12.4k',
    source: 'local',
    cover: { from: '#FFC46B', via: '#C2521C', to: '#3B0E16', accent: '#FFE2A8', motif: 'lantern' },
    wallpaperMoods: ['warm', 'storm', 'sad', 'mystery'],
    pages: [
      {
        title: 'The Light That Never Went Out',
        mood: 'warm',
        paras: [
          'The light had burned for ninety-one years without once going out, and Wren Alder intended to keep it that way. She had promised her grandmother as much, one hand resting on the ledger.',
          'Every dusk she climbed the forty-seven iron steps with oil, matches, and that same ledger tucked under one arm. The tower always smelled of salt, lamp oil, and cold stone.',
          'That evening, the sea lay flat and copper-coloured, and the fishing boats were coming home early. Too early, Wren thought, setting down the oil can.',
          'Nothing in the harbour ever ran early — not the tide, not the gulls, not bad news arriving by boat.',
          'Behind her, the great lens turned slowly on its brass gears, patient as a heartbeat. She lit the wick, and the harbour filled with gold.',
        ],
      },
      {
        title: 'A Voice from the Rocks',
        mood: 'storm',
        paras: [
          'She was polishing the great lens when she heard the bell. Not the harbour bell — that one never rang twice in an evening, ever.',
          'This was smaller, nearer. A voice, calling up from the rocks below.',
          '"Keeper! Keeper of the light!" A man stood in the shallows with his shoes in his hand, soaked to the knee, staring up at her as if she were the shore itself.',
          '"Tell me the light still burns," he called. "Tell me I have not been away longer than I think."',
          'Wren lowered her lantern until it threw his shadow across the wet stones. He looked older. He looked exactly the same.',
          '"Nine years," she called down. "You have been away nine years, Silas Crowe."',
        ],
      },
      {
        title: 'The Ledger and the Promise',
        mood: 'sad',
        paras: [
          'He sat on the steps of the cottage all that night, drying his shoes by the fire, saying very little.',
          'Wren made tea she did not drink. The ledger lay open between them like a third person at the table.',
          "On the last page, in Nanna Pearl's handwriting, were the words she had read a hundred times and understood only now.",
          'The light does not keep ships safe. It keeps one promise safe. When the keeper forgets the promise, the light goes out.',
          '"What promise?" Silas asked, reading it upside down. Wren closed the book. "I think," she said slowly, "we are about to find out."',
        ],
      },
      {
        title: 'The Book Nobody Wrote',
        mood: 'mystery',
        paras: [
          '"There is a book in this town that nobody has written," Silas said at last, quietly. "I have read it every night for nine years."',
          '"Every midnight, one new page appears. From a very long way away, I watch it being written." Wren set down her cup.',
          '"Tonight it showed me this harbour," he went on. "And you. Polishing a lens. Waiting."',
          'Wren looked at the ledger with its cracked spine. She looked at the sea, black and breathing beyond the window.',
          'Somewhere below the tower, the water was writing something new against the rocks, one slow line at a time.',
        ],
      },
      {
        title: 'The Answering Light',
        mood: 'warm',
        paras: [
          'She took down the second lantern from its hook — the one that had never been lit in her lifetime, the one Nanna Pearl had called the answering light.',
          '"Then we\'d best not keep it waiting," Wren said, and struck the match.',
          'Forty-seven steps. Oil, matches, and a promise. The harbour held its breath as the second light caught.',
          'Out in the bay, every boat turned at once, toward home. Silas stood on the rocks with his shoes in his hand and watched them come.',
          'The light had burned for ninety-one years. That night, for the first time, it burned for someone.',
        ],
      },
    ],
    characters: [
      { name: 'Wren Alder', role: 'The Lantern Keeper', desc: 'Keeps the harbour light alive — and a promise made in salt water.', icon: 'flame', tint: '#FFB35C', appearsOn: 0 },
      { name: 'Silas Crowe', role: 'The Returned Stranger', desc: 'Vanished for nine years. He remembers a night Wren has tried to forget.', icon: 'anchor', tint: '#7CD6E8', appearsOn: 1 },
      { name: 'Nanna Pearl', role: 'Keeper Before Her', desc: 'Left the light, the ledger, and one warning written in the margin.', icon: 'scroll-text', tint: '#F2C879', appearsOn: 2 },
    ],
    places: [
      { name: 'The Harbour Light', detail: 'Forty-seven iron steps above the rocks.', icon: 'flame' },
      { name: 'Saltwater Steps', detail: 'Where the boats turn toward home.', icon: 'waves' },
      { name: "The Keeper's Cottage", detail: 'Tea, a ledger, and a fire that outlasts the night.', icon: 'house' },
    ],
  },
  {
    id: 'midnight',
    title: 'The Midnight Archive',
    author: 'Julian Vale',
    genre: 'Mystery',
    tagline: 'A library that opens at midnight. One page goes missing every night.',
    synopsis:
      'Elias Vane shelves books that arrive from nowhere. When the catalogue prints a reader’s name with a question mark, he discovers someone is already inside — reading a book that is still being written.',
    minutes: 16,
    rating: 4.8,
    listeners: '9.1k',
    source: 'local',
    cover: { from: '#7E8CFF', via: '#2B2C79', to: '#080A24', accent: '#D5D9FF', motif: 'archive' },
    wallpaperMoods: ['mystery', 'storm', 'sad', 'vintage'],
    pages: [
      {
        title: 'A Door That Was Not There',
        mood: 'mystery',
        paras: [
          'The Midnight Archive did not appear on any map of the city, which was convenient, since it only appeared at midnight.',
          "Elias Vane unlocked a door that had not existed at eleven-fifty-nine and stepped into the smell of dust, rain, and other people's secrets.",
          'His job was simple. Shelve what arrived. Catalogue what was missing. Never, under any circumstances, read the book that was being written.',
          'He hung his coat on the usual hook, which was never in the same place twice, and lit the lamp on the reading desk.',
          'Everything was quiet. That was the first thing that worried him.',
        ],
      },
      {
        title: 'The Question Mark',
        mood: 'mystery',
        paras: [
          'At twelve-oh-four, the catalogue printed a line it had never printed before: MARA QUINN, READER, DECEASED?',
          'Elias stared at the question mark until the ink was dry. The machine was old, and it had never once been unsure.',
          'He checked the shelf where her book should be. Then he checked the next aisle, and the one after that.',
          'That was when he heard it — the soft sound of a page being turned in the reading room, by someone who was not supposed to be there.',
          'He put out his hand for the brass lamp and walked toward the sound.',
        ],
      },
      {
        title: 'The Reader in the Stacks',
        mood: 'storm',
        paras: [
          '"I\'m looking for a book," Mara said, when he found her. She was calm in the way people are calm in dreams.',
          '"It has my name on the last page. I keep waking up just before I reach it."',
          'She wore a coat that had been fashionable some years ago and carried a library card older than the catalogue itself.',
          '"I thought, if I came here in person, I might finally finish the sentence."',
          'Elias nodded, slowly, the way you nod at weather.',
          '"Everyone here is looking for a book," he said. "Most of them are the book."',
        ],
      },
      {
        title: 'A Rumour in Her Own Life',
        mood: 'sad',
        paras: [
          'She walked the stacks with her fingertips out, trailing them along the spines like a blind reader of shelves.',
          '"Do you know what it\'s like," she asked, "to be a rumour in your own life?"',
          'Elias thought of the catalogue, of all the names printed and crossed out and printed again in the dark.',
          '"I shelve them by the thousand," he said. "They are heavier than the books."',
          'She smiled at that, and for a moment the lamps burned a little brighter, as if the room had decided to listen.',
        ],
      },
      {
        title: 'Reader Arrived. Page Open.',
        mood: 'vintage',
        paras: [
          'On the desk, the catalogue printed one more line, and this time there was no question mark: READER ARRIVED. PAGE OPEN.',
          'Elias picked up his pen, then put it down again. The book on the desk had grown suddenly heavy, and the lamp had begun to hum.',
          'Mara was already climbing the stairs to the gallery, unbuttoning her old coat as she went.',
          '"Well," Elias said to the empty room, to Mara, to the book writing itself in the dark between the stacks. "Try not to miss the ending."',
          'He turned off the lamp, and the Archive turned the page.',
        ],
      },
    ],
    characters: [
      { name: 'Elias Vane', role: 'Night Archivist', desc: 'On duty when the library opens. Officially, it never does.', icon: 'library', tint: '#9AA4FF', appearsOn: 0 },
      { name: 'Mara Quinn', role: 'The Missing Reader', desc: 'Her name appears in the catalogue. She does not remember entering.', icon: 'key-round', tint: '#F3A6C8', appearsOn: 1 },
      { name: 'The Cataloguer', role: 'Unknown', desc: 'Writes one page a night. Signs nothing. Misses nothing.', icon: 'hat-glasses', tint: '#C9B8FF', appearsOn: 4 },
    ],
    places: [
      { name: 'The Midnight Stacks', detail: 'Aisles that rearrange when you blink.', icon: 'library-big' },
      { name: 'The Clockless Reading Room', detail: 'Lamps on, time off.', icon: 'lamp' },
      { name: 'The Locked Catalogue', detail: 'Every reader who ever arrived.', icon: 'lock' },
    ],
  },
  {
    id: 'letters',
    title: 'Letters to a Summer Storm',
    author: 'Priya Nair',
    genre: 'Romance',
    tagline: 'Two strangers. One borrowed house. A summer that changes everything.',
    synopsis:
      'Anaya house-sits a borrowed home and finds a green box of letters she was told never to read. Answering them in pencil was not part of the plan — and neither was the man who knocks the next morning.',
    minutes: 12,
    rating: 4.9,
    listeners: '15.7k',
    source: 'local',
    cover: { from: '#FFC6A0', via: '#E8673E', to: '#5C1424', accent: '#FFE6D6', motif: 'storm' },
    wallpaperMoods: ['warm', 'joy', 'sad', 'storm'],
    pages: [
      {
        title: 'The Note on the Fridge',
        mood: 'warm',
        paras: [
          'The house came with a note on the fridge: HELP YOURSELF TO TEA. WATER THE ORCHIDS. DO NOT, UNDER ANY CIRCUMSTANCES, READ THE LETTERS IN THE GREEN BOX.',
          'Anaya read the note twice, watered the orchids once, and tried very hard not to think about the green box.',
          'It sat on the shelf above the kettle, green as a held breath, its lid tied with a ribbon gone soft with age.',
          'For three days she was perfectly good. She drank the tea. She dusted the lid. She did not open it.',
          'And then, on the fourth evening, the storm arrived.',
        ],
      },
      {
        title: 'The Storm Decides',
        mood: 'joy',
        paras: [
          'The power went out at nine. The rain came in sideways off the bay and rattled every window in the borrowed house.',
          'By nine-oh-five the lid of the green box had blown open, as if it had been waiting years for an excuse.',
          'Anaya lit a candle, told herself she was only checking the pages for damp, and began to read.',
          '"Dear stranger in my borrowed house," the first letter began, "if you are reading this, the orchids are probably dead, and I am very sorry about both."',
          'Anaya laughed out loud, alone, in a house that was not hers, and felt something in her chest quietly stand up.',
        ],
      },
      {
        title: 'A Reply in Pencil',
        mood: 'warm',
        paras: [
          'She read until the candle burned down to her fingers. Then she did the only sensible thing and wrote back.',
          'On the back of the fridge note. In pencil, so it could be forgiven.',
          '"Dear stranger in the green box," she wrote. "The orchids are alive. One of them is even flowering. You are welcome. — The House-Sitter."',
          'She tucked the note under the ribbon, blew out the candle, and slept through the rain.',
          'By morning she had almost convinced herself it had not happened.',
        ],
      },
      {
        title: 'The Man on the Veranda',
        mood: 'sad',
        paras: [
          'He knocked the next morning with rain still dripping off his shoulders and a cake he had plainly bought in a hurry.',
          '"You wrote on Mrs. D\'Souza\'s note," Jonah said. "In pencil."',
          '"I also watered the orchids," Anaya said. "So technically I was obedient about the important things."',
          'Jonah Ellis, it turned out, had been practising introductions to an empty veranda for three summers. He was not prepared for one who answered back.',
          'They ate the cake on the veranda while the storm sulked out to sea. It was not a very good cake. Neither of them mentioned this.',
        ],
      },
      {
        title: 'The Last Letter',
        mood: 'joy',
        paras: [
          "On the last evening, with the house packed and the storm returned once more for old times' sake, he found her on the veranda with the green box at her feet.",
          'Every letter read. Every margin answered.',
          '"You don\'t have to give them back," he said, very quietly. "Some things only work written down."',
          '"Then write one more," Anaya said. "And this time, deliver it in person."',
          'The final letter was not in the box. It was in his hand, still warm from his pocket, and it began the way all the best ones had: Dear stranger.',
        ],
      },
    ],
    characters: [
      { name: 'Anaya Rao', role: 'The House-Sitter', desc: 'Borrowed a house. Borrowed courage. Did not plan either.', icon: 'feather', tint: '#FFB38A', appearsOn: 0 },
      { name: 'Jonah Ellis', role: 'The Man Next Door', desc: 'Writes letters he never sends. Until the storm sends one for him.', icon: 'mail', tint: '#FF8FB1', appearsOn: 2 },
      { name: "Mrs. D'Souza", role: 'Owner of the House', desc: 'Left instructions, mint tea, and strong opinions about both tenants.', icon: 'leaf', tint: '#9FE870', appearsOn: 0 },
    ],
    places: [
      { name: 'The Borrowed House', detail: 'Orchids, mint tea, and a fridge note.', icon: 'house' },
      { name: 'The Veranda in the Rain', detail: 'Where answers are finally spoken aloud.', icon: 'cloud-rain' },
      { name: 'The Green Post Box', detail: 'Letters that waited years for an excuse.', icon: 'mail' },
    ],
  },
  {
    id: 'cartographer',
    title: "The Cartographer's Secret",
    author: 'Tomás Rivera',
    genre: 'Adventure',
    tagline: 'A map with one island too many — and a voyage to find it.',
    synopsis:
      'Lucía draws coastlines for a living and believes none of them. Then an unverified chart shows an island with two shorelines in two different years, and she hires the only captain willing to sail somewhere that does not exist.',
    minutes: 15,
    rating: 4.7,
    listeners: '7.8k',
    source: 'local',
    cover: { from: '#8FF0C4', via: '#16876B', to: '#062B2E', accent: '#DCFFF0', motif: 'compass' },
    wallpaperMoods: ['vintage', 'joy', 'storm', 'warm'],
    pages: [
      {
        title: 'Stamped Unverified',
        mood: 'vintage',
        paras: [
          'Every map Lucía Ferrer had ever drawn had been correct, and that had begun to feel like an accusation.',
          'So when the old chart came across her desk, stamped UNVERIFIED in red a hundred years deep, she did what any cartographer secretly dreams of doing.',
          'She trusted it completely.',
          'The island had one coastline too many. The surveyor had drawn it twice, in two different years, and both times it had been somewhere else.',
          'Lucía laid her compass on the glass and smiled for the first time in months.',
        ],
      },
      {
        title: 'The Ferryman Who Did Not Believe',
        mood: 'joy',
        paras: [
          'Captain Okafor did not believe in the island either, which made him the perfect man to sail to it.',
          '"I do not go to places that don\'t exist," he announced, loading crates aboard the ferry. "It is a matter of professional standards."',
          '"We leave at dawn. Bring rope. Bring extra rope."',
          'The sea, that morning, was the colour of a held breath.',
          'Lucía stood at the bow with the chart rolled under her arm and watched the harbour shrink behind them.',
        ],
      },
      {
        title: 'A Storm That Found Them',
        mood: 'storm',
        paras: [
          'The storm found them on the third night, politely at first, the way storms do when they are deciding.',
          'By midnight the sails were screaming, and Okafor was laughing into the wind like a man saying goodbye to an old friend he intended to survive out of spite.',
          '"There!" Lucía shouted over the roar, pointing — not at land, but at a place where the horizon had been politely, impossibly, redrawn.',
          'The clouds opened. The rain stopped as if a hand had lifted it. Ahead of them, low and dark and entirely there, lay the island.',
          'It had two shorelines.',
        ],
      },
      {
        title: 'The Island With Two Shores',
        mood: 'mystery',
        paras: [
          "It was not large. Islands that don't exist rarely are.",
          "But as they rowed ashore in the strange flat calm that followed the storm, Lucía understood the surveyor's problem at last.",
          'The island had two shores because it was two places at once — the place it was, and the place it was remembered being.',
          '"Which one do we draw?" Okafor whispered.',
          '"Both," Lucía said. "Draw both, and let the map argue with itself. That\'s how you know it\'s honest."',
        ],
      },
      {
        title: 'Here Be Honesty',
        mood: 'warm',
        paras: [
          'They left at dawn with a new chart drying in the rigging and a coastline that had, overnight, settled on a single version of itself — probably out of embarrassment.',
          'Behind them, the island put itself away, neatly, like a secret kept by professionals.',
          'Okafor counted the rope twice and pretended not to be pleased.',
          'Lucía drew the island on every map she made for the rest of her life: twice, in two inks, with a note in the margin.',
          'Here be honesty.',
        ],
      },
    ],
    characters: [
      { name: 'Lucía Ferrer', role: 'The Cartographer', desc: 'Draws coastlines for a living. Has never once believed a map.', icon: 'compass', tint: '#8FF0C4', appearsOn: 0 },
      { name: 'Captain Okafor', role: 'The Ferryman', desc: "Sails only to islands that shouldn't exist. Charges extra.", icon: 'sailboat', tint: '#F2C879', appearsOn: 1 },
      { name: 'The Island', role: 'Unverified', desc: 'Appears on maps drawn by liars, dreamers, and Lucía.', icon: 'tent-tree', tint: '#7CD6E8', appearsOn: 3 },
    ],
    places: [
      { name: 'The Admiralty Archive', detail: 'Where unverified charts are kept in red.', icon: 'landmark' },
      { name: "The Ferryman's Boat", detail: 'Rope, extra rope, and no belief required.', icon: 'sailboat' },
      { name: 'The Island With Two Shores', detail: 'Here be honesty.', icon: 'tent-tree' },
    ],
  },
];

export const bookById = (id: string | null | undefined): Book => BOOKS.find((b) => b.id === id) ?? BOOKS[0];

export const BLURBS: Record<MoodKey, string> = {
  warm: 'Golden light, long shadows, a story leaning in close.',
  mystery: 'A hush falls. Something in the dark is taking notes.',
  joy: 'The page brightens — the story is running downhill.',
  sad: 'The colours soften. The narrator slows, just a little.',
  storm: 'Lightning behind the words. Hold on to the page.',
  vintage: 'Old paper, salt air, a map that remembers.',
};
