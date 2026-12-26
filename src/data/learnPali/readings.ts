import { PLACES, type LearnPaliPlace } from "./places";
import { GAYA_UNSEEN } from "./gayaUnseen";
import { KESAMUTTA_UNSEEN } from "./kesamuttaUnseen";
import { GAYA_READING } from "./gayaNext";
import { KESAMUTTA_READING } from "./kesamuttaNext";
import type { LongReading } from "./types";

/**
 * Longer passages that bring a grove's grammar together, one line at a time.
 * The learner has not met them. Each opens once its guides are finished.
 */
const ALL_READINGS: LongReading[] = [
	KESAMUTTA_READING,
	KESAMUTTA_UNSEEN,
	GAYA_READING,
	GAYA_UNSEEN,
	{
		id: "deer-park-reading",
		place: "deer-park",
		title: "Read a whole exchange",
		suttaId: "sn22.59",
		passageLabel: "SN 22.59",
		intro:
			"You know nine pieces of Pali grammar by now. Here they work together. The Buddha has told the five that form is not-self, and now he asks them questions. You have not met these lines, but you can read them. For each one, ask the same five things.",
		needs: [
			"gender-nominative",
			"agreement-plurals",
			"compounds",
			"case-endings",
			"verbs-moods",
			"indeclinables-frames",
			"i-we-future",
			"who-that",
			"having-done",
		],
		method: [
			{ step: "Where is the verb?", how: "Look near the end for -ti, -nti, -mi or -tha. If there is none, try “is” or “are”." },
			{ step: "What is it about?", how: "Look for a subject: -o, -ā or -aṁ." },
			{ step: "What goes with it?", how: "Words that describe the same thing usually share its ending." },
			{ step: "What do the other endings say?", how: "-ena is “by”, -assa “of”, -esu “in”, -tvā “having done”." },
			{ step: "What do the small words and the joins say?", how: "Look for na, vā, and pairs like yaṁ … taṁ. Take long words apart from the end." },
		],
		lines: [
			{
				pali: "Taṁ kiṁ maññatha, bhikkhave, rūpaṁ niccaṁ vā aniccaṁ vā",
				english: "What do you think, bhikkhus, is form permanent or impermanent?",
				paragraph: 9,
				note: "The verb is maññatha, “you think”. After it comes a second sentence with no verb at all: rūpaṁ niccaṁ, “form is permanent”. Vā … vā offers a choice.",
				items: [
					{
						id: "deer-park-reading-verb",
						kind: "tap",
						skill: "form",
						prompt: "Where is the verb? Tap it.",
						words: ["Taṁ", "kiṁ", "maññatha,", "bhikkhave,", "rūpaṁ", "niccaṁ", "vā", "aniccaṁ", "vā"],
						correct: [2],
						hints: ["He is speaking to several people. The ending is -tha."],
						explanation: "Maññatha is “you think”, said to several people. Taṁ kiṁ is “what then”.",
						grammarRuleIds: [],
					},
					{
						id: "deer-park-reading-not",
						kind: "single",
						skill: "form",
						prompt: "Niccaṁ is “permanent”. What is aniccaṁ?",
						options: [
							{ id: "a", text: "Impermanent" },
							{ id: "b", text: "Very permanent" },
							{ id: "c", text: "Once permanent" },
						],
						correct: "a",
						hints: ["You know a- from anattā and amataṁ."],
						explanation: "The a- in front says “not”. Both words end in -aṁ, because they describe rūpaṁ.",
						grammarRuleIds: ["negation-an"],
					},
				],
			},
			{
				pali: "Aniccaṁ, bhante",
				english: "Impermanent, venerable sir.",
				paragraph: 10,
				note: "One word is a whole sentence here. Bhante is how they call the Buddha, as bhikkhave is how he calls them.",
				items: [
					{
						id: "deer-park-reading-about",
						kind: "single",
						skill: "function",
						prompt: "The answer leaves out its subject. What is impermanent?",
						options: [
							{ id: "a", text: "rūpaṁ, form" },
							{ id: "b", text: "bhante, the Buddha" },
							{ id: "c", text: "Everything in the world" },
						],
						correct: "a",
						hints: ["What was the question about?", "Aniccaṁ ends in -aṁ, like its subject."],
						explanation: "The ending -aṁ still points to rūpaṁ, even though it is not repeated.",
						grammarRuleIds: ["gender-am-neuter"],
					},
				],
			},
			{
				pali: "Yaṁ panāniccaṁ dukkhaṁ vā taṁ sukhaṁ vā",
				english: "And that which is impermanent—is it unsatisfactory or pleasant?",
				paragraph: 11,
				note: "Panāniccaṁ is pana + aniccaṁ: two short a sounds have become one long ā. Yaṁ … taṁ holds the sentence together: “what is impermanent … is that …?”",
				items: [
					{
						id: "deer-park-reading-pair",
						kind: "tap",
						skill: "form",
						prompt: "Tap the pair that holds the sentence together: “what … that”.",
						words: ["Yaṁ", "panāniccaṁ", "dukkhaṁ", "vā", "taṁ", "sukhaṁ", "vā"],
						correct: [0, 4],
						hints: ["One begins with y- and the other with t-."],
						explanation: "Yaṁ opens and taṁ answers, as in the line that Koṇḍañña understood.",
						grammarRuleIds: ["relative-yam-tam"],
					},
					{
						id: "deer-park-reading-join",
						kind: "single",
						skill: "form",
						prompt: "Which two words are in panāniccaṁ?",
						options: [
							{ id: "a", text: "pana, “and, but”, and aniccaṁ" },
							{ id: "b", text: "pana and niccaṁ" },
							{ id: "c", text: "pānā and aniccaṁ" },
						],
						correct: "a",
						hints: ["a + a becomes ā."],
						explanation: "Pana + aniccaṁ. If you miss the hidden a-, you read the opposite: “permanent”.",
						grammarRuleIds: ["sandhi-a-merge"],
					},
				],
			},
			{
				pali: "Dukkhaṁ, bhante",
				english: "Unsatisfactory, venerable sir.",
				paragraph: 12,
				note: "The five answer for themselves. The Buddha asks, and they look.",
				items: [
					{
						id: "deer-park-reading-dukkha",
						kind: "single",
						skill: "form",
						prompt: "In the first truth you learned pañcupādānakkhandhā dukkhā. Why is it dukkhaṁ here?",
						options: [
							{ id: "a", text: "It describes one thing, yaṁ … taṁ, not five" },
							{ id: "b", text: "It is an object here" },
							{ id: "c", text: "The five made a mistake" },
						],
						correct: "a",
						hints: ["What does it describe?"],
						explanation: "The word changes with what it describes: khandhā dukkhā, but taṁ dukkhaṁ.",
						grammarRuleIds: ["gender-am-neuter"],
					},
				],
			},
			{
				pali: "Yaṁ panāniccaṁ dukkhaṁ vipariṇāmadhammaṁ, kallaṁ nu taṁ samanupassituṁ",
				english: "And that which is impermanent, unsatisfactory, and subject to change—is it fitting to regard that as",
				paragraph: 13,
				note: "The longest line, built from pieces you know. Kallaṁ is “fitting”, nu asks a question, and samanupassituṁ is “to regard”. The ending -tuṁ, “to do”, is new.",
				items: [
					{
						id: "deer-park-reading-compound",
						kind: "single",
						skill: "form",
						prompt: "Vipariṇāma is “change”. What does vipariṇāmadhammaṁ mean?",
						options: [
							{ id: "a", text: "Subject to change" },
							{ id: "b", text: "A teaching about change" },
							{ id: "c", text: "Changing the Dhamma" },
						],
						correct: "a",
						hints: ["Think of samudayadhammaṁ, or jātidhammo."],
						explanation: "At the end of a compound, -dhamma can say what a thing is subject to.",
						grammarRuleIds: ["compound-dependent"],
					},
					{
						id: "deer-park-reading-three",
						kind: "tap",
						skill: "form",
						prompt: "Three words describe yaṁ. Tap them.",
						words: ["Yaṁ", "panāniccaṁ", "dukkhaṁ", "vipariṇāmadhammaṁ,", "kallaṁ", "nu", "taṁ", "samanupassituṁ"],
						correct: [1, 2, 3],
						hints: ["They come right after it, and share its ending."],
						explanation: "“What is impermanent, unsatisfactory, subject to change.” Kallaṁ also ends in -aṁ, but it belongs to the question: “is it fitting?”",
						grammarRuleIds: ["gender-am-neuter"],
					},
				],
			},
			{
				pali: "etaṁ mama, esohamasmi, eso me attā",
				english: "This is mine, this I am, this is my self",
				paragraph: 13,
				note: "This is what one would be regarding it as. Later in the discourse na, “not”, is put in front of each part.",
				items: [
					{
						id: "deer-park-reading-self",
						kind: "match",
						skill: "meaning",
						prompt: "Match each part to its meaning.",
						pairs: [
							["etaṁ mama", "this is mine"],
							["esohamasmi", "this I am"],
							["eso me attā", "this is my self"],
						],
						hints: ["Mama is “mine”, and asmi is “am”."],
						explanation: "Esohamasmi is eso + ahaṁ + asmi. It has the only verb in the line, asmi, “am”.",
						grammarRuleIds: ["pronoun-my", "verb-i"],
					},
				],
			},
			{
				pali: "No hetaṁ, bhante",
				english: "Indeed not, venerable sir.",
				paragraph: 14,
				note: "Hetaṁ is hi + etaṁ, “indeed this”. With these words the five have said it themselves.",
				items: [
					{
						id: "deer-park-reading-answer",
						kind: "single",
						skill: "context",
						prompt: "What have the five just said no to?",
						options: [
							{ id: "a", text: "That it is fitting to call what changes “mine”, “I” or “my self”" },
							{ id: "b", text: "That form is impermanent" },
							{ id: "c", text: "That there is any form at all" },
						],
						correct: "a",
						hints: ["Look back at the question: kallaṁ nu …"],
						explanation: "They have already agreed that form is impermanent and unsatisfactory. What follows from it is that it is not fit to be held as self.",
						grammarRuleIds: [],
					},
				],
			},
		],
	},
];

/** A draft place keeps its readings back. */
export const readingsOf = (places: LearnPaliPlace[]) =>
	ALL_READINGS.filter((reading) => places.some(({ id }) => id === reading.place));

export const READINGS = readingsOf(PLACES);
