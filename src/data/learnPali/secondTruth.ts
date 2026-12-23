/** The second noble truth (SN 56.11), taught in three parts. Edit the teaching here. */

export type Exercise = { id: string; prompt: string; note?: string } & (
	| { kind: "choose"; options: string[]; answer: string }
	| { kind: "multi"; options: string[]; answers: string[] }
	| { kind: "gloss"; words: [pali: string, meaning: string][] }
	| { kind: "match"; pairs: [pali: string, meaning: string][] }
	| { kind: "fill" | "type"; before: string; after: string; answer: string; bank?: string[] }
	| { kind: "order"; chunks: string[] }
	| { kind: "recall"; line: string }
	| { kind: "own"; model: string }
);

export type PartId = "a" | "b" | "c";

export type Part = {
	id: PartId;
	title: string;
	pali: string;
	english: string;
	meet: Exercise[];
	words: Exercise[];
	shape: Exercise[];
};

export const PASSAGE_ID = "craving-arising";

export const PASSAGE = {
	title: "The arising of suffering",
	source: "SN 56.11",
	href: "/sn/sn56.11",
	setting:
		"The first discourse, given to five monks in the Deer Park at Isipatana, near Bārāṇasī.",
};

export const PARTS: Part[] = [
	{
		id: "a",
		title: "The craving that leads to rebirth",
		pali: "Idaṁ kho pana, bhikkhave, dukkhasamudayaṁ ariyasaccaṁ— yāyaṁ taṇhā ponobbhavikā",
		english:
			"This, bhikkhus, is the noble truth of the arising of suffering: it is this craving which leads to rebirth",
		meet: [
			{
				id: "a-about",
				kind: "choose",
				prompt: "What is this truth about?",
				options: [
					"Where suffering comes from",
					"What suffering is",
					"How suffering ends",
					"The path to practise",
				],
				answer: "Where suffering comes from",
			},
		],
		words: [
			{
				id: "a-gloss",
				kind: "gloss",
				prompt: "Tap each word to see what it means.",
				words: [
					["idaṁ", "this"],
					["kho pana", "now"],
					["bhikkhave", "monks (addressing them)"],
					["dukkhasamudayaṁ", "the arising of suffering"],
					["ariyasaccaṁ", "noble truth"],
					["yāyaṁ", "that is, this which"],
					["taṇhā", "craving, thirst"],
					["ponobbhavikā", "leading to renewed existence"],
				],
			},
			{
				id: "a-fill",
				kind: "fill",
				prompt: "Which word completes the line?",
				before: "yāyaṁ",
				after: "ponobbhavikā",
				answer: "taṇhā",
				bank: ["taṇhā", "dukkhaṁ", "saccaṁ", "maggo"],
				note: "yāyaṁ is yā ayaṁ, “that which”. It points ahead to taṇhā.",
			},
		],
		shape: [
			{
				id: "a-order",
				kind: "order",
				prompt: "Put the line back in order.",
				chunks: ["Idaṁ kho pana, bhikkhave,", "dukkhasamudayaṁ", "ariyasaccaṁ—", "yāyaṁ taṇhā", "ponobbhavikā"],
			},
			{
				id: "a-type",
				kind: "type",
				prompt: "Type the missing word: “the arising of suffering”.",
				before: "Idaṁ kho pana, bhikkhave,",
				after: "ariyasaccaṁ",
				answer: "dukkhasamudayaṁ",
				note: "dukkha (suffering) joined to samudaya (arising).",
			},
		],
	},
	{
		id: "b",
		title: "Delight and passion",
		pali: "nandirāgasahagatā tatratatrābhinandinī,",
		english: "accompanied by delight and passion, seeking delight here and there",
		meet: [
			{
				id: "b-about",
				kind: "choose",
				prompt: "What goes along with this craving?",
				options: ["Delight and passion", "Calm and clarity", "Doubt and confusion", "Anger and ill will"],
				answer: "Delight and passion",
			},
		],
		words: [
			{
				id: "b-match",
				kind: "match",
				prompt: "Match each piece to its meaning.",
				pairs: [
					["nandi", "delight"],
					["rāga", "passion"],
					["sahagatā", "accompanied by"],
					["tatratatra", "here and there"],
					["abhinandinī", "delighting in"],
				],
			},
		],
		shape: [
			{
				id: "b-order",
				kind: "order",
				prompt: "Build the description of craving.",
				chunks: ["yāyaṁ taṇhā", "ponobbhavikā", "nandirāgasahagatā", "tatratatrābhinandinī"],
				note: "All three descriptions agree with taṇhā, because they describe it.",
			},
			{
				id: "b-type",
				kind: "type",
				prompt: "Type the missing word: “accompanied by delight and passion”.",
				before: "ponobbhavikā",
				after: "tatratatrābhinandinī",
				answer: "nandirāgasahagatā",
				note: "One long word: nandi + rāga + sahagatā.",
			},
		],
	},
	{
		id: "c",
		title: "Three kinds of craving",
		pali: "seyyathidaṁ— kāmataṇhā, bhavataṇhā, vibhavataṇhā.",
		english:
			"namely, craving for sensual pleasures, craving for existence, craving for non-existence.",
		meet: [
			{
				id: "c-three",
				kind: "multi",
				prompt: "Which three kinds of craving are named? Choose all three.",
				options: [
					"For sensual pleasures",
					"For existence",
					"For non-existence",
					"For wealth",
					"For knowledge",
				],
				answers: ["For sensual pleasures", "For existence", "For non-existence"],
			},
		],
		words: [
			{
				id: "c-match",
				kind: "match",
				prompt: "Match each word to its meaning.",
				pairs: [
					["seyyathidaṁ", "namely"],
					["kāmataṇhā", "craving for sensual pleasures"],
					["bhavataṇhā", "craving for existence"],
					["vibhavataṇhā", "craving for non-existence"],
				],
				note: "seyyathidaṁ introduces a list.",
			},
		],
		shape: [
			{
				id: "c-order",
				kind: "order",
				prompt: "Put the list in the order the Buddha gave it.",
				chunks: ["seyyathidaṁ—", "kāmataṇhā,", "bhavataṇhā,", "vibhavataṇhā."],
			},
			{
				id: "c-type",
				kind: "type",
				prompt: "Type the missing word: “craving for existence”.",
				before: "kāmataṇhā,",
				after: "vibhavataṇhā",
				answer: "bhavataṇhā",
			},
		],
	},
];

export const OWN_WORDS: Exercise = {
	id: "own",
	kind: "own",
	prompt: "In your own words: how does craving lead to suffering? Think of one time you saw it.",
	model:
		"Craving reaches for something, delights in it here and there, and leans into becoming: wanting pleasure, wanting to be something, or wanting not to be. That keeps the round going, and with it suffering.",
};

/** Drawn on for spaced reviews, one of each group in turn. */
export const REVIEW_MEANING: Exercise[] = [
	{
		id: "r-ponob",
		kind: "choose",
		prompt: "What does ponobbhavikā mean?",
		options: ["Leading to renewed existence", "Accompanied by delight", "Seeking here and there", "Leading to cessation"],
		answer: "Leading to renewed existence",
	},
	{
		id: "r-samudaya",
		kind: "choose",
		prompt: "What does dukkhasamudayaṁ mean?",
		options: ["The arising of suffering", "The cessation of suffering", "Suffering itself", "The path out of suffering"],
		answer: "The arising of suffering",
	},
	PARTS[2].meet[0],
	{
		id: "r-nandi",
		kind: "choose",
		prompt: "Which word says craving delights here and there?",
		options: ["tatratatrābhinandinī", "nandirāgasahagatā", "ponobbhavikā", "seyyathidaṁ"],
		answer: "tatratatrābhinandinī",
	},
];

export const REVIEW_TYPE: Exercise[] = [
	{ ...(PARTS[0].shape[1] as Exercise), id: "r-type-samudaya" },
	{ ...(PARTS[1].shape[1] as Exercise), id: "r-type-nandi" },
	{
		id: "r-type-vibhava",
		kind: "type",
		prompt: "Type the missing word.",
		before: "kāmataṇhā, bhavataṇhā,",
		after: "",
		answer: "vibhavataṇhā",
	},
	{
		id: "r-type-ponob",
		kind: "type",
		prompt: "Type the missing word.",
		before: "yāyaṁ taṇhā",
		after: "nandirāgasahagatā",
		answer: "ponobbhavikā",
	},
];

/** Typed from memory, with no word bank. */
export const REVIEW_RECALL: Exercise[] = PARTS.map((part) => ({
	id: `r-recall-${part.id}`,
	kind: "recall",
	prompt: `Type this part from memory: “${part.english}”`,
	line: part.pali,
}));
