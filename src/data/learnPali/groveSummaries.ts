/** One page at the end of a grove that sets its grammar side by side. */
export type GroveSummary = {
	place: string;
	title: string;
	intro: string;
	tables: Array<{
		title: string;
		/** The form, what it says, and an example the learner has by heart, with its meaning. */
		rows: Array<[form: string, says: string, pali: string, english: string]>;
	}>;
};

export const GROVE_SUMMARIES: GroveSummary[] = [
	{
		place: "deer-park",
		title: "What the endings say",
		intro:
			"You have met these one at a time. Side by side, they are four small questions: who, what is reached, by what, and of what?",
		tables: [
			{
				title: "One thing",
				rows: [
					["-o, -aṁ, -ā", "what it is about", "maggo, rūpaṁ, taṇhā", "path, form, craving"],
					["-aṁ", "what the action reaches", "dhammaṁ desemi", "I teach the Dhamma"],
					["-ena, -āya", "by, with", "mārapāsena", "by Māra’s snare"],
					["-āya", "from, for a feminine word", "taṇhāya jāyatī soko", "from craving comes sorrow"],
				],
			},
			{
				title: "More than one",
				rows: [
					["-ā", "what it is about", "saṅkhārā", "intentional constructs"],
					["-ānaṁ", "of", "saccānaṁ", "of the truths"],
					["-esu", "in", "upādāniyesu dhammesu", "in things that can be clung to"],
				],
			},
			{
				title: "Verbs",
				rows: [
					["-ti", "he, she, it does", "hoti", "is"],
					["-mi", "I do", "desemi", "I teach"],
					["-tha", "do! (several people)", "odahatha", "lend an ear"],
					["no verb", "is, are", "vedanā anattā", "feeling is not-self"],
				],
			},
		],
	},
	{
		place: "kesamutta",
		title: "Asking, supposing, deciding",
		intro:
			"The talk to the Kālāmas is a conversation. These are the pieces that keep it going: words that point, words that ask, and verbs that say what would be.",
		tables: [
			{
				title: "Pointing",
				rows: [
					["ayaṁ", "this one", "ayaṁ paṭhamo assāso", "this is the first solace"],
					["ime", "these", "ime dhammā", "these things"],
					["paro", "other", "paro loko", "another world"],
				],
			},
			{
				title: "Asking",
				rows: [
					["kiṁ", "what?", "taṁ kiṁ maññatha", "what do you think?"],
					["vā … vā", "either … or", "hitāya vā ahitāya vā", "for good or for harm"],
					["ko, kena, katama", "who, by what, which", "kena ādittaṁ", "with what is it blazing?"],
				],
			},
			{
				title: "Supposing",
				rows: [
					["sace", "if", "sace atthi", "if there is"],
					["atthi, natthi", "there is, there is not", "natthi paro loko", "there is no other world"],
					["-eyyātha", "you would, you should", "vihareyyātha", "you should abide"],
					["-issāmi", "I will", "upapajjissāmi", "I will arise"],
				],
			},
			{
				title: "Doing",
				rows: [
					["-tuṁ", "to do", "kaṅkhituṁ", "to be perplexed"],
					["-tvā", "having done", "pharitvā", "having pervaded"],
					["mā", "do not", "mā anussavena", "not by oral tradition"],
					["-āya", "for", "hitāya sukhāya", "for benefit and happiness"],
				],
			},
		],
	},
	{
		place: "gaya",
		title: "The same job, in different words",
		intro:
			"Dhamma, bhikkhu and aggi end differently, and still do the same jobs. Read across, and the endings fall into line.",
		tables: [
			{
				title: "With",
				rows: [
					["-ena", "words in -a", "udakena", "by water"],
					["-inā, -unā", "words in -i and -u", "rāgagginā", "with the fire of passion"],
					["kena", "asking", "kena ādittaṁ", "with what is it blazing?"],
				],
			},
			{
				title: "In, and when",
				rows: [
					["-e", "in", "diṭṭhe", "in what is seen"],
					["-smiṁ", "in, when", "vimuttasmiṁ", "when it is released"],
					["-mhi", "in", "yamhi", "in whom"],
				],
			},
			{
				title: "Of, and from",
				rows: [
					["-assa", "of, for words in -a", "brāhmaṇassa", "to the sage"],
					["-no", "of, for words in -i and -u", "ātāpino", "to the ardent one"],
					["-to", "from", "ito", "from here"],
					["-ā", "from, through", "virāgā", "through the fading"],
				],
			},
			{
				title: "Done",
				rows: [
					["-ta", "has been done", "āditta", "set on fire"],
					["mayā", "by me", "mayā abhisambuddho", "awakened to by me"],
					["vuccati", "is said", "suñño loko’ti vuccati", "it is said that the world is empty"],
				],
			},
		],
	},
];
