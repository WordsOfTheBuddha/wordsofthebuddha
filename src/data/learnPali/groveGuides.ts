import type { LearnPaliGrammarGuide } from "./types";

/**
 * Guides that the groves after the Deer Park bring in. The first three belong to
 * Kesamutta, and the other two to Gayā. grammar.ts adds them to its own list, and the same tests cover them.
 */
export const GROVE_GUIDES: LearnPaliGrammarGuide[] = [
	{
		id: "this-all-other",
		order: 16,
		title: "This, all, other",
		paliTerm: "Sabbanāma",
		summary:
			"Small pointing words change their shape to fit what they point at. “This” is ayaṁ, idaṁ or ime, depending on the word beside it. “All” and “other” do the same, with endings you have mostly met.",
		rules: [
			{
				id: "this-ayam",
				pattern: "ayaṁ",
				role: "“this”, one thing, masculine or feminine",
				phrase: {
					segments: [{ text: "ayam", focus: true }, { text: "eva ariyo aṭṭhaṅgiko maggo" }],
					gloss: "it is just this Noble Eightfold Path",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 3,
				},
			},
			{
				id: "this-idam",
				pattern: "idaṁ",
				role: "“this”, one thing, neuter",
				phrase: {
					segments: [{ text: "Idaṁ", focus: true }, { text: " kho pana, bhikkhave, dukkhaṁ ariyasaccaṁ" }],
					gloss: "this, bhikkhus, is the noble truth of suffering",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 4,
				},
			},
			{
				id: "this-ime",
				pattern: "ime",
				role: "“these”, masculine",
				phrase: {
					segments: [{ text: "ime", focus: true }, { text: " dhammā kusalā" }],
					gloss: "these things are wholesome",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 28,
				},
			},
			{
				id: "this-etam",
				pattern: "etaṁ",
				role: "“this, that”, pointing to what was just said",
				phrase: {
					segments: [{ text: "etaṁ", focus: true }, { text: " mama, esohamasmi" }],
					gloss: "this is mine, this I am",
					suttaId: "sn22.59",
					passageLabel: "SN 22.59",
					paragraph: 13,
				},
			},
			{
				id: "all-sabbe",
				pattern: "sabbe",
				role: "“all”, masculine. One whole thing is sabbaṁ",
				phrase: {
					segments: [{ text: "sabbe", focus: true }, { text: " bhāyanti maccuno" }],
					gloss: "all are afraid of death",
					suttaId: "dhp129-145",
					passageLabel: "Dhp 129",
					paragraph: 1,
				},
			},
			{
				id: "other-paro",
				pattern: "paro, añño",
				role: "“other, another”",
				phrase: {
					segments: [{ text: "atthi " }, { text: "paro", focus: true }, { text: " loko" }],
					gloss: "there is another world",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 49,
				},
			},
		],
		seedIds: [
			"know-for-yourselves",
			"preserving-truth",
			"when-to-let-go",
		],
		checks: [
			{
				id: "which-this",
				kind: "sort",
				prompt: "Each phrase needs its own “this”. Sort them.",
				groups: ["ayaṁ", "idaṁ", "ime"],
				cards: [
					["maggo, the path", 0],
					["dukkhaṁ, suffering", 1],
					["dhammā, things", 2],
					["taṇhā, craving", 0],
					["saccaṁ, truth", 1],
				],
				explanation:
					"Maggo is masculine and taṇhā feminine, and both take ayaṁ. Words in -aṁ that are neuter take idaṁ. Dhammā is more than one, so it takes ime.",
			},
			{
				id: "all-verb",
				kind: "tap",
				prompt: "“All are afraid of death.” Tap the word that says “all”.",
				words: ["sabbe", "bhāyanti", "maccuno"],
				correct: [0],
				explanation: "Sabbe is “all”, more than one. The verb agrees: bhāyanti, “they are afraid”.",
			},
			{
				id: "sabbe-ending",
				prompt: "Which ending do ime and sabbe share, and what does it say here?",
				options: [
					{ id: "a", text: "-e: more than one" },
					{
						id: "b",
						text: "-e: in, or on",
						why: "In words like loke, “in the world”, -e does say “in”. In pointing words like ime, sabbe and te, as subjects, it says that there are several.",
					},
					{ id: "c", text: "-e: calling someone" },
				],
				correct: "a",
				explanation:
					"Ime is “these” and sabbe “all”. Pointing words take -e where nouns like dhamma take -ā: ime dhammā, sabbe dhammā.",
			},
		],
	},
	{
		id: "who-what",
		order: 17,
		title: "Who, what, by what",
		paliTerm: "Kiṁ",
		summary:
			"Words that ask begin with k-. After the k- come the endings you know, and they say what kind of answer is wanted: who, what, by what, which one.",
		rules: [
			{
				id: "what-kim",
				pattern: "kiṁ",
				role: "“what?”",
				phrase: {
					segments: [{ text: "Taṁ " }, { text: "kiṁ", focus: true }, { text: " maññatha, kālāmā" }],
					gloss: "what do you think, Kālāmas?",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 7,
				},
			},
			{
				id: "who-ko",
				pattern: "ko",
				role: "“who?”, or “what?” beside a word in -o",
				phrase: {
					segments: [
						{ text: "ko", focus: true },
						{ text: " nu kho rūpassa assādo, " },
						{ text: "ko", focus: true },
						{ text: " ādīnavo" },
					],
					gloss: "what is the gratification in form, what is the drawback?",
					suttaId: "sn22.26",
					passageLabel: "SN 22.26",
					paragraph: 3,
				},
			},
			{
				id: "by-what-kena",
				pattern: "kena",
				role: "“by what? with what?”",
				phrase: {
					segments: [{ text: "Kena", focus: true }, { text: " ādittaṁ" }],
					gloss: "with what is it blazing?",
					suttaId: "sn35.28",
					passageLabel: "SN 35.28",
					paragraph: 3,
				},
			},
			{
				id: "which-katama",
				pattern: "katamo, katamā",
				role: "“which one?”",
				phrase: {
					segments: [{ text: "Katamā", focus: true }, { text: " ca sā, bhikkhave, majjhimā paṭipadā" }],
					gloss: "and what, bhikkhus, is the middle way?",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 3,
				},
			},
		],
		seedIds: [
			"for-good-or-harm",
			"two-causes-of-right-view",
		],
		checks: [
			{
				id: "match-askers",
				kind: "match",
				prompt: "Match each word to what it asks.",
				pairs: [
					["ko", "who?"],
					["kiṁ", "what?"],
					["kena", "by what?"],
					["katamā", "which one?"],
					["kuto", "from where?"],
				],
				explanation: "The k- asks. The rest says how: -ena is “by”, as in anussavena, and -to is “from”.",
			},
			{
				id: "answer-to-kena",
				prompt: "Someone asks “Kena ādittaṁ?”, “With what is it blazing?” Which answer fits?",
				options: [
					{ id: "a", text: "rāgagginā, with the fire of passion" },
					{
						id: "b",
						text: "rāgaggi, the fire of passion",
						why: "That names the fire, but does not say “with”. Kena asks “with what?”, and the answer takes the same kind of ending.",
					},
					{ id: "c", text: "rāgaggissa, of the fire of passion" },
				],
				correct: "a",
				explanation:
					"The question and its answer share a form. Kena asks “with what?”, and -inā in agginā answers “with”.",
			},
			{
				id: "ko-beside-o",
				kind: "tap",
				prompt: "“What is the drawback?” Tap the word that asks.",
				words: ["ko", "ādīnavo"],
				correct: [0],
				explanation: "Ādīnavo is masculine, so the question word is ko. English says “what” here, not “who”.",
			},
		],
	},
	{
		id: "if-it-is-so",
		order: 18,
		title: "If it is so, one would",
		paliTerm: "Sace · Sattamī",
		summary:
			"Sace is “if”. Atthi is “there is”, and natthi “there is not”. A verb with -eyya- says what would or should happen, and the letters after it say who.",
		rules: [
			{
				id: "if-sace",
				pattern: "sace",
				role: "“if”",
				phrase: {
					segments: [{ text: "Sace", focus: true }, { text: " kho pana atthi paro loko" }],
					gloss: "if there is another world",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 49,
				},
			},
			{
				id: "there-is-atthi",
				pattern: "atthi, natthi",
				role: "“there is”, “there is not”",
				phrase: {
					segments: [{ text: "natthi", focus: true }, { text: " paro loko" }],
					gloss: "there is no other world",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 50,
				},
			},
			{
				id: "would-eyya",
				pattern: "-eyya",
				role: "“one would, one should”",
				phrase: {
					segments: [{ text: "na " }, { text: "haneyya", focus: true }, { text: " na ghātaye" }],
					gloss: "one should not kill, or cause another to kill",
					suttaId: "dhp129-145",
					passageLabel: "Dhp 129",
					paragraph: 1,
				},
			},
			{
				id: "would-eyyatha",
				pattern: "-eyyātha",
				role: "“you would, you should”, to several people",
				phrase: {
					segments: [{ text: "upasampajja " }, { text: "vihareyyātha", focus: true }],
					gloss: "you should enter upon and abide in them",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 28,
				},
			},
			{
				id: "would-eyyam",
				pattern: "-eyyaṁ",
				role: "“I would, I should”",
				phrase: {
					segments: [{ text: "upanissāya " }, { text: "vihareyyaṁ", focus: true }],
					gloss: "I would dwell in dependence",
					suttaId: "sn6.2",
					passageLabel: "SN 6.2",
					paragraph: 4,
				},
			},
		],
		seedIds: [
			"know-for-yourselves",
			"first-assurance",
			"second-assurance",
			"what-he-reveres",
			"greed-seen-within",
			"each-its-own-way",
			"when-to-let-go",
			"third-assurance",
			"fourth-assurance",
		],
		checks: [
			{
				id: "who-would",
				kind: "match",
				prompt: "All three say “would dwell”. Who would?",
				pairs: [
					["vihareyya", "one would"],
					["vihareyyaṁ", "I would"],
					["vihareyyātha", "you would"],
				],
				explanation: "The -eyya- says “would” in each. After it, -ṁ is “I” and -tha “you”, several people.",
			},
			{
				id: "is-or-would",
				kind: "sort",
				prompt: "Does it say what is so, or what would or should be?",
				groups: ["is", "would, should"],
				cards: [
					["viharati", 0],
					["atthi", 0],
					["haneyya", 1],
					["vihareyyaṁ", 1],
					["hoti", 0],
				],
				explanation: "Listen for -eyya-. Without it, the verb states what is so.",
			},
			{
				id: "sace-natthi",
				prompt: "What does “sace natthi” say?",
				options: [
					{ id: "a", text: "If there is not" },
					{
						id: "b",
						text: "There is not",
						why: "That is natthi alone. Sace in front makes it an “if”, so nothing is settled yet.",
					},
					{ id: "c", text: "If there were some" },
				],
				correct: "a",
				explanation: "Sace, “if”, and na + atthi, “there is not”.",
			},
		],
	},
	{
		id: "in-on-when",
		order: 19,
		title: "In, on, when",
		paliTerm: "Sattamī vibhatti",
		summary:
			"The endings -e, -smiṁ and -mhi say “in”, “on” or “at”. Beside something that happens, the same endings say “when”. You have met the plural: -esu, “in” several.",
		rules: [
			{
				id: "in-e",
				pattern: "-e",
				role: "“in”, one thing, masculine or neuter",
				phrase: {
					segments: [
						{
							text: "diṭṭhe",
							focus: true,
						},
						{
							text: " diṭṭhamattaṁ bhavissati",
						},
					],
					gloss: "in what is seen, there will merely be the seen",
					suttaId: "ud1.10",
					passageLabel: "Ud 1.10",
					paragraph: 13,
				},
			},
			{
				id: "in-smim",
				pattern: "-smiṁ",
				role: "“in”, and with an event “when”",
				phrase: {
					segments: [
						{
							text: "vimuttasmiṁ",
							focus: true,
						},
						{
							text: " vimuttamiti ñāṇaṁ hoti",
						},
					],
					gloss: "when released, there arises the knowledge: ‘Released’",
					suttaId: "sn35.28",
					passageLabel: "SN 35.28",
					paragraph: 11,
				},
			},
			{
				id: "in-mhi",
				pattern: "-mhi",
				role: "“in”, the same as -smiṁ",
				phrase: {
					segments: [
						{
							text: "Yamhi",
							focus: true,
						},
						{
							text: " saccañca dhammo ca",
						},
					],
					gloss: "in whom there is truth and Dhamma",
					suttaId: "ud1.9",
					passageLabel: "Ud 1.9",
					paragraph: 4,
				},
			},
			{
				id: "in-ayam",
				pattern: "-āyaṁ",
				role: "“in”, for feminine words",
				phrase: {
					segments: [
						{
							text: "bhagavā ",
						},
						{
							text: "gayāyaṁ",
							focus: true,
						},
						{
							text: " viharati",
						},
					],
					gloss: "the Blessed One was dwelling in Gayā",
					suttaId: "sn35.28",
					passageLabel: "SN 35.28",
					paragraph: 1,
				},
			},
		],
		seedIds: [
			"turning-away",
			"not-clean-by-water",
			"only-the-seen",
			"six-animals",
			"seeing-it-thus",
			"not-drawn-not-repelled",
		],
		checks: [
			{
				id: "where-when",
				kind: "sort",
				prompt: "Does it say “in”, or “by”?",
				groups: ["in", "by, with"],
				cards: [
					["diṭṭhe", 0],
					["udakena", 1],
					["vimuttasmiṁ", 0],
					["yamhi", 0],
					["anussavena", 1],
				],
				explanation: "-e, -smiṁ and -mhi are “in”. The ending -ena, although it begins with e, is “by” or “with”.",
			},
			{
				id: "loke",
				prompt: "Loko is “the world”. What does loke say?",
				options: [
					{
						id: "a",
						text: "in the world",
					},
					{
						id: "b",
						text: "worlds",
						why: "The plural of loko is lokā. In pointing words like ime and sabbe, -e does say “several”, but loka is a noun.",
					},
					{
						id: "c",
						text: "of the world",
					},
				],
				correct: "a",
				explanation: "Loke is “in the world”, as diṭṭhe is “in what is seen”.",
			},
			{
				id: "when-released",
				kind: "tap",
				prompt: "Tap the word that says “when it is released”.",
				words: ["vimuttasmiṁ", "vimuttamiti", "ñāṇaṁ", "hoti"],
				correct: [0],
				explanation: "Being released is an event, so -smiṁ, “in”, reads as “when”.",
			},
		],
	},
	{
		id: "bhikkhu-aggi",
		order: 20,
		title: "Words in -u and -i: bhikkhu, aggi",
		paliTerm: "U-kāranta · I-kāranta",
		summary:
			"Bhikkhu ends in -u and aggi, “fire”, in -i. They do the same jobs as dhammo and rūpaṁ, but most of their endings are their own: “with” is -nā, and “of” is -no.",
		rules: [
			{
				id: "u-subject",
				pattern: "bhikkhu, bhikkhū",
				role: "One is bhikkhu, and several are bhikkhū",
				phrase: {
					segments: [
						{
							text: "Attamanā te ",
						},
						{
							text: "bhikkhū",
							focus: true,
						},
					],
					gloss: "delighted, those bhikkhus",
					suttaId: "sn35.28",
					passageLabel: "SN 35.28",
					paragraph: 13,
				},
			},
			{
				id: "i-subject",
				pattern: "-ī",
				role: "“one who …”, as a subject",
				phrase: {
					segments: [
						{
							text: "pakkhī",
							focus: true,
						},
						{
							text: " āviñcheyya",
						},
					],
					gloss: "the bird would pull",
					suttaId: "sn35.247",
					passageLabel: "SN 35.247",
					paragraph: 11,
				},
			},
			{
				id: "object-im",
				pattern: "-iṁ, -uṁ",
				role: "What the action reaches",
				phrase: {
					segments: [
						{
							text: "Ahiṁ",
							focus: true,
						},
						{
							text: " gahetvā",
						},
					],
					gloss: "having caught a snake",
					suttaId: "sn35.247",
					passageLabel: "SN 35.247",
					paragraph: 10,
				},
			},
			{
				id: "by-ina",
				pattern: "-inā, -unā",
				role: "“with, by”",
				phrase: {
					segments: [
						{
							text: "Rāgagginā",
							focus: true,
						},
						{
							text: ", ",
						},
						{
							text: "dosagginā",
							focus: true,
						},
					],
					gloss: "with the fire of passion, with the fire of aversion",
					suttaId: "sn35.28",
					passageLabel: "SN 35.28",
					paragraph: 3,
				},
			},
			{
				id: "of-no",
				pattern: "-no",
				role: "“of, to”. You will also meet -ssa",
				phrase: {
					segments: [
						{
							text: "yassa kassaci ",
						},
						{
							text: "bhikkhuno",
							focus: true,
						},
					],
					gloss: "for any bhikkhu",
					suttaId: "sn35.247",
					passageLabel: "SN 35.247",
					paragraph: 12,
				},
			},
		],
		seedIds: [
			"all-ablaze",
			"when-things-become-clear",
			"not-drawn-not-repelled",
		],
		checks: [
			{
				id: "same-job",
				kind: "match",
				prompt: "Match each pair of words that do the same job.",
				pairs: [
					["dhammena", "agginā"],
					["dhammassa", "bhikkhuno"],
					["dhammaṁ", "ahiṁ"],
					["dhammo", "bhikkhu"],
				],
				explanation:
					"With, of, what is reached, and the subject. The jobs are the ones you know. Only the endings differ.",
			},
			{
				id: "one-or-many",
				prompt: "Bhikkhu and bhikkhū: what does the long ū say?",
				options: [
					{
						id: "a",
						text: "More than one",
					},
					{
						id: "b",
						text: "A call: “bhikkhus!”",
						why: "When he calls them, he says bhikkhave. Bhikkhū is the subject: “the bhikkhus”.",
					},
					{
						id: "c",
						text: "Nothing, it is only spelling",
					},
				],
				correct: "a",
				explanation: "Bhikkhu is one, and te bhikkhū “those bhikkhus”. One long vowel makes the difference.",
			},
			{
				id: "with-the-eye",
				kind: "cloze",
				prompt: "Cakkhu is “the eye”. Complete “having seen a form with the eye”.",
				before: "bhikkhu ",
				after: " rūpaṁ disvā",
				answers: ["cakkhunā"],
				display: "cakkhunā",
				wordBank: ["cakkhunā", "cakkhuno", "cakkhu", "cakkhuṁ"],
				explanation: "“With” is -nā, so cakkhunā, as in agginā.",
			},
		],
	},
];
