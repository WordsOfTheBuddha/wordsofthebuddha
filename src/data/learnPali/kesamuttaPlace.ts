import type { Groundwork } from "./groundwork";
import type { PlaceEvent } from "./places";
import type { LearnPaliTheme } from "./types";

/** For places.ts. The land, its position in the field and the landscape are the grove thread's. */
export const KESAMUTTA_PLACE = {
	id: "kesamutta",
	name: "Kesamutta",
	about: "A market town of the Kālāmas, in Kosala.",
	story: "Here the Kālāmas asked the Buddha which teachers to believe, and he told them how to find out.",
	planned: 20,
	at: [84.86, 26.33] as [number, number],
	seedIds: [
		"right-to-doubt",
		"what-not-to-go-by",
		"for-good-or-harm",
		"overcome-by-greed",
		"when-to-let-go",
		"know-for-yourselves",
		"heart-without-borders",
		"above-below-across",
		"compassion-joy-equanimity",
		"first-assurance",
		"second-assurance",
		"third-assurance",
		"fourth-assurance",
		// From other discourses. See kesamuttaElsewhere.ts.
		"preserving-truth",
		"greed-cannot-see",
		"greed-falls-away",
		"greed-seen-within",
		"known-by-living-together",
		"talk-trouble-discussion",
		"two-causes-of-right-view",
	],
	core: ["what-not-to-go-by", "know-for-yourselves", "heart-without-borders", "first-assurance"],
};

export const KESAMUTTA_EVENTS: PlaceEvent[] = [
	{
		title: "The Kālāmas come with a question",
		suttaId: "an3.65",
		label: "AN 3.65",
		who: "the Kālāmas",
		text: "The Buddha comes to the town with a large Saṅgha. Some of the Kālāmas bow, some greet him, some only say their name, and some sit down in silence. Then they ask: every teacher who comes here praises his own teaching and tears down the others, so who is telling the truth?",
		part: [1, 4],
		scene: "arrive",
	},
	{
		title: "He tells them that doubt is fitting",
		opensAfter: 1,
		suttaId: "an3.65",
		label: "AN 3.65",
		who: "the Kālāmas",
		text: "The Buddha does not say whom to believe. He tells them that their doubt is fitting, and gives them ten things not to go by. The last is respect for a teacher.",
		part: [5, 6],
		pali: "Alañhi vo, kālāmā, kaṅkhituṁ",
		english: "It is fitting for you to be perplexed, Kālāmas",
		seedIds: ["right-to-doubt", "what-not-to-go-by", "when-to-let-go"],
		scene: "seated",
	},
	{
		title: "They answer for themselves",
		opensAfter: ["what-not-to-go-by"],
		suttaId: "an3.65",
		label: "AN 3.65",
		who: "the Kālāmas",
		text: "The Buddha asks what greed, hate and delusion do to a person, and the Kālāmas answer. Then he asks about being without them. The answers are theirs, and only after them does he say again: when you know for yourselves.",
		part: [7, 43],
		pali: "attanāva jāneyyātha",
		english: "when you know for yourselves",
		seedIds: ["for-good-or-harm", "overcome-by-greed", "know-for-yourselves"],
		scene: "seated",
	},
	{
		title: "A mind that fills every direction",
		opensAfter: ["know-for-yourselves"],
		suttaId: "an3.65",
		label: "AN 3.65",
		who: "the Kālāmas",
		text: "The Buddha describes someone free of ill will, who fills one direction after another with loving-kindness, compassion, appreciative joy and equanimity.",
		part: [44, 47],
		seedIds: ["heart-without-borders", "above-below-across", "compassion-joy-equanimity"],
		scene: "seated",
	},
	{
		title: "Four assurances, and a refuge",
		opensAfter: ["heart-without-borders"],
		suttaId: "an3.65",
		label: "AN 3.65",
		who: "the Kālāmas",
		text: "Whatever is true about another life, such a person has four assurances in this one. The Kālāmas repeat them back, and go for refuge to the Buddha, the Dhamma and the Saṅgha.",
		part: [48, 60],
		seedIds: ["first-assurance", "second-assurance", "third-assurance", "fourth-assurance"],
		scene: "all",
	},
];

export const KESAMUTTA_GROUNDWORK: Record<string, Groundwork> = {
	"right-to-doubt": { guides: ["speaking-to"] },
	"what-not-to-go-by": { guides: ["speaking-to", "case-endings"] },
	"for-good-or-harm": { guides: ["who-what", "case-endings", "while-doing"] },
	"know-for-yourselves": { wordsFrom: ["what-not-to-go-by"], guides: ["speaking-to", "this-all-other"] },
	"heart-without-borders": { guides: ["case-endings", "having-done"] },
	"compassion-joy-equanimity": { wordsFrom: ["heart-without-borders"], guides: ["case-endings", "compounds"] },
	"first-assurance": { guides: ["if-it-is-so", "case-endings"] },
	"second-assurance": { wordsFrom: ["first-assurance"], guides: ["if-it-is-so", "i-we-future"] },
	"preserving-truth": { guides: ["this-all-other", "i-we-future"] },
	"greed-cannot-see": { wordsFrom: ["for-good-or-harm"], guides: ["case-endings", "verbs-moods"] },
	"greed-seen-within": { wordsFrom: ["for-good-or-harm"], guides: ["if-it-is-so", "indeclinables-frames"] },
	"known-by-living-together": { guides: ["case-endings", "having-done"] },
	"two-causes-of-right-view": { guides: ["who-what", "from-because"] },
	"overcome-by-greed": { wordsFrom: ["for-good-or-harm"], guides: ["done-to", "small-words", "case-endings"] },
	"when-to-let-go": { wordsFrom: ["know-for-yourselves"], guides: ["this-all-other", "if-it-is-so"] },
	"above-below-across": { wordsFrom: ["heart-without-borders"], guides: ["case-endings", "having-done"] },
	"third-assurance": { wordsFrom: ["second-assurance"], guides: ["if-it-is-so", "i-we-future"] },
	"fourth-assurance": { wordsFrom: ["third-assurance"], guides: ["if-it-is-so", "i-we-future"] },
	"greed-falls-away": { wordsFrom: ["greed-cannot-see"], guides: ["who-that", "having-done"] },
	"talk-trouble-discussion": { wordsFrom: ["known-by-living-together"], guides: ["having-done", "case-endings"] },
};

/** New themes. "loving-kindness" also takes heart-without-borders. */
export const KESAMUTTA_THEMES: LearnPaliTheme[] = [
	{
		id: "knowing-for-yourself",
		title: "Knowing for yourself",
		paliTitle: "Attanāva jāneyyātha",
		kind: "quality",
		description: "How to weigh a teaching: what not to go by, what to ask, and what one can be sure of either way.",
		seedIds: ["right-to-doubt", "what-not-to-go-by", "for-good-or-harm", "know-for-yourselves", "first-assurance", "second-assurance", "preserving-truth", "greed-cannot-see", "greed-seen-within", "known-by-living-together", "two-causes-of-right-view", "when-to-let-go", "overcome-by-greed", "third-assurance", "fourth-assurance", "greed-falls-away", "talk-trouble-discussion"],
	},
	{
		id: "four-immeasurables",
		title: "The four divine abodes",
		paliTitle: "Brahmavihārā",
		kind: "list",
		description: "Loving-kindness, compassion, appreciative joy and equanimity, spread in every direction.",
		seedIds: ["heart-without-borders", "above-below-across", "compassion-joy-equanimity"],
	},
];

/** The card at the fork after the Deer Park. */
export const KESAMUTTA_CARD = {
	question: "How do I know what is true?",
	themes: ["Doubt", "Testing a teaching", "Loving-kindness"],
	pali: "attanāva jāneyyātha",
	english: "when you know for yourselves",
	passages: 20,
	other: "The other road opens after its quest.",
};
