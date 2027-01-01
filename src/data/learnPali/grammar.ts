import { GROVE_GUIDES } from "./groveGuides";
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
		title: "What the line is about",
		paliTerm: "Liṅga · Paṭhamā",
		summary:
			"The end of a Pali word tells you its job. When you meet a line, look for the verb first. It often comes last, and sometimes there is none. Then ask what the line is about. That word often ends in -o, -ā or -aṁ. Which one it takes depends on the family it belongs to: masculine, feminine or neuter. That comes with the word, so you learn the two together.",
		rules: [
			{
				id: "gender-o-masculine",
				pattern: "-o",
				role: "What the line is about, in words like maggo (masculine)",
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
				role: "What the line is about, in words like taṇhā (feminine)",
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
				role: "What the line is about, in words like rūpaṁ (neuter)",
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
				role: "What the line is about, in words like sati and diṭṭhi. Most are feminine, but samādhi and byādhi are masculine",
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
			"desire-the-root",
			"nibbana-you-can-see",
			"foremost-path",
			"dukkha-truth",
			"path-truth",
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
			{
				id: "sort-genders",
				kind: "sort",
				prompt: "Sort these subjects by gender.",
				groups: ["Masculine", "Feminine", "Neuter"],
				cards: [["cāgo", 0], ["taṇhā", 1], ["rūpaṁ", 2], ["nirodho", 0], ["mutti", 1], ["viññāṇaṁ", 2]],
				explanation: "As subjects, -o is masculine, -ā and -i are often feminine, and -aṁ is neuter.",
			},
		],
	},
	{
		id: "agreement-plurals",
		order: 2,
		title: "One or many, and which words belong together",
		paliTerm: "Vacana",
		summary:
			"The ending also tells you if one thing is meant or several. A word that describes another copies its ending, so you can hear which words belong together, even when they stand apart.",
		rules: [
			{
				id: "plural-a-subject-agreement",
				pattern: "-ā",
				role: "Several things, and the word that describes them",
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
				role: "“all”, “these”, “those”, of several",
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
				role: "One thing, and the words that describe it",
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
				role: "A describing word on its own: “the … ones”",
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
			"putting-down-the-burden",
			"where-they-spring-from",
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
			{
				id: "sort-number",
				kind: "sort",
				prompt: "One, or more than one? Sort them.",
				groups: ["One", "More than one"],
				cards: [["maggo", 0], ["dhīrā, the steadfast", 1], ["ariyo", 0], ["khandhā, aggregates", 1]],
				explanation: "Masculine -o becomes -ā when there is more than one. Taṇhā also ends in -ā but is one thing, because it is feminine. So it helps to know the word.",
			},
		],
	},
	{
		id: "compounds",
		order: 3,
		title: "Taking long words apart",
		paliTerm: "Samāsa",
		summary:
			"Pali likes to join words into one long word. Start from the last piece, which says what the thing is, and work back: each piece before it says which kind, or of what. Only the last piece has an ending.",
		rules: [
			{
				id: "compound-dependent",
				pattern: "X + Y",
				role: "“Y of X”, “Y for X”. Start from the last piece",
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
				role: "The same with more pieces. Only the last one has an ending",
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
				role: "“right …”, the same first piece each time",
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
				role: "Where two pieces meet, a and a become one long ā: upasama (peace) + anussati (recollection)",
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
				role: "“the path to the deathless”",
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
			"noble-search",
			"what-kondanna-saw",
			"putting-down-the-burden",
			"good-friends",
			"compassion-joy-equanimity",
			"path-truth",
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
			{
				id: "build-meaning",
				kind: "match",
				prompt: "Match each compound to its meaning.",
				pairs: [["dukkhasamudaya", "the arising of suffering"], ["dukkhanirodha", "the cessation of suffering"], ["kāmataṇhā", "craving for sensual pleasures"], ["sammādiṭṭhi", "right view"]],
				explanation: "Start from the last word: samudaya is an arising, nirodha a cessation, taṇhā a craving, diṭṭhi a view. The words before it say of what, for what, or what kind.",
			},
		],
	},
	{
		id: "case-endings",
		order: 4,
		title: "By, of, to, in: what the endings say",
		paliTerm: "Vibhatti",
		summary:
			"Where English puts a small word in front, like “by”, “of”, “to” or “in”, Pali changes the end of the word. A few of these endings open up most short lines.",
		rules: [
			{
				id: "case-instrumental",
				pattern: "-ena / -āya",
				role: "“by, with”",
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
				role: "“to, for”",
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
				role: "What the action reaches",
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
				id: "case-genitive",
				pattern: "-assa",
				role: "“of, for”: one",
				phrase: {
					segments: [
						{ text: "Chando hi mūlaṁ " },
						{ text: "dukkhassa", focus: true },
					],
					gloss: "for desire is the root of suffering",
					suttaId: "sn42.11",
					passageLabel: "SN 42.11",
					paragraph: 11,
				},
			},
			{
				id: "case-genitive-plural",
				pattern: "-ānaṁ",
				role: "“of, for”: several",
				phrase: {
					segments: [
						{ text: "saccānaṁ", focus: true },
						{ text: " caturo padā" },
					],
					gloss: "of all the truths, the Four Truths are the foremost",
					suttaId: "dhp273-289",
					passageLabel: "Dhp 273",
					paragraph: 1,
				},
			},
			{
				id: "case-locative",
				pattern: "-e",
				role: "“in”: one",
				phrase: {
					segments: [
						{ text: "Bhārādānaṁ dukhaṁ " },
						{ text: "loke", focus: true },
					],
					gloss:
						"taking up the burden is suffering in the world",
					suttaId: "sn22.22",
					passageLabel: "SN 22.22",
					paragraph: 8,
				},
			},
			{
				id: "case-locative-plural",
				pattern: "-esu",
				role: "“in, among, towards”: several",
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
			"feeding-the-fire",
			"nibbana-you-can-see",
			"craving-and-sorrow",
			"foremost-path",
			"safe-refuge",
			"what-not-to-go-by",
			"for-good-or-harm",
			"heart-without-borders",
			"compassion-joy-equanimity",
			"first-assurance",
			"second-assurance",
			"not-clean-by-water",
			"the-empty-world",
			"greed-cannot-see",
			"known-by-living-together",
			"ablaze-with-birth",
			"seeing-it-thus",
			"boys-with-a-crow",
			"each-its-own-way",
			"neither-here-nor-there",
			"overcome-by-greed",
			"above-below-across",
			"talk-trouble-discussion",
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
					"The ending -esu is “in”, for several. It says where, among whom or towards whom: “towards all beings”.",
			},
			{
				id: "the-object",
				prompt:
					"“Phusanti dhīrā nibbānaṁ” means “the steadfast ones attain Nibbāna”. Which word is the thing they attain?",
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
			{
				id: "match-endings",
				kind: "match",
				prompt: "Match each word to what its ending says.",
				pairs: [["saṅkhittena", "with, by: in brief"], ["dukkhassa", "of suffering"], ["saccānaṁ", "of the truths"], ["sabbabhūtesu", "towards all beings"]],
				explanation: "The ending -ena is “by, with”, -assa “of” one, -ānaṁ “of” more than one, and -esu “in, among, towards”.",
			},
		],
	},
	{
		id: "verbs-moods",
		order: 5,
		title: "Who does it, and the “is” that isn’t there",
		paliTerm: "Ākhyāta",
		summary:
			"The end of a verb tells you who does it, and if it is so or should be so. When a line only says “this is that”, Pali often leaves out the “is”.",
		rules: [
			{
				id: "verb-present-singular",
				pattern: "-ti",
				role: "One person does it: “he, she, it does”",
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
				role: "Several do it: “they do”",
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
				role: "Several again: “they are, they become”",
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
				role: "“one should …”",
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
				role: "“is” and “are” are left out",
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
			"second-dart",
			"feeding-the-fire",
			"what-you-often-think",
			"craving-and-sorrow",
			"safe-refuge",
			"turning-away",
			"when-things-become-clear",
			"greed-cannot-see",
			"crossing-the-flood",
			"without-respect",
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
			{
				id: "sort-verbs",
				kind: "sort",
				prompt: "Who does it: one person, or several?",
				groups: ["One", "Several"],
				cards: [["passati, sees", 0], ["phusanti, attain", 1], ["bhāvayati, develops", 0], ["honti, are", 1]],
				explanation: "A plain -ti is for one, and -nti for several. The n is the only difference.",
			},
		],
	},
	{
		id: "indeclinables-frames",
		order: 6,
		title: "Signposts, and the small “not”",
		paliTerm: "Avyaya",
		summary:
			"Some small words never change. They are signposts: they tell you that a list is coming, or that a “when” is waiting for its “then”. And a tiny a- at the front of a word says “not”.",
		rules: [
			{
				id: "indeclinable-seyyathidam",
				pattern: "seyyathidaṁ",
				role: "“namely”: a list follows",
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
				role: "“when … then”",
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
				role: "“just as … so too”",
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
				role: "“not, without”, at the front of a word",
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
				role: "The same “not”: appamāda is, piece by piece, “not being negligent”",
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
			"good-friends",
			"what-you-often-think",
			"when-things-become-clear",
			"greed-seen-within",
			"without-respect",
		],
		checks: [
			{
				id: "fixed-form",
				prompt:
					"What is special about a small word like seyyathidaṁ?",
				options: [
					{ id: "a", text: "It can only stand at the end of a verse" },
					{ id: "b", text: "It never changes its ending" },
					{ id: "c", text: "It is always left untranslated" },
				],
				correct: "b",
				explanation:
					"It keeps one form wherever it appears, like “namely”, “when” or “then” in English.",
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
			{
				id: "match-frames",
				kind: "match",
				prompt: "Match each signpost to its job.",
				pairs: [["seyyathidaṁ", "namely: a list follows"], ["yadā … atha", "when … then"], ["yathā … evampi", "just as … so too"]],
				explanation: "These words keep one form. When you see the first half of a pair, look ahead for the second.",
			},
		],
	},
	{
		id: "i-we-future",
		order: 7,
		title: "I, we, and what will be",
		paliTerm: "Uttamapurisa · Bhavissantī",
		summary:
			"When speakers talk about themselves, the verb ends in -mi for “I” and -ma for “we”. The future puts -iss- before the ending. The small words mama and me mean “my” or “mine”.",
		rules: [
			{
				id: "verb-i",
				pattern: "-mi",
				role: "“I do”",
				phrase: {
					segments: [
						{ text: "ahamanusāsāmi", focus: true },
						{ text: ", ahaṁ dhammaṁ " },
						{ text: "desemi", focus: true },
					],
					gloss:
						"I instruct, I teach the Dhamma",
					suttaId: "mn26",
					passageLabel: "MN 26",
					paragraph: 89,
				},
			},
			{
				id: "pronoun-my",
				pattern: "mama / me",
				role: "“mine, my”",
				phrase: {
					segments: [
						{ text: "netaṁ " },
						{ text: "mama", focus: true },
						{ text: ", nesohamasmi, na " },
						{ text: "me", focus: true },
						{ text: "so attā" },
					],
					gloss:
						"this is not mine, this I am not, this is not my self",
					suttaId: "sn22.59",
					passageLabel: "SN 22.59",
					paragraph: 21,
				},
			},
			{
				id: "future-i",
				pattern: "-issāmi",
				role: "Future: “I will”. Before ’ti, the last i is long",
				phrase: {
					segments: [
						{ text: "ārāmaṁ " },
						{ text: "gamissāmī", focus: true },
					],
					gloss:
						"I will go to the park",
					suttaId: "sn51.15",
					passageLabel: "SN 51.15",
					paragraph: 8,
				},
			},
			{
				id: "future-we",
				pattern: "-issāma",
				role: "Future: “we will”",
				phrase: {
					segments: [
						{ text: "hitānukampī ca " },
						{ text: "viharissāma", focus: true },
					],
					gloss:
						"we will dwell compassionate for their welfare",
					suttaId: "mn21",
					passageLabel: "MN 21",
					paragraph: 43,
				},
			},
			{
				id: "future-it",
				pattern: "-issati",
				role: "Future: “it will”",
				phrase: {
					segments: [
						{ text: "diṭṭhe diṭṭhamattaṁ " },
						{ text: "bhavissati", focus: true },
					],
					gloss:
						"in what is seen, there will merely be the seen",
					suttaId: "ud1.10",
					passageLabel: "Ud 1.10",
					paragraph: 13,
				},
			},
		],
		seedIds: [
			"the-deathless",
			"not-mine",
			"first-assurance",
			"second-assurance",
			"only-the-seen",
			"preserving-truth",
			"ablaze-with-birth",
			"third-assurance",
			"fourth-assurance",
		],
		checks: [
			{
				id: "who-speaks",
				prompt:
					"In “ahaṁ dhammaṁ desemi”, what does the ending -mi tell you?",
				options: [
					{ id: "a", text: "One other person teaches" },
					{ id: "b", text: "The speaker is the one who teaches" },
					{ id: "c", text: "Several people teach together" },
				],
				correct: "b",
				explanation:
					"The ending -mi is “I”. Because the verb already says so, ahaṁ, “I”, can be left out or added for weight.",
			},
			{
				id: "i-to-we",
				prompt:
					"Gamissāmi is “I will go”. What does viharissāma mean?",
				options: [
					{ id: "a", text: "“We will dwell”" },
					{ id: "b", text: "“We were dwelling”" },
					{ id: "c", text: "“You will dwell”" },
					{
						id: "d",
						text: "“I will dwell”",
						why: "The future is right: -iss- says “will”. But the last letter is -a, not -i. “I will dwell” is viharissāmi, and viharissāma is “we”.",
					},
				],
				correct: "a",
				explanation:
					"Both words have -iss-, the sign of the future. Only the last letter tells you who: -mi is “I” and -ma is “we”.",
			},
			{
				id: "mine",
				prompt:
					"“Netaṁ mama” means “this is not mine”. Which word is “mine”?",
				options: [
					{ id: "a", text: "na, at the start of netaṁ" },
					{ id: "b", text: "etaṁ, joined to na" },
					{ id: "c", text: "mama" },
				],
				correct: "c",
				explanation:
					"Netaṁ is na, “not”, joined to etaṁ, “this”. Mama is “mine”. In “na meso attā”, the shorter me does the same work: “not my self”.",
			},
			{
				id: "sort-persons",
				kind: "sort",
				prompt: "Who is speaking or being spoken of? Sort by the ending.",
				groups: ["I", "We", "It"],
				cards: [["desemi", 0], ["viharissāma", 1], ["bhavissati", 2], ["gamissāmi", 0]],
				explanation: "The ending -mi is “I”, -ma “we”, and -ti “he, she, it”. The -iss- before it makes it the future.",
			},
		],
	},
	{
		id: "who-that",
		order: 8,
		title: "Who, that, whoever",
		paliTerm: "Ya · Ta",
		summary:
			"Pali likes to say things in two halves. The first half opens with a word like yo, “the one who”, and the second answers with a word like so, “that one”. Together they make one sentence.",
		rules: [
			{
				id: "relative-yo-so",
				pattern: "yo … so",
				role: "“the one who … that one”",
				phrase: {
					segments: [
						{ text: "yo", focus: true },
						{ text: " maṁ passati " },
						{ text: "so", focus: true },
						{ text: " dhammaṁ passati" },
					],
					gloss:
						"one who sees me, sees the Dhamma",
					suttaId: "sn22.87",
					passageLabel: "SN 22.87",
					paragraph: 15,
				},
			},
			{
				id: "relative-yam-tam",
				pattern: "yaṁ … taṁ",
				role: "“whatever … that”",
				phrase: {
					segments: [
						{ text: "yaṁ", focus: true },
						{ text: " kiñci samudayadhammaṁ sabbaṁ " },
						{ text: "taṁ", focus: true },
						{ text: " nirodhadhamman" },
					],
					gloss:
						"whatever is subject to arising is all subject to cessation",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 16,
				},
			},
			{
				id: "relative-ye-tesam",
				pattern: "ye … tesaṁ",
				role: "Plural: “those which … of those”",
				phrase: {
					segments: [
						{ text: "Ye", focus: true },
						{ text: " dhammā hetuppabhavā, " },
						{ text: "Tesaṁ", focus: true },
						{ text: " hetuṁ tathāgato āha" },
					],
					gloss:
						"whatever phenomena arise from a cause, their cause the Tathāgata has told",
					suttaId: "kd1.15",
					passageLabel: "Kd 1.15",
					paragraph: 5,
				},
			},
			{
				id: "relative-koci",
				pattern: "-ci",
				role: "“any, whatever”",
				phrase: {
					segments: [
						{ text: "Ye " },
						{ text: "keci", focus: true },
						{ text: " sokā paridevitā vā" },
					],
					gloss:
						"whatever sorrows and lamentations there are",
					suttaId: "ud8.8",
					passageLabel: "Ud 8.8",
					paragraph: 12,
				},
			},
		],
		seedIds: [
			"what-kondanna-saw",
			"not-clean-by-water",
			"crossing-the-flood",
			"greed-falls-away",
		],
		checks: [
			{
				id: "two-halves",
				prompt:
					"In “yo maṁ passati so dhammaṁ passati”, what does so point back to?",
				options: [
					{ id: "a", text: "maṁ, “me”" },
					{ id: "b", text: "dhammaṁ, “the Dhamma”" },
					{ id: "c", text: "yo, “the one who”" },
				],
				correct: "c",
				explanation:
					"Yo opens the sentence and so answers it. Both are the same person: the one who sees me, that one sees the Dhamma.",
			},
			{
				id: "one-or-many-things",
				prompt:
					"“Ye dhammā hetuppabhavā, tesaṁ hetuṁ …” Why is it ye and tesaṁ, not yo and so?",
				options: [
					{ id: "a", text: "The sentence is about more than one thing" },
					{ id: "b", text: "The sentence is a question" },
					{ id: "c", text: "The sentence is about the future" },
				],
				correct: "a",
				explanation:
					"Dhammā is plural, so the pair is plural too: ye, “those which”, and tesaṁ, “of those”.",
			},
			{
				id: "any-at-all",
				prompt:
					"What does -ci add in ye keci and yaṁ kiñci?",
				options: [
					{ id: "a", text: "It makes the sentence negative" },
					{ id: "b", text: "It widens the meaning to “any at all”" },
					{ id: "c", text: "It shows who is speaking" },
				],
				correct: "b",
				explanation:
					"Ye is “those which”, and ye keci is “whichever there are”. In the same way, yaṁ kiñci is “whatever there is”, with nothing left out.",
			},
			{
				id: "tap-pair",
				kind: "tap",
				prompt: "Tap the two words that answer each other: “the one who … that one”.",
				words: ["yo", "maṁ", "passati", "so", "dhammaṁ", "passati"],
				correct: [0, 3],
				explanation: "Yo opens the first half and so answers it in the second: “the one who sees me, that one sees the Dhamma”.",
			},
		],
	},
	{
		id: "having-done",
		order: 9,
		title: "Having done, and what is to be done",
		paliTerm: "Tvā · Tabba",
		summary:
			"One ending says that something is finished before the main action: -tvā or -ya, “having done”. Another says that something ought to be done: -tabba or -anīya, “to be done”.",
		rules: [
			{
				id: "having-tva",
				pattern: "-tvā",
				role: "“having done”",
				phrase: {
					segments: [
						{ text: "jātidhamme ādīnavaṁ " },
						{ text: "viditvā", focus: true },
					],
					gloss:
						"having understood the drawback in what is subject to birth",
					suttaId: "mn26",
					passageLabel: "MN 26",
					paragraph: 20,
				},
			},
			{
				id: "having-ya",
				pattern: "-ya",
				role: "“having done”, mostly after a prefix",
				phrase: {
					segments: [
						{ text: "pattacīvaram" },
						{ text: "ādāya", focus: true },
						{ text: " sāvatthiṁ piṇḍāya pāvisi" },
					],
					gloss:
						"taking his bowl and robe, he entered Sāvatthi for alms",
					suttaId: "mn26",
					passageLabel: "MN 26",
					paragraph: 2,
				},
			},
			{
				id: "without-doing",
				pattern: "an- + “having done”",
				role: "“without doing”",
				phrase: {
					segments: [
						{ text: "ubho ante " },
						{ text: "anupagamma", focus: true },
					],
					gloss:
						"without going to these two extremes",
					suttaId: "sn12.15",
					passageLabel: "SN 12.15",
					paragraph: 11,
				},
			},
			{
				id: "to-be-done-tabba",
				pattern: "-tabba",
				role: "“to be done, should be done”",
				phrase: {
					segments: [
						{ text: "kāyena kammaṁ " },
						{ text: "kattabbaṁ", focus: true },
					],
					gloss:
						"action should be done with the body",
					suttaId: "mn61",
					passageLabel: "MN 61",
					paragraph: 20,
				},
			},
			{
				id: "to-be-done-aniya",
				pattern: "-anīya / -aṇīya",
				role: "“to be done, should be done”",
				phrase: {
					segments: [
						{ text: "na cetanāya " },
						{ text: "karaṇīyaṁ", focus: true },
					],
					gloss:
						"no deliberate intention needs to be made",
					suttaId: "an11.2",
					passageLabel: "AN 11.2",
					paragraph: 2,
				},
			},
			{
				id: "to-do-tum",
				pattern: "-tuṁ",
				role: "“to do”",
				phrase: {
					segments: [
						{ text: "Alañhi vo, kālāmā, " },
						{ text: "kaṅkhituṁ", focus: true },
					],
					gloss:
						"it is fitting for you to be perplexed, Kālāmas",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 5,
				},
			},
		],
		seedIds: [
			"noble-search",
			"right-to-doubt",
			"heart-without-borders",
			"what-he-reveres",
			"known-by-living-together",
			"what-had-to-be-done",
			"boys-with-a-crow",
			"not-drawn-not-repelled",
			"above-below-across",
			"greed-falls-away",
			"talk-trouble-discussion",
		],
		checks: [
			{
				id: "which-first",
				prompt:
					"“Ādīnavaṁ viditvā … nibbānaṁ pariyesati” means “having understood the drawback, one seeks Nibbāna”. Which comes first?",
				options: [
					{ id: "a", text: "Understanding the drawback" },
					{ id: "b", text: "Seeking Nibbāna" },
					{ id: "c", text: "The words do not say" },
				],
				correct: "a",
				explanation:
					"The ending -tvā marks what is done first. The main verb, pariyesati, “seeks”, comes after it.",
			},
			{
				id: "ought",
				prompt:
					"Kammaṁ is “action”. What does kattabbaṁ say about it?",
				options: [
					{ id: "a", text: "It has already been done" },
					{ id: "b", text: "It is being done now" },
					{ id: "c", text: "It should be done" },
				],
				correct: "c",
				explanation:
					"The ending -tabba means “to be done”. This is from the advice to Rāhula, to act only after reflecting.",
			},
			{
				id: "without",
				prompt:
					"Upagamma is “having gone up to”. What does anupagamma mean?",
				options: [
					{ id: "a", text: "“Having gone up to again”" },
					{ id: "b", text: "“Without going up to”" },
					{ id: "c", text: "“About to go up to”" },
				],
				correct: "b",
				explanation:
					"The an- at the front means “not”. The Buddha teaches by the middle without going to either extreme.",
			},
			{
				id: "sort-done",
				kind: "sort",
				prompt: "“Having done”, or “to be done”? Sort them.",
				groups: ["Having done", "To be done"],
				cards: [["viditvā", 0], ["ādāya", 0], ["kattabbaṁ", 1], ["karaṇīyaṁ", 1]],
				explanation: "The endings -tvā and -ya say that something is finished first. The endings -tabba and -anīya say that it ought to be done.",
			},
		],
	},
	{
		id: "speaking-to",
		order: 10,
		title: "Speaking to someone: you, do, do not",
		paliTerm: "Ālapana · Pañcamī",
		summary:
			"Most discourses are spoken to someone. Pali has a form for the name or title of the person spoken to, as in “O Kālāmas”, words for “you”, and verb endings that tell someone to do something. The word mā says “do not”.",
		rules: [
			{
				id: "calling-someone",
				pattern: "bhikkhave, ānanda",
				role: "The name or title of the person being spoken to",
				phrase: {
					segments: [
						{ text: "Rūpaṁ, " },
						{ text: "bhikkhave", focus: true },
						{ text: ", anattā" },
					],
					gloss:
						"form, bhikkhus, is not-self",
					suttaId: "sn22.59",
					passageLabel: "SN 22.59",
					paragraph: 4,
				},
			},
			{
				id: "you-tumhe",
				pattern: "tumhe",
				role: "“you”, to several people",
				phrase: {
					segments: [
						{ text: "Yadā " },
						{ text: "tumhe", focus: true },
						{ text: ", kālāmā, attanāva jāneyyātha" },
					],
					gloss:
						"when you know for yourselves, Kālāmas",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 28,
				},
			},
			{
				id: "command-tha",
				pattern: "-tha",
				role: "“do this”, to several people",
				phrase: {
					segments: [
						{ text: "attadīpā " },
						{ text: "viharatha", focus: true },
					],
					gloss:
						"dwell with yourselves as your own island",
					suttaId: "sn47.9",
					passageLabel: "SN 47.9",
					paragraph: 11,
				},
			},
			{
				id: "do-not-ma",
				pattern: "mā",
				role: "“do not”",
				phrase: {
					segments: [
						{ text: "mā", focus: true },
						{ text: " anussavena, " },
						{ text: "mā", focus: true },
						{ text: " paramparāya" },
					],
					gloss:
						"do not go by oral tradition, by lineage of teaching",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 6,
				},
			},
			{
				id: "may-they-ntu",
				pattern: "-ntu",
				role: "“may they, let them”",
				phrase: {
					segments: [
						{ text: "Sabbasattā " },
						{ text: "bhavantu", focus: true },
						{ text: " sukhitattā" },
					],
					gloss:
						"may all beings be at ease",
					suttaId: "snp1.8",
					passageLabel: "Snp 1.8",
					paragraph: 3,
				},
			},
			{
				id: "you-do-tha",
				pattern: "-tha",
				role: "“you do”, several people. The same ending as “do this”, so the sentence decides",
				phrase: {
					segments: [
						{ text: "Taṁ kiṁ " },
						{ text: "maññatha", focus: true },
						{ text: ", kālāmā" },
					],
					gloss:
						"what do you think, Kālāmas?",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 7,
				},
			},
		],
		seedIds: [
			"right-to-doubt",
			"what-not-to-go-by",
			"for-good-or-harm",
			"know-for-yourselves",
		],
		checks: [
			{
				id: "the-call",
				prompt:
					"In “Rūpaṁ, bhikkhave, anattā”, what is bhikkhave doing?",
				options: [
					{ id: "a", text: "It is the subject of the sentence" },
					{ id: "b", text: "It says who form belongs to" },
					{ id: "c", text: "It names the people he is speaking to" },
				],
				correct: "c",
				explanation:
					"Bhikkhave means “O bhikkhus”, the people he is speaking to. It can stand almost anywhere in a sentence, and the sentence is complete without it.",
			},
			{
				id: "telling-many",
				prompt:
					"“Attadīpā viharatha” was said to Ānanda. What does the ending -tha show?",
				options: [
					{ id: "a", text: "The words tell several people what to do" },
					{ id: "b", text: "The words describe one person" },
					{ id: "c", text: "The words ask a question" },
					{
						id: "d",
						text: "The words tell one person what to do",
						why: "They do tell someone what to do, and only Ānanda is named. But -tha is “you” for several people. To one person it would be vihara.",
					},
				],
				correct: "a",
				explanation:
					"The ending -tha is “you” for several people. The Buddha is talking with Ānanda, but he puts it to more than one: “dwell with yourselves as your own island”.",
			},
			{
				id: "the-word-ma",
				prompt:
					"What does mā do in “mā anussavena, mā paramparāya”?",
				options: [
					{ id: "a", text: "It means “mine”" },
					{ id: "b", text: "It means “do not”" },
					{ id: "c", text: "It means “mother”" },
				],
				correct: "b",
				explanation:
					"Mā tells someone not to do something. The verb is left unsaid here, and the English fills it in: “do not go by …”.",
			},
			{
				id: "sort-calls",
				kind: "sort",
				prompt: "Does the word name the person being spoken to, or tell them to do something?",
				groups: ["Names who is spoken to", "Tells them to do something"],
				cards: [["bhikkhave", 0], ["odahatha, lend an ear", 1], ["ānanda", 0], ["viharatha, dwell", 1]],
				explanation: "Bhikkhave, “O bhikkhus”, and ānanda, “O Ānanda”, name who is being spoken to. Odahatha and viharatha end in -tha, “do this”.",
			},
		],
	},
	{
		id: "done-to",
		order: 11,
		title: "What has been done to something",
		summary:
			"From most verbs Pali makes a describing word that says what has happened to something: done, seen, attained, given up. It usually ends in -ta or -na, and it changes its ending to match what it describes.",
		rules: [
			{
				id: "done-ta",
				pattern: "-ta",
				role: "“has been done”",
				phrase: {
					segments: [
						{ text: "amatam" },
						{ text: "adhigataṁ", focus: true },
					],
					gloss:
						"the deathless has been attained",
					suttaId: "mn26",
					passageLabel: "MN 26",
					paragraph: 89,
				},
			},
			{
				id: "done-na",
				pattern: "-na",
				role: "“has been done”, with some verbs",
				phrase: {
					segments: [
						{ text: "Yadatītaṁ " },
						{ text: "pahīnaṁ", focus: true },
						{ text: " taṁ" },
					],
					gloss:
						"whatever is past is given up",
					suttaId: "mn131",
					passageLabel: "MN 131",
					paragraph: 5,
				},
			},
			{
				id: "done-agreement",
				pattern: "-ā / -aṁ",
				role: "It matches what it describes",
				phrase: {
					segments: [
						{ text: "rūpā " },
						{ text: "ādittā", focus: true },
						{ text: ", cakkhuviññāṇaṁ " },
						{ text: "ādittaṁ", focus: true },
					],
					gloss:
						"forms are blazing; eye-consciousness is blazing",
					suttaId: "sn35.28",
					passageLabel: "SN 35.28",
					paragraph: 3,
				},
			},
			{
				id: "done-by-me",
				pattern: "mayā",
				role: "“by me”: the one who did it",
				phrase: {
					segments: [
						{ text: "mayā", focus: true },
						{ text: " dhammo ca vinayo ca desito paññatto" },
					],
					gloss:
						"the Dhamma and Vinaya, taught and laid down by me",
					suttaId: "dn16",
					passageLabel: "DN 16",
					paragraph: 471,
				},
			},
			{
				id: "is-said-vuccati",
				pattern: "vuccati",
				role: "“is said, is called”, without telling by whom",
				phrase: {
					segments: [
						{ text: "suñño lokoti " },
						{ text: "vuccati", focus: true },
					],
					gloss:
						"it is said, ‘empty is the world’",
					suttaId: "sn35.85",
					passageLabel: "SN 35.85",
					paragraph: 3,
				},
			},
		],
		seedIds: [
			"maras-snare",
			"all-ablaze",
			"what-he-reveres",
			"only-the-seen",
			"the-empty-world",
			"what-had-to-be-done",
			"overcome-by-greed",
		],
		checks: [
			{
				id: "already-done",
				prompt:
					"The Buddha says “amatamadhigataṁ”. What does adhigataṁ tell the five bhikkhus?",
				options: [
					{ id: "a", text: "The deathless should be attained" },
					{ id: "b", text: "The deathless has been attained" },
					{ id: "c", text: "The deathless will be attained" },
				],
				correct: "b",
				explanation:
					"Adhigata is “attained”, something already done. It matches amataṁ, “the deathless”, so it ends in -aṁ.",
			},
			{
				id: "matching",
				prompt:
					"Why is it “rūpā ādittā” but “cakkhuviññāṇaṁ ādittaṁ”?",
				options: [
					{ id: "a", text: "The first is past and the second is present" },
					{ id: "b", text: "They are two unrelated words" },
					{ id: "c", text: "Āditta matches the word it describes" },
				],
				correct: "c",
				explanation:
					"Rūpā, “forms”, is plural, so ādittā is plural. Cakkhuviññāṇaṁ, “eye-consciousness”, is neuter singular, so ādittaṁ is too.",
			},
			{
				id: "by-whom",
				prompt:
					"In “mayā dhammo ca vinayo ca desito paññatto”, who did the teaching?",
				options: [
					{ id: "a", text: "The speaker: mayā is “by me”" },
					{ id: "b", text: "The Dhamma: it comes first in the pair" },
					{ id: "c", text: "Someone who is not named" },
				],
				correct: "a",
				explanation:
					"Word for word, it is “by me the Dhamma and the Vinaya have been taught, laid down”. English turns it round: “that I have taught”.",
			},
			{
				id: "sort-tasks",
				kind: "sort",
				prompt: "Has it been done, or should it be done?",
				groups: ["Has been done", "Should be done"],
				cards: [["pahīnaṁ, abandoned", 0], ["pahātabbaṁ, to be abandoned", 1], ["bhāvitaṁ, developed", 0], ["bhāvetabbaṁ, to be developed", 1]],
				explanation: "In the first discourse the Buddha says both of each truth: what should be done with it, and that he has done it.",
			},
		],
	},
	{
		id: "from-because",
		order: 12,
		title: "From, because of, and when this is so",
		paliTerm: "Apādāna · Paccaya",
		summary:
			"To say how things arise, Pali uses endings for “from” and “because of”. When one thing depends on another being there, it says imasmiṁ sati, “when this is”.",
		rules: [
			{
				id: "from-a",
				pattern: "-ā",
				role: "“from, with”: where something comes from",
				phrase: {
					segments: [
						{ text: "imassuppādā", focus: true },
						{ text: " idaṁ uppajjati" },
					],
					gloss:
						"with the arising of this, that arises",
					suttaId: "sn12.21",
					passageLabel: "SN 12.21",
					paragraph: 4,
				},
			},
			{
				id: "from-to",
				pattern: "ito, -to",
				role: "“from”",
				phrase: {
					segments: [
						{ text: "Aratī ratī lomahaṁso " },
						{ text: "ito", focus: true },
						{ text: "jā" },
					],
					gloss:
						"from this are born discontent, delight, and hair-raising terror",
					suttaId: "snp2.5",
					passageLabel: "Snp 2.5",
					paragraph: 9,
				},
			},
			{
				id: "because-paccaya",
				pattern: "-paccayā",
				role: "“dependent on, because of”",
				phrase: {
					segments: [
						{ text: "Avijjāpaccayā", focus: true },
						{ text: ", bhikkhave, saṅkhārā" },
					],
					gloss:
						"dependent on ignorance, bhikkhus, intentional constructs arise",
					suttaId: "sn12.2",
					passageLabel: "SN 12.2",
					paragraph: 4,
				},
			},
			{
				id: "when-this-is",
				pattern: "-smiṁ sati",
				role: "“when this is”",
				phrase: {
					segments: [
						{ text: "Imasmiṁ sati", focus: true },
						{ text: " idaṁ hoti" },
					],
					gloss:
						"when this exists, that comes to be",
					suttaId: "sn12.21",
					passageLabel: "SN 12.21",
					paragraph: 4,
				},
			},
			{
				id: "because-yasma-tasma",
				pattern: "yasmā … tasmā",
				role: "“because … therefore”",
				phrase: {
					segments: [
						{ text: "Yasmā", focus: true },
						{ text: " ca kho, ānanda, suññaṁ attena vā attaniyena vā " },
						{ text: "tasmā", focus: true },
						{ text: " suñño lokoti vuccati" },
					],
					gloss:
						"because, Ānanda, it is empty of self and of what belongs to self, therefore it is said, “empty is the world”",
					suttaId: "sn35.85",
					passageLabel: "SN 35.85",
					paragraph: 3,
				},
			},
		],
		seedIds: [
			"maras-snare",
			"turning-away",
			"where-they-spring-from",
			"the-empty-world",
			"two-causes-of-right-view",
			"boys-with-a-crow",
			"neither-here-nor-there",
		],
		checks: [
			{
				id: "depends-on",
				prompt:
					"“Avijjāpaccayā saṅkhārā” joins avijjā, “ignorance”, to paccayā. Which depends on which?",
				options: [
					{ id: "a", text: "Ignorance depends on intentional constructs" },
					{ id: "b", text: "Neither depends on the other" },
					{ id: "c", text: "Intentional constructs depend on ignorance" },
				],
				correct: "c",
				explanation:
					"The word before -paccayā names the condition. What follows arises because of it: dependent on ignorance, intentional constructs.",
			},
			{
				id: "when-is",
				prompt:
					"What does “imasmiṁ sati” mean?",
				options: [
					{ id: "a", text: "“When this is”" },
					{ id: "b", text: "“This is mindfulness”" },
					{ id: "c", text: "“From this”" },
				],
				correct: "a",
				explanation:
					"This sati is from the verb “to be”: “being”. It only looks like sati, “mindfulness”. The ending -smiṁ on imasmiṁ makes the pair mean “when this is”.",
			},
			{
				id: "from-arising",
				prompt:
					"Uppādo is “arising”. What does the ending -ā do in “imassuppādā idaṁ uppajjati”?",
				options: [
					{ id: "a", text: "It makes the arising plural" },
					{ id: "b", text: "It says where that comes from: “from the arising of this”" },
					{ id: "c", text: "It says that the arising is feminine" },
				],
				correct: "b",
				explanation:
					"The ending -ā can mean “from” or “because of”. The same ending can also be a plural, so look at the words around it to see which is meant.",
			},
			{
				id: "match-links",
				kind: "match",
				prompt: "Match each phrase to its meaning.",
				pairs: [["imasmiṁ sati", "when this is"], ["imassuppādā", "from the arising of this"], ["avijjāpaccayā", "dependent on ignorance"], ["tasmā", "therefore"]],
				explanation: "Four ways to say that one thing depends on another. You will meet all of them in the teaching on causes.",
			},
		],
	},
	{
		id: "one-ending-several-jobs",
		order: 13,
		title: "One ending, several jobs",
		paliTerm: "Vibhatti",
		summary:
			"A few endings do more than one job. You don’t have to guess, because the words beside them tell you which. If a verb reaches for something, -aṁ is what it reaches. If something is born, ends or gets free, -ā and -āya often say from what. Words like taṇhā use -āya for “by”, “of”, “to” and “from”, so there the neighbour always decides.",
		rules: [
			{
				id: "jobs-a-one",
				pattern: "-ā",
				role: "One thing, in words like vedanā and taṇhā",
				phrase: {
					segments: [
						{ text: "Vedanā", focus: true },
						{ text: " anattā" },
					],
					gloss:
						"feeling is not-self",
					suttaId: "sn22.59",
					passageLabel: "SN 22.59",
					paragraph: 5,
				},
			},
			{
				id: "jobs-a-several",
				pattern: "-ā",
				role: "Several things, in words like khandha",
				phrase: {
					segments: [
						{ text: "pañcupādānakkhandhā", focus: true },
						{ text: " dukkhā" },
					],
					gloss:
						"the five aggregates of clinging are suffering",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 4,
				},
			},
			{
				id: "jobs-a-from",
				pattern: "-ā",
				role: "“from, through”, in words like manasikāra",
				phrase: {
					segments: [
						{ text: "yoniso " },
						{ text: "manasikārā", focus: true },
					],
					gloss:
						"through radical attention",
					suttaId: "sn4.4",
					passageLabel: "SN 4.4",
					paragraph: 3,
				},
			},
			{
				id: "jobs-am-about",
				pattern: "-aṁ",
				role: "What the line is about, in words like rūpa",
				phrase: {
					segments: [
						{ text: "Rūpaṁ", focus: true },
						{ text: ", bhikkhave, anattā" },
					],
					gloss:
						"form, bhikkhus, is not-self",
					suttaId: "sn22.59",
					passageLabel: "SN 22.59",
					paragraph: 4,
				},
			},
			{
				id: "jobs-am-reached",
				pattern: "-aṁ",
				role: "What the action reaches",
				phrase: {
					segments: [
						{ text: "ahaṁ " },
						{ text: "dhammaṁ", focus: true },
						{ text: " desemi" },
					],
					gloss:
						"I teach the Dhamma",
					suttaId: "mn26",
					passageLabel: "MN 26",
					paragraph: 89,
				},
			},
			{
				id: "jobs-aya-of",
				pattern: "-āya",
				role: "“of”, in words like taṇhā",
				phrase: {
					segments: [
						{ text: "yo tassāyeva " },
						{ text: "taṇhāya", focus: true },
						{ text: " asesavirāganirodho" },
					],
					gloss:
						"the remainderless fading and cessation of that same craving",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 6,
				},
			},
			{
				id: "jobs-aya-from",
				pattern: "-āya",
				role: "“from”, in the same words",
				phrase: {
					segments: [
						{ text: "Taṇhāya", focus: true },
						{ text: " jāyatī soko" },
					],
					gloss:
						"from craving arises sorrow",
					suttaId: "dhp209-220",
					passageLabel: "Dhp 216",
					paragraph: 8,
				},
			},
			{
				id: "jobs-aya-by",
				pattern: "-āya",
				role: "“by, with”, in the same words",
				phrase: {
					segments: [
						{ text: "sammappaññāya", focus: true },
						{ text: " passati" },
					],
					gloss:
						"sees with right wisdom",
					suttaId: "dhp179-196",
					passageLabel: "Dhp 190",
					paragraph: 12,
				},
			},
		],
		seedIds: [
			"craving-and-sorrow",
		],
		checks: [
			{
				id: "about-or-reached",
				kind: "sort",
				prompt: "All four words end in -aṁ. Is each one what the line is about, or what the action reaches?",
				groups: ["What the line is about", "What the action reaches"],
				cards: [
					["rūpaṁ, in rūpaṁ anattā", 0],
					["dhammaṁ, in dhammaṁ desemi", 1],
					["nibbānaṁ, in phusanti dhīrā nibbānaṁ", 1],
					["viññāṇaṁ, in viññāṇaṁ anattā", 0],
				],
				explanation:
					"Desemi, “I teach”, and phusanti, “they attain”, each reach for something. In the other two lines there is no verb, so nothing is reached.",
			},
			{
				id: "what-decides",
				prompt:
					"“Taṇhāya jāyatī soko” is “from craving arises sorrow”. What tells you that taṇhāya is “from” here, and not “of”?",
				options: [
					{ id: "a", text: "It is the first word" },
					{ id: "b", text: "The word beside it, jāyatī, “is born”" },
					{ id: "c", text: "Its ending is different from the one for “of”", why: "The ending is the same. In the third truth, tassāyeva taṇhāya is “of that same craving”." },
				],
				correct: "b",
				explanation:
					"What is born is born from something. In the third truth taṇhāya stands beside nirodho, “cessation”, and there you ask: the cessation of what?",
			},
			{
				id: "match-jobs",
				kind: "match",
				prompt: "Match each phrase to what its ending says there.",
				pairs: [
					["vedanā anattā", "one thing: feeling"],
					["khandhā dukkhā", "several things: aggregates"],
					["yoniso manasikārā", "through radical attention"],
					["sammappaññāya passati", "with right wisdom"],
				],
				explanation: "Three times -ā, with three jobs. And -āya, which was “of” and “from” before, is “with” beside passati, “sees”.",
			},
		],
	},
	{
		id: "small-words",
		order: 14,
		title: "The commonest small words, and how words run together",
		paliTerm: "Nipāta · Sandhi",
		summary:
			"A few tiny words turn up in almost every line: ca is “and”, vā is “or”, pi is “too”, and ti closes a quotation. They come after the word they belong to, and often join on to it. Pali is written as it is spoken: when two words meet, the end of the first is softened or dropped, so eso ahaṁ is esohaṁ. Say it slowly, and you hear both.",
		rules: [
			{
				id: "small-ca",
				pattern: "ca",
				role: "“and”, after its word",
				phrase: {
					segments: [
						{ text: "Dānañ" },
						{ text: "ca", focus: true },
						{ text: " peyyavajjañ" },
						{ text: "ca", focus: true },
					],
					gloss:
						"giving and kind speech",
					suttaId: "dn31",
					passageLabel: "DN 31",
					paragraph: 67,
				},
			},
			{
				id: "small-va",
				pattern: "vā",
				role: "“or”, after its word",
				phrase: {
					segments: [
						{ text: "Daḷhe khīle " },
						{ text: "vā", focus: true },
						{ text: " thambhe " },
						{ text: "vā", focus: true },
					],
					gloss:
						"a strong post or pillar",
					suttaId: "sn35.247",
					passageLabel: "SN 35.247",
					paragraph: 24,
				},
			},
			{
				id: "small-pi",
				pattern: "pi",
				role: "“too, also”",
				phrase: {
					segments: [
						{ text: "ayam" },
						{ text: "pi", focus: true },
						{ text: " kho kāyo evaṁdhammo" },
					],
					gloss:
						"this body too is of the same nature",
					suttaId: "mn10",
					passageLabel: "MN 10",
					paragraph: 36,
				},
			},
			{
				id: "small-ti",
				pattern: "’ti",
				role: "Closes a quotation",
				phrase: {
					segments: [
						{ text: "‘Daḷhe khīle vā thambhe vā’" },
						{ text: "ti", focus: true },
						{ text: " kho, bhikkhave, kāyagatāya satiyā etaṁ adhivacanaṁ" },
					],
					gloss:
						"“strong post or pillar”, bhikkhus, is a designation for mindfulness directed to the body",
					suttaId: "sn35.247",
					passageLabel: "SN 35.247",
					paragraph: 24,
				},
			},
			{
				id: "small-eva",
				pattern: "eva",
				role: "“just, this very”. It presses the word before it",
				phrase: {
					segments: [
						{ text: "ayam" },
						{ text: "eva", focus: true },
						{ text: " ariyo aṭṭhaṅgiko maggo" },
					],
					gloss:
						"it is just this Noble Eightfold Path",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 7,
				},
			},
			{
				id: "small-kho",
				pattern: "kho, pana, hi",
				role: "“now”, “and”, “for”. They move the talk along, and English often leaves them out",
				phrase: {
					segments: [
						{ text: "Idaṁ " },
						{ text: "kho pana", focus: true },
						{ text: ", bhikkhave, dukkhaṁ ariyasaccaṁ" },
					],
					gloss:
						"this, bhikkhus, is the noble truth of suffering",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 4,
				},
			},
			{
				id: "join-m",
				pattern: "-ṁ + ca → -ñca",
				role: "Sound-join (sandhi): dānaṁ + ca",
				phrase: {
					segments: [
						{ text: "Dānañca", focus: true },
						{ text: " peyyavajjañca" },
					],
					gloss:
						"giving and kind speech",
					suttaId: "dn31",
					passageLabel: "DN 31",
					paragraph: 67,
				},
			},
			{
				id: "join-m-vowel",
				pattern: "-ṁ + vowel → -m-",
				role: "The same softening before a vowel: amataṁ + adhigataṁ",
				phrase: {
					segments: [
						{ text: "amatamadhigataṁ", focus: true },
					],
					gloss:
						"the deathless has been attained",
					suttaId: "mn26",
					passageLabel: "MN 26",
					paragraph: 89,
				},
			},
		],
		seedIds: [
			"the-deathless",
			"six-animals",
			"overcome-by-greed",
		],
		checks: [
			{
				id: "and-or",
				prompt:
					"How would you read “khīle vā thambhe vā”?",
				options: [
					{ id: "a", text: "“A post and a pillar”" },
					{ id: "b", text: "“A post or a pillar”" },
					{ id: "c", text: "“Not a post, not a pillar”" },
				],
				correct: "b",
				explanation:
					"Vā is “or”. Pali puts it after each choice. With ca in its place, it would be “and”.",
			},
			{
				id: "the-join",
				prompt:
					"What are the two words inside dānañca?",
				options: [
					{ id: "a", text: "dānaṁ and ca" },
					{ id: "b", text: "dāna and añca" },
					{ id: "c", text: "dā and nañca" },
				],
				correct: "a",
				explanation:
					"Before ca, the final ṁ of dānaṁ changes to ñ, because it is easier to say. Ayaṁ and pi become ayampi in the same way.",
			},
			{
				id: "end-quote",
				prompt:
					"You see ’ti at the end of some words. What does it tell you?",
				options: [
					{ id: "a", text: "The words are a question" },
					{ id: "b", text: "The words are in the past" },
					{ id: "c", text: "The words before it are being quoted" },
				],
				correct: "c",
				explanation:
					"Ti closes what someone says or thinks, or a phrase being named. Old manuscripts had no quotation marks, and ti did their work.",
			},
			{
				id: "match-small",
				kind: "match",
				prompt: "Match each small word to its meaning.",
				pairs: [["ca", "and"], ["vā", "or"], ["pi", "too, also"], ["’ti", "end of a quotation"]],
				explanation: "All four stand after the word they belong to, and never at the start of a line.",
			},
			{
				id: "take-apart",
				kind: "match",
				prompt: "Match each joined word to the words inside it.",
				pairs: [["ayameva", "ayaṁ + eva"], ["ahamanusāsāmi", "ahaṁ + anusāsāmi"], ["esohamasmi", "eso + ahaṁ + asmi"], ["jātipi", "jāti + pi"]],
				explanation: "Before a vowel, -ṁ becomes m. When two vowels meet, one often gives way: eso ahaṁ is esohaṁ. Before pi, a vowel stays as it is.",
			},
		],
	},
	{
		id: "while-doing",
		order: 15,
		title: "While doing, and numbers",
		paliTerm: "Saṅkhyā",
		summary:
			"The endings -anto, -māno and -aṁ say that something is going on at the same time as the main action: “while doing”. With -ato it is “of” or “for” the one who is doing it. This guide also has the numbers you will meet most in the Buddha’s lists.",
		rules: [
			{
				id: "while-anto",
				pattern: "-anto",
				role: "“while doing”",
				phrase: {
					segments: [
						{ text: "Attānaṁ, bhikkhave, " },
						{ text: "rakkhanto", focus: true },
						{ text: " paraṁ rakkhati" },
					],
					gloss:
						"protecting oneself, bhikkhus, one protects others",
					suttaId: "sn47.19",
					passageLabel: "SN 47.19",
					paragraph: 6,
				},
			},
			{
				id: "while-mano",
				pattern: "-māno",
				role: "“while doing”, another ending",
				phrase: {
					segments: [
						{ text: "sukhaṁ vā vedanaṁ " },
						{ text: "vedayamāno", focus: true },
					],
					gloss:
						"when experiencing a pleasant feeling",
					suttaId: "mn10",
					passageLabel: "MN 10",
					paragraph: 52,
				},
			},
			{
				id: "while-am",
				pattern: "-aṁ",
				role: "“while doing”, a shorter form of -anto",
				phrase: {
					segments: [
						{ text: "Evaṁ " },
						{ text: "passaṁ", focus: true },
						{ text: ", bhikkhave" },
					],
					gloss:
						"seeing thus, bhikkhus",
					suttaId: "sn35.28",
					passageLabel: "SN 35.28",
					paragraph: 9,
				},
			},
			{
				id: "while-ato",
				pattern: "-ato",
				role: "“of” or “for” the one who is doing it",
				phrase: {
					segments: [
						{ text: "Sace kho pana " },
						{ text: "karoto", focus: true },
						{ text: " karīyati pāpaṁ" },
					],
					gloss:
						"suppose evil comes to one who does evil",
					suttaId: "an3.65",
					passageLabel: "AN 3.65",
					paragraph: 51,
				},
			},
			{
				id: "number-four",
				pattern: "cattāro",
				role: "“four”, with a masculine noun",
				phrase: {
					segments: [
						{ text: "cattāro", focus: true },
						{ text: " satipaṭṭhāne paripūreti" },
					],
					gloss:
						"it fulfills the four establishments of mindfulness",
					suttaId: "mn118",
					passageLabel: "MN 118",
					paragraph: 22,
				},
			},
			{
				id: "number-seven",
				pattern: "satta",
				role: "“seven”, the same for every gender",
				phrase: {
					segments: [
						{ text: "satta", focus: true },
						{ text: " bojjhaṅge paripūrenti" },
					],
					gloss:
						"they fulfill the seven factors of awakening",
					suttaId: "mn118",
					passageLabel: "MN 118",
					paragraph: 28,
				},
			},
			{
				id: "number-second",
				pattern: "dutiyo",
				role: "“second”",
				phrase: {
					segments: [
						{ text: "dutiyo", focus: true },
						{ text: "pi tattha samaṇo upalabbhati" },
					],
					gloss:
						"there the second ascetic is found",
					suttaId: "dn16",
					passageLabel: "DN 16",
					paragraph: 458,
				},
			},
		],
		seedIds: [],
		checks: [
			{
				id: "same-time",
				prompt:
					"“Attānaṁ rakkhanto paraṁ rakkhati.” When does one protect others?",
				options: [
					{ id: "a", text: "Before protecting oneself" },
					{ id: "b", text: "Only after one has finished protecting oneself" },
					{ id: "c", text: "While protecting oneself" },
				],
				correct: "c",
				explanation:
					"The ending -anto is “while doing”. The two go on together: protecting oneself, one protects others.",
			},
			{
				id: "mano-ending",
				prompt:
					"In “sukhaṁ vedanaṁ vedayamāno”, what does -māno tell you about the feeling?",
				options: [
					{ id: "a", text: "It is being felt now" },
					{ id: "b", text: "It was felt before" },
					{ id: "c", text: "It should be felt" },
				],
				correct: "a",
				explanation:
					"Like -anto, -māno means “while doing”. One knows the pleasant feeling while feeling it.",
			},
			{
				id: "which-number",
				prompt:
					"The Buddha speaks of “satta bojjhaṅge”. How many factors of awakening are there?",
				options: [
					{ id: "a", text: "Four" },
					{ id: "b", text: "Seven" },
					{ id: "c", text: "Eight" },
				],
				correct: "b",
				explanation:
					"Satta is “seven”. Cattāro is “four”, and aṭṭha is “eight”, as in aṭṭhaṅgiko, the “eightfold” path.",
			},
			{
				id: "tap-while",
				kind: "tap",
				prompt: "Tap the word that means “while protecting”.",
				words: ["Attānaṁ,", "bhikkhave,", "rakkhanto", "paraṁ", "rakkhati"],
				correct: [2],
				explanation: "Rakkhanto is “protecting”, while it is going on. Rakkhati, “protects”, is the main verb.",
			},
		],
	},
	{
		id: "the-past",
		order: 16,
		title: "The past, and how a discourse opens",
		paliTerm: "Ajjatanī",
		summary:
			"Discourses open with the same few words, and then tell what happened. Past verbs often end in -i or -si for one person, -uṁ or -iṁsu for several, and -ṁ for “I”.",
		rules: [
			{
				id: "opening-evam",
				pattern: "evaṁ me sutaṁ",
				role: "How a discourse opens",
				phrase: {
					segments: [
						{ text: "Evaṁ me sutaṁ", focus: true },
						{ text: "— ekaṁ samayaṁ bhagavā bārāṇasiyaṁ viharati isipatane migadāye" },
					],
					gloss:
						"thus have I heard: at one time, the Blessed One was staying in the Deer Park at Isipatana near Varanasi",
					suttaId: "sn4.4",
					passageLabel: "SN 4.4",
					paragraph: 1,
				},
			},
			{
				id: "past-si",
				pattern: "-si / -i",
				role: "Past: “he or she did”",
				phrase: {
					segments: [
						{ text: "Tatra kho bhagavā bhikkhū " },
						{ text: "āmantesi", focus: true },
					],
					gloss:
						"there, the Blessed One addressed the bhikkhus",
					suttaId: "sn4.4",
					passageLabel: "SN 4.4",
					paragraph: 1,
				},
			},
			{
				id: "past-um",
				pattern: "-uṁ / -iṁsu",
				role: "Past: “they did”",
				phrase: {
					segments: [
						{ text: "te bhikkhū bhagavato " },
						{ text: "paccassosuṁ", focus: true },
					],
					gloss:
						"those bhikkhus replied to the Blessed One",
					suttaId: "sn4.4",
					passageLabel: "SN 4.4",
					paragraph: 2,
				},
			},
			{
				id: "past-udapadi",
				pattern: "udapādi",
				role: "Past: “arose”",
				phrase: {
					segments: [
						{ text: "cakkhuṁ " },
						{ text: "udapādi", focus: true },
						{ text: ", ñāṇaṁ " },
						{ text: "udapādi", focus: true },
					],
					gloss:
						"vision arose, insight arose",
					suttaId: "sn56.11",
					passageLabel: "SN 56.11",
					paragraph: 8,
				},
			},
			{
				id: "past-i-saw",
				pattern: "-ṁ",
				role: "Past: “I did”",
				phrase: {
					segments: [
						{ text: "addasaṁ", focus: true },
						{ text: " purāṇaṁ maggaṁ" },
					],
					gloss:
						"I saw the ancient path",
					suttaId: "sn12.65",
					passageLabel: "SN 12.65",
					paragraph: 8,
				},
			},
		],
		seedIds: [],
		checks: [
			{
				id: "opening-words",
				prompt:
					"A discourse opens “Evaṁ me sutaṁ”. What is being said?",
				options: [
					{ id: "a", text: "“Thus have I heard”" },
					{ id: "b", text: "“Thus should you listen”" },
					{ id: "c", text: "“Thus I will speak”" },
				],
				correct: "a",
				explanation:
					"Evaṁ is “thus”, sutaṁ is “heard”, and me is “by me”. The one who passes on the discourse says that they heard it.",
			},
			{
				id: "who-acted",
				prompt:
					"“Bhagavā bhikkhū āmantesi.” Who spoke to whom?",
				options: [
					{ id: "a", text: "The bhikkhus spoke to the Blessed One" },
					{ id: "b", text: "The Blessed One spoke to the bhikkhus" },
					{ id: "c", text: "The bhikkhus spoke to each other" },
				],
				correct: "b",
				explanation:
					"Āmantesi, “addressed”, is about one person, so its subject is bhagavā. Bhikkhū are the ones addressed.",
			},
			{
				id: "i-saw",
				prompt:
					"“Addasaṁ purāṇaṁ maggaṁ” means “I saw the ancient path”. Where is “I”?",
				options: [
					{ id: "a", text: "In the word purāṇaṁ" },
					{ id: "b", text: "In the word maggaṁ" },
					{ id: "c", text: "In the ending of addasaṁ" },
				],
				correct: "c",
				explanation:
					"In a past verb like addasaṁ, the final -ṁ is “I”. On purāṇaṁ and maggaṁ, the same sound marks what was seen.",
			},
			{
				id: "sort-past",
				kind: "sort",
				prompt: "One person, or several? Sort these past verbs.",
				groups: ["One", "Several"],
				cards: [["āmantesi, addressed", 0], ["paccassosuṁ, replied", 1], ["udapādi, arose", 0], ["vimucciṁsu, were freed", 1]],
				explanation: "The endings -uṁ and -iṁsu are for several, and -i and -si for one. Vimucciṁsu is said of the minds of the five in the Deer Park.",
			},
		],
	},
	...GROVE_GUIDES,
];
