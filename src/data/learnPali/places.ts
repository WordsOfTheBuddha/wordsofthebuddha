import { savedPrefix } from "../../utils/learnPali/tester";
import { GAYA_EVENTS, GAYA_PLACE } from "./gayaPlace";
import { KESAMUTTA_EVENTS, KESAMUTTA_PLACE } from "./kesamuttaPlace";
/** Something that happened at a place, as the suttas tell it. */
export type PlaceEvent = {
	title: string;
	suttaId: string;
	label: string;
	who: string;
	text: string;
	/** The paragraphs of the discourse that tell it, first and last. Left out, it is the whole of it. */
	part?: [first: number, last: number];
	pali?: string;
	english?: string;
	/** Passages here that belong to it. */
	seedIds?: string[];
	/** The course plans a passage from it that is not written yet. */
	lessonComing?: boolean;
	/** Also taught here, though the text does not say when. */
	also?: boolean;
	/** What the grove shows meanwhile. */
	scene?: "arrive" | "seated" | "one" | "all";
	relief?: boolean;
	/** What opens it: how many passages of the place are learned, or which ones. Left out, it is open from the start. */
	opensAfter?: number | string[];
};

/** The places where the Buddha taught. Each one has its own grove. */
export type LearnPaliPlace = {
	id: string;
	name: string;
	/** Where it is, in one line. */
	about: string;
	/** What happened here, in one line. */
	story: string;
	events: PlaceEvent[];
	/** Passages that grow here. */
	seedIds: string[];
	/** How many the course plan has for this place, with those still to be written. */
	planned: number;
	/** The cleared ground: centre and half-widths, in field units. */
	land: [x: number, y: number, rx: number, ry: number];
	/** Longitude and latitude. */
	at: [east: number, north: number];
	/** Pixels to move the name on the map, where two would touch. */
	nudge?: [number, number];
	/** The name inside a sentence, such as “the Deer Park”. Left out, it is the name. */
	called?: string;
	/** What lies at the foot of the sky. Left out, low hills. */
	scene?: "fields" | "ridge";
	/** Where the grove's water comes from. Left out, a stream from the hills. */
	water?: "well" | "river";
	/** Deer live only in the Deer Park. Elsewhere one passes by now and then, or none does. */
	deer?: "rare";
	/** A village is near: its cattle graze here, and a stray ox comes in place of the elephants. */
	cattle?: true;
	/** Palm squirrels live in its trees, and come down for fallen fruit. */
	squirrels?: true;
	/** What the learner sees of it at a fork in the road, before going there. */
	road?: {
		question: string;
		themes: string;
		pali: string;
		english: string;
	};
	/** Not released yet. The live site shows it as coming soon, and leaves out its passages and guides. */
	draft?: true;
};

const TRUTHS = ["dukkha-in-brief", "craving-arising", "cessation-truth", "eightfold-path"];

/** Every place that is written or being written. The course goes by `PLACES`. */
export const WRITTEN_PLACES: LearnPaliPlace[] = [
	{
		id: "deer-park",
		name: "Deer Park",
		called: "the Deer Park",
		about: "Isipatana, near Varanasi. Known today as Sarnath.",
		story: "Here the Buddha found the five who had left him, and taught for the first time.",
		events: [
			{
				title: "The Buddha sets out to find the five",
				suttaId: "mn26",
				label: "MN 26",
				who: "Upaka the Ājīvaka",
				text: "After his awakening, the Buddha leaves Uruvelā on foot. On the road by Gayā, Upaka asks who his teacher is. The Buddha answers, and Upaka says “Perhaps so, friend,” and takes a side road.",
				part: [84, 93],
				scene: "arrive",
			},
			{
				title: "The five see the Buddha coming",
				opensAfter: 1,
				suttaId: "mn26",
				label: "MN 26",
				who: "the group of five",
				text: "The five agree not to greet the Buddha, because he gave up the hard practices. As he comes near, they cannot keep to it.",
				part: [94, 104],
				pali: "amatamadhigataṁ, ahamanusāsāmi",
				english: "The deathless has been attained. I shall instruct you.",
				seedIds: ["the-deathless"],
				scene: "seated",
			},
			{
				title: "The first discourse",
				opensAfter: 2,
				suttaId: "sn56.11",
				label: "SN 56.11",
				who: "the group of five",
				text: "The Buddha teaches the middle way and the four noble truths. The wheel of Dhamma is set in motion.",
				part: [1, 14],
				seedIds: [...TRUTHS, "dukkha-truth", "path-truth"],
				scene: "seated",
				relief: true,
			},
			{
				title: "Koṇḍañña understands",
				opensAfter: ["craving-arising", "cessation-truth"],
				suttaId: "sn56.11",
				label: "SN 56.11",
				who: "Koṇḍañña",
				text: "While Koṇḍañña listens, the Dhamma eye arises in him. The Buddha says, “Truly, Koṇḍañña has realized!”",
				part: [15, 21],
				pali: "yaṁ kiñci samudayadhammaṁ sabbaṁ taṁ nirodhadhamman",
				english: "Whatever is subject to arising is all subject to cessation.",
				seedIds: ["what-kondanna-saw"],
				scene: "one",
			},
			{
				title: "All five are freed",
				opensAfter: ["aggregates-not-self"],
				suttaId: "sn22.59",
				label: "SN 22.59",
				who: "the group of five",
				text: "The Buddha asks the five to look at form, feeling, perception, intentional constructs and consciousness, and to see each one as not mine. As the Buddha speaks, their minds are liberated from the taints.",
				pali: "netaṁ mama, nesohamasmi, na meso attā",
				english: "This is not mine, this I am not, this is not my self.",
				seedIds: ["aggregates-not-self", "not-mine"],
				scene: "all",
			},
			{
				title: "Māra is defeated",
				opensAfter: 3,
				suttaId: "sn4.4",
				label: "SN 4.4",
				who: "Māra and the bhikkhus",
				text: "Māra tells the Buddha that he is still bound. The Buddha answers that he is free, and Māra vanishes.",
				seedIds: ["maras-snare"],
				also: true,
			},
			{
				title: "Sāriputta explains the truths",
				opensAfter: TRUTHS,
				suttaId: "mn141",
				label: "MN 141",
				who: "Sāriputta",
				text: "The Buddha recalls the wheel he set in motion here and praises Sāriputta, who then explains the four noble truths in detail.",
				seedIds: TRUTHS,
				also: true,
			},
		],
		seedIds: [
			...TRUTHS,
			"dukkha-truth",
			"path-truth",
			"aggregates-not-self",
			"the-deathless",
			"noble-search",
			"not-mine",
			"second-dart",
			"desire-the-root",
			"what-kondanna-saw",
			"craving-and-sorrow",
			"nibbana-you-can-see",
			"putting-down-the-burden",
			"foremost-path",
			"safe-refuge",
			"good-friends",
			"what-you-often-think",
			"feeding-the-fire",
			"maras-snare",
		],
		planned: 22,
		land: [700, 590, 860, 385],
		at: [83.02, 25.38],
	},
	{
		id: "kesamutta",
		name: "Kesamutta",
		about: "A market town of the Kālāmas, in Kosala.",
		story: "Here the Kālāmas asked the Buddha which teachers to believe, and he told them how to find out.",
		events: KESAMUTTA_EVENTS,
		seedIds: KESAMUTTA_PLACE.seedIds,
		planned: 20,
		land: [700, 590, 860, 385],
		at: [84.86, 26.33],
		nudge: [-26, -8],
		scene: "fields",
		water: "well",
		cattle: true,
		road: {
			question: "How do I know what is true?",
			themes: "Doubt, testing a teaching, loving-kindness",
			pali: "attanāva jāneyyātha",
			english: "when you know for yourselves",
		},
	},
	{
		id: "gaya",
		name: "Gayā",
		about: "Gayā’s Head, a hill near the town, and Uruvelā by the river Nerañjarā.",
		story: "Here the Buddha told a thousand former fire-worshippers that everything they sense is on fire.",
		events: GAYA_EVENTS,
		seedIds: GAYA_PLACE.seedIds,
		planned: 18,
		land: [700, 590, 860, 385],
		at: [85.0, 24.78],
		nudge: [-20, 10],
		scene: "ridge",
		water: "river",
		deer: "rare",
		road: {
			question: "Where does it burn?",
			themes: "The senses, turning away, what makes one clean",
			pali: "sabbaṁ, bhikkhave, ādittaṁ",
			english: "all is blazing",
		},
	},
];

const isDev = Boolean(import.meta.env?.DEV);

/** Only in development, `/learn/by-heart?groves` tries out the later groves with its own copy of the progress, from groveTrial.ts. */
export const showsDrafts =
	isDev &&
	typeof location !== "undefined" &&
	new URLSearchParams(location.search).has("groves");

/** The name something is saved under. A trial of the drafts leaves what the learner's own grove saved alone. */
export const savedAs = (name: string): string => `${savedPrefix}${showsDrafts ? "trial-" : ""}${name}`;

/** The places a learner can come to. In development the drafts open as they will for visitors. */
export const PLACES = WRITTEN_PLACES.filter(({ draft }) => !draft || isDev);

/** The name inside a sentence. */
export const calledOf = ({ name, called }: LearnPaliPlace): string => called ?? name;

/** Places still to be written, so the map shows where the course is going. */
export const COMING_PLACES: Pick<LearnPaliPlace, "name" | "about" | "at" | "nudge">[] = [
	...WRITTEN_PLACES.filter((place) => !PLACES.includes(place)),
	{
		name: "Rājagaha",
		about: "Reflecting before you act, and the heartwood of the teaching.",
		at: [85.42, 25.03],
		nudge: [8, -12],
	},
	{ name: "Sāvatthī", about: "The mind, how things arise, and daily practice.", at: [82.05, 27.5] },
	{
		name: "Kosambī",
		about: "The handful of leaves: what he taught, and what he left out.",
		at: [81.39, 25.34],
	},
	{ name: "Vesālī", about: "How to know what is Dhamma.", at: [85.13, 25.99], nudge: [22, 6] },
	{ name: "Kusinārā", about: "The last teachings.", at: [83.89, 26.74] },
];

export function placeOfSeed(seedId: string): LearnPaliPlace | undefined {
	return PLACES.find((place) => place.seedIds.includes(seedId));
}
