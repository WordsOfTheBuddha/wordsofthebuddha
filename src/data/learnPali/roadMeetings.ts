/** Who the learner can meet on the road between two groves. Every quote is the site's own translation. */

export type RoadSource = { suttaId: string; label: string };

/**
 * Pāli in a story. A line the learner has learned is shown with its meaning. Before that, only its
 * key words are, so that nothing is asked of the learner that the course has not prepared.
 */
export type RoadPali = {
	line?: string;
	/** The passage of the course that has this line. */
	seed?: string;
	words?: readonly (readonly [pali: string, english: string])[];
	/** How many of the words are not in the course before this. */
	isNew?: number;
};

/** What a picture of a story shows. The Buddha is never drawn: there is an empty seat under a tree, or footprints. */
export type RoadPicture =
	| "beasts" | "ask" | "curled" | "weep" | "faith" | "kamma" | "ways" | "arahant"
	| "outing" | "search" | "listen" | "cloth" | "forth"
	| "headman" | "town" | "root" | "son"
	| "merchants" | "bowls" | "refuge"
	| "steps" | "wheel" | "sideroad"
	| "freed" | "wander" | "alone"
	| "leave" | "sariputta" | "west" | "heap" | "change"
	| "wanderers" | "path"
	| "asks" | "fan" | "flame" | "embers" | "journey" | "elephant" | "boulder" | "ascetics" | "bathing" | "banyan";

/** One picture of a story, with some words of ours, a line from the discourse, and some more words. */
export type RoadScene = {
	picture: RoadPicture;
	title: string;
	text?: string;
	quote?: string;
	after?: string;
	pali?: RoadPali;
};

/** How the people look who sit or stand there. */
export type RoadFolk = "company" | "pair" | "wanderers" | "wanderer" | "brahmin" | "traveller" | "bathers" | "merchants" | "upaka" | "bhikkhu" | "bhikkhus" | "headman";

export type RoadAnswer = { text: string; right?: true };

export type RoadMeeting = {
	id: string;
	/** The two ends of its road, in any order. Left out, it can happen on every road. */
	road?: readonly [string, string];
	/** It happens on every road that begins or ends at this place. */
	near?: string;
	/** What happens on the first walk of its road. */
	main?: true;
	/** Passages the learner has learned before it can happen. */
	knows?: readonly string[];
	folk: RoadFolk;
	/** Said as they come into sight. */
	sign: string;
	source: RoadSource;
	/** The first card. */
	opens: { title: string; text?: string; quote?: string; after?: string };
	/**
	 * What they ask the learner first. A wrong answer is no mistake: the discourse's own answer follows,
	 * and the question comes back on a later walk.
	 */
	answers?: readonly RoadAnswer[];
	/** Their story, looking back. */
	story: readonly RoadScene[];
	/** A line the learner knows, with one word left out, at the end of the story. */
	gap?: { title: string; text: string; before: string; after: string; answers: readonly RoadAnswer[]; meaning: string; seed: string };
};

const from = (suttaId: string, label: string): RoadSource => ({ suttaId, label });

/** All of these words are in the first four passages of the Deer Park. */
const FOUR = [["dukkhaṁ", "suffering"], ["samudayaṁ", "arising"], ["nirodhaṁ", "cessation"], ["maggaṁ", "the path"]] as const;
const PATH: RoadPali = { line: "ariyo aṭṭhaṅgiko maggo", seed: "eightfold-path", words: [["maggo", "path"]] };

export const ROAD_MEETINGS: readonly RoadMeeting[] = [
	{
		id: "thirty-friends",
		road: ["deer-park", "gaya"],
		main: true,
		folk: "company",
		sign: "A company of bhikkhus is sitting in the grove by the road",
		source: from("kd1.11", "Kd 1.11"),
		opens: {
			title: "The thirty friends",
			text: "About thirty bhikkhus sit here in silence. They were friends long before they went forth. In a grove like this one, a search for something else brought them to the Buddha.",
		},
		story: [
			{
				picture: "outing",
				title: "A day in the grove",
				text: "The friends were amusing themselves in a grove with their wives. One of them had no wife, so a courtesan had been brought for him. While nobody was paying attention, she took their things and ran away.",
			},
			{
				picture: "search",
				title: "Have you seen a woman?",
				text: "Looking for her all over the grove, they found the Buddha sitting at the foot of a tree, and asked him. He asked them:",
				quote: "Which is better for you: that you search for the woman, or that you search for yourselves?",
				after: "It was better, they said, to search for themselves.",
			},
			{
				picture: "listen",
				title: "They sat down to listen",
				text: "He began with giving, virtue and the heavens, then the danger in sensual pleasures and the benefit of renunciation. When their minds were ready, he taught them what you learned in the Deer Park:",
				pali: { line: "dukkhaṁ samudayaṁ nirodhaṁ maggaṁ", words: FOUR },
			},
			{
				picture: "cloth",
				title: "Like a clean cloth",
				text: "A clean cloth takes up dye well. In the same way, while they sat there, they saw for themselves:",
				quote: "Whatever is subject to arising is all subject to cessation.",
				after: "Koṇḍañña had seen the same in the Deer Park.",
				pali: {
					line: "yaṁ kiñci samudayadhammaṁ sabbaṁ taṁ nirodhadhamman",
					seed: "what-kondanna-saw",
					words: [["samudaya", "arising"], ["nirodha", "cessation"]],
				},
			},
			{
				picture: "forth",
				title: "They gave up the search",
				text: "They had gone beyond doubt, and asked to go forth. The Buddha said:",
				quote: "Come, bhikkhus. The Dhamma is well proclaimed. Live the spiritual life for the complete ending of suffering.",
			},
		],
	},
	{
		id: "ox-and-dog",
		road: ["deer-park", "kesamutta"],
		main: true,
		folk: "pair",
		sign: "Two men are sitting quietly under a tree",
		source: from("mn57", "MN 57"),
		opens: {
			title: "Seniya and Puṇṇa",
			text: "One is a bhikkhu and the other a lay follower. They sit so calmly that nobody would guess how they once lived. Their story goes back a long way.",
		},
		story: [
			{
				picture: "beasts",
				title: "How they lived",
				text: "Seniya had taken up the dog-duty. He went naked, curled up like a dog, and ate food placed on the bare ground. Puṇṇa had taken up the ox-duty and lived like an ox. Both had practised this for a long time.",
			},
			{
				picture: "ask",
				title: "Puṇṇa asks about Seniya",
				text: "They went to the Buddha. Seniya does what is hard to do, Puṇṇa said. Where will it lead him? The Buddha did not want to say:",
				quote: "Enough, Puṇṇa, let it be. Do not ask me this.",
				after: "Puṇṇa asked a second time, and a third.",
			},
			{
				picture: "curled",
				title: "The answer",
				text: "Someone who fully trains to be like a dog, in conduct and in mind, is reborn among dogs. To believe that this makes one a god is wrong view. So:",
				quote: "when the dog-duty succeeds, it leads to the company of dogs; when it fails, it leads to hell.",
				after: "Micchādiṭṭhi is the opposite of sammādiṭṭhi, the first factor of the path.",
				pali: { words: [["micchādiṭṭhi", "wrong view"], ["sammādiṭṭhi", "right view"]], isNew: 1 },
			},
			{
				picture: "weep",
				title: "Both of them weep",
				text: "Seniya wept.",
				quote: "I am not weeping because of what the Blessed One said to me, but because I have long taken up and fully practiced this dog-duty.",
				after: "Then he asked where the ox-duty would lead Puṇṇa. It leads to the company of oxen, or to hell. Puṇṇa wept too.",
			},
			{
				picture: "faith",
				title: "Puṇṇa asks for help",
				text: "Puṇṇa did not defend his practice, and he did not leave. He had faith, he said, that:",
				quote: "the Blessed One is capable of teaching the Dhamma in such a way that I may abandon this ox-duty",
				after: "And so that Seniya may abandon the dog-duty.",
			},
			{
				picture: "kamma",
				title: "Four kinds of kamma",
				text: "Dark deeds do harm and have dark results. Bright deeds do no harm and have bright results. Some deeds are both. The fourth kind is neither: it is the intention to abandon the other three, and it leads to the wearing away of kamma.",
				quote: "Beings are the heirs of their kamma.",
				after: "What they did would shape what they became. That was true of the dog-duty, and also of what they did next.",
				pali: { line: "kammadāyādā sattā", words: [["kamma", "deeds"]], isNew: 1 },
			},
			{
				picture: "ways",
				title: "What each of them chose",
				text: "Puṇṇa went for refuge, and asked to be remembered as a lay follower for life. Seniya asked to go forth. Those who came from another sect first lived on probation for four months. Seniya said:",
				quote: "then I will live on probation for four years.",
			},
			{
				picture: "arahant",
				title: "What became of Seniya",
				text: "He went forth, and lived alone, secluded and diligent. Not long after, he knew for himself:",
				quote: "Birth is exhausted, the spiritual life has been lived, what had to be done has been done, there is no more coming to any state of existence.",
				after: "The man who had lived like a dog was now one of the arahants.",
			},
		],
	},
	{
		id: "wanderers-purpose",
		knows: ["dukkha-in-brief"],
		folk: "wanderers",
		sign: "Three wanderers of another sect stop you",
		source: from("sn45.5", "SN 45.5"),
		opens: {
			title: "The wanderers have a question",
			quote: "For what purpose, friends, is the spiritual life lived under the ascetic Gotama?",
			after: "What do you tell them?",
		},
		answers: [{ text: "To win debates" }, { text: "To fully understand suffering", right: true }, { text: "To be reborn as a god" }],
		story: [
			{
				picture: "wanderers",
				title: "",
				text: "Some bhikkhus were asked the same. This is what they said, and the Buddha told them that they had answered well:",
				quote: "It is, friends, for the purpose of complete comprehension of suffering that the spiritual life is lived under the Blessed One.",
				after: "To comprehend it is the task that goes with the first truth.",
				pali: { words: [["dukkha", "suffering"], ["pariññeyyaṁ", "to be fully comprehended"]] },
			},
		],
	},
	{
		id: "wanderers-path",
		knows: ["dukkha-in-brief", "eightfold-path"],
		folk: "wanderers",
		sign: "Three wanderers of another sect stop you",
		source: from("sn45.5", "SN 45.5"),
		opens: {
			title: "The wanderers ask about suffering",
			quote: "But, friends, is there a path, is there a way of practice for the complete comprehension of this suffering?",
			after: "What do you tell them?",
		},
		answers: [{ text: "The Noble Eightfold Path", right: true }, { text: "Hurting the body until it ends" }, { text: "There is no way" }],
		story: [
			{
				picture: "path",
				title: "",
				text: "The Buddha told the bhikkhus what to say when they are asked this:",
				quote: "Indeed, friends, there is a path, there is a way of practice for the complete comprehension of this suffering.",
				after: "It is the Noble Eightfold Path.",
				pali: PATH,
			},
		],
	},
	{
		id: "wanderers-nibbana",
		knows: ["cessation-truth", "eightfold-path"],
		folk: "wanderers",
		sign: "Wanderers are talking by the road, and one turns to you",
		source: from("sn38.1", "SN 38.1"),
		opens: {
			title: "A wanderer asks about Nibbāna",
			text: "People keep saying the word “Nibbāna”, he says. But what is it? The wanderer Jambukhādaka once asked Sāriputta the same. What do you tell him?",
		},
		answers: [{ text: "A heaven far above" }, { text: "The end of passion, aversion and delusion", right: true }, { text: "A deep sleep" }],
		story: [
			{
				picture: "sariputta",
				title: "",
				text: "Sāriputta’s answer was:",
				quote: "Friend, the wearing away of passion, the wearing away of aversion, the wearing away of delusion—this is called Nibbāna.",
			},
			{
				picture: "path",
				title: "Is there a way to it?",
				text: "Jambukhādaka asked that next. There is, said Sāriputta, and named the Noble Eightfold Path. The wanderer was glad:",
				quote: "Auspicious, friend, is the path, auspicious is the way for the realization of this Nibbāna.",
				pali: PATH,
			},
		],
	},
	{
		id: "wanderers-root",
		knows: ["desire-the-root"],
		folk: "wanderers",
		sign: "Three wanderers of another sect stop you",
		source: from("an10.58", "AN 10.58"),
		opens: {
			title: "The wanderers ask about the root of things",
			quote: "In what, friends, are all phenomena rooted?",
			after: "What do you tell them?",
		},
		answers: [{ text: "In the will of a god" }, { text: "In desire", right: true }, { text: "In nothing at all" }],
		story: [
			{
				picture: "root",
				title: "",
				text: "The Buddha told the bhikkhus what to say when wanderers ask this:",
				quote: "Friends, all phenomena are rooted in desire.",
				after: "You know a line much like it: desire is the root of suffering.",
				pali: { words: [["chando", "desire"], ["mūlaṁ", "root"]] },
			},
			{
				picture: "arahant",
				title: "And where does it all end?",
				text: "The wanderers might ask ten questions of this kind, the Buddha said. The answer to the last one is:",
				quote: "Nibbāna is the culmination of all phenomena.",
			},
		],
	},
	{
		id: "fuel-of-rebirth",
		knows: ["craving-arising"],
		folk: "wanderer",
		sign: "A wanderer looks up from his fire, and asks you to stay a moment",
		source: from("sn44.9", "SN 44.9"),
		opens: {
			title: "A wanderer asks about a flame",
			text: "When the wind carries a flame far away, the wind is its fuel, he says. But what is the fuel when a being has laid down this body and is not yet reborn in another? What do you say?",
		},
		answers: [{ text: "The wind" }, { text: "Craving", right: true }, { text: "The old body" }],
		story: [
			{
				picture: "flame",
				title: "",
				text: "The wanderer Vacchagotta asked the Buddha the same, and was told that craving is the fuel then. The Buddha said:",
				quote: "Just as a fire burns dependent on fuel, not without fuel, even so, Vaccha, I declare rebirth for one with fuel, not for one without fuel.",
				after: "The second truth says it too: craving leads to rebirth.",
				pali: { words: [["taṇhā", "craving"], ["ponobbhavikā", "leading to rebirth"]] },
			},
		],
	},
	{
		id: "end-of-the-world",
		knows: ["cessation-truth", "eightfold-path"],
		folk: "traveller",
		sign: "A man with dusty feet catches up with you",
		source: from("an4.45", "AN 4.45"),
		opens: {
			title: "On the way to the end of the world",
			text: "He wants to walk to the end of the world, he says, where nobody is born, grows old or dies. Can one get there by walking? What do you tell him?",
		},
		answers: [{ text: "Yes, if one walks far enough" }, { text: "No, not by walking", right: true }, { text: "Yes, but only with great powers" }],
		story: [
			{
				picture: "journey",
				title: "",
				text: "A seer named Rohitassa had tried it, in an earlier life. His stride seemed to reach from one ocean to the other, and he travelled for a hundred years:",
				quote: "yet I died along the way without having reached the end of the world.",
			},
			{
				picture: "path",
				title: "Nearer than he thought",
				text: "He told this to the Buddha, who said where the end of the world is found:",
				quote: "It is, friend, in just this fathom-long body endowed with perception and mind that I declare the world, the arising of the world, the cessation of the world, and the way of practice leading to the cessation of the world.",
				after: "It has the same four steps as the four truths.",
				pali: { words: [["samudaya", "arising"], ["nirodha", "cessation"], ["paṭipadā", "the way of practice"]] },
			},
		],
	},
	{
		id: "nibbana-seen",
		knows: ["nibbana-you-can-see"],
		folk: "brahmin",
		sign: "A brahmin in white is waiting under a tree",
		source: from("an3.55", "AN 3.55"),
		opens: {
			title: "A brahmin asks what can be seen",
			text: "People speak of “directly visible Nibbāna”, he says. When can someone see it for themselves? What do you tell him?",
		},
		answers: [{ text: "Only after death" }, { text: "When a god reveals it" }, { text: "When passion, aversion and delusion are abandoned", right: true }],
		story: [
			{
				picture: "headman",
				title: "",
				text: "The brahmin Jāṇussoṇi asked the Buddha the same. Someone overcome by passion brings affliction on themselves and on others, the Buddha said.",
				quote: "When passion is abandoned, they do not intend for their own affliction, nor for the affliction of another, nor for the affliction of both; nor do they experience mental suffering and displeasure. In this way too, brahmin, Nibbāna is directly visible.",
				after: "He said the same of aversion and of delusion.",
				pali: { words: [["sandiṭṭhikaṁ", "directly visible"], ["nibbānaṁ", "Nibbāna"]] },
			},
		],
	},
	{
		id: "nothing-is-acceptable",
		knows: ["right-to-doubt"],
		folk: "wanderer",
		sign: "A wanderer shakes his head before you have said a word",
		source: from("mn74", "MN 74"),
		opens: {
			title: "“Nothing is acceptable to me”",
			text: "That is his view, the wanderer tells you. Whatever anyone teaches, nothing is acceptable to him. What do you ask him?",
		},
		answers: [{ text: "Is that view acceptable to you?", right: true }, { text: "Which teacher told you so?" }, { text: "Shall I show you a better view?" }],
		story: [
			{
				picture: "fan",
				title: "",
				text: "The wanderer Dīghanakha came to the Buddha with this view. The Buddha asked:",
				quote: "This view of yours, Aggivessana: ‘Nothing is acceptable to me’—is this view also not acceptable to you?",
				after: "They went on to talk about views, the body and feelings. Sāriputta stood behind the Buddha with a fan, and his mind was freed as he listened. Dīghanakha saw for himself:",
				pali: {
					line: "yaṁ kiñci samudayadhammaṁ sabbaṁ taṁ nirodhadhamman",
					seed: "what-kondanna-saw",
					words: [["samudaya", "arising"], ["nirodha", "cessation"]],
				},
			},
		],
	},
	{
		id: "one-side-of-the-elephant",
		knows: ["what-not-to-go-by"],
		folk: "wanderers",
		sign: "Three wanderers are quarrelling beside the road",
		source: from("ud6.4", "Ud 6.4"),
		opens: {
			title: "Each says that only he is right",
			text: "The world is eternal, says one. It is not, says the next. Each of them says that only his view is true and every other is wrong. They ask you whom you believe.",
		},
		answers: [{ text: "The one whose scriptures say so" }, { text: "The one with the best-known teacher" }, { text: "Each of you may have seen only one side", right: true }],
		story: [
			{
				picture: "elephant",
				title: "",
				text: "A king once had an elephant shown to people who were blind from birth, a different part to each group. Then he asked them what an elephant is like. Those who were shown the foot said:",
				quote: "An elephant, your majesty, is just like a pillar.",
				after: "Those who were shown the ear said that it is like a winnowing basket. In the end they fought with their fists.",
			},
			{
				picture: "wanderers",
				title: "So it is with views",
				text: "The Buddha told this story about ascetics and brahmins who are attached to their views:",
				quote: "they quarrel and dispute, like people seeing only one aspect.",
				after: "The Kālāmas were told not to go by scriptures, or by who the teacher is. Both can show one side only.",
			},
		],
	},
	{
		id: "is-it-all-from-the-past",
		knows: ["know-for-yourselves"],
		folk: "wanderer",
		sign: "A wanderer is resting in the shade, and waves you over",
		source: from("sn36.21", "SN 36.21"),
		opens: {
			title: "Is it all because of the past?",
			text: "Some teachers say that whatever anyone feels, pleasant or painful, is due to what they did in the past. Is that so, he asks. What do you say?",
		},
		answers: [{ text: "Yes, every feeling is" }, { text: "No, not every feeling", right: true }, { text: "No, feelings have no cause" }],
		story: [
			{
				picture: "change",
				title: "",
				text: "The wanderer Sīvaka asked the Buddha the same. Feelings have eight causes, he was told. Some come from the body, from a change of season or from improper care. The result of kamma is only one of the eight.",
				quote: "This can be known for oneself, Sīvaka",
				after: "The Buddha asked the Kālāmas to judge in the same way: by what they know for themselves.",
				pali: { words: [["attanāva", "for yourselves"], ["jāneyyātha", "when you know"]] },
			},
		],
	},
	{
		id: "ending-aversion",
		knows: ["heart-without-borders"],
		folk: "wanderers",
		sign: "Three wanderers of another sect stop you",
		source: from("an3.68", "AN 3.68"),
		opens: {
			title: "The wanderers ask about aversion",
			quote: "But what, friends, is the cause, what is the reason why unarisen aversion does not arise, and arisen aversion is abandoned?",
			after: "What do you tell them?",
		},
		answers: [{ text: "Winning every argument" }, { text: "Keeping away from people" }, { text: "A heart set free by loving-kindness", right: true }],
		story: [
			{
				picture: "wanderers",
				title: "",
				text: "The Buddha told the bhikkhus to answer: the liberation of mind through loving-kindness.",
				quote: "For one attending radically to the liberation of mind through loving-kindness, unarisen aversion does not arise, and arisen aversion is abandoned.",
				after: "The Kālāmas were taught to fill every direction with it.",
				pali: { words: [["mettā", "loving-kindness"], ["cetas", "mind, heart"]] },
			},
		],
	},
	{
		id: "praying-for-a-boulder",
		knows: ["first-assurance"],
		folk: "headman",
		sign: "The headman of a village walks beside you for a while",
		source: from("sn42.6", "SN 42.6"),
		opens: {
			title: "Can prayers lift someone up?",
			text: "Suppose a man has lived by killing and stealing, he says. When he dies, a great crowd prays that he may go to a heavenly world. Will he get there? What do you say?",
		},
		answers: [{ text: "Yes, if enough people pray" }, { text: "No, it depends on what he did", right: true }, { text: "Yes, if the right priest leads them" }],
		story: [
			{
				picture: "boulder",
				title: "",
				text: "The headman Asibandhakaputta talked about this with the Buddha. Suppose someone throws a boulder into deep water, the Buddha said, and a crowd stands around it and prays:",
				quote: "Rise up, good boulder! Float up, good boulder! Float to the shore, good boulder!",
				after: "It will not rise. And when a pot of oil breaks in the water, the oil comes up, even if a crowd prays for it to sink. It is the same with good and bad deeds.",
				pali: { words: [["kamma", "deeds"], ["phalaṁ", "fruit"]] },
			},
		],
	},
	{
		id: "are-they-arahants",
		knows: ["known-by-living-together"],
		folk: "traveller",
		sign: "A man is looking after some ascetics who have just gone by",
		source: from("sn3.11", "SN 3.11"),
		opens: {
			title: "Are they arahants?",
			text: "They looked so holy, he says, with their long hair and the few things they carry. Surely they are arahants? What do you tell him?",
		},
		answers: [{ text: "Yes, one can see it in their faces" }, { text: "No arahant has long hair" }, { text: "One would have to live with them for a long time to know", right: true }],
		story: [
			{
				picture: "ascetics",
				title: "",
				text: "King Pasenadi once bowed to such ascetics, and told the Buddha that there were arahants among them. The Buddha answered:",
				quote: "Through living together, great king, ethical conduct can be known. But that is only known over a long time, not a short time",
				after: "The king was impressed. Then he admitted that the men were his own spies, on their way home from the countryside.",
				pali: { words: [["saṁvāsena", "by living together"], ["sīlaṁ", "virtue"]] },
			},
		],
	},
	{
		id: "greed-you-can-see",
		knows: ["greed-seen-within"],
		folk: "wanderer",
		sign: "A wanderer walks beside you, deep in thought",
		source: from("an6.47", "AN 6.47"),
		opens: {
			title: "What can I see of it now?",
			text: "The Dhamma is said to be directly visible, he says. What of it could he see for himself, here on this road? What do you tell him?",
		},
		answers: [{ text: "The heavens above" }, { text: "Whether there is greed in him now", right: true }, { text: "His former lives" }],
		story: [
			{
				picture: "asks",
				title: "",
				text: "The wanderer Sīvaka asked the Buddha how the Dhamma is directly visible. The Buddha asked him a question back:",
				quote: "when greed is present within you, do you discern, ‘There is greed within me,’ and when greed is not present within you, do you discern, ‘There is no greed within me’?",
				after: "Yes, said Sīvaka. In that way the Dhamma can be seen, the Buddha told him, and the same goes for aversion and delusion.",
				pali: { words: [["lobho", "greed"], ["ajjhattaṁ", "within"]] },
			},
		],
	},
	{
		id: "bathing-in-winter",
		near: "gaya",
		knows: ["not-clean-by-water"],
		folk: "bathers",
		sign: "Two ascetics with matted hair stand there, wet and shivering",
		source: from("ud1.9", "Ud 1.9"),
		opens: {
			title: "What makes someone pure?",
			text: "All through the winter night they have bathed in the river at Gayā, they say, to become pure. They ask what you think makes someone pure.",
		},
		answers: [{ text: "Bathing in the river" }, { text: "Truth and Dhamma", right: true }, { text: "Making fire offerings" }],
		story: [
			{
				picture: "bathing",
				title: "",
				text: "The Buddha saw many ascetics do this on winter nights, when snow was falling. He said:",
				quote: "Not by water is one purified, many people bathe here; but in whom there is truth and Dhamma, he is pure, he is a sage.",
				pali: { line: "saccañca dhammo ca", seed: "not-clean-by-water", words: [["saccaṁ", "truth"], ["sucī", "pure"]] },
			},
		],
	},
	{
		id: "where-passion-starts",
		near: "gaya",
		knows: ["where-they-spring-from"],
		folk: "wanderer",
		sign: "A wanderer on his way to Gayā has a question for you",
		source: from("snp2.5", "Snp 2.5"),
		opens: {
			title: "A spirit’s question",
			text: "Near Gayā, he says, a spirit named Sūciloma once threatened the Buddha and wanted an answer to this:",
			quote: "What is the source of passion and hatred?",
			after: "What do you think the answer was?",
		},
		answers: [{ text: "They arise from oneself", right: true }, { text: "Other people cause them" }, { text: "Spirits send them" }],
		story: [
			{
				picture: "banyan",
				title: "",
				text: "The Buddha was not afraid, and answered him. Passion and hatred have their source right here. They are:",
				quote: "Born of fondness, arisen from oneself, like the trunk-born shoots of a banyan tree",
				after: "And whoever understands where they come from can dispel them.",
				pali: { words: [["rāgo", "passion"], ["doso", "hatred"]] },
			},
		],
	},
	{
		id: "where-the-fire-went",
		knows: ["turning-away"],
		folk: "wanderer",
		sign: "A wanderer sits beside a fire that has gone out",
		source: from("mn72", "MN 72"),
		opens: {
			title: "Where did the fire go?",
			quote: "That fire in front of you that has been extinguished, to which direction has it gone from here, to the east, the south, the west, or the north?",
			after: "What do you say?",
		},
		answers: [{ text: "To the west, with the sun" }, { text: "Up into the sky" }, { text: "In no direction, for its fuel is used up", right: true }],
		story: [
			{
				picture: "embers",
				title: "",
				text: "The Buddha asked the wanderer Vacchagotta this. Vacchagotta said that no direction applies:",
				quote: "With the exhaustion of that, and with no other fuel being provided, being without fuel, it is simply reckoned as extinguished.",
				after: "Vacchagotta had wanted to know where someone whose mind is liberated is reborn. The Buddha was showing him that this question does not apply either.",
				pali: { words: [["vimuccati", "is released"]] },
			},
		],
	},
	{
		id: "tapussa-bhallika",
		road: ["deer-park", "gaya"],
		knows: ["safe-refuge"],
		folk: "merchants",
		sign: "Two merchants are resting by the road",
		source: from("kd1.4", "Kd 1.4"),
		opens: {
			title: "Two merchants from Ukkala",
			text: "Tapussa and Bhallika have travelled this road before. On that journey they gave someone a meal, and it changed their lives.",
		},
		story: [
			{
				picture: "merchants",
				title: "News on the road",
				text: "A deity who had been their relative told them that someone who had just attained full awakening was sitting at the foot of a tree nearby. Serve him with barley meal and a honey ball, the deity said:",
				quote: "That will be for your welfare and happiness for a long time.",
			},
			{
				picture: "bowls",
				title: "A bowl for the meal",
				text: "The Buddha had no bowl, and Tathāgatas do not take food in their hands. The Four Great Kings knew his thought, and brought four stone bowls from the four directions. So he could accept the meal, and he ate.",
			},
			{
				picture: "refuge",
				title: "The first two",
				text: "When he had eaten, they bowed down and said:",
				quote: "We, venerable sir, go for refuge to the Blessed One and to the Dhamma.",
				after: "There was no Saṅgha yet to go to. They were the first lay disciples in the world.",
				pali: { words: [["saraṇaṁ", "refuge"], ["dhammañca", "and the Dhamma"]] },
			},
		],
	},
	{
		id: "upaka",
		road: ["deer-park", "gaya"],
		knows: ["the-deathless"],
		folk: "upaka",
		sign: "Someone comes the other way, shaking his head",
		source: from("kd1.6", "Kd 1.6"),
		opens: {
			title: "Upaka the Ājīvaka",
			text: "He met someone on the road near Gayā, he tells you, and still doesn’t know what to make of it.",
		},
		story: [
			{
				picture: "steps",
				title: "Someone with a clear face",
				text: "Upaka saw a stranger walking whose faculties were clear, and whose complexion was pure and bright. He asked:",
				quote: "Who is your teacher, friend? For whom have you gone forth? Whose Dhamma do you follow?",
			},
			{
				picture: "wheel",
				title: "No teacher",
				text: "It was the Buddha, newly awakened, on his way to the Deer Park to teach for the first time. He told Upaka:",
				quote: "I have no teacher, and one like me does not exist",
				after: "In a blind world, he said, he would beat the drum of the deathless. You know the word from what he told the five.",
				pali: { words: [["amata", "the deathless"]] },
			},
			{
				picture: "sideroad",
				title: "Perhaps so, friend",
				text: "Upaka said “Perhaps so, friend,” shook his head, and left by a side road. The Buddha walked on to the Deer Park. The five there doubted him too, but they stayed and listened.",
			},
		],
	},
	{
		id: "one-of-sixty",
		knows: ["maras-snare"],
		folk: "bhikkhu",
		sign: "A bhikkhu comes along the road, calm, with eyes cast down",
		source: from("kd1.8", "Kd 1.8"),
		opens: {
			title: "A bhikkhu, walking alone",
			text: "He is one of the first sixty whom the Buddha sent out to teach. He stops for a moment, and tells you how it began.",
		},
		story: [
			{
				picture: "freed",
				title: "Freed from the snares",
				text: "There were sixty of them, and all were free. The Buddha told them:",
				quote: "You too, bhikkhus, are freed from all snares, those that are divine and those that are human.",
				after: "You know these words from Māra’s snare.",
				pali: { words: [["mutta", "freed"], ["pāsa", "snare"]] },
			},
			{
				picture: "wander",
				title: "For the good of many",
				text: "Being free, they had something to give:",
				quote: "Wander, bhikkhus, for the welfare of the many, for the happiness of the many, out of compassion for the world",
			},
			{
				picture: "alone",
				title: "Why he walks alone",
				text: "“Do not go two together,” the Buddha said. By going alone, they would reach more people.",
				quote: "There are beings with little dust in their eyes who are suffering loss from not hearing the Dhamma.",
				after: "Then the bhikkhu lowers his eyes again, ready to go on.",
			},
		],
	},
	{
		id: "bound-for-the-west",
		knows: ["dukkha-in-brief", "craving-arising"],
		folk: "bhikkhus",
		sign: "Two bhikkhus with a long way to go",
		source: from("sn22.2", "SN 22.2"),
		opens: {
			title: "Bhikkhus bound for the west",
			text: "They are going to live in the western lands, where few have heard of the Buddha. They know what they will say when people ask.",
		},
		story: [
			{
				picture: "leave",
				title: "Before they left",
				text: "They told the Buddha of their plan. He asked if they had taken leave of Sāriputta, who is wise and helps his companions. They had not, so they went to find him in a clump of golden shower trees.",
			},
			{
				picture: "west",
				title: "What they will be asked",
				text: "Wise people in far countries will question you, Sāriputta said:",
				quote: "What does your Teacher teach? What does he proclaim?",
				after: "He told them what to answer: “Friends, our Teacher teaches the removal of desire and attachment.”",
			},
			{
				picture: "heap",
				title: "Attachment to what?",
				text: "People will ask that next, he said. It is attachment",
				quote: "toward form, toward feeling, toward perception, toward intentional constructs, and toward consciousness.",
				after: "These are the five aggregates of the first truth.",
				pali: { words: [["pañca", "five"], ["khandhā", "aggregates"]] },
			},
			{
				picture: "change",
				title: "And why?",
				text: "All five of them change. When they do, sorrow and despair arise in someone who still craves them, and don’t arise in someone who is free from craving.",
				pali: { words: [["taṇhā", "craving"]] },
			},
		],
	},
	{
		id: "bhadraka",
		knows: ["desire-the-root"],
		folk: "headman",
		sign: "A man is waiting, and looks down the road",
		source: from("sn42.11", "SN 42.11"),
		opens: {
			title: "A father waiting for news",
			text: "Bhadraka is the headman of a village. Every morning he sends someone to ask how his son Ciravāsī is. Until that man returns, he stays anxious:",
			quote: "I hope nothing afflicts the boy Ciravāsī!",
		},
		story: [
			{
				picture: "headman",
				title: "What he asked the Buddha",
				text: "He wanted to know how suffering arises and passes away. The Buddha did not speak of the past or the future, because that could leave him in doubt. He asked about the people of Bhadraka’s own town.",
			},
			{
				picture: "town",
				title: "Some people, and not others",
				text: "If some of them were executed, imprisoned, fined or blamed, it would bring him sorrow. With others it would not. What makes the difference? Bhadraka saw it himself:",
				quote: "it is because I have desire and attachment toward those people of Uruvelakappa",
			},
			{
				picture: "root",
				title: "The same for all suffering",
				text: "What you see here, the Buddha said, holds for the past and the future too:",
				quote: "Whatever suffering arises, all of it arises rooted in desire, based on desire. For desire is the root of suffering.",
			},
			{
				picture: "son",
				title: "Then he thought of his son",
				text: "If harm came to Ciravāsī, he said:",
				quote: "my very life might be altered",
				after: "It was the same with the boy’s mother. Before he had seen her or heard of her, he had no desire or affection for her. It arose after that, and with it the sorrow he would feel if she came to harm.",
			},
		],
		gap: {
			title: "The line you both know",
			text: "Bhadraka says it to himself while he waits. Which word is missing?",
			before: "Chando hi",
			after: "dukkhassa",
			answers: [{ text: "maggo" }, { text: "mūlaṁ", right: true }, { text: "nirodho" }],
			meaning: "for desire is the root of suffering",
			seed: "desire-the-root",
		},
	},
];

/** For a walk on which nobody comes. */
export const QUIET_LINES: readonly { quote: string; source: RoadSource }[] = [
	{ quote: "let one walk alone, not partaking in wrongdoing, calm and unconcerned, like a tusker in the woods", source: from("dhp320-333", "Dhp 330") },
	{ quote: "Just as a deer unbound in the forest goes wherever it pleases to graze", source: from("snp1.3", "Snp 1.3") },
];
