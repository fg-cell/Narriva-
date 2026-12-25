export const MOODS = {
  warm:    { name: "Golden hour", bg: "linear-gradient(180deg,#3a2410,#7a4a1e 55%,#2a1808)", glow: "#ffb35c", paper: "#fff6e3", ink: "#3a2410", accent: "#e08a2e", note: "Warm sunset tones" },
  mystery: { name: "Midnight hush", bg: "linear-gradient(180deg,#0d1026,#1d2148 55%,#090a1a)", glow: "#8f9bff", paper: "#eef0ff", ink: "#23264a", accent: "#6b76e8", note: "Deep, mysterious tones" },
  joy:     { name: "Bright meadow", bg: "linear-gradient(180deg,#12351f,#2e7a3e 55%,#0e2a18)", glow: "#9fe870", paper: "#f2ffe8", ink: "#1d3a24", accent: "#58a83c", note: "Vibrant living colour" },
  sad:     { name: "Soft rain", bg: "linear-gradient(180deg,#2b3542,#54657a 55%,#1e2632)", glow: "#a9c2dd", paper: "#eef3f8", ink: "#33404f", accent: "#7b97b5", note: "Muted, gentle tones" },
  storm:   { name: "Storm light", bg: "linear-gradient(180deg,#14100e,#3d2c22 55%,#0d0a09)", glow: "#ff9d6b", paper: "#fdf0e4", ink: "#3a2417", accent: "#d97a3a", note: "Shifting storm light" },
  vintage: { name: "Old paper", bg: "linear-gradient(180deg,#3a2c16,#6e5626 55%,#241a0d)", glow: "#e8c97a", paper: "#f7ecd2", ink: "#463513", accent: "#b08d3e", note: "Vintage paper warmth" },
};

const P = (mood, ...paras) => ({ mood, paras });

export const STORIES = {
  "lantern": {
    motif: "🕯️", genreWord: "Fantasy",
    characters: [
      { name: "Wren Alder", role: "The Lantern Keeper", desc: "Keeps the harbour light alive — and a promise made in salt water.", emoji: "🧕🏾" },
      { name: "Silas Crowe", role: "The Returned Stranger", desc: "Vanished for nine years. He remembers a night Wren has tried to forget.", emoji: "🧔🏽" },
      { name: "Nanna Pearl", role: "Keeper Before Her", desc: "Left the light, the ledger, and one warning written in the margin.", emoji: "👵🏾" },
    ],
    places: ["🗼 The Harbour Light", "🌊 Saltwater Steps", "📚 The Keeper's Cottage"],
    pages: [
      P("warm", "The light had burned for ninety-one years without once going out, and Wren Alder intended to keep it that way. Every dusk she climbed the forty-seven iron steps with oil, matches, and her grandmother's ledger tucked under one arm.", "That evening, the sea lay flat and copper-coloured, and the fishing boats were coming home early. Too early, Wren thought. Nothing in the harbour ever ran early — not the tide, not the gulls, not bad news arriving by boat."),
      P("storm", "She was polishing the great lens when she heard the bell. Not the harbour bell — that did not ring twice in one evening, ever. This was smaller, nearer. A voice, from the rocks below.", "\"Keeper! Keeper of the light!\" A man stood in the shallows with his shoes in his hand, soaked to the knee, staring up at her as if she were the shore itself. \"Tell me the light still burns. Tell me I have not been away longer than I think.\"", "Wren lowered the lantern. \"Nine years,\" she called down. \"You have been away nine years, Silas Crowe.\""),
      P("sad", "He sat on the steps of the cottage all that night, drying his shoes by the fire, saying very little. Wren made tea she did not drink. The ledger lay open between them like a third person at the table.", "On the last page, in Nanna Pearl's handwriting, were the words she had read a hundred times and understood only now: The light does not keep ships safe. It keeps one promise safe. When the keeper forgets the promise, the light goes out."),
      P("mystery", "\"There is a book in this town that nobody has written,\" Silas said at last, quietly. \"Every night at midnight, one page appears in it. I have been reading it for nine years — from a very long way away — and tonight it showed me this harbour. And you. Polishing a lens. Waiting.\"", "Wren looked at the ledger. She looked at the sea. Somewhere below the tower, the water was writing something new against the rocks."),
      P("warm", "She took down the second lantern from its hook — the one that had never been lit in her lifetime, the one Nanna Pearl had called the answering light. \"Then we'd best not keep it waiting,\" Wren said, and struck the match.", "Forty-seven steps. Oil, matches, and a promise. The harbour held its breath as the second light caught — and every boat in the bay, turned at once, toward home."),
    ],
  },
  "midnight": {
    motif: "🗝️", genreWord: "Mystery",
    characters: [
      { name: "Elias Vane", role: "Night Archivist", desc: "On duty when the library opens. Officially, it never does.", emoji: "🧑🏻" },
      { name: "Mara Quinn", role: "The Missing Reader", desc: "Her name appears in the catalogue. She does not remember entering.", emoji: "👩🏽" },
      { name: "The Cataloguer", role: "Unknown", desc: "Writes one page a night. Signs nothing. Misses nothing.", emoji: "🎩" },
    ],
    places: ["🌙 The Midnight Stacks", "🕰️ The Clockless Reading Room", "🔑 The Locked Catalogue"],
    pages: [
      P("mystery", "The Midnight Archive did not appear on any map of the city, which was convenient, since it only appeared at midnight. Elias Vane unlocked a door that had not existed at eleven-fifty-nine and stepped into the smell of dust, rain, and other people's secrets.", "His job was simple. Shelve what arrived. Catalogue what was missing. Never — under any circumstances — read the book that was being written."),
      P("mystery", "At twelve-oh-four, the catalogue printed a name it had never printed before: MARA QUINN, READER, DECEASED? The question mark was new. Elias stared at it until the ink was dry.", "Then, from the reading room, came the soft sound of a page being turned by someone who was not supposed to be there."),
      P("storm", "\"I'm looking for a book,\" Mara said, when he found her. She was calm in the way people are calm in dreams. \"It has my name on the last page. I keep waking up just before I reach it. I thought — if I come here, in person, I might finally finish the sentence.\"", "Elias nodded, slowly, the way you nod at weather. \"Everyone here is looking for a book,\" he said. \"Most of them are the book.\""),
      P("sad", "She walked the stacks with her fingertips out, trailing them along the spines like a blind reader of shelves. \"Do you know what it's like,\" she asked, \"to be a rumour in your own life?\" \"I shelve them by the thousand,\" Elias said. \"They're heavier than the books.\""),
      P("vintage", "On the desk, the catalogue printed one more line, and this time there was no question mark: READER ARRIVED. PAGE OPEN. Elias picked up his pen, then put it down again.", "\"Well,\" he said to the empty room, to Mara, to the book writing itself in the dark between the stacks. \"Try not to miss the ending.\""),
    ],
  },
  "letters": {
    motif: "💌", genreWord: "Romance",
    characters: [
      { name: "Anaya Rao", role: "The House-Sitter", desc: "Borrowed a house. Borrowed courage. Did not plan either.", emoji: "👩🏾" },
      { name: "Jonah Ellis", role: "The Man Next Door", desc: "Writes letters he never sends. Until the storm sends one for him.", emoji: "🧑🏼" },
      { name: "Mrs. D'Souza", role: "Owner of the House", desc: "Left instructions, mint tea, and strong opinions about both tenants.", emoji: "👵🏽" },
    ],
    places: ["🏡 The Borrowed House", "🌧️ The Veranda in the Rain", "✉️ The Green Post Box"],
    pages: [
      P("warm", "The house came with a note on the fridge: HELP YOURSELF TO TEA. WATER THE ORCHIDS. DO NOT, UNDER ANY CIRCUMSTANCES, READ THE LETTERS IN THE GREEN BOX. Anaya read the note twice, watered the orchids once, and tried very hard not to think about the green box.", "It was, in the end, the storm that decided. The power went out at nine, the rain arrived sideways, and by nine-oh-five the lid of the green box had blown open like it had been waiting years for an excuse."),
      P("joy", "\"Dear stranger in my borrowed house,\" the first letter began, \"if you are reading this, the orchids are probably dead and I am very sorry about both.\" Anaya laughed out loud in the dark kitchen, alone, in a house that was not hers, and felt something in her chest quietly stand up. ", "She read until the candle burned to her fingers. Then she did the only sensible thing: she wrote back. On the back of the fridge note. In pencil, so it could be forgiven."),
      P("warm", "He knocked the next morning with rain still dripping off his shoulders and a cake he had plainly bought in a hurry. \"You wrote on Mrs. D'Souza's note,\" he said. \"In pencil.\" \"I also watered the orchids,\" Anaya said. \"So technically I was obedient about the important things.\"", "Jonah Ellis, it turned out, had been practising introductions to an empty veranda for three summers. He was not prepared for one who answered back."),
      P("sad", "On the last evening, with the house packed and the storm returned once more for old times' sake, he found her on the veranda with the green box at her feet, every letter read, every margin answered.", "\"You don't have to give them back,\" he said, very quietly. \"Some things only work written down.\" \"Then write one more,\" Anaya said. \"And this time, deliver it in person.\""),
      P("joy", "The final letter in the box was not in the box. It was in his hand, still warm from his pocket, and it began the way all the best ones had: Dear stranger — though by then, of course, nobody was a stranger anymore."),
    ],
  },
  "cartographer": {
    motif: "🧭", genreWord: "Adventure",
    characters: [
      { name: "Lucía Ferrer", role: "The Cartographer", desc: "Draws coastlines for a living. Has never once believed a map.", emoji: "👩🏻" },
      { name: "Captain Okafor", role: "The Ferryman", desc: "Sails only to islands that shouldn't exist. Charges extra.", emoji: "🧔🏿" },
      { name: "The Island", role: "Unverified", desc: "Appears on maps drawn by liars, dreamers, and Lucía.", emoji: "🏝️" },
    ],
    places: ["🗺️ The Admiralty Archive", "⛵ The Ferryman's Boat", "🏝️ The Island With One Too Many Coastlines"],
    pages: [
      P("vintage", "Every map Lucía Ferrer had ever drawn had been correct, and that had begun to feel like an accusation. So when the old chart came across her desk — property of the Admiralty, stamped UNVERIFIED in red a hundred years deep — she did what any cartographer secretly dreams of doing. She trusted it completely.", "The island had one coastline too many. The surveyor had drawn it twice, in two different years, and both times it had been somewhere else."),
      P("joy", "Captain Okafor did not believe in the island either, which made him the perfect man to sail to it. \"I do not go to places that don't exist,\" he announced, loading crates aboard. \"It is a matter of professional standards. We leave at dawn. Bring rope. Bring extra rope.\"", "The sea, that morning, was the colour of a held breath."),
      P("storm", "The storm found them on the third night, politely at first, the way storms do when they are deciding. By midnight the sails were screaming and Okafor was laughing into the wind like a man saying goodbye to an old friend he intended to survive out of spite.", "\"There!\" Lucía shouted, over the roar, pointing — not at land, but at a place where the horizon had been politely, impossibly, redrawn."),
      P("mystery", "It was not large. Islands that don't exist rarely are. But as they rowed ashore in the strange, flat calm that followed the storm, Lucía understood the surveyor's problem at last: the island had two shores because it was two places at once — the place it was, and the place it was remembered being.", "\"Which one do we draw?\" Okafor whispered. \"Both,\" Lucía said. \"Draw both, and let the map argue with itself. That's how you know it's honest.\""),
      P("warm", "They left at dawn with a new chart drying in the rigging and a coastline that had, overnight, settled on a single version of itself — probably out of embarrassment. Behind them, the island put itself away, neatly, like a secret kept by professionals.", "Lucía drew it on every map she made for the rest of her life: twice, in two inks, with a note in the margin. Here be honesty."),
    ],
  },
};

export const storyFor = (book) => {
  const t = `${book?.title ?? ""}`.toLowerCase();
  if (t.includes("midnight")) return STORIES.midnight;
  if (t.includes("letter") || t.includes("storm")) return STORIES.letters;
  if (t.includes("cartograph")) return STORIES.cartographer;
  return STORIES.lantern;
};
