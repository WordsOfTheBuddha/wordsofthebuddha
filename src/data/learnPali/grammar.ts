import type { LearnPaliGrammarGuide } from "./types";

/**
 * Passage-first grammar primer.
 * Every example is a short verbatim Pali phrase from a discourse, with the
 * taught form(s) marked as focus segments. learnPaliContent.test.ts verifies
 * every phrase against the Pali source and its linked paragraph.
 */
export const GRAMMAR_GUIDES: LearnPaliGrammarGuide[] = [
	{
		id: "gender-nominative",
		order: 1,
		title: "Noun genders & the subject ending",
		paliTerm: "Liṅga · Paṭhamā",
		summary:
			"In Pali, the ending of a noun tells you both its grammatical gender and its job in the sentence. The most common starting form (nominative) marks the subject—what the sentence is about.",
		rules: [
			{
				id: "gender-o-masculine",
				pattern: "-o",
				role: "Masculine singular subject",
				phrase: {
					segments: [
						{ text: "cāgo", focus: true },
						{ text: " " },
						{ text: "paṭinissaggo", focus: true },
						{ text: " mutti " },
						{ text: "anālayo", focus: true },
					],
					gloss:
						"the forsaking and relinquishing of it, freedom from it, absence of reliance on it",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 6,
				},
			},
			{
				id: "gender-a-feminine",
				pattern: "-ā",
				role: "Feminine singular subject",
				phrase: {
					segments: [
						{ text: "yāyaṁ " },
						{ text: "taṇhā", focus: true },
						{ text: " ponobbhavikā" },
					],
					gloss: "this craving which leads to rebirth",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 5,
				},
			},
			{
				id: "gender-am-neuter",
				pattern: "-aṁ",
				role: "Neuter singular subject",
				phrase: {
					segments: [
						{ text: "Viññāṇaṁ", focus: true },
						{ text: " anattā" },
					],
					gloss: "consciousness is not-self",
					suttaId: "sn22.59",
					passageLabel: "SN 22.59",
					paragraph: 8,
				},
			},
			{
				id: "gender-i-feminine",
				pattern: "-i",
				role: "Feminine noun ending in -i",
				phrase: {
					segments: [
						{ text: "Katamo ekadhammo? " },
						{ text: "Ānāpānassati", focus: true },
					],
					gloss:
						"What is that one quality? Mindfulness while breathing in and out",
					suttaId: "an1.296-305",
					passageLabel: "AN 1.302",
					paragraph: 7,
				},
			},
		],
		seedIds: [
			"craving-arising",
			"cessation-truth",
			"aggregates-not-self",
			"anapanassati",
			"upasamanussati",
		],
		checks: [
			{
				id: "neuter-ending",
				prompt:
					"In SN 22.59, the Buddha lists rūpaṁ, vedanā, saññā, viññāṇaṁ. Which ending marks a neuter singular noun?",
				options: [
					{ id: "a", text: "-o, as in cāgo" },
					{ id: "b", text: "-aṁ, as in rūpaṁ" },
					{ id: "c", text: "-ā, as in taṇhā" },
				],
				correct: "b",
				explanation:
					"Neuter nouns like rūpaṁ and viññāṇaṁ end in -aṁ when they are the subject. Vedanā and saññā end in -ā because they are feminine, like taṇhā.",
			},
			{
				id: "masculine-ending",
				prompt:
					"Which of these is a masculine noun standing as the subject?",
				options: [
					{ id: "a", text: "cāgo" },
					{ id: "b", text: "taṇhā" },
					{ id: "c", text: "viññāṇaṁ" },
				],
				correct: "a",
				explanation:
					"Cāgo, “forsaking”, has the masculine ending -o. Taṇhā is feminine and viññāṇaṁ is neuter.",
			},
			{
				id: "feminine-subjects",
				prompt:
					"Taṇhā and ānāpānassati have different endings. What do they have in common?",
				options: [
					{ id: "a", text: "Both are plural" },
					{ id: "b", text: "Both are neuter" },
					{ id: "c", text: "Both are feminine subjects" },
				],
				correct: "c",
				explanation:
					"Many feminine nouns end in -ā, like taṇhā. Others end in -i, like ānāpānassati.",
			},
		],
	},
	{
		id: "agreement-plurals",
		order: 2,
		title: "Singular vs. plural & agreement",
		paliTerm: "Vacana",
		summary:
			"Adjectives and describing words change their ending to match the noun they describe. When a subject is plural, the words linked to it usually share a plural ending too.",
		rules: [
			{
				id: "plural-a-subject-agreement",
				pattern: "-ā",
				role: "Masculine plural subject & adjective",
				phrase: {
					segments: [
						{
							text: "pañcupādānakkhandhā dukkhā",
							focus: true,
						},
					],
					gloss: "the five aggregates of clinging are suffering",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 4,
				},
			},
			{
				id: "plural-e-qualifier",
				pattern: "-e",
				role: "Masculine plural qualifier",
				phrase: {
					segments: [
						{ text: "Sabbe", focus: true },
						{ text: " saṅkhārā aniccā" },
					],
					gloss: "all conditioned things are impermanent",
					suttaId: "dhp273-289",
					passageLabel: "Dhp 277",
					paragraph: 5,
				},
			},
			{
				id: "agreement-o-singular",
				pattern: "-o … -o",
				role: "Masculine singular agreement",
				phrase: {
					segments: [
						{ text: "Ayameva " },
						{ text: "ariyo aṭṭhaṅgiko maggo", focus: true },
					],
					gloss: "this very noble eightfold path",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 3,
				},
			},
			{
				id: "plural-a-people",
				pattern: "-ā (people)",
				role: "Plural adjectives used as nouns",
				phrase: {
					segments: [
						{ text: "Appamattā", focus: true },
						{ text: " na mīyanti" },
					],
					gloss: "the diligent do not die",
					suttaId: "dhp21-32",
					passageLabel: "Dhp 21",
					paragraph: 1,
				},
			},
		],
		seedIds: [
			"dukkha-in-brief",
			"eightfold-path",
			"three-characteristics",
			"appamada-deathless",
			"appamada-nibbana",
		],
		checks: [
			{
				id: "plural-agreement",
				prompt:
					"Why does dukkhā end in -ā instead of -aṁ in “saṅkhittena pañcupādānakkhandhā dukkhā”?",
				options: [
					{ id: "a", text: "It agrees with the plural subject, pañcupādānakkhandhā" },
					{ id: "b", text: "It is the object of a verb" },
					{ id: "c", text: "It is a feminine noun, like taṇhā" },
				],
				correct: "a",
				explanation:
					"Pañcupādānakkhandhā, “the five aggregates of clinging”, is plural. Dukkhā describes it, so it takes the plural ending too.",
			},
			{
				id: "singular-agreement",
				prompt:
					"In “ariyo aṭṭhaṅgiko maggo”, why do all three words end in -o?",
				options: [
					{ id: "a", text: "They are the subjects of three sentences" },
					{ id: "b", text: "Ariyo and aṭṭhaṅgiko describe maggo, so they match it" },
					{ id: "c", text: "The ending -o makes them plural" },
				],
				correct: "b",
				explanation:
					"Maggo, “path”, is masculine singular. Ariyo, “noble”, and aṭṭhaṅgiko, “eightfold”, take the same ending because they describe it.",
			},
			{
				id: "plural-people",
				prompt:
					"“Appamattā na mīyanti” means “the diligent do not die”. What does the ending of appamattā tell you?",
				options: [
					{ id: "a", text: "One person is meant" },
					{ id: "b", text: "The sentence is a question" },
					{ id: "c", text: "More than one person is meant" },
				],
				correct: "c",
				explanation:
					"The ending -ā is plural here: “the diligent ones”. A describing word can stand alone like this and mean the people it describes.",
			},
		],
	},
	{
		id: "compounds",
		order: 3,
		title: "Reading Pali compounds",
		paliTerm: "Samāsa",
		summary:
			"Pali loves joining words together into a single long word. To unpack a compound, split it into pieces, look at the ending on the very last word only, and usually read the relationship from right to left.",
		rules: [
			{
				id: "compound-dependent",
				pattern: "X + Y",
				role: "Dependent (tatpuruṣa): “Y of/for X”",
				phrase: {
					segments: [
						{
							text: "kāmataṇhā, bhavataṇhā, vibhavataṇhā",
							focus: true,
						},
					],
					gloss:
						"craving for sensual pleasures, craving for existence, craving for non-existence",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 5,
				},
			},
			{
				id: "compound-multiword",
				pattern: "X + Y + Z",
				role: "Multi-word noun; last word takes the ending",
				phrase: {
					segments: [
						{ text: "saṅkhittena " },
						{ text: "pañcupādānakkhandhā", focus: true },
					],
					gloss: "in brief, the five aggregates of clinging",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 4,
				},
			},
			{
				id: "compound-samma-prefix",
				pattern: "sammā- + X",
				role: "Fixed prefix compound",
				phrase: {
					segments: [
						{
							text: "sammādiṭṭhi sammāsaṅkappo sammāvācā",
							focus: true,
						},
					],
					gloss: "right view, right intention, right speech",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 3,
				},
			},
			{
				id: "sandhi-a-merge",
				pattern: "a + a → ā",
				role: "Sound-join (sandhi): upasama (peace) + anussati (recollection)",
				phrase: {
					segments: [
						{ text: "Katamo ekadhammo? " },
						{ text: "Upasamānussati", focus: true },
					],
					gloss:
						"What is that one quality? Recollection of peace",
					suttaId: "an1.296-305",
					passageLabel: "AN 1.305",
					paragraph: 10,
				},
			},
			{
				id: "compound-amata-pada",
				pattern: "amata + pada → amatapadaṁ",
				role: "Compound: “the deathless path/state”",
				phrase: {
					segments: [
						{ text: "Appamādo " },
						{ text: "amatapadaṁ", focus: true },
					],
					gloss: "diligence is the path to the deathless",
					suttaId: "dhp21-32",
					passageLabel: "Dhp 21",
					paragraph: 1,
				},
			},
		],
		seedIds: [
			"dukkha-in-brief",
			"craving-arising",
			"cessation-truth",
			"eightfold-path",
			"anapanassati",
			"upasamanussati",
			"appamada-deathless",
		],
		checks: [
			{
				id: "last-word",
				prompt:
					"In a compound like bhavataṇhā (bhava “existence” + taṇhā “craving”), which part carries the ending for the whole word?",
				options: [
					{ id: "a", text: "The first word, bhava" },
					{ id: "b", text: "Each word has its own ending" },
					{ id: "c", text: "The last word, taṇhā" },
				],
				correct: "c",
				explanation:
					"The earlier part, bhava, stays in its bare form. Only the last word, taṇhā, takes the ending.",
			},
			{
				id: "reading-order",
				prompt:
					"Vibhavataṇhā joins vibhava, “non-existence”, to taṇhā, “craving”. What does the whole word mean?",
				options: [
					{ id: "a", text: "Craving for non-existence" },
					{ id: "b", text: "The non-existence of craving" },
					{ id: "c", text: "Craving and non-existence" },
				],
				correct: "a",
				explanation:
					"Start from the last word, “craving”, and let the first word say what kind it is: craving for non-existence.",
			},
			{
				id: "sound-join",
				prompt:
					"Upasama and anussati join to make upasamānussati. What happens where they meet?",
				options: [
					{ id: "a", text: "The first word loses its last syllable" },
					{ id: "b", text: "The two short a sounds become one long ā" },
					{ id: "c", text: "A new word, ā, is put between them" },
				],
				correct: "b",
				explanation:
					"Upasama ends in a and anussati begins with a. Said together, they become one long ā.",
			},
		],
	},
	{
		id: "case-endings",
		order: 4,
		title: "Key case endings (beyond the subject)",
		paliTerm: "Vibhatti",
		summary:
			"Instead of separate prepositions like “with”, “to”, or “in”, Pali changes the end of the noun. Learning just four common endings unlocks most short sutta lines.",
		rules: [
			{
				id: "case-instrumental",
				pattern: "-ena / -āya",
				role: "Instrumental: “by / with”",
				phrase: {
					segments: [
						{ text: "saṅkhittena", focus: true },
						{ text: " pañcupādānakkhandhā dukkhā" },
					],
					gloss:
						"in summary, the five aggregates of clinging are suffering",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 4,
				},
			},
			{
				id: "case-dative",
				pattern: "-āya / -iyā",
				role: "Dative: “to / for”",
				phrase: {
					segments: [
						{ text: "esa maggo " },
						{ text: "visuddhiyā", focus: true },
					],
					gloss: "this is the path to purification",
					suttaId: "dhp273-289",
					passageLabel: "Dhp 277",
					paragraph: 5,
				},
			},
			{
				id: "case-accusative",
				pattern: "-aṁ",
				role: "Accusative: direct object of an action",
				phrase: {
					segments: [
						{ text: "Phusanti dhīrā " },
						{ text: "nibbānaṁ", focus: true },
					],
					gloss: "the steadfast ones attain Nibbāna",
					suttaId: "dhp21-32",
					passageLabel: "Dhp 23",
					paragraph: 3,
				},
			},
			{
				id: "case-locative-plural",
				pattern: "-esu",
				role: "Locative plural: “in / among / towards”",
				phrase: {
					segments: [
						{ text: "Evampi " },
						{ text: "sabbabhūtesu", focus: true },
					],
					gloss: "so too, towards all beings",
					suttaId: "snp1.8",
					passageLabel: "Snp 1.8",
					paragraph: 7,
				},
			},
		],
		seedIds: [
			"dukkha-in-brief",
			"three-characteristics",
			"metta-mother",
			"appamada-nibbana",
		],
		checks: [
			{
				id: "towards-all",
				prompt:
					"In the Metta sutta, sabbabhūtesu ends in -esu. What does that ending tell you?",
				options: [
					{ id: "a", text: "“Towards” or “among”: towards all beings" },
					{ id: "b", text: "“By”: by all beings" },
					{ id: "c", text: "“Not”: no beings" },
				],
				correct: "a",
				explanation:
					"The ending -esu is the locative plural. It says where, among whom or towards whom: “towards all beings”.",
			},
			{
				id: "the-object",
				prompt:
					"“Phusanti dhīrā nibbānaṁ” means “the steadfast ones attain Nibbāna”. Which word names what is attained?",
				options: [
					{ id: "a", text: "dhīrā" },
					{ id: "b", text: "nibbānaṁ" },
					{ id: "c", text: "phusanti" },
				],
				correct: "b",
				explanation:
					"Nibbānaṁ ends in -aṁ because it is the object, the thing attained. Dhīrā are the ones who attain it, and phusanti is the verb.",
			},
			{
				id: "the-word-to",
				prompt:
					"“Esa maggo visuddhiyā” means “this is the path to purification”. Where does Pali say “to”?",
				options: [
					{ id: "a", text: "In the word esa" },
					{ id: "b", text: "In the ending of maggo" },
					{ id: "c", text: "In the ending of visuddhiyā" },
				],
				correct: "c",
				explanation:
					"Visuddhi is “purification”. With the ending -iyā, visuddhiyā here means “to purification”, so no separate word for “to” is needed.",
			},
		],
	},
	{
		id: "verbs-moods",
		order: 5,
		title: "Verbs, moods & “is / are” equations",
		paliTerm: "Ākhyāta",
		summary:
			"Verb endings show both who is doing the action and the mood (stating a fact vs. giving gentle advice). And when linking two nouns with “is/are”, Pali often drops the verb completely.",
		rules: [
			{
				id: "verb-present-singular",
				pattern: "-ti",
				role: "Present singular: “he/she/one does”",
				phrase: {
					segments: [
						{ text: "Yo ca mettaṁ " },
						{ text: "bhāvayati", focus: true },
					],
					gloss: "one who develops loving-kindness",
					suttaId: "iti27",
					passageLabel: "Iti 27",
					paragraph: 7,
				},
			},
			{
				id: "verb-present-plural",
				pattern: "-nti",
				role: "Present plural: “they do”",
				phrase: {
					segments: [
						{ text: "Phusanti", focus: true },
						{ text: " dhīrā nibbānaṁ" },
					],
					gloss: "the steadfast ones attain Nibbāna",
					suttaId: "dhp21-32",
					passageLabel: "Dhp 23",
					paragraph: 3,
				},
			},
			{
				id: "verb-present-plural-honti",
				pattern: "-nti (honti)",
				role: "Present plural: “they are / become”",
				phrase: {
					segments: [
						{ text: "Tanū saṁyojanā " },
						{ text: "honti", focus: true },
					],
					gloss: "the fetters become weak",
					suttaId: "iti27",
					passageLabel: "Iti 27",
					paragraph: 7,
				},
			},
			{
				id: "verb-optative",
				pattern: "-e",
				role: "Optative: “one should …”",
				phrase: {
					segments: [
						{ text: "Mānasaṁ " },
						{ text: "bhāvaye", focus: true },
						{ text: " aparimāṇaṁ" },
					],
					gloss: "one should cultivate a boundless heart",
					suttaId: "snp1.8",
					passageLabel: "Snp 1.8",
					paragraph: 7,
				},
			},
			{
				id: "verbless-equation",
				pattern: "(no verb)",
				role: "Noun + noun equation (“is / are”)",
				phrase: {
					segments: [
						{ text: "Viññāṇaṁ anattā", focus: true },
					],
					gloss: "consciousness is not-self",
					suttaId: "sn22.59",
					passageLabel: "SN 22.59",
					paragraph: 8,
				},
			},
		],
		seedIds: [
			"aggregates-not-self",
			"metta-verse",
			"metta-mother",
			"appamada-nibbana",
		],
		checks: [
			{
				id: "fact-or-advice",
				prompt:
					"Compare bhāvayati (Iti 27) and bhāvaye (Snp 1.8). How does the ending change the meaning?",
				options: [
					{ id: "a", text: "Bhāvayati is “develops”, and bhāvaye is “should develop”" },
					{ id: "b", text: "Bhāvayati is “will develop”, and bhāvaye is “developed”" },
					{ id: "c", text: "Bhāvayati is about many people, and bhāvaye is about one" },
				],
				correct: "a",
				explanation:
					"The ending -ti states what someone does. The ending -e here says what one should do.",
			},
			{
				id: "one-or-many",
				prompt:
					"Bhāvayati means “one develops”. What does the ending -nti tell you in phusanti?",
				options: [
					{ id: "a", text: "One person attains" },
					{ id: "b", text: "More than one person attains" },
					{ id: "c", text: "One should attain" },
				],
				correct: "b",
				explanation:
					"One person takes -ti, and more than one takes -nti: phusanti, “they attain”.",
			},
			{
				id: "no-verb",
				prompt:
					"“Viññāṇaṁ anattā” has no verb. How do you read it?",
				options: [
					{ id: "a", text: "“Consciousness should be not-self”" },
					{ id: "b", text: "“Consciousness was not-self”" },
					{ id: "c", text: "“Consciousness is not-self”" },
				],
				correct: "c",
				explanation:
					"Two nouns side by side can mean “this is that”. Anattā is a noun, “not-self”, so it keeps its own ending beside viññāṇaṁ.",
			},
		],
	},
	{
		id: "indeclinables-frames",
		order: 6,
		title: "Indeclinables, negation & framing pairs",
		paliTerm: "Avyaya",
		summary:
			"Some small words never change their endings—these are called indeclinables. They act like signposts that introduce lists, connect “when…then” clauses, or set up similes.",
		rules: [
			{
				id: "indeclinable-seyyathidam",
				pattern: "seyyathidaṁ",
				role: "Indeclinable signpost introducing a list",
				phrase: {
					segments: [
						{ text: "seyyathidaṁ", focus: true },
						{ text: "— sammādiṭṭhi sammāsaṅkappo" },
					],
					gloss: "namely: right view, right intention",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 3,
				},
			},
			{
				id: "correlative-yada-atha",
				pattern: "yadā … atha",
				role: "Correlative time pair",
				phrase: {
					segments: [
						{ text: "yadā", focus: true },
						{ text: " paññāya passati; " },
						{ text: "atha", focus: true },
						{ text: " nibbindati dukkhe" },
					],
					gloss:
						"when one sees with wisdom, then one becomes disenchanted with suffering",
					suttaId: "dhp273-289",
					passageLabel: "Dhp 277",
					paragraph: 5,
				},
			},
			{
				id: "simile-yatha-evampi",
				pattern: "yathā … evampi",
				role: "Simile framing pair",
				phrase: {
					segments: [
						{ text: "Mātā " },
						{ text: "yathā", focus: true },
						{
							text: " niyaṁ puttam āyusā ekaputtamanurakkhe; ",
						},
						{ text: "evampi", focus: true },
					],
					gloss:
						"just as a mother would protect her only child at the risk of her own life; so too",
					suttaId: "snp1.8",
					passageLabel: "Snp 1.8",
					paragraph: 7,
				},
			},
			{
				id: "negation-an",
				pattern: "an- / a-",
				role: "Negation prefix (“not / without”)",
				phrase: {
					segments: [
						{ text: "Rūpaṁ, bhikkhave, " },
						{ text: "anattā", focus: true },
					],
					gloss: "form, bhikkhus, is not-self",
					suttaId: "sn22.59",
					passageLabel: "SN 22.59",
					paragraph: 4,
				},
			},
			{
				id: "negation-a-pamada",
				pattern: "a- + pamāda",
				role: "Negation prefix: appamāda, literally “non-negligence”",
				phrase: {
					segments: [
						{ text: "Appamādo", focus: true },
						{ text: " amatapadaṁ, " },
						{ text: "pamādo", focus: true },
						{ text: " maccuno padaṁ" },
					],
					gloss:
						"diligence is the path to the deathless, negligence the path to death",
					suttaId: "dhp21-32",
					passageLabel: "Dhp 21",
					paragraph: 1,
				},
			},
		],
		seedIds: [
			"craving-arising",
			"eightfold-path",
			"aggregates-not-self",
			"three-characteristics",
			"metta-mother",
			"appamada-deathless",
		],
		checks: [
			{
				id: "fixed-form",
				prompt:
					"What does it mean to call a word like seyyathidaṁ “indeclinable”?",
				options: [
					{ id: "a", text: "It can only stand at the end of a verse" },
					{ id: "b", text: "It never changes its ending" },
					{ id: "c", text: "It is always left untranslated" },
				],
				correct: "b",
				explanation:
					"An indeclinable keeps one form wherever it appears, like “namely”, “when” or “then” in English.",
			},
			{
				id: "when-then",
				prompt:
					"In “yadā paññāya passati; atha nibbindati dukkhe”, what do yadā and atha do together?",
				options: [
					{ id: "a", text: "They compare two things: “just as, so too”" },
					{ id: "b", text: "They deny both parts: “neither, nor”" },
					{ id: "c", text: "They link two events: “when this, then that”" },
				],
				correct: "c",
				explanation:
					"Yadā is “when” and atha is “then”: when one sees with wisdom, then one becomes disenchanted with suffering.",
			},
			{
				id: "not-prefix",
				prompt:
					"Pamādo is “negligence”. What does the a- at the front of appamādo do?",
				options: [
					{ id: "a", text: "It turns the word into its opposite, “diligence”" },
					{ id: "b", text: "It makes the word plural" },
					{ id: "c", text: "It makes the word stronger, “great negligence”" },
				],
				correct: "a",
				explanation:
					"At the front of a word, a- or an- means “not”. In the same way, attā is “self” and anattā is “not-self”.",
			},
		],
	},
];
