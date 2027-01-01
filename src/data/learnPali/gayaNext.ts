import type { GuideOpening, LongReading, NextSteps, Quest } from "./types";

/** What follows each of Gayā’s passages, its guide openings, and its quest and reading. */
export const GAYA_NEXT: Record<string, NextSteps> = {
	"all-ablaze": {
		newLine: {
			pali: "Mano āditto, dhammā ādittā",
			english: "The mind is blazing; mental objects are blazing",
			suttaId: "sn35.28",
			passageLabel: "SN 35.28",
			paragraph: 8,
			items: [
				{
					id: "all-ablaze-read-mind",
					kind: "tap",
					skill: "meaning",
					prompt: "The Buddha goes through the six senses, from the eye to the mind. This line is about the last one. Tap the word for “the mind”.",
					words: ["Mano", "āditto,", "dhammā", "ādittā"],
					correct: [0],
					hints: ["It stands where cakkhu stood."],
					explanation: "Mano is “the mind”. Its objects are dhammā, whatever comes to mind.",
					grammarRuleIds: [],
				},
				{
					id: "all-ablaze-read-end",
					kind: "single",
					skill: "form",
					prompt: "Of the eye he said cakkhu ādittaṁ, “the eye is ablaze”. Of the mind he says mano āditto. Why does the ending change?",
					options: [
						{
							id: "a",
							text: "Mano ends in -o, and āditto copies it",
						},
						{
							id: "b",
							text: "The mind burns more",
							why: "The ending says nothing about the fire. It follows the word it describes.",
						},
						{
							id: "c",
							text: "Mano is more than one",
						},
					],
					correct: "a",
					hints: ["Compare cakkhusamphasso āditto."],
					explanation: "Mano āditto, cakkhu ādittaṁ. The describing word follows.",
					grammarRuleIds: ["done-agreement"],
				},
			],
		},
		ownWords: {
			id: "all-ablaze-own",
			kind: "own",
			skill: "context",
			prompt: "He calls feeling “blazing” too, even pleasant feeling. What might he mean by that?",
			points: [
				"Pleasant feeling can feed wanting more",
				"The fire is passion, aversion or delusion, not the thing seen",
				"It doesn’t let one rest",
			],
			hints: ["With what fire does he say it is blazing?"],
			explanation:
				"He doesn’t say that a sunset is bad. When something pleasant comes, wanting catches at once: more of it, for longer. That wanting is the heat, and it leaves no rest, even while things are going well.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "all-ablaze-life",
				kind: "single",
				skill: "context",
				prompt:
					"You see a photo of a friend’s new house, and something tightens in you. Where does this passage say the fire is?",
				options: [
					{
						id: "a",
						text: "In the wanting or resenting that comes up with the seeing",
					},
					{
						id: "b",
						text: "In the house",
						why: "The house is only what is seen. He asks “with what is it blazing?”, and answers with passion, aversion and delusion.",
					},
					{
						id: "c",
						text: "In your friend’s good luck",
						why: "It is theirs, and it burns nobody. What burns here came up in you.",
					},
					{
						id: "d",
						text: "In having looked at all",
					},
				],
				correct: "a",
				hints: ["Kena ādittaṁ? With what?"],
				explanation:
					"Eye, sight, contact, feeling, and then the fire. You can notice the tightening, and call it by its name.",
				grammarRuleIds: [],
			},
		],
	},
	"turning-away": {
		newLine: {
			pali: "Khīṇā jāti, vusitaṁ brahmacariyaṁ, kataṁ karaṇīyaṁ",
			english: "Birth is exhausted, the spiritual life has been lived, what had to be done has been done",
			suttaId: "sn35.28",
			passageLabel: "SN 35.28",
			paragraph: 12,
			items: [
				{
					id: "turning-away-read-done",
					kind: "match",
					skill: "form",
					prompt: "Match each phrase to its meaning.",
					pairs: [
						["khīṇā jāti", "birth is exhausted"],
						["vusitaṁ brahmacariyaṁ", "the spiritual life has been lived"],
						["kataṁ karaṇīyaṁ", "what had to be done has been done"],
					],
					hints: ["Jāti is “birth”.", "Brahmacariya you know from good friends."],
					explanation: "Three things are finished, and each has a word that says so: khīṇā, vusitaṁ, kataṁ.",
					grammarRuleIds: ["done-ta"],
				},
				{
					id: "turning-away-read-kata",
					kind: "single",
					skill: "form",
					prompt: "Kataṁ karaṇīyaṁ: both words come from “do”. Which one says “has been done”?",
					options: [
						{
							id: "a",
							text: "kataṁ",
						},
						{
							id: "b",
							text: "karaṇīyaṁ",
							why: "The ending -aṇīya says “to be done”. That is the task, and kataṁ says it is finished.",
						},
					],
					correct: "a",
					hints: ["The ending -ta is the one of āditta and vimutta."],
					explanation: "Karaṇīyaṁ, what was to be done; kataṁ, is done.",
					grammarRuleIds: ["done-ta", "to-be-done-aniya"],
				},
			],
		},
		ownWords: {
			id: "turning-away-own",
			kind: "own",
			skill: "context",
			prompt:
				"The chain begins with nibbindaṁ, “having had enough”. How is that different from disliking something, or pushing it away?",
			points: [
				"Pushing away is aversion, one of the three fires",
				"Having had enough comes from seeing clearly",
				"The hold loosens by itself",
			],
			hints: ["What did he say about dosa, aversion, a few lines before?"],
			explanation:
				"If I hate it, I am still tied to it. Having had enough is more like seeing how a trick is done. I don’t have to fight it. It stops pulling, and my hand opens.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "turning-away-life",
				kind: "single",
				skill: "context",
				prompt:
					"You have noticed that you reach for your phone whenever you are bored, and that you feel worse after it. What is closest to this passage?",
				options: [
					{
						id: "a",
						text: "Look at the worse feeling closely, several times, until the pull weakens",
					},
					{
						id: "b",
						text: "Throw the phone away in anger",
						why: "That is aversion, and it was one of the fires. The chain begins with seeing.",
					},
					{
						id: "c",
						text: "Decide never to be bored again",
						why: "Boredom will come anyway. What can fade is the pull that comes with it.",
					},
					{
						id: "d",
						text: "Tell yourself that it doesn’t matter",
					},
				],
				correct: "a",
				hints: ["First one sees, and then one has had enough."],
				explanation: "One sees it burn, and interest cools. The letting go follows from that. It isn’t forced.",
				grammarRuleIds: [],
			},
		],
	},
	"not-clean-by-water": {
		newLine: {
			pali: "iminā suddhī",
			english: "Through this, there is purification",
			suttaId: "ud1.9",
			passageLabel: "Ud 1.9",
			paragraph: 1,
			items: [
				{
					id: "not-clean-by-water-read-imina",
					kind: "single",
					skill: "form",
					prompt: "This is what the bathers think. Iminā comes from “this”. What does it say?",
					options: [
						{
							id: "a",
							text: "by this, through this",
						},
						{
							id: "b",
							text: "this",
							why: "“This” alone would be ayaṁ or idaṁ. The -inā adds “by”.",
						},
						{
							id: "c",
							text: "of this",
						},
					],
					correct: "a",
					hints: ["You know -inā from rāgagginā, “with the fire of passion”."],
					explanation: "Iminā suddhī: “by this, purity”. They mean the water.",
					grammarRuleIds: ["by-ina"],
				},
				{
					id: "not-clean-by-water-read-answer",
					kind: "single",
					skill: "meaning",
					prompt: "Which words of the verse answer this thought?",
					options: [
						{
							id: "a",
							text: "na udakena",
						},
						{
							id: "b",
							text: "bahvettha nhāyatī jano",
							why: "That only says that many people bathe here. It doesn’t say if it purifies them.",
						},
						{
							id: "c",
							text: "so ca brāhmaṇo",
						},
					],
					correct: "a",
					hints: ["They say “by this”. He says “not by …”."],
					explanation: "Iminā, they think. Na udakena, he says: not by water.",
					grammarRuleIds: ["case-instrumental"],
				},
			],
		},
		ownWords: {
			id: "not-clean-by-water-own",
			kind: "own",
			skill: "context",
			prompt: "What do people today do to feel clean or good, that changes nothing in how they live?",
			points: [
				"You named something done on the outside",
				"You said what it leaves unchanged",
				"Truth and Dhamma are found in the person",
			],
			hints: ["It can be something you do yourself."],
			explanation:
				"I once tidied the whole flat after I had lied to a friend. It felt better for an hour. The lie was still there, and what helped in the end was to call and tell the truth.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "not-clean-by-water-life",
				kind: "single",
				skill: "context",
				prompt: "You snapped at a colleague this morning and feel bad about it. What does this verse point you to?",
				options: [
					{
						id: "a",
						text: "Tell them that it was wrong, and mean it",
					},
					{
						id: "b",
						text: "Work extra hard to make up for it",
						why: "That may be useful, but it goes round what happened. He looks to truth, saccaṁ, in the person.",
					},
					{
						id: "c",
						text: "Go for a run to clear it away",
						why: "It may calm you, and that is good. It is the water of the verse, though: what was said still stands.",
					},
					{
						id: "d",
						text: "Remember all your good qualities",
					},
				],
				correct: "a",
				hints: ["Yamhi saccañca …"],
				explanation: "Truth is what makes one clean here. Saying it plainly is part of that.",
				grammarRuleIds: [],
			},
		],
	},
	"where-they-spring-from": {
		newLine: {
			pali: "Rāgo ca doso ca kutonidānā",
			english: "What is the source of passion and hatred?",
			suttaId: "snp2.5",
			passageLabel: "Snp 2.5",
			paragraph: 8,
			items: [
				{
					id: "where-they-spring-from-read-kuto",
					kind: "tap",
					skill: "form",
					prompt: "This is the spirit’s question. Tap the word that asks.",
					words: ["Rāgo", "ca", "doso", "ca", "kutonidānā"],
					correct: [4],
					hints: ["Words that ask begin with k-."],
					explanation: "Kuto + nidānā: “having their source where?”.",
					grammarRuleIds: ["from-to"],
				},
				{
					id: "where-they-spring-from-read-change",
					kind: "single",
					skill: "form",
					prompt: "The spirit asks kutonidānā, “from what source?”. The Buddha answers with nearly the same line. Which change turns the question into the answer?",
					options: [
						{
							id: "a",
							text: "kuto- into ito-",
						},
						{
							id: "b",
							text: "ca into na",
						},
						{
							id: "c",
							text: "nidānā into itojā",
							why: "Itojā comes in the second line. In this one, only kuto- changes.",
						},
					],
					correct: "a",
					hints: ["Put the two lines one above the other."],
					explanation: "One piece changes, and a question becomes an answer.",
					grammarRuleIds: ["from-to"],
				},
			],
		},
		ownWords: {
			id: "where-they-spring-from-own",
			kind: "own",
			skill: "context",
			prompt:
				"The spirit asks where hatred comes from, and the answer is “from here”. What does that change about being angry with someone?",
			points: [
				"The anger comes up in me",
				"The other person may have done something, but did not put the anger there",
				"So I can look at it where it begins",
			],
			hints: ["Whose “here” is it?"],
			explanation:
				"If my anger came from you, I would have to wait until you changed. If it springs up here, I can look at it now. What you did may still be wrong, and I can say so with a cooler head.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "where-they-spring-from-life",
				kind: "single",
				skill: "context",
				prompt:
					"A driver cuts in front of you, and you are furious for the next hour. What does “ito” ask you to look at?",
				options: [
					{
						id: "a",
						text: "What is keeping it going in you, now that the driver has gone",
					},
					{
						id: "b",
						text: "Who taught them to drive",
						why: "That looks for the source over there. The verse says ito, “from here”.",
					},
					{
						id: "c",
						text: "If you should have taken another road",
					},
					{
						id: "d",
						text: "That you ought not to feel anything",
						why: "He doesn’t say that. He says where it comes from, so that one can look.",
					},
				],
				correct: "a",
				hints: ["The car was gone in two seconds."],
				explanation:
					"The car set it off, and the hour came from here. That is good news, because here is where you can do something.",
				grammarRuleIds: [],
			},
		],
	},
	"when-things-become-clear": {
		newLine: {
			pali: "Iti imasmiṁ sati idaṁ hoti, imassuppādā idaṁ uppajjati",
			english: "When this exists, that comes to be; with the arising of this, that arises",
			suttaId: "ud1.1",
			passageLabel: "Ud 1.1",
			paragraph: 2,
			items: [
				{
					id: "when-things-become-clear-read-sati",
					kind: "single",
					skill: "form",
					prompt: "Imasmiṁ sati: “when this is”. Which piece says “when”?",
					options: [
						{
							id: "a",
							text: "-smiṁ, as in vimuttasmiṁ",
						},
						{
							id: "b",
							text: "sati",
							why: "Sati here is “being”: “this being so”. Both words stand in the form for “in” or “when”.",
						},
						{
							id: "c",
							text: "iti",
						},
					],
					correct: "a",
					hints: ["You met it in vimuttasmiṁ, “when it is released”."],
					explanation: "Imasmiṁ is “in this, when this”, and sati “being”: when this is there.",
					grammarRuleIds: ["in-smim", "when-this-is"],
				},
				{
					id: "when-things-become-clear-read-verbs",
					kind: "tap",
					skill: "form",
					prompt: "Tap the two verbs.",
					words: ["imasmiṁ", "sati", "idaṁ", "hoti,", "imassuppādā", "idaṁ", "uppajjati"],
					correct: [3, 6],
					hints: ["They end in -ti. Sati does too, but it goes with imasmiṁ."],
					explanation: "Hoti is “comes to be”, and uppajjati “arises”.",
					grammarRuleIds: ["verb-present-singular"],
				},
			],
		},
		ownWords: {
			id: "when-things-become-clear-own",
			kind: "own",
			skill: "context",
			prompt: "Why might doubts vanish when someone sees a thing together with its cause?",
			points: [
				"One no longer has to guess or believe",
				"One sees why it is there",
				"And what would have to stop for it to stop",
			],
			hints: ["When did you last understand why something kept happening?"],
			explanation:
				"For months I didn’t know why I slept badly, and tried everything. Then I saw that it was the coffee at four. There was nothing left to wonder about, and I knew what to do.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "when-things-become-clear-life",
				kind: "single",
				skill: "context",
				prompt: "Every Sunday evening you feel low. Which question fits this verse?",
				options: [
					{
						id: "a",
						text: "What is there each time, just before it begins?",
					},
					{
						id: "b",
						text: "What is wrong with me?",
						why: "That looks for a verdict. The verse looks at the thing and its cause.",
					},
					{
						id: "c",
						text: "How can I make Sundays nicer?",
					},
					{
						id: "d",
						text: "Does everyone feel like this?",
					},
				],
				correct: "a",
				hints: ["Sahetudhamman: with its cause."],
				explanation:
					"When you know what it comes with, it is no longer a riddle. You may find that it begins with one thought about Monday.",
				grammarRuleIds: [],
			},
		],
	},
	"what-he-reveres": {
		newLine: {
			pali: "Saddhammo garukātabbo",
			english: "should deeply revere the good Dhamma",
			suttaId: "sn6.2",
			passageLabel: "SN 6.2",
			paragraph: 14,
			items: [
				{
					id: "what-he-reveres-read-tabbo",
					kind: "single",
					skill: "form",
					prompt: "Garukata is “respected”. What does -tabbo say?",
					options: [
						{
							id: "a",
							text: "to be respected",
						},
						{
							id: "b",
							text: "has been respected",
							why: "That would be garukato. The ending -tabba says that it ought to be done.",
						},
						{
							id: "c",
							text: "I respect",
						},
					],
					correct: "a",
					hints: ["You know it from the guide “Having done, and what is to be done”."],
					explanation: "Garukātabbo: “to be respected”, one should respect it.",
					grammarRuleIds: ["to-be-done-tabba"],
				},
				{
					id: "what-he-reveres-read-what",
					kind: "tap",
					skill: "form",
					prompt: "Tap the word for what is to be respected.",
					words: ["Saddhammo", "garukātabbo"],
					correct: [0],
					hints: ["Sad- here is “good, true”."],
					explanation: "Sad + dhammo, “the good Dhamma”. Garukātabbo copies its ending.",
					grammarRuleIds: ["agreement-o-singular"],
				},
			],
		},
		ownWords: {
			id: "what-he-reveres-own",
			kind: "own",
			skill: "context",
			prompt:
				"Nobody stands above him, and still he looks for something to honour. What does that say about how one can live well?",
			points: [
				"Living without respect for anything is painful",
				"What he honours is the Dhamma, not a person or himself",
				"Having something to look up to is a support, even for him",
			],
			hints: ["How does he say one dwells who is without respect?"],
			explanation:
				"He could have put himself first. But he says that it is painful to live with nothing to look up to. So he leans on what is true. If even he does, I don’t have to be my own measure of everything.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "what-he-reveres-life",
				kind: "single",
				skill: "context",
				prompt:
					"You have become very good at your work, and nobody around you can teach you more. What would this passage suggest?",
				options: [
					{
						id: "a",
						text: "Go on serving what the work is for, and let it measure you",
					},
					{
						id: "b",
						text: "Trust your own judgement in everything now",
						why: "He had more reason to than anyone, and still chose something to live in respect of.",
					},
					{
						id: "c",
						text: "Look for a more famous teacher",
					},
					{
						id: "d",
						text: "Pretend to know less",
						why: "He doesn’t pretend. He looked honestly, and found nobody. Then he found something else to honour.",
					},
				],
				correct: "a",
				hints: ["What did he choose, when he found no person?"],
				explanation:
					"A nurse can honour care, and a carpenter good work. It keeps one straight when no one is checking.",
				grammarRuleIds: [],
			},
		],
	},
	"only-the-seen": {
		newLine: {
			pali: "Esevanto dukkhassā",
			english: "Just this is the end of suffering",
			suttaId: "ud1.10",
			passageLabel: "Ud 1.10",
			paragraph: 14,
			items: [
				{
					id: "only-the-seen-read-of",
					kind: "tap",
					skill: "form",
					prompt: "Tap the word that says “of suffering”.",
					words: ["Esevanto", "dukkhassā"],
					correct: [1],
					hints: ["The ending is -assa. It is a little longer here, because ’ti follows."],
					explanation: "Dukkhassa is “of suffering”.",
					grammarRuleIds: ["case-genitive"],
				},
				{
					id: "only-the-seen-read-split",
					kind: "match",
					skill: "form",
					prompt: "Esevanto is three words run together. Match them.",
					pairs: [
						["eso", "this"],
						["eva", "just"],
						["anto", "end"],
					],
					hints: ["You know eva from ayameva."],
					explanation: "Eso + eva + anto: “just this is the end”.",
					grammarRuleIds: ["sandhi-a-merge"],
				},
			],
		},
		ownWords: {
			id: "only-the-seen-own",
			kind: "own",
			skill: "context",
			prompt:
				"Tell about a time when you added something to what you saw or heard. What was only the seen, and what did you add?",
			points: ["What was really seen or heard", "What was added to it", "How it would have been without that"],
			hints: ["Something small from this week will do."],
			explanation:
				"My boss walked past without a word. That was the seen. I added that he was unhappy with my work, and lay awake over it. The next day he told me that his daughter was ill.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "only-the-seen-life",
				kind: "single",
				skill: "context",
				prompt: "You send a long message, and the answer is “ok.” What is “only the seen”?",
				options: [
					{
						id: "a",
						text: "Two letters and a full stop",
					},
					{
						id: "b",
						text: "They are annoyed with you",
						why: "You may turn out to be right, but nothing you have seen says so. That part was added.",
					},
					{
						id: "c",
						text: "They didn’t read it",
						why: "That is a guess about them. The seen is on the screen.",
					},
					{
						id: "d",
						text: "You wrote too much",
					},
				],
				correct: "a",
				hints: ["What could you show to somebody else?"],
				explanation:
					"Diṭṭhamattaṁ: just “ok.” You can ask what they meant, and until then you can leave it at two letters.",
				grammarRuleIds: [],
			},
		],
	},
	"the-empty-world": {
		newLine: {
			pali: "‘suñño loko, suñño loko’ti, bhante, vuccati",
			english: "‘Empty is the world, empty is the world’, it is said, venerable sir",
			suttaId: "sn35.85",
			passageLabel: "SN 35.85",
			paragraph: 2,
			items: [
				{
					id: "the-empty-world-read-who",
					kind: "single",
					skill: "meaning",
					prompt: "Who says these words to the Buddha?",
					options: [
						{
							id: "a",
							text: "Ānanda, who asks what they mean",
						},
						{
							id: "b",
							text: "The Buddha, who explains them",
							why: "He explains them in the next line. Here someone calls him bhante, “venerable sir”.",
						},
						{
							id: "c",
							text: "Māra",
						},
					],
					correct: "a",
					hints: ["In the other passage, the person spoken to is ānanda."],
					explanation: "Bhante is what Ānanda calls him, and ānanda is what he calls Ānanda.",
					grammarRuleIds: ["calling-someone"],
				},
				{
					id: "the-empty-world-read-said",
					kind: "tap",
					skill: "form",
					prompt: "Tap the word that says “it is said”.",
					words: ["‘suñño", "loko,", "suñño", "loko’ti,", "bhante,", "vuccati"],
					correct: [5],
					hints: ["It comes last."],
					explanation: "Vuccati does not name who says it. People say it.",
					grammarRuleIds: ["is-said-vuccati"],
				},
			],
		},
		ownWords: {
			id: "the-empty-world-own",
			kind: "own",
			skill: "context",
			prompt:
				"Someone hears “the world is empty” and says, “So nothing matters.” What would you answer, from this passage?",
			points: [
				"He says what it is empty of: a self, and what belongs to a self",
				"The eye, sights and feelings are still there",
				"So what we do still has its effects",
			],
			hints: ["Empty of what?"],
			explanation:
				"He doesn’t say that there is nothing. A house can be empty of people and still keep the rain off. What is missing is an owner inside the seeing and hearing. Pain still hurts, and so kindness still matters.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "the-empty-world-life",
				kind: "single",
				skill: "context",
				prompt:
					"Your favourite mug breaks, and you are more upset than you expected. What does this passage invite you to look at?",
				options: [
					{
						id: "a",
						text: "The “mine” that went with the mug",
					},
					{
						id: "b",
						text: "That mugs don’t exist",
						why: "He says that the world is empty of self and of what belongs to self. The mug was there, and now it is in pieces.",
					},
					{
						id: "c",
						text: "That you should not own things",
					},
					{
						id: "d",
						text: "That it was only a cheap mug",
						why: "Perhaps, but then a costly one would be another matter. The passage looks at attaniya, “what belongs to a self”.",
					},
				],
				correct: "a",
				hints: ["Attaniyena: what belongs to self."],
				explanation: "The mug broke once. The “mine” is what goes on hurting, and it was never in the clay.",
				grammarRuleIds: [],
			},
		],
	},
	"six-animals": {
		newLine: {
			pali: "kāyagatā no sati bhāvitā bhavissati bahulīkatā",
			english: "We will cultivate and frequently practice mindfulness directed to the body",
			suttaId: "sn35.247",
			passageLabel: "SN 35.247",
			paragraph: 25,
			items: [
				{
					id: "six-animals-read-will",
					kind: "tap",
					skill: "form",
					prompt: "Tap the word that says “will be”.",
					words: ["kāyagatā", "no", "sati", "bhāvitā", "bhavissati", "bahulīkatā"],
					correct: [4],
					hints: ["Look for -iss-."],
					explanation: "Bhavissati, “will be”: our mindfulness will be cultivated.",
					grammarRuleIds: ["future-it"],
				},
				{
					id: "six-animals-read-no",
					kind: "single",
					skill: "form",
					prompt: "This line has the small word no. What does it mean here?",
					options: [
						{
							id: "a",
							text: "our",
						},
						{
							id: "b",
							text: "not",
							why: "“Not” is na. No is “our”, as in samaṇo no garu, “the ascetic is our teacher”.",
						},
						{
							id: "c",
							text: "now",
						},
					],
					correct: "a",
					hints: ["It is not na."],
					explanation: "No is “our”: “our mindfulness directed to the body”.",
					grammarRuleIds: [],
				},
			],
		},
		ownWords: {
			id: "six-animals-own",
			kind: "own",
			skill: "context",
			prompt: "Which of the six animals pulls you hardest? What does it want, and what could be a post for you?",
			points: [
				"You named the sense, or the pull",
				"You said where it wants to go",
				"You found something in the body to come back to",
			],
			hints: ["Six: eye, ear, nose, tongue, body, mind."],
			explanation:
				"My monkey is the mind. It always wants to go to tomorrow. What holds me is the feeling of my feet when I walk to the bus. The monkey pulls, and after a while it sits down.",
			grammarRuleIds: [],
		},
		dailyLife: [
			{
				id: "six-animals-life",
				kind: "single",
				skill: "context",
				prompt:
					"You sit down to read, and within a minute you want tea, your phone, and a look out of the window. What would the post be here?",
				options: [
					{
						id: "a",
						text: "Feeling your weight on the chair, and letting the pulls come and go",
					},
					{
						id: "b",
						text: "Following each one quickly, to have them done",
						why: "Then the strongest animal leads, and the others are dragged along. There will be another pull after these.",
					},
					{
						id: "c",
						text: "Holding yourself very still, and getting angry at each pull",
						why: "He doesn’t fight the animals. They are tied to the post, and they tire by themselves.",
					},
					{
						id: "d",
						text: "Giving up on reading",
					},
				],
				correct: "a",
				hints: ["The man ties them to something that does not move."],
				explanation: "The pulls still come. With something steady to come back to, you don’t have to go with them.",
				grammarRuleIds: [],
			},
		],
	},
};

export const GAYA_OPENINGS: Record<string, GuideOpening[]> = {
	"all-ablaze": [
		{
			guide: "done-to",
			title: "It has been set on fire",
			line: "Cakkhu, bhikkhave, ādittaṁ, rūpā ādittā",
			focus: ["ādittaṁ,", "ādittā"],
			text: "Āditta ends in -ta, and that ending says that something has been done to a thing. The eye hasn’t chosen to burn. It has been set alight. Then the word copies the ending of whatever it describes.",
			ask: {
				id: "all-ablaze:opening:done-to",
				kind: "sort",
				skill: "form",
				prompt: "Which form goes with which word?",
				groups: ["ādittaṁ", "ādittā"],
				cards: [
					["cakkhu, the eye", 0],
					["rūpā, forms", 1],
					["sabbaṁ, all", 0],
					["saddā, sounds", 1],
				],
				hints: ["Rūpā and saddā are more than one."],
				explanation: "One thing here takes ādittaṁ, and several take ādittā.",
				grammarRuleIds: ["done-agreement"],
			},
		},
		{
			guide: "bhikkhu-aggi",
			title: "“With”, for a word in -i",
			line: "Kena ādittaṁ? ‘Rāgagginā, dosagginā, mohagginā",
			focus: ["Kena", "‘Rāgagginā,", "dosagginā,", "mohagginā"],
			text: "Kena asks “with what?”, and you know the answer ends in -ena: udakena would be “with water”. But fire is aggi, a word in -i, and it can’t take -ena. It takes -nā: agginā, “with fire”.",
			ask: {
				id: "all-ablaze:opening:bhikkhu-aggi",
				kind: "single",
				skill: "form",
				prompt: "“With what?” Which answer is about fire?",
				options: [
					{
						id: "a",
						text: "agginā",
					},
					{
						id: "b",
						text: "aggi",
						why: "That only names the fire. “With” needs -nā.",
					},
					{
						id: "c",
						text: "aggissa",
					},
				],
				correct: "a",
				hints: ["It has to answer kena."],
				explanation: "Aggi + nā: “with fire”.",
				grammarRuleIds: ["by-ina"],
			},
		},
	],
	"turning-away": [
		{
			guide: "in-on-when",
			title: "“In” that means “when”",
			line: "vimuttasmiṁ vimuttamiti ñāṇaṁ hoti",
			focus: ["vimuttasmiṁ"],
			text: "The ending -smiṁ says “in”. Beside an event, “in” becomes “when”: in the being released, when it is released. At that moment, not later, one knows it.",
			ask: {
				id: "turning-away:opening:in-on-when",
				kind: "match",
				skill: "form",
				prompt: "Match each word to its meaning.",
				pairs: [
					["vimuttaṁ", "released"],
					["vimuttasmiṁ", "when it is released"],
					["vimuttamiti", "“Released”, as a quotation"],
				],
				hints: ["Take off -smiṁ and iti, and see what is left."],
				explanation: "One word in three shapes: the fact, the moment, and the knowing of it.",
				grammarRuleIds: ["in-smim"],
			},
		},
	],
	"not-clean-by-water": [
		{
			guide: "who-that",
			title: "He keeps you waiting",
			line: "Yamhi saccañca dhammo ca,\nso sucī so ca brāhmaṇo",
			focus: ["Yamhi", "so"],
			text: "“In whom there is truth …” He hasn’t said who yet. A word with y- tells you to wait, and so gives the answer: that one is pure. He never says who it is, so it could be anybody.",
			ask: {
				id: "not-clean-by-water:opening:who-that",
				kind: "order",
				skill: "form",
				lang: "en",
				prompt: "Build the English in the order of the Pali.",
				chunks: ["In whom", "there is truth and Dhamma,", "that one", "is pure"],
				hints: ["Yamhi comes first, and so answers it."],
				explanation: "Yamhi … so: “in whom … that one”.",
				grammarRuleIds: ["relative-yo-so"],
			},
		},
	],
	"where-they-spring-from": [
		{
			guide: "agreement-plurals",
			title: "Two things, one ending",
			line: "Rāgo ca doso ca itonidānā",
			focus: ["Rāgo", "doso", "itonidānā"],
			text: "Passion and hatred are one each, rāgo and doso. Together they are two, so the word that describes both ends in -ā: itonidānā. The ending adds them up for you.",
			ask: {
				id: "where-they-spring-from:opening:agreement-plurals",
				kind: "single",
				skill: "form",
				prompt: "Why does itonidānā end in -ā?",
				options: [
					{
						id: "a",
						text: "It describes two things together",
					},
					{
						id: "b",
						text: "It is feminine",
						why: "Rāgo and doso are masculine. The -ā comes from their being more than one.",
					},
					{
						id: "c",
						text: "It is a verb",
					},
				],
				correct: "a",
				hints: ["Count what stands before it."],
				explanation: "Rāgo and doso make two, and so the describing word is plural.",
				grammarRuleIds: ["plural-a-subject-agreement"],
			},
		},
		{
			guide: "from-because",
			title: "The smallest answer",
			line: "itonidānā,\nAratī ratī lomahaṁso itojā",
			focus: ["itonidānā,", "itojā"],
			text: "He could have answered with a long teaching. He says ito, “from here”, and then says it again. The -to is “from”, as in kuto, “from where?”.",
			ask: {
				id: "where-they-spring-from:opening:from-because",
				kind: "match",
				skill: "form",
				prompt: "Match each word to its meaning.",
				pairs: [
					["kuto", "from where?"],
					["ito", "from here"],
					["itojā", "born from here"],
					["itonidānā", "having their source here"],
				],
				hints: ["-ja is “born”."],
				explanation: "Ku- asks and i- points here. The -to stays the same.",
				grammarRuleIds: ["from-to"],
			},
		},
	],
	"when-things-become-clear": [
		{
			guide: "indeclinables-frames",
			title: "When … then",
			line: "Yadā have pātubhavanti dhammā … Athassa kaṅkhā vapayanti sabbā",
			focus: ["Yadā", "Athassa"],
			text: "Yadā opens a “when”, and you listen for the atha that closes it. It comes two lines later, joined to assa, “his”: “then his doubts vanish, all of them”.",
			ask: {
				id: "when-things-become-clear:opening:indeclinables-frames",
				kind: "single",
				skill: "form",
				prompt: "Which word answers yadā, “when”?",
				options: [
					{
						id: "a",
						text: "Athassa",
					},
					{
						id: "b",
						text: "Yato",
						why: "Yato gives the reason, “since”. The word that answers “when” is atha, “then”.",
					},
					{
						id: "c",
						text: "sabbā",
					},
				],
				correct: "a",
				hints: ["It holds the word for “then”."],
				explanation: "Athassa is atha + assa: “then, his …”.",
				grammarRuleIds: ["correlative-yada-atha"],
			},
		},
		{
			guide: "bhikkhu-aggi",
			title: "Three words for one person",
			line: "Ātāpino jhāyato brāhmaṇassa",
			focus: ["Ātāpino", "brāhmaṇassa"],
			text: "To whom do things become clear? Three words answer, and all three say “to” the same person: ardent, meditating, a sage. The endings differ because the words are of different kinds. Ātāpī, a word in -ī, takes -no.",
			ask: {
				id: "when-things-become-clear:opening:bhikkhu-aggi",
				kind: "match",
				skill: "form",
				prompt: "Match each word to its form for “of” or “to”.",
				pairs: [
					["ātāpī", "ātāpino"],
					["brāhmaṇa", "brāhmaṇassa"],
					["bhikkhu", "bhikkhuno"],
				],
				hints: ["Words in -i, -ī and -u take -no."],
				explanation: "-no for ātāpī and bhikkhu, and -ssa for brāhmaṇa.",
				grammarRuleIds: ["of-no"],
			},
		},
	],
	"what-he-reveres": [
		{
			guide: "done-to",
			title: "Awakened to, by me",
			line: "yvāyaṁ dhammo mayā abhisambuddho",
			focus: ["mayā", "abhisambuddho"],
			text: "He doesn’t say “I awakened to the Dhamma”. He says that the Dhamma has been awakened to, by me. The Dhamma stands first, and he comes second. The resolve that follows does the same.",
			ask: {
				id: "what-he-reveres:opening:done-to",
				kind: "single",
				skill: "form",
				prompt: "Whose ending does abhisambuddho copy?",
				options: [
					{
						id: "a",
						text: "dhammo",
					},
					{
						id: "b",
						text: "mayā",
						why: "Mayā is “by me”. The awakening is done by him, but the word describes what he awakened to.",
					},
					{
						id: "c",
						text: "ahaṁ",
					},
				],
				correct: "a",
				hints: ["Both end in -o."],
				explanation: "Dhammo … abhisambuddho: “the Dhamma, awakened to”.",
				grammarRuleIds: ["done-by-me"],
			},
		},
		{
			guide: "if-it-is-so",
			title: "What if I …",
			line: "upanissāya vihareyyan",
			focus: ["vihareyyan"],
			text: "He is alone and thinks it over. Viharāmi would be “I dwell”, and viharissāmi “I will dwell”. Vihareyyaṁ, here vihareyyan before ’ti, is softer: “I would dwell, let me dwell”. You hear him make up his mind.",
			ask: {
				id: "what-he-reveres:opening:if-it-is-so",
				kind: "match",
				skill: "form",
				prompt: "Match each form to its meaning.",
				pairs: [
					["viharāmi", "I dwell"],
					["viharissāmi", "I will dwell"],
					["vihareyyaṁ", "I would dwell"],
				],
				hints: ["-iss- is “will”, and -eyya- “would”."],
				explanation: "All three say “I”. What changes is how settled it is.",
				grammarRuleIds: ["would-eyyam"],
			},
		},
	],
	"only-the-seen": [
		{
			guide: "in-on-when",
			title: "In the seen",
			line: "diṭṭhe diṭṭhamattaṁ bhavissati",
			focus: ["diṭṭhe"],
			text: "The first word sets the place: diṭṭhe, “in the seen”. The second says what will be found there: diṭṭhamattaṁ, only the seen. He gives Bāhiya four places, and finds the same in each.",
			ask: {
				id: "only-the-seen:opening:in-on-when",
				kind: "sort",
				skill: "form",
				prompt: "Does it say “in …”, or “merely …”?",
				groups: ["in", "merely"],
				cards: [
					["diṭṭhe", 0],
					["diṭṭhamattaṁ", 1],
					["sute", 0],
					["sutamattaṁ", 1],
				],
				hints: ["-e is “in”, and -matta “merely”."],
				explanation: "Diṭṭhe, in the seen; diṭṭhamattaṁ, merely the seen.",
				grammarRuleIds: ["in-e"],
			},
		},
		{
			guide: "i-we-future",
			title: "Not an order, but a “will”",
			line: "sute sutamattaṁ bhavissati",
			focus: ["bhavissati"],
			text: "He doesn’t tell Bāhiya to stop thinking. He says bhavissati, “there will be”. This is how it will be, when one trains like this. The -iss- looks ahead.",
			ask: {
				id: "only-the-seen:opening:i-we-future",
				kind: "single",
				skill: "form",
				prompt: "What would “there is merely the heard” be?",
				options: [
					{
						id: "a",
						text: "sutamattaṁ hoti",
					},
					{
						id: "b",
						text: "sutamattaṁ bhavissati",
						why: "That is “there will be”. For “there is”, take a verb without -iss-.",
					},
				],
				correct: "a",
				hints: ["Look for the verb without -iss-."],
				explanation: "Hoti is “is”, and bhavissati “will be”.",
				grammarRuleIds: ["future-it"],
			},
		},
	],
	"the-empty-world": [
		{
			guide: "case-endings",
			title: "Empty of what?",
			line: "suññaṁ attena vā attaniyena vā",
			focus: ["attena", "attaniyena"],
			text: "“Empty” makes you ask “of what?”. A glass is empty of water and still a glass. He gives two answers, and both end in -ena: attena, attaniyena. The second is built on the first.",
			ask: {
				id: "the-empty-world:opening:case-endings",
				kind: "single",
				skill: "form",
				prompt: "Attaniya comes from attā, “self”. What does it mean?",
				options: [
					{
						id: "a",
						text: "what belongs to a self",
					},
					{
						id: "b",
						text: "not-self",
						why: "That is anattā, with an- in front.",
					},
					{
						id: "c",
						text: "oneself alone",
					},
				],
				correct: "a",
				hints: ["Something is added after atta-."],
				explanation: "Attā is “self”, and attaniya what would be that self’s own: “mine”.",
				grammarRuleIds: ["case-instrumental"],
			},
		},
		{
			guide: "from-because",
			title: "Because … therefore",
			line: "Yasmā ca kho … tasmā suñño loko",
			focus: ["Yasmā", "tasmā"],
			text: "Ānanda asked in what sense the world is called empty. Yasmā opens the reason, and tasmā draws the conclusion. The -smā in both is “from”: from which, from that.",
			ask: {
				id: "the-empty-world:opening:from-because",
				kind: "order",
				skill: "form",
				lang: "en",
				prompt: "Build the English in the order of the Pali.",
				chunks: ["Because", "it is empty of self", "and of what belongs to self,", "therefore", "“empty is the world”"],
				hints: ["Yasmā comes first."],
				explanation: "Yasmā … tasmā: “because … therefore”.",
				grammarRuleIds: ["because-yasma-tasma"],
			},
		},
	],
	"six-animals": [
		{
			guide: "small-words",
			title: "Small words that hold it together",
			line: "‘Daḷhe khīle vā thambhe vā’ti",
			focus: ["vā"],
			text: "Without its small words this line is a heap: strong, post, pillar. Vā after each one says “or”, and ’ti at the end puts quotation marks round it all. He is quoting his own story, to explain it.",
			ask: {
				id: "six-animals:opening:small-words",
				kind: "single",
				skill: "form",
				prompt: "Look at khīle vā thambhe vā, “a strong post or pillar”. Where does vā, “or”, stand?",
				options: [
					{
						id: "a",
						text: "After the word it goes with",
					},
					{
						id: "b",
						text: "Before the word it goes with",
						why: "English puts “or” in front. Pali puts vā behind: khīle vā, thambhe vā.",
					},
				],
				correct: "a",
				hints: ["Khīle vā thambhe vā."],
				explanation: "Khīle vā thambhe vā: “a post or a pillar”. Vā follows its word, as ca does.",
				grammarRuleIds: ["small-va"],
			},
		},
	],
};

export const GAYA_QUEST: Quest = {
	title: "Follow one sight or sound",
	needs: ["all-ablaze", "turning-away", "where-they-spring-from", "six-animals"],
	core: { title: "The fire and the way out", from: "Three discourses" },
	about: "Follow one sight or sound of your own, from the first contact to the cooling. When it is done, the Buddha comes to your grove.",
	tasks: {
		title: "Where it burns, where it cools",
		about: "Match one ordinary moment with the words of the discourses. When it is done, a gate comes to your grove.",
		intro: "You have learned where it burns, and how one turns away. Read the four passages once more, then find their words in one ordinary moment.",
		closed: "A gate can stand here once the wall is finished and you have matched a moment with the words of the discourses.",
		ready: "The wall is finished. Match a moment with the words of the discourses, and a gate comes to stand here.",
		learned: "Core passages of Gayā learned",
		done: "A moment matched with the words",
		items: [
			{
				id: "gaya-quest-doing",
				kind: "match",
				skill: "context",
				prompt: "Someone sees a dress in a window. Match each thing that happens to the words from the discourse on fire.",
				pairs: [
					["the dress is seen", "cakkhu, rūpā"],
					["it feels pleasant", "vedayitaṁ sukhaṁ"],
					["“I need it”", "rāgagginā ādittaṁ"],
					["“I have had enough of this pull”", "nibbindaṁ"],
				],
				hints: ["Eye and form come first, then feeling, then fire."],
				explanation: "A dress, a feeling, a fire. And after looking closely, the cooling.",
				grammarRuleIds: [],
			},
		],
	},
	items: [
		{
			id: "gaya-quest-order",
			kind: "order",
			skill: "context",
			lang: "en",
			prompt: "Put it in the order in which it happens.",
			chunks: [
				"Eye and sight meet",
				"A feeling arises",
				"Passion or aversion catches",
				"One sees that it is burning",
				"One has had enough",
				"The colour fades, and the hold opens",
			],
			hints: ["The first three are the fire, and the last three the way out."],
			explanation: "He describes both halves. The same six senses lead into the fire and out of it.",
			grammarRuleIds: [],
		},
		{
			id: "gaya-quest-follow",
			kind: "own",
			skill: "context",
			prompt:
				"Take one sight or sound from today that stayed with you. What came first, what did you feel, and where did it catch fire? Then look at it again now: is it still burning?",
			points: [
				"The sight or the sound itself",
				"The feeling: pleasant, painful or neither",
				"The pull or the push that came with it",
				"How it is now, when you look at it",
			],
			hints: ["Choose something small: a notification, a remark, a smell."],
			explanation:
				"For example: the ping of a message, at dinner. The sound was short. It felt pleasant, and at once I wanted to look. I sat there and didn’t hear what my son was saying. Now, looking back, the pull is gone. It was only a ping.",
			grammarRuleIds: [],
		},
	],
	newLine: {
		pali: "cittāni vimucciṁsū",
		english: "the minds of the thousand bhikkhus were liberated from the taints through non-clinging",
		suttaId: "sn35.28",
		passageLabel: "SN 35.28",
		paragraph: 13,
		items: [
			{
				id: "gaya-quest-minds",
				kind: "tap",
				skill: "form",
				prompt: "This is how the talk ends for those who heard it. Tap the word that says “they were released”.",
				words: ["cittāni", "vimucciṁsū"],
				correct: [1],
				hints: ["You know vimuccati, “is released”."],
				explanation: "Vimuccati is “is released”, and vimucciṁsu “they were released”.",
				grammarRuleIds: ["past-um"],
			},
		],
	},
};

export const GAYA_READING: LongReading = {
	id: "gaya-reading",
	place: "gaya",
	title: "Read on through the fire",
	suttaId: "sn35.28",
	passageLabel: "SN 35.28",
	intro:
		"You know what he says about the eye. Now he goes through the other senses, and then comes the turn. The frame is the same each time. Read each line for yourself first, also one that you know from a passage.",
	needs: ["case-endings", "done-to", "in-on-when", "bhikkhu-aggi"],
	method: [
		{
			step: "What is it about?",
			how: "Look for the subject: -o, -ā, -aṁ, or a word in -u like cakkhu.",
		},
		{
			step: "What describes it?",
			how: "A word in -ta copies its ending: āditto, ādittā, ādittaṁ.",
		},
		{
			step: "With what, or in what?",
			how: "-ena, -inā and -āya say “with”. -smiṁ, -mhi, -e and -esu say “in”.",
		},
		{
			step: "Where is the verb?",
			how: "Look for -ti. If there is none, try “is” or “are”.",
		},
		{
			step: "What has changed?",
			how: "He repeats his frame and changes one word. Find it, and you have the line.",
		},
	],
	lines: [
		{
			pali: "Sotaṁ, bhikkhave, ādittaṁ, saddā ādittā, sotaviññāṇaṁ ādittaṁ, sotasamphasso āditto",
			english: "The ear is blazing; sounds are blazing; ear-consciousness is blazing; ear-contact is blazing.",
			paragraph: 4,
			note: "The frame of the eye, with two new words: sota, “ear”, and sadda, “sound”.",
			items: [
				{
					id: "gaya-reading-nose",
					kind: "cloze",
					skill: "production",
					prompt: "The nose comes next. Its word is ghāna. Build “nose-contact is blazing”.",
					before: "",
					after: " āditto",
					answers: ["ghānasamphasso"],
					display: "ghānasamphasso",
					wordBank: ["ghānasamphasso", "ghānaviññāṇaṁ", "ghānaṁ", "gandhā"],
					hints: ["It stands where sotasamphasso stands, and has to go with āditto."],
					explanation: "Ghāna + samphasso, with -o, as āditto shows.",
					grammarRuleIds: ["done-agreement"],
				},
			],
		},
		{
			pali: "jātiyā jarāya maraṇena sokehi paridevehi dukkhehi domanassehi upāyāsehi ādittan",
			english: "it is blazing with birth, aging, death, sorrow, lamentation, pain, displeasure, and despair",
			paragraph: 4,
			note: "Every word here says “with”. One feminine word is jarāya, “with aging”. -ena is one thing, and -ehi several.",
			items: [
				{
					id: "gaya-reading-with",
					kind: "sort",
					skill: "form",
					prompt: "Does the ending say one thing, or more than one? Sort the words.",
					groups: ["with one: -ena", "with several: -ehi"],
					cards: [
						["maraṇena, death", 0],
						["sokehi, sorrows", 1],
						["paridevehi, laments", 1],
						["upāyāsehi, despairs", 1],
					],
					hints: ["Listen to the end of each word."],
					explanation:
						"Birth, aging and death come once each. Sorrows and laments come by the dozen, and the endings say so.",
					grammarRuleIds: ["case-instrumental"],
				},
			],
		},
		{
			pali: "Evaṁ passaṁ, bhikkhave, sutavā ariyasāvako cakkhusmimpi nibbindati, rūpesupi nibbindati",
			english:
				"Seeing thus, bhikkhus, the learned disciple of the Noble Ones becomes disenchanted with the eye, with forms",
			paragraph: 9,
			note: "Passaṁ is “seeing”, and ariyasāvako “a disciple of the Noble Ones”. Cakkhusmimpi is cakkhusmiṁ + pi, “in the eye too”.",
			items: [
				{
					id: "gaya-reading-in",
					kind: "tap",
					skill: "form",
					prompt: "Tap the two words that say what he is disenchanted with.",
					words: ["cakkhusmimpi", "nibbindati,", "rūpesupi", "nibbindati"],
					correct: [0, 2],
					hints: ["Look for “in”, once for one thing and once for several."],
					explanation: "Cakkhusmiṁ is “in the eye”, and rūpesu “in forms”. English says “with” here.",
					grammarRuleIds: ["in-smim", "case-locative-plural"],
				},
				{
					id: "gaya-reading-verb",
					kind: "single",
					skill: "meaning",
					prompt: "Nibbindati is “becomes disenchanted”. Which of these words comes from the same verb?",
					options: [
						{
							id: "a",
							text: "nibbindaṁ, becoming disenchanted",
						},
						{
							id: "b",
							text: "nibbānaṁ, the quenching",
							why: "They sound alike, but nibbindati is built on vind-, “find, feel”.",
						},
						{
							id: "c",
							text: "vimuccati, is released",
						},
					],
					correct: "a",
					hints: ["It opens the passage “Turning away, set free”."],
					explanation: "Nibbindati, “he becomes disenchanted”, and nibbindaṁ, “becoming disenchanted”.",
					grammarRuleIds: ["verb-present-singular"],
				},
			],
		},
	],
};
