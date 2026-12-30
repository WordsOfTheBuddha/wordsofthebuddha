import { GAYA_QUEST } from "./gayaNext";
import { KESAMUTTA_QUEST } from "./kesamuttaNext";
import type { Quest } from "./types";

/**
 * What brings a grove's core passages together, by place id. It opens once the
 * passages it needs are in the learner's own words.
 */
export const QUESTS: Record<string, Quest> = {
	kesamutta: KESAMUTTA_QUEST,
	gaya: GAYA_QUEST,
	"deer-park": {
		title: "The four truths as one",
		needs: ["dukkha-in-brief", "craving-arising", "cessation-truth", "eightfold-path"],
		core: { title: "The four truths", from: "The first discourse" },
		about: "What connects the passages you have put in your own words. When it is done, the Buddha comes to your grove.",
		tasks: {
			title: "A task for each truth",
			about: "Match each of the four truths with what the Buddha asks you to do about it. When it is done, a gate comes to your grove.",
			intro: "You have learned the four truths. The Buddha also said what to do about each of them. Read the four once more, then match each one with its task.",
			closed: "A gate can stand here once the wall is finished and you have matched each of the four truths with its task.",
			ready: "The wall is finished. Match the four truths with their tasks, and a gate comes to stand here.",
			learned: "Passages of the four truths learned",
			done: "The four truths matched with their tasks",
			items: [
				{
					id: "deer-park-quest-tasks",
					kind: "match",
					skill: "context",
					prompt: "The Buddha gave each truth its own task. Match them.",
					pairs: [
						["dukkhaṁ", "pariññeyyaṁ, to be fully comprehended"],
						["dukkhasamudayaṁ", "pahātabbaṁ, to be abandoned"],
						["dukkhanirodhaṁ", "sacchikātabbaṁ, to be realized"],
						["dukkhanirodhagāminī paṭipadā", "bhāvetabbaṁ, to be developed"],
					],
					hints: ["Which one would you want to let go of? Which one can you practise?"],
					explanation:
						"All four tasks are from SN 56.11. Suffering is understood, craving is let go, the end of it is seen for oneself, and the path is developed.",
					grammarRuleIds: [],
				},
			],
		},
		items: [
			{
				id: "deer-park-quest-sort",
				kind: "sort",
				skill: "context",
				prompt: "A friend has not replied to you all day. Sort the moments under the four truths.",
				groups: ["Suffering", "Its arising", "Its cessation", "The path"],
				cards: [
					["You are uneasy, and it hurts", 0],
					["You want to be sure that they still like you, and keep looking at the screen", 1],
					["While you cook, the wanting eases, and so does the unease", 2],
					["You notice the wish, and don’t send a second message", 3],
				],
				hints: ["What hurts? What is wanted, so that it hurts? What is it like when the wanting eases? And what helped?"],
				explanation: "The hurt is suffering. In the first truth the Buddha says yampicchaṁ na labhati tampi dukkhaṁ, “not getting what one wishes for is suffering”. It arises from the wanting, which is craving, taṇhā, and looking at the screen again and again is that craving at work. All four can be found in one ordinary evening. The easing is only a glimpse of the third truth, but it points the right way.",
				grammarRuleIds: [],
			},
			{
				id: "deer-park-quest-week",
				kind: "own",
				skill: "context",
				prompt:
					"Now find all four in one moment from your own week. What was the suffering? What did you want? What was it like if the wanting eased, even briefly? What helped, or could have?",
				points: ["What hurt", "What you wanted", "What it was like when the wanting eased", "What helped, or could have"],
				hints: ["Choose something small."],
				explanation:
					"For example: I was cross that my plan for Sunday fell through. I wanted the day to be mine. On the bus I stopped wanting it, and looked out of the window. Seeing that I was only holding on to a plan helped.",
				grammarRuleIds: [],
			},
		],
		newLine: {
			pali: "yaṁ kiñci samudayadhammaṁ sabbaṁ taṁ nirodhadhamman",
			english: "Whatever is subject to arising is all subject to cessation",
			suttaId: "sn56.11",
			passageLabel: "SN 56.11",
			paragraph: 16,
			items: [
				{
					id: "deer-park-quest-kondanna",
					kind: "multi",
					skill: "context",
					prompt: "This is what Koṇḍañña understood. Which two truths lend their words to it?",
					options: [
						{ id: "a", text: "The second, samudaya" },
						{ id: "b", text: "The third, nirodha" },
						{ id: "c", text: "The first, dukkha" },
						{ id: "d", text: "The fourth, magga" },
					],
					correct: ["a", "b"],
					hints: ["Look inside the two long words."],
					explanation: "Samudaya, “arising”, and nirodha, “cessation”. Then the Buddha said: “Truly, Koṇḍañña has realized!”",
					grammarRuleIds: [],
				},
			],
		},
	},
};
