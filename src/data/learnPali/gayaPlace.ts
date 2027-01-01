import type { Groundwork } from "./groundwork";
import type { PlaceEvent } from "./places";
import type { LearnPaliTheme } from "./types";

/** For places.ts. The land and the landscape are the grove thread’s. */
export const GAYA_PLACE = {
	id: "gaya",
	name: "Gayā",
	about: "Gayā’s Head, a hill near the town, and Uruvelā by the river Nerañjarā.",
	story: "Here the Buddha told a thousand former fire-worshippers that everything they sense is on fire.",
	planned: 18,
	at: [85.0, 24.78] as [number, number],
	seedIds: [
		"all-ablaze",
		"ablaze-with-birth",
		"seeing-it-thus",
		"turning-away",
		"what-had-to-be-done",
		"not-clean-by-water",
		"where-they-spring-from",
		"boys-with-a-crow",
		"crossing-the-flood",
		"six-animals",
		"each-its-own-way",
		"not-drawn-not-repelled",
		"without-respect",
		"what-he-reveres",
		"only-the-seen",
		"neither-here-nor-there",
		"the-empty-world",
		"when-things-become-clear",
	],
	core: ["all-ablaze", "turning-away", "where-they-spring-from", "six-animals"],
};

export const GAYA_EVENTS: PlaceEvent[] = [
	{
		title: "A thousand who tended fires",
		suttaId: "sn35.28",
		label: "SN 35.28",
		who: "a thousand bhikkhus",
		text: "The Buddha is on Gayā’s Head with a thousand bhikkhus. “All is blazing,” he begins. Then he goes through the six senses, and asks with what fire each one burns.",
		part: [1, 8],
		pali: "Kena ādittaṁ?",
		english: "With what is it blazing?",
		seedIds: ["all-ablaze", "ablaze-with-birth"],
		scene: "arrive",
	},
	{
		title: "A thousand minds released",
		opensAfter: ["all-ablaze"],
		suttaId: "sn35.28",
		label: "SN 35.28",
		who: "a thousand bhikkhus",
		text: "Someone who sees this has had enough, the colour fades, and the hold opens. While he is speaking, the minds of all thousand are freed.",
		part: [9, 13],
		seedIds: ["seeing-it-thus", "turning-away", "what-had-to-be-done"],
		scene: "all",
	},
	{
		title: "Bathers in the snow",
		suttaId: "ud1.9",
		label: "Ud 1.9",
		who: "many matted-hair ascetics",
		text: "On cold winter nights, while snow is falling, ascetics go under in the river, pour water over themselves and tend their fires. They think that it makes them pure. The Buddha watches, and says a verse.",
		seedIds: ["not-clean-by-water"],
		also: true,
		scene: "one",
	},
	{
		title: "A spirit leans on him",
		opensAfter: 1,
		suttaId: "snp2.5",
		label: "Snp 2.5",
		who: "the spirits Khara and Sūciloma",
		text: "“Are you afraid of me?” asks the spirit Sūciloma. “I am not afraid of you, friend,” says the Buddha, “but your touch is foul.” Sūciloma threatens to throw him across the Ganges, and then asks a real question.",
		part: [1, 11],
		seedIds: ["where-they-spring-from", "boys-with-a-crow", "crossing-the-flood"],
		scene: "one",
	},
	{
		title: "Under the banyan, just awakened",
		opensAfter: 2,
		suttaId: "sn6.2",
		label: "SN 6.2",
		who: "Brahmā Sahampati",
		text: "At Uruvelā, soon after his awakening, the Buddha looks for someone to live in respect of. He finds nobody, and chooses the Dhamma. Brahmā Sahampati appears, and tells him that all the Buddhas did the same.",
		seedIds: ["without-respect", "what-he-reveres"],
		scene: "seated",
	},
	{
		title: "The first watch of the night",
		opensAfter: 3,
		suttaId: "ud1.1",
		label: "Ud 1.1",
		who: "alone",
		text: "He has sat for seven days in the ease of liberation. In the first watch of the night he goes through how one thing arises from another, and says a verse about doubts that vanish.",
		pali: "Iti imasmiṁ sati idaṁ hoti",
		english: "When this exists, that comes to be",
		seedIds: ["when-things-become-clear"],
		scene: "seated",
		relief: true,
	},
];

export const GAYA_GROUNDWORK: Record<string, Groundwork> = {
	"all-ablaze": {
		guides: ["done-to"],
	},
	"turning-away": {
		wordsFrom: ["all-ablaze"],
		guides: ["in-on-when"],
	},
	"not-clean-by-water": {
		guides: ["who-that"],
	},
	"where-they-spring-from": {
		guides: ["agreement-plurals", "from-because"],
	},
	"when-things-become-clear": {
		guides: ["indeclinables-frames", "bhikkhu-aggi"],
	},
	"what-he-reveres": {
		guides: ["done-to", "if-it-is-so"],
	},
	"only-the-seen": {
		guides: ["in-on-when", "i-we-future"],
	},
	"the-empty-world": {
		guides: ["case-endings", "from-because"],
	},
	"six-animals": {
		guides: ["small-words"],
	},
	"ablaze-with-birth": { wordsFrom: ["all-ablaze"], guides: ["case-endings", "i-we-future"] },
	"seeing-it-thus": { wordsFrom: ["all-ablaze"], guides: ["in-on-when", "case-endings", "while-doing"] },
	"what-had-to-be-done": { guides: ["done-to", "having-done"] },
	"boys-with-a-crow": { wordsFrom: ["where-they-spring-from"], guides: ["from-because", "having-done", "case-endings"] },
	"crossing-the-flood": { wordsFrom: ["where-they-spring-from"], guides: ["who-that", "verbs-moods"] },
	"each-its-own-way": { wordsFrom: ["six-animals"], guides: ["if-it-is-so", "case-endings"] },
	"not-drawn-not-repelled": { guides: ["bhikkhu-aggi", "having-done", "in-on-when"] },
	"without-respect": { guides: ["indeclinables-frames", "verbs-moods"] },
	"neither-here-nor-there": { guides: ["from-because", "case-endings"] },
};

export const GAYA_THEMES: LearnPaliTheme[] = [];

/** The card at the fork after the Deer Park. */
export const GAYA_CARD = {
	question: "Where does it burn?",
	themes: ["The senses", "Turning away", "What makes one clean"],
	pali: "sabbaṁ, bhikkhave, ādittaṁ",
	english: "All is blazing, bhikkhus",
	passages: 18,
	other: "The other road opens after its quest.",
};
