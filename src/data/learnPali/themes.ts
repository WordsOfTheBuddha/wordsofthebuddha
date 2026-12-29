import { GAYA_THEMES } from "./gayaPlace";
import { KESAMUTTA_THEMES } from "./kesamuttaPlace";
import type { LearnPaliTheme } from "./types";

/**
 * Themes are views over the same shared seeds. Progress, growth, and drops
 * always live on a seed, never on a theme.
 */
export const THEMES: LearnPaliTheme[] = [
	...KESAMUTTA_THEMES,
	...GAYA_THEMES,
	{
		id: "four-noble-truths",
		title: "Four Noble Truths",
		paliTitle: "Cattāri Ariyasaccāni",
		kind: "list",
		description:
			"The Buddha’s first discourse sets out suffering, its arising, its ending, and the path in brief.",
		seedIds: [
			"dukkha-in-brief",
			"craving-arising",
			"cessation-truth",
			"eightfold-path",
			"dukkha-truth",
			"path-truth",
			"desire-the-root",
			"feeding-the-fire",
			"what-kondanna-saw",
			"craving-and-sorrow",
			"foremost-path",
			"safe-refuge",
		],
	},
	{
		id: "noble-eightfold-path",
		title: "Noble Eightfold Path",
		paliTitle: "Ariya Aṭṭhaṅgiko Maggo",
		kind: "list",
		description:
			"The middle way the Buddha awakened to: eight factors from right view to right collectedness.",
		seedIds: ["eightfold-path", "path-truth", "good-friends", "foremost-path"],
	},
	{
		id: "five-aggregates",
		title: "Five Aggregates",
		paliTitle: "Pañcupādānakkhandhā",
		kind: "list",
		description:
			"Form, feeling, perception, intentional constructs, and consciousness—gathered up as the first noble truth in brief.",
		seedIds: [
			"dukkha-in-brief",
			"aggregates-not-self",
			"not-mine",
			"second-dart",
			"putting-down-the-burden",
		],
	},
	{
		id: "not-self",
		title: "Not-self",
		paliTitle: "Anattā",
		kind: "quality",
		description:
			"Each aggregate is not-self; all things are not-self. Three passages turn that seeing into the path to purification.",
		seedIds: ["aggregates-not-self", "three-characteristics", "not-mine", "only-the-seen", "the-empty-world", "neither-here-nor-there"],
	},
	{
		id: "three-characteristics",
		title: "Three Characteristics",
		paliTitle: "Tilakkhaṇa",
		kind: "verses",
		description:
			"Three linked Dhammapada verses: impermanent, unsatisfactory, not-self—seen with wisdom.",
		seedIds: ["three-characteristics"],
	},
	{
		id: "sati",
		title: "Sati",
		paliTitle: "Sati",
		kind: "quality",
		description:
			"Mindfulness while breathing in and out, and recollection of peace: two one-thing practices from AN 1.296–305.",
		seedIds: ["anapanassati", "upasamanussati", "six-animals"],
	},
	{
		id: "loving-kindness",
		title: "Mettā",
		paliTitle: "Mettā",
		kind: "quality",
		description:
			"Loving-kindness that outshines limited merit, and the mother’s protection that measures a boundless heart.",
		seedIds: ["metta-verse", "metta-mother", "heart-without-borders"],
	},
	{
		id: "heedfulness",
		title: "Appamāda",
		paliTitle: "Appamāda",
		kind: "quality",
		description:
			"Diligence as the path to the deathless, and the steady meditators who attain Nibbāna.",
		seedIds: ["appamada-deathless", "appamada-nibbana"],
	},
	{
		id: "nibbana",
		title: "Nibbāna",
		paliTitle: "Nibbāna",
		kind: "quality",
		description:
			"The end of craving, called the deathless: what the Buddha looked for, found, and said can be seen in this life.",
		seedIds: ["the-deathless", "noble-search", "nibbana-you-can-see", "maras-snare", "turning-away", "what-he-reveres", "what-had-to-be-done", "crossing-the-flood", "neither-here-nor-there", "without-respect"],
	},
	{
		id: "mind",
		title: "The mind",
		paliTitle: "Citta",
		kind: "quality",
		description:
			"How the mind meets pain, and how it leans toward what one often thinks about.",
		seedIds: ["second-dart", "what-you-often-think", "all-ablaze", "turning-away", "not-clean-by-water", "where-they-spring-from", "when-things-become-clear", "only-the-seen", "ablaze-with-birth", "seeing-it-thus", "boys-with-a-crow", "crossing-the-flood", "each-its-own-way", "not-drawn-not-repelled"],
	},
];
