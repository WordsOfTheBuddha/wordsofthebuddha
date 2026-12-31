/** Who the learner can meet on the road between two groves. Every quote is the site's own translation. */

export type RoadSource = { suttaId: string; label: string };

/** What a card on the road says: some words of ours, a line from the discourse, and some more words. */
export type RoadWords = { title: string; text?: string; quote?: string; after?: string; pali?: string; source: RoadSource };

/** How the people look who stand there. */
export type RoadFolk = "friends" | "austere" | "wanderers" | "merchants" | "upaka" | "bhikkhu" | "bhikkhus" | "headman";

export type RoadMeeting = {
	id: string;
	/** The two ends of its road, in any order. Left out, it can happen on every road. */
	road?: readonly [string, string];
	/** What happens on the first walk of its road. */
	main?: true;
	/** Passages the learner has learned before it can happen. */
	knows?: readonly string[];
	folk: RoadFolk;
	/** Said as they come into sight. */
	sign: string;
	words: RoadWords;
	/** What they ask the learner. A wrong answer is no mistake: the discourse's own answer follows. */
	answers?: readonly { text: string; right?: true }[];
	/** Read on, if the learner stays. After a question, this is the answer. */
	more: RoadWords;
};

const from = (suttaId: string, label: string): RoadSource => ({ suttaId, label });

export const ROAD_MEETINGS: readonly RoadMeeting[] = [
	{
		id: "thirty-friends",
		road: ["deer-park", "gaya"],
		main: true,
		folk: "friends",
		sign: "There are people in the grove by the road",
		words: {
			title: "Thirty friends in a grove",
			text: "A woman who came with them took their things and ran away, and they went searching for her. Then they met the Buddha, and he asked them:",
			quote: "Which is better for you: that you search for the woman, or that you search for yourselves?",
			source: from("kd1.11", "Kd 1.11"),
		},
		more: {
			title: "They sat down to listen",
			text: "They chose to search for themselves. He taught them step by step, and they saw:",
			quote: "Whatever is subject to arising is all subject to cessation.",
			pali: "yaṁ kiñci samudayadhammaṁ sabbaṁ taṁ nirodhadhamman",
			source: from("kd1.11", "Kd 1.11"),
		},
	},
	{
		id: "ox-and-dog",
		road: ["deer-park", "kesamutta"],
		main: true,
		folk: "austere",
		sign: "Two ascetics are resting by the road",
		words: {
			title: "Two who live like animals",
			text: "Puṇṇa has vowed to live like an ox, and Seniya like a dog. Seniya eats his food from the bare ground. Puṇṇa asked the Buddha where that leads. The Buddha said:",
			quote: "Enough, Puṇṇa, let it be. Do not ask me this.",
			source: from("mn57", "MN 57"),
		},
		more: {
			title: "He asked three times",
			text: "Then the Buddha told him: living like a dog leads to the company of dogs, however hard it is to do. Seniya wept. He had practised it for a long time. He gave it up and went forth under the Buddha.",
			quote: "And venerable Seniya became one of the Arahants.",
			source: from("mn57", "MN 57"),
		},
	},
	{
		id: "wanderers-purpose",
		knows: ["dukkha-in-brief"],
		folk: "wanderers",
		sign: "Three wanderers of another sect stop you",
		words: {
			title: "The wanderers have a question",
			quote: "For what purpose, friends, is the spiritual life lived under the ascetic Gotama?",
			after: "What do you tell them?",
			source: from("sn45.5", "SN 45.5"),
		},
		answers: [{ text: "To win debates" }, { text: "To fully understand suffering", right: true }, { text: "To be reborn as a god" }],
		more: {
			title: "",
			text: "The bhikkhus were asked the same. This is what they said, and the Buddha told them they had answered well:",
			quote: "It is, friends, for the purpose of complete comprehension of suffering that the spiritual life is lived under the Blessed One.",
			source: from("sn45.5", "SN 45.5"),
		},
	},
	{
		id: "wanderers-path",
		knows: ["dukkha-in-brief", "eightfold-path"],
		folk: "wanderers",
		sign: "Three wanderers of another sect stop you",
		words: {
			title: "The wanderers ask about suffering",
			quote: "But, friends, is there a path, is there a way of practice for the complete comprehension of this suffering?",
			after: "What do you tell them?",
			source: from("sn45.5", "SN 45.5"),
		},
		answers: [{ text: "The Noble Eightfold Path", right: true }, { text: "Hurting the body until it ends" }, { text: "There is no way" }],
		more: {
			title: "",
			text: "The Buddha told the bhikkhus what to say when they are asked this:",
			quote: "Indeed, friends, there is a path, there is a way of practice for the complete comprehension of this suffering.",
			after: "It is the Noble Eightfold Path.",
			source: from("sn45.5", "SN 45.5"),
		},
	},
	{
		id: "wanderers-nibbana",
		knows: ["cessation-truth"],
		folk: "wanderers",
		sign: "Wanderers are talking by the road, and one turns to you",
		words: {
			title: "A wanderer asks about Nibbāna",
			text: "People keep saying the word “Nibbāna”, he says. But what is it? The wanderer Jambukhādaka once asked Sāriputta the same. What do you tell him?",
			source: from("sn38.1", "SN 38.1"),
		},
		answers: [{ text: "A heaven far above" }, { text: "The end of passion, aversion and delusion", right: true }, { text: "A deep sleep" }],
		more: {
			title: "",
			text: "Sāriputta’s answer was:",
			quote: "Friend, the wearing away of passion, the wearing away of aversion, the wearing away of delusion—this is called Nibbāna.",
			source: from("sn38.1", "SN 38.1"),
		},
	},
	{
		id: "tapussa-bhallika",
		road: ["deer-park", "gaya"],
		knows: ["safe-refuge"],
		folk: "merchants",
		sign: "Two merchants are resting by the road",
		words: {
			title: "Two merchants from Ukkala",
			text: "Tapussa and Bhallika were travelling near Uruvelā when they heard that someone newly awakened was sitting under a tree there. They took him barley meal and a honey ball.",
			source: from("kd1.4", "Kd 1.4"),
		},
		more: {
			title: "What they did then",
			text: "When he had eaten, they said:",
			quote: "We, venerable sir, go for refuge to the Blessed One and to the Dhamma.",
			after: "They were the first lay disciples in the world.",
			source: from("kd1.4", "Kd 1.4"),
		},
	},
	{
		id: "upaka",
		road: ["deer-park", "gaya"],
		knows: ["the-deathless"],
		folk: "upaka",
		sign: "Someone comes the other way, shaking his head",
		words: {
			title: "Upaka the Ājīvaka",
			text: "Upaka met someone near Gayā whose faculties were clear, and asked him who his teacher was. He was told:",
			quote: "I have no teacher, and one like me does not exist",
			source: from("kd1.6", "Kd 1.6"),
		},
		more: {
			title: "He took a side road",
			text: "Upaka said “Perhaps so, friend,” shook his head and left. He had met the Buddha, who was on his way to the Deer Park to teach for the first time.",
			source: from("kd1.6", "Kd 1.6"),
		},
	},
	{
		id: "one-of-sixty",
		knows: ["maras-snare"],
		folk: "bhikkhu",
		sign: "A bhikkhu comes along the road, calm, with eyes cast down",
		words: {
			title: "A bhikkhu, walking alone",
			text: "He is one of the first sixty whom the Buddha sent out to teach:",
			quote: "Wander, bhikkhus, for the welfare of the many, for the happiness of the many, out of compassion for the world",
			source: from("kd1.8", "Kd 1.8"),
		},
		more: {
			title: "Why they went alone",
			text: "“Do not go two together,” the Buddha said, so that more people would hear them.",
			quote: "There are beings with little dust in their eyes who are suffering loss from not hearing the Dhamma.",
			source: from("kd1.8", "Kd 1.8"),
		},
	},
	{
		id: "bound-for-the-west",
		knows: ["craving-arising"],
		folk: "bhikkhus",
		sign: "Two bhikkhus with a long way to go",
		words: {
			title: "Bhikkhus bound for the west",
			text: "Before they left, Sāriputta told them that wise people in far countries would question them:",
			quote: "What does your Teacher teach? What does he proclaim?",
			source: from("sn22.2", "SN 22.2"),
		},
		more: {
			title: "What Sāriputta told them to say",
			quote: "Friends, our Teacher teaches the removal of desire and attachment.",
			source: from("sn22.2", "SN 22.2"),
		},
	},
	{
		id: "bhadraka",
		knows: ["desire-the-root"],
		folk: "headman",
		sign: "A man is waiting, and looks down the road",
		words: {
			title: "A father waiting for news",
			text: "Bhadraka is the headman of a village. Every morning he sends someone to ask how his son Ciravāsī is. Until that man returns, he stays anxious:",
			quote: "I hope nothing afflicts the boy Ciravāsī!",
			source: from("sn42.11", "SN 42.11"),
		},
		more: {
			title: "What he heard from the Buddha",
			quote: "Whatever suffering arises, all of it arises rooted in desire, based on desire. For desire is the root of suffering.",
			after: "You know this one from the Deer Park.",
			source: from("sn42.11", "SN 42.11"),
		},
	},
];

/** For a walk on which nobody comes. */
export const QUIET_LINES: readonly { quote: string; source: RoadSource }[] = [
	{ quote: "let one walk alone, not partaking in wrongdoing, calm and unconcerned, like a tusker in the woods", source: from("dhp320-333", "Dhp 330") },
	{ quote: "Just as a deer unbound in the forest goes wherever it pleases to graze", source: from("snp1.3", "Snp 1.3") },
];
