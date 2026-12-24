import type { LongReading } from "./types";

/** A whole exchange from another discourse, with no new grammar in it. */
export const GAYA_UNSEEN: LongReading = {
	id: "gaya-unseen",
	place: "gaya",
	title: "Read a talk you have not met",
	suttaId: "sn38.1",
	passageLabel: "SN 38.1",
	intro:
		"The wanderer Jambukhādaka comes to see Venerable Sāriputta and asks him what Nibbāna is. There is no new grammar here. The answer uses the three fires you know, and then something from the Deer Park.",
	needs: ["this-all-other", "who-what", "if-it-is-so", "done-to", "bhikkhu-aggi"],
	method: [
		{
			step: "Is it a question?",
			how: "Look for katama, “which?”, or for atthi at the start.",
		},
		{
			step: "What is it about?",
			how: "Look for a subject: -o, -ā or -aṁ. Ayaṁ, idaṁ and etaṁ point to it.",
		},
		{
			step: "What does yo … idaṁ join?",
			how: "The y- word opens, and the pointing word answers.",
		},
		{
			step: "What do the endings say?",
			how: "-assa is “of”, and -āya “for”.",
		},
		{
			step: "What do you know by heart already?",
			how: "One of these lines contains a passage you have learned.",
		},
	],
	lines: [
		{
			pali: "Katamaṁ nu kho, āvuso, nibbānan",
			english: "But what, friend, is Nibbāna?",
			paragraph: 2,
			note: "Āvuso is “friend”. Nibbānan is nibbānaṁ before ’ti.",
			items: [
				{
					id: "gaya-unseen-which",
					kind: "single",
					skill: "form",
					prompt: "Why katamaṁ, and not katamo?",
					options: [
						{
							id: "a",
							text: "Nibbānaṁ ends in -aṁ, and katamaṁ copies it",
						},
						{
							id: "b",
							text: "He asks about something far away",
							why: "The ending says nothing about distance. It copies the word it asks about.",
						},
						{
							id: "c",
							text: "He asks about several things",
						},
					],
					correct: "a",
					hints: ["Compare katamo maggo."],
					explanation: "Katamaṁ nibbānaṁ, katamo maggo, katamā paṭipadā.",
					grammarRuleIds: ["which-katama"],
				},
			],
		},
		{
			pali: "Yo kho, āvuso, rāgakkhayo dosakkhayo mohakkhayo— idaṁ vuccati nibbānan",
			english:
				"the wearing away of passion, the wearing away of aversion, the wearing away of delusion—this is called Nibbāna.",
			paragraph: 3,
			note: "Yo opens the line and idaṁ answers it: “what is … this”. Khaya is “wearing away”, as in upadhikkhaya.",
			items: [
				{
					id: "gaya-unseen-fires",
					kind: "match",
					skill: "meaning",
					prompt: "At Gayā he said what was burning. Match each fire to its end.",
					pairs: [
						["rāgagginā ādittaṁ", "rāgakkhayo"],
						["dosagginā ādittaṁ", "dosakkhayo"],
						["mohagginā ādittaṁ", "mohakkhayo"],
					],
					hints: ["The first piece stays the same."],
					explanation:
						"Three fires, and the wearing away of each. That is what the word Nibbāna stands for here: the fires are out.",
					grammarRuleIds: ["compound-dependent"],
				},
				{
					id: "gaya-unseen-called",
					kind: "tap",
					skill: "form",
					prompt: "Tap the two words that say “this is called”.",
					words: ["idaṁ", "vuccati", "nibbānan"],
					correct: [0, 1],
					hints: ["Vuccati is “is called”."],
					explanation: "Idaṁ vuccati: “this is called”.",
					grammarRuleIds: ["is-said-vuccati", "this-idam"],
				},
			],
		},
		{
			pali: "Atthi panāvuso, maggo atthi paṭipadā etassa nibbānassa sacchikiriyāyā",
			english: "Is there, friend, a path, is there a way for the realization of this Nibbāna?",
			paragraph: 4,
			note: "Panāvuso is pana, “but, now”, and āvuso, “friend”, run together. Paṭipadā is “a way of practice”, and sacchikiriyā “realization”. You know sacchikaroti.",
			items: [
				{
					id: "gaya-unseen-for",
					kind: "single",
					skill: "form",
					prompt: "Etassa nibbānassa sacchikiriyāya: how does it read?",
					options: [
						{
							id: "a",
							text: "for the realization of this Nibbāna",
						},
						{
							id: "b",
							text: "by the realization of Nibbāna",
							why: "A feminine word in -āya can say “by” or “for”. A path is for something, so here it is “for”.",
						},
						{
							id: "c",
							text: "the realization for Nibbāna",
						},
					],
					correct: "a",
					hints: ["-assa is “of”."],
					explanation: "Etassa nibbānassa, “of this Nibbāna”; sacchikiriyāya, “for the realization”.",
					grammarRuleIds: ["case-genitive", "case-dative"],
				},
			],
		},
		{
			pali: "Ayameva kho, āvuso, ariyo aṭṭhaṅgiko maggo",
			english: "this Noble Eightfold Path itself is the way",
			paragraph: 7,
			note: "You have had this line by heart since the Deer Park. Only kho, āvuso is new.",
			items: [
				{
					id: "gaya-unseen-path",
					kind: "cloze",
					skill: "production",
					prompt: "Go on by heart. What comes first after seyyathidaṁ?",
					before: "seyyathidaṁ— ",
					after: " sammāsaṅkappo sammāvācā",
					answers: ["sammādiṭṭhi"],
					display: "sammādiṭṭhi",
					wordBank: ["sammādiṭṭhi", "sammāsati", "sammāsamādhi", "sammāājīvo"],
					hints: ["The first step is seeing."],
					explanation:
						"Sammādiṭṭhi, right view, and then the other seven. Sāriputta answers a stranger with the words you know.",
					grammarRuleIds: ["compound-samma-prefix"],
				},
			],
		},
	],
};
