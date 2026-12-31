import { GAYA_FULLER_SEEDS } from "./gayaFuller";
import { GAYA_SEEDS } from "./gayaSeeds";
import { KESAMUTTA_ELSEWHERE_SEEDS } from "./kesamuttaElsewhere";
import { KESAMUTTA_FULLER_SEEDS } from "./kesamuttaFuller";
import { KESAMUTTA_SEEDS } from "./kesamuttaSeeds";
import { CRAVING_OWN_WORDS, CRAVING_PARTS } from "./cravingParts";
import { DEER_PARK_SEEDS } from "./deerParkSeeds";
import { FULL_TRUTH_SEEDS } from "./fullTruths";
import type { LearnPaliSeed } from "./types";

/**
 * Bīja pilot content.
 *
 * Pali lines are verbatim from src/content/pli; English is the site's existing
 * translation with gloss markup removed. learnPaliContent.test.ts verifies
 * every Pali line against the content files.
 */
export const SEEDS: LearnPaliSeed[] = [
	{
		id: "dukkha-in-brief",
		title: "The first truth in brief",
		suttaId: "sn56.11",
		suttaTitle: "Dhammacakkappavattana sutta",
		passageLabel: "SN 56.11",
		pali: "saṅkhittena pañcupādānakkhandhā dukkhā.",
		english:
			"In summary, the five aggregates subject to clinging are suffering.",
		contextNote:
			"The Buddha closes his description of the first noble truth with this short summary. The whole truth is gathered into one line.",
		paliKey: {
			plain: "saṅkhittena means “in brief”. The long compound pañcupādānakkhandhā is pañca (five) + upādāna (clinging) + khandha (aggregate). The plural khandhā and dukkhā agree together: “the aggregates … are suffering.”",
			examples: ["saṅkhittena", "pañcupādānakkhandhā", "dukkhā"],
		},
		grammarRuleIds: ["case-instrumental","compound-multiword","plural-a-subject-agreement"],
		themeIds: ["four-noble-truths", "five-aggregates"],
		items: [
			{
				id: "s1-meaning-sankhittena",
				kind: "single",
				skill: "meaning",
				prompt: "In this line, what does saṅkhittena signal?",
				options: [
					{ id: "a", text: "In brief" },
					{ id: "b", text: "In the past" },
					{ id: "c", text: "By letting go" },
					{ id: "d", text: "With wisdom" },
				],
				correct: "a",
				hints: [
					"It introduces a summary of the long list that comes just before it.",
					"The line starts with this word and then gives the shortest possible statement of the truth.",
				],
				explanation:
					"Saṅkhittena means “in brief” or “summarised”. The Buddha has listed many kinds of suffering and now gives the whole truth in one line.",
				grammarRuleIds: ["case-instrumental"],
			},
			{
				id: "s1-form-plurals",
				kind: "multi",
				skill: "form",
				prompt: "Which words from the passage are plural?",
				options: [
					{ id: "a", text: "saṅkhittena" },
					{ id: "b", text: "pañcupādānakkhandhā" },
					{ id: "c", text: "dukkhā" },
					{ id: "d", text: "dukkhaṁ" },
				],
				correct: ["b", "c"],
				hints: [
					"Two of the three words in the passage are plural.",
					"The plural ending -ā appears on both the subject and the word agreeing with it.",
				],
				explanation:
					"Pañcupādānakkhandhā and dukkhā are both plural. The subject is the five aggregates, so “are suffering” is plural too. Dukkhaṁ is the singular form.",
				grammarRuleIds: ["plural-a-subject-agreement"],
			},
			{
				id: "s1-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the line with the missing Pali word.",
				before: "saṅkhittena pañcupādānakkhandhā ",
				after: ".",
				answers: ["dukkhā"],
				display: "dukkhā",
				wordBank: ["dukkhā", "dukkhaṁ", "dukkho", "dukkhāya"],
				hints: [
					"The missing word agrees with plural pañcupādānakkhandhā.",
					"It is the plural form of dukkha, “suffering”.",
				],
				explanation:
					"Dukkhā agrees with the plural subject: “the five aggregates of clinging are suffering.”",
				grammarRuleIds: ["plural-a-subject-agreement"],
			},
			{
				id: "s1-compound",
				kind: "single",
				skill: "form",
				prompt:
					"The long word pañcupādānakkhandhā is built from which three words?",
				options: [
					{ id: "a", text: "pañca + upādāna + khandha" },
					{ id: "b", text: "pañca + pada + khandha" },
					{ id: "c", text: "pañha + upasama + khandha" },
					{ id: "d", text: "pañca + ādāna + khanda" },
				],
				correct: "a",
				hints: [
					"The first part means “five”.",
					"The middle part is upādāna, “clinging”; the last part is khandha, “aggregate”.",
				],
				explanation:
					"Pañca (five) + upādāna (clinging) + khandha (aggregate): the five aggregates of clinging.",
				grammarRuleIds: ["compound-multiword"],
			},
		],
	},
	{
		id: "craving-arising",
		title: "Craving and the arising of suffering",
		suttaId: "sn56.11",
		suttaTitle: "Dhammacakkappavattana sutta",
		passageLabel: "SN 56.11",
		pali: "Idaṁ kho pana, bhikkhave, dukkhasamudayaṁ ariyasaccaṁ— yāyaṁ taṇhā ponobbhavikā nandirāgasahagatā tatratatrābhinandinī, seyyathidaṁ— kāmataṇhā, bhavataṇhā, vibhavataṇhā.",
		english:
			"This, bhikkhus, is the noble truth of the arising of suffering: it is this craving which leads to rebirth, accompanied by delight and passion, seeking delight here and there; namely, craving for sensual pleasures, craving for existence, craving for non-existence.",
		contextNote:
			"This is the second noble truth. The Buddha does not stop at the word “craving”: he describes its taste and then names three kinds.",
		paliKey: {
			plain: "taṇhā is “craving” or “thirst”. In this list it is the second member of a compound: kāma + taṇhā, bhava + taṇhā, vibhava + taṇhā. seyyathidaṁ means “namely”.",
			examples: ["taṇhā", "kāmataṇhā", "bhavataṇhā", "vibhavataṇhā"],
		},
		grammarRuleIds: ["compound-dependent","gender-a-feminine","indeclinable-seyyathidam"],
		themeIds: ["four-noble-truths"],
		parts: CRAVING_PARTS,
		ownWords: CRAVING_OWN_WORDS,
		items: [
			{
				id: "s2-meaning-truth",
				kind: "single",
				skill: "context",
				prompt: "What does dukkhasamudayaṁ ariyasaccaṁ name?",
				options: [
					{ id: "a", text: "The noble truth of the arising of suffering" },
					{ id: "b", text: "The noble truth of the cessation of suffering" },
					{ id: "c", text: "The noble truth of the path" },
					{ id: "d", text: "The noble truth of suffering" },
				],
				correct: "a",
				hints: [
					"Look at samudaya inside the compound.",
					"The sentence goes on to name craving (taṇhā).",
				],
				explanation:
					"Dukkha + samudaya (arising) + ariyasacca (noble truth): the truth of how suffering arises.",
				grammarRuleIds: ["compound-dependent"],
			},
			{
				id: "s2-three-cravings",
				kind: "multi",
				skill: "meaning",
				prompt: "Which three cravings are named at the end of the passage?",
				options: [
					{ id: "a", text: "kāmataṇhā" },
					{ id: "b", text: "bhavataṇhā" },
					{ id: "c", text: "vibhavataṇhā" },
					{ id: "d", text: "dukkhataṇhā" },
					{ id: "e", text: "sīlataṇhā" },
				],
				correct: ["a", "b", "c"],
				hints: [
					"They all end in -taṇhā.",
					"The three begin with kāma-, bhava-, and vibhava-.",
				],
				explanation:
					"Kāmataṇhā is craving for sensual pleasures; bhavataṇhā, craving for existence; vibhavataṇhā, craving for non-existence.",
				grammarRuleIds: ["compound-dependent","gender-a-feminine"],
			},
			{
				id: "s2-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the passage with the missing Pali word.",
				before: "Idaṁ kho pana, bhikkhave, dukkhasamudayaṁ ariyasaccaṁ— yāyaṁ ",
				after: " ponobbhavikā nandirāgasahagatā tatratatrābhinandinī, seyyathidaṁ— kāmataṇhā, bhavataṇhā, vibhavataṇhā.",
				answers: ["taṇhā"],
				display: "taṇhā",
				wordBank: ["taṇhā", "upādāna", "avijjā", "vedanā"],
				hints: [
					"It is the word for “craving”, repeated three times at the end.",
					"It begins with t and ends with ā.",
				],
				explanation:
					"Taṇhā is the subject: “it is this craving which leads to rebirth…”",
				grammarRuleIds: ["gender-a-feminine"],
			},
			{
				id: "s2-form-compound",
				kind: "single",
				skill: "form",
				prompt: "What does the compound kāmataṇhā mean?",
				options: [
					{ id: "a", text: "Craving for sensual pleasures" },
					{ id: "b", text: "Craving for existence" },
					{ id: "c", text: "Craving for non-existence" },
					{ id: "d", text: "Freedom from craving" },
				],
				correct: "a",
				hints: [
					"The first member is kāma, “sensual pleasure”.",
					"The second member is taṇhā, “craving”.",
				],
				explanation:
					"Kāma + taṇhā = craving for sensual pleasures, the first of the three cravings named here.",
				grammarRuleIds: ["compound-dependent"],
			},
		],
	},
	{
		id: "cessation-truth",
		title: "The ending of craving",
		suttaId: "sn56.11",
		suttaTitle: "Dhammacakkappavattana sutta",
		passageLabel: "SN 56.11",
		pali: "Idaṁ kho pana, bhikkhave, dukkhanirodhaṁ ariyasaccaṁ— yo tassāyeva taṇhāya asesavirāganirodho cāgo paṭinissaggo mutti anālayo.",
		english:
			"This, bhikkhus, is the noble truth of the cessation of suffering: it is the remainderless fading and cessation of that same craving, the forsaking and relinquishing of it, freedom from it, absence of reliance on it.",
		contextNote:
			"The third noble truth points back to the very craving named in the second: “that same craving” is what ceases.",
		paliKey: {
			plain: "nirodha is “cessation”. The long compound asesavirāganirodho breaks into asesa (without remainder) + virāga (fading away) + nirodha. The words that follow—cāgo, paṭinissaggo, mutti, anālayo—each describe letting go.",
			examples: [
				"asesavirāganirodho",
				"cāgo",
				"paṭinissaggo",
				"mutti",
				"anālayo",
			],
		},
		grammarRuleIds: ["compound-multiword","gender-o-masculine"],
		themeIds: ["four-noble-truths"],
		items: [
			{
				id: "s3-meaning-truth",
				kind: "single",
				skill: "context",
				prompt: "What does dukkhanirodhaṁ ariyasaccaṁ name?",
				options: [
					{ id: "a", text: "The noble truth of the cessation of suffering" },
					{ id: "b", text: "The noble truth of the arising of suffering" },
					{ id: "c", text: "The noble truth of the path" },
					{ id: "d", text: "The noble truth of the five aggregates" },
				],
				correct: "a",
				hints: [
					"Look at nirodha, “cessation”.",
					"It is the truth that follows the arising of suffering.",
				],
				explanation:
					"Dukkha + nirodha (cessation) + ariyasacca (noble truth): the noble truth of the cessation of suffering.",
				grammarRuleIds: ["compound-multiword"],
			},
			{
				id: "s3-four-terms",
				kind: "multi",
				skill: "meaning",
				prompt: "Which words in the passage describe the ending of craving?",
				options: [
					{ id: "a", text: "cāgo" },
					{ id: "b", text: "paṭinissaggo" },
					{ id: "c", text: "mutti" },
					{ id: "d", text: "anālayo" },
					{ id: "e", text: "taṇhā" },
					{ id: "f", text: "ponobbhavikā" },
				],
				correct: ["a", "b", "c", "d"],
				hints: [
					"There are four descriptive terms after asesavirāganirodho.",
					"They mean forsaking, relinquishing, freedom, and absence of reliance.",
				],
				explanation:
					"Cāgo (forsaking), paṭinissaggo (relinquishing), mutti (freedom), and anālayo (absence of reliance) all describe the letting go of that same craving.",
				grammarRuleIds: ["gender-o-masculine"],
			},
			{
				id: "s3-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the passage with the missing Pali compound.",
				before: "yo tassāyeva taṇhāya ",
				after: " cāgo paṭinissaggo mutti anālayo.",
				answers: ["asesavirāganirodho"],
				display: "asesavirāganirodho",
				wordBank: [
					"asesavirāganirodho",
					"dukkhasamudayaṁ",
					"ponobbhavikā",
					"ariyasaccaṁ",
				],
				hints: [
					"It is a long compound beginning with asesa, “without remainder”.",
					"It ends in -nirodha, “cessation”.",
				],
				explanation:
					"Asesa (without remainder) + virāga (fading away) + nirodha (cessation): the remainderless fading and cessation of that same craving.",
				grammarRuleIds: ["compound-multiword"],
			},
			{
				id: "s3-form",
				kind: "single",
				skill: "form",
				prompt: "Which breakdown matches asesavirāganirodho?",
				options: [
					{ id: "a", text: "asesa + virāga + nirodha" },
					{ id: "b", text: "asesa + rāga + nirodha" },
					{ id: "c", text: "asesa + vīriya + nirodha" },
					{ id: "d", text: "ā + sesa + viraja + nirodha" },
				],
				correct: "a",
				hints: [
					"Asesa means “without remainder”.",
					"Virāga is “fading away” or “dispassion”; nirodha is “cessation”.",
				],
				explanation:
					"Asesa + virāga + nirodha: without remainder + fading away + cessation.",
				grammarRuleIds: ["compound-multiword"],
			},
		],
	},
	{
		id: "eightfold-path",
		title: "The noble eightfold path",
		suttaId: "sn56.11",
		suttaTitle: "Dhammacakkappavattana sutta",
		passageLabel: "SN 56.11",
		pali: "Ayameva ariyo aṭṭhaṅgiko maggo, seyyathidaṁ— sammādiṭṭhi sammāsaṅkappo sammāvācā sammākammanto sammāājīvo sammāvāyāmo sammāsati sammāsamādhi.",
		english:
			"It is this Noble Eightfold Path, namely: right view, right intention, right speech, right action, right livelihood, right effort, right mindfulness, and right collectedness.",
		contextNote:
			"The Buddha identifies the middle way—and the fourth noble truth—as this eight-factor path. Each factor begins with sammā-.",
		paliKey: {
			plain: "ariya is “noble”, aṭṭha is “eight”, aṅga is “factor” or “limb”, and magga is “path”. sammā- means “right” or “complete”. The whole list is a chain of eight sammā- compounds.",
			examples: ["ariyo aṭṭhaṅgiko maggo", "sammādiṭṭhi", "sammāsamādhi"],
		},
		grammarRuleIds: ["agreement-o-singular","compound-samma-prefix","indeclinable-seyyathidam"],
		themeIds: ["four-noble-truths", "noble-eightfold-path"],
		items: [
			{
				id: "s4-meaning",
				kind: "single",
				skill: "meaning",
				prompt: "What does ariyo aṭṭhaṅgiko maggo mean?",
				options: [
					{ id: "a", text: "The noble eightfold path" },
					{ id: "b", text: "The middle way of the ascetics" },
					{ id: "c", text: "The four noble truths" },
					{ id: "d", text: "The path of sensual pleasure" },
				],
				correct: "a",
				hints: [
					"ariya = noble; aṭṭha = eight; aṅga = factor; magga = path.",
					"The sentence calls it the middle way realised by the Tathāgata.",
				],
				explanation:
					"Ariya (noble) + aṭṭhaṅgika (having eight factors) + magga (path): the noble eightfold path.",
				grammarRuleIds: ["agreement-o-singular"],
			},
			{
				id: "s4-factors",
				kind: "multi",
				skill: "meaning",
				prompt: "Which of these are named among the eight factors in the passage?",
				options: [
					{ id: "a", text: "sammādiṭṭhi" },
					{ id: "b", text: "sammāsaṅkappo" },
					{ id: "c", text: "sammāvācā" },
					{ id: "d", text: "sammākammanto" },
					{ id: "e", text: "sammākasiṇa" },
					{ id: "f", text: "sammāyoga" },
				],
				correct: ["a", "b", "c", "d"],
				hints: [
					"All the factors begin with sammā-.",
					"The first four are view, intention, speech, and action; the other two options are not in the passage.",
				],
				explanation:
					"Sammādiṭṭhi (right view), sammāsaṅkappo (right intention), sammāvācā (right speech), and sammākammanto (right action) are the first four factors listed.",
				grammarRuleIds: ["compound-samma-prefix"],
			},
			{
				id: "s4-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the opening of the path formula.",
				before: "Ayameva ariyo aṭṭhaṅgiko ",
				after: ", seyyathidaṁ— sammādiṭṭhi sammāsaṅkappo sammāvācā sammākammanto sammāājīvo sammāvāyāmo sammāsati sammāsamādhi.",
				answers: ["maggo"],
				display: "maggo",
				wordBank: ["maggo", "maggaṁ", "maggā", "maggena"],
				hints: [
					"It is the word for “path”, what the line is about, with the same ending as ariyo.",
					"It ends in -o.",
				],
				explanation:
					"Maggo is what the line is about: “this very noble eightfold path”. Maggaṁ would be the path as what an action reaches.",
				grammarRuleIds: ["agreement-o-singular"],
			},
			{
				id: "s4-form",
				kind: "single",
				skill: "form",
				prompt: "What does aṭṭhaṅgiko tell us about the magga?",
				options: [
					{ id: "a", text: "It consists of eight factors" },
					{ id: "b", text: "It is followed by eight people" },
					{ id: "c", text: "It lasts for eight days" },
					{ id: "d", text: "It is the eighth path" },
				],
				correct: "a",
				hints: [
					"aṭṭha = eight; aṅga = factor or limb.",
					"The word is an adjective describing the path.",
				],
				explanation:
					"Aṭṭhaṅgika means “having eight factors” or “eight-factored”. The eight factors are then listed straight after it.",
				grammarRuleIds: ["agreement-o-singular"],
			},
		],
	},
	{
		id: "aggregates-not-self",
		title: "The five aggregates are not-self",
		suttaId: "sn22.59",
		suttaTitle: "Anattalakkhaṇa sutta",
		passageLabel: "SN 22.59",
		pali: "Rūpaṁ, bhikkhave, anattā.\nVedanā anattā.\nSaññā anattā.\nSaṅkhārā anattā.\nViññāṇaṁ anattā.",
		english:
			"Form, bhikkhus, is not-self. Feeling is not-self. Perception is not-self. Intentional constructs are not-self. Consciousness is not-self.",
		contextNote:
			"These five clauses begin the Buddha’s analysis of each aggregate in the Anattalakkhaṇa sutta. Each clause is followed in the discourse by the full argument.",
		paliKey: {
			plain: "anattā means “not-self”. It is a noun, so it stays the same in each sentence. The five subjects are rūpa (form), vedanā (feeling), saññā (perception), saṅkhārā (intentional constructs), and viññāṇa (consciousness).",
			examples: ["rūpaṁ", "vedanā", "saññā", "saṅkhārā", "viññāṇaṁ", "anattā"],
		},
		grammarRuleIds: ["gender-am-neuter","negation-an","verbless-equation"],
		themeIds: ["five-aggregates", "not-self"],
		items: [
			{
				id: "s5-meaning-anatta",
				kind: "single",
				skill: "meaning",
				prompt: "What does anattā mean in these sentences?",
				options: [
					{ id: "a", text: "Not-self" },
					{ id: "b", text: "Impermanent" },
					{ id: "c", text: "Suffering" },
					{ id: "d", text: "Mindfulness" },
				],
				correct: "a",
				hints: [
					"It is the opposite of attā, “self”.",
					"The prefix an- negates the word.",
				],
				explanation:
					"Anattā means not-self: each aggregate is not suitable to be taken as “I” or “mine”.",
				grammarRuleIds: ["negation-an"],
			},
			{
				id: "s5-five",
				kind: "multi",
				skill: "meaning",
				prompt: "Which five are declared anattā in the passage?",
				options: [
					{ id: "a", text: "rūpa — form" },
					{ id: "b", text: "vedanā — feeling" },
					{ id: "c", text: "saññā — perception" },
					{ id: "d", text: "saṅkhārā — intentional constructs" },
					{ id: "e", text: "viññāṇa — consciousness" },
					{ id: "f", text: "sati — mindfulness" },
					{ id: "g", text: "mettā — loving-kindness" },
				],
				correct: ["a", "b", "c", "d", "e"],
				hints: [
					"The passage has five short sentences, each naming one aggregate.",
					"Two of the options are qualities cultivated on the path, not aggregates.",
				],
				explanation:
					"The five aggregates are rūpa, vedanā, saññā, saṅkhārā, and viññāṇa. Sati and mettā are cultivated qualities, not aggregates.",
				grammarRuleIds: ["gender-am-neuter","verbless-equation"],
			},
			{
				id: "s5-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the sentence about intentional constructs.",
				before: "Saṅkhārā ",
				after: ".",
				answers: ["anattā"],
				display: "anattā",
				wordBank: ["anattā", "attā", "aniccā", "dukkhā"],
				hints: [
					"It is the same word that ends each of the other four sentences.",
					"It means “not-self”.",
				],
				explanation:
					"Saṅkhārā anattā: “intentional constructs are not-self.” Anattā does not change form here.",
				grammarRuleIds: ["negation-an","verbless-equation"],
			},
			{
				id: "s5-function",
				kind: "single",
				skill: "function",
				prompt:
					"In “Rūpaṁ, bhikkhave, anattā”, what kind of word is anattā?",
				options: [
					{ id: "a", text: "A noun, “not-self”, that says what form is" },
					{ id: "b", text: "An adjective, with an ending that matches rūpaṁ" },
					{ id: "c", text: "A verb, “does not exist”" },
					{ id: "d", text: "A name for the bhikkhus being spoken to" },
				],
				correct: "a",
				hints: [
					"There is no word for “is” here. Rūpaṁ and anattā simply stand side by side.",
					"Compare the endings of rūpaṁ and anattā. An adjective would match.",
				],
				explanation:
					"Anattā is a noun, so it keeps its own ending beside rūpaṁ: “form is not-self.” An adjective would change to match, as aniccaṁ does later in this discourse when the Buddha asks if form is impermanent.",
				grammarRuleIds: ["verbless-equation"],
			},
		],
	},
	{
		id: "three-characteristics",
		title: "Impermanence, suffering, not-self",
		suttaId: "dhp273-289",
		suttaTitle: "Magga vagga, Dhammapada 277–279",
		passageLabel: "Dhp 277–279",
		pali: "“Sabbe saṅkhārā aniccā”ti,\nyadā paññāya passati;\nAtha nibbindati dukkhe,\nesa maggo visuddhiyā.\n\n“Sabbe saṅkhārā dukkhā”ti,\nyadā paññāya passati;\nAtha nibbindati dukkhe,\nesa maggo visuddhiyā.\n\n“Sabbe dhammā anattā”ti,\nyadā paññāya passati;\nAtha nibbindati dukkhe,\nesa maggo visuddhiyā.",
		english:
			"“All conditioned things are impermanent,” when one sees this with wisdom; then one becomes disenchanted with suffering, this is the path to purification.\n\n“All conditioned things are unsatisfactory,” when one sees this with wisdom; then one becomes disenchanted with suffering, this is the path to purification.\n\n“All things are not-self,” when one sees this with wisdom; then one becomes disenchanted with suffering, this is the path to purification.",
		contextNote:
			"Three consecutive Dhammapada verses share one frame. Only the opening declaration changes: impermanent, unsatisfactory, not-self.",
		paliKey: {
			plain: "sabbe means “all” and takes a plural noun. paññāya is “with wisdom”. The second half repeats in every verse: yadā … passati (“when one sees”), atha nibbindati dukkhe (“then one becomes disenchanted with suffering”), esa maggo visuddhiyā (“this is the path to purification”).",
			examples: [
				"sabbe saṅkhārā",
				"sabbe dhammā",
				"yadā paññāya passati",
				"esa maggo visuddhiyā",
			],
		},
		grammarRuleIds: ["case-dative","correlative-yada-atha","plural-e-qualifier"],
		themeIds: ["three-characteristics", "not-self"],
		items: [
			{
				id: "s6-three",
				kind: "multi",
				skill: "meaning",
				prompt: "Which three declarations open the verses?",
				options: [
					{ id: "a", text: "Sabbe saṅkhārā aniccā" },
					{ id: "b", text: "Sabbe saṅkhārā dukkhā" },
					{ id: "c", text: "Sabbe dhammā anattā" },
					{ id: "d", text: "Sabbe dhammā niccā" },
					{ id: "e", text: "Sabbe saṅkhārā attā" },
				],
				correct: ["a", "b", "c"],
				hints: [
					"One verse begins with each declaration.",
					"The first two begin with sabbe saṅkhārā; the third begins with sabbe dhammā.",
				],
				explanation:
					"All conditioned things are impermanent; all conditioned things are unsatisfactory; all things are not-self.",
				grammarRuleIds: ["plural-e-qualifier"],
			},
			{
				id: "s6-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the repeated final line.",
				before: "Atha nibbindati dukkhe, esa maggo ",
				after: ".",
				answers: ["visuddhiyā"],
				display: "visuddhiyā",
				wordBank: ["visuddhiyā", "vimuttiyā", "passati", "nibbindati"],
				hints: [
					"It is the last word of each verse and means “purification”.",
					"Its ending says “to”: “the path to purification”.",
				],
				explanation:
					"Esa maggo visuddhiyā: “this is the path to purification.” The same line closes all three verses.",
				grammarRuleIds: ["case-dative"],
			},
			{
				id: "s6-meaning",
				kind: "single",
				skill: "meaning",
				prompt: "What does “Atha nibbindati dukkhe” mean?",
				options: [
					{ id: "a", text: "Then one becomes disenchanted with suffering" },
					{ id: "b", text: "Then one clings to suffering" },
					{ id: "c", text: "Then suffering arises again" },
					{ id: "d", text: "Then one sees permanent happiness" },
				],
				correct: "a",
				hints: [
					"nibbindati comes from the same idea as nibbidā, disenchantment.",
					"dukkhe is “in suffering” or “with suffering”.",
				],
				explanation:
					"Atha nibbindati dukkhe: “then one becomes disenchanted with suffering.” Seeing with wisdom leads to disenchantment and the path to purification.",
				grammarRuleIds: ["correlative-yada-atha"],
			},
			{
				id: "s6-form",
				kind: "single",
				skill: "form",
				prompt:
					"Why does the third verse say “sabbe dhammā” instead of “sabbe saṅkhārā”?",
				options: [
					{
						id: "a",
						text: "It widens the statement to all things or phenomena, not only conditioned things",
					},
					{ id: "b", text: "It makes the statement apply only to monks" },
					{ id: "c", text: "It changes the verb to the past tense" },
					{ id: "d", text: "It turns the sentence into a question" },
				],
				correct: "a",
				hints: [
					"Saṅkhārā here means conditioned things; dhammā is broader.",
					"The English translation reads “All things are not-self.”",
				],
				explanation:
					"The first two verses speak of saṅkhārā, conditioned things; the third says sabbe dhammā, all things or phenomena. That is why the three verses are read together as the three characteristics.",
				grammarRuleIds: ["plural-e-qualifier"],
			},
		],
	},
	{
		id: "anapanassati",
		title: "Mindfulness of breathing",
		suttaId: "an1.296-305",
		suttaTitle: "Paṭhama vagga, Aṅguttara Nikāya 1.296–305",
		passageLabel: "AN 1.302",
		pali: "Katamo ekadhammo? Ānāpānassati.",
		english:
			"What is that one quality? It is mindfulness while breathing in and out.",
		contextNote:
			"This is the Buddha’s answer in AN 1.302. The discourse says this one quality, when cultivated and frequently practiced, leads to disenchantment, fading of desire, cessation, tranquility, direct knowledge, full awakening, and Nibbāna.",
		paliKey: {
			plain: "Katamo ekadhammo? means “What is that one thing?” Ānāpānassati is ānāpāna (breathing in and out) + sati (mindfulness).",
			examples: ["Katamo ekadhammo?", "ānāpānassati = ānāpāna + sati"],
		},
		grammarRuleIds: ["gender-i-feminine","sandhi-a-merge"],
		themeIds: ["sati"],
		items: [
			{
				id: "s7-meaning",
				kind: "single",
				skill: "meaning",
				prompt: "What does ānāpānassati mean?",
				options: [
					{ id: "a", text: "Mindfulness while breathing in and out" },
					{ id: "b", text: "Recollection of the Buddha" },
					{ id: "c", text: "Mindfulness directed to the body" },
					{ id: "d", text: "Recollection of peace" },
				],
				correct: "a",
				hints: [
					"ānāpāna refers to breathing in and out.",
					"The second part, sati, means mindfulness or recollection.",
				],
				explanation:
					"Ānāpānassati is mindfulness while breathing in and out. It is one of the ten one-thing practices in AN 1.296–305.",
				grammarRuleIds: ["gender-i-feminine"],
			},
			{
				id: "s7-anussati",
				kind: "multi",
				skill: "form",
				prompt: "Which of these are built with -ānussati, “recollection”?",
				options: [
					{ id: "a", text: "Buddhānussati" },
					{ id: "b", text: "Upasamānussati" },
					{ id: "c", text: "Ānāpānassati" },
					{ id: "d", text: "Kāyagatāsati" },
				],
				correct: ["a", "b"],
				hints: [
					"Look at what comes immediately before -sati.",
					"Two use anussati, “recollection”; two use plain sati.",
				],
				explanation:
					"Buddhānussati (recollection of the Buddha) and upasamānussati (recollection of peace) contain anussati. Ānāpānassati and kāyagatāsati contain plain sati.",
				grammarRuleIds: ["gender-i-feminine","sandhi-a-merge"],
			},
			{
				id: "s7-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the Buddha’s answer in AN 1.302.",
				before: "Katamo ekadhammo? ",
				after: ".",
				answers: ["ānāpānassati"],
				display: "ānāpānassati",
				wordBank: [
					"ānāpānassati",
					"upasamānussati",
					"buddhānussati",
					"kāyagatāsati",
				],
				hints: [
					"It begins with ānāpāna, “breathing in and out”.",
					"It ends in -sati.",
				],
				explanation:
					"Ānāpānassati: “mindfulness while breathing in and out.”",
				grammarRuleIds: ["gender-i-feminine"],
			},
		],
	},
	{
		id: "upasamanussati",
		title: "Recollection of peace",
		suttaId: "an1.296-305",
		suttaTitle: "Paṭhama vagga, Aṅguttara Nikāya 1.296–305",
		passageLabel: "AN 1.305",
		pali: "Katamo ekadhammo? Upasamānussati.",
		english: "What is that one quality? It is recollection of peace.",
		contextNote:
			"This is the last of the ten one-thing practices in AN 1.296–305. Like the others, it is said to lead to disenchantment, fading of desire, cessation, tranquility, direct knowledge, full awakening, and Nibbāna.",
		paliKey: {
			plain: "Upasamānussati is upasama (peace, calming) + anussati (recollection). Compare anussati with plain sati in ānāpānassati.",
			examples: ["upasamānussati = upasama + anussati", "ānāpānassati = ānāpāna + sati"],
		},
		grammarRuleIds: ["gender-i-feminine","sandhi-a-merge"],
		themeIds: ["sati"],
		items: [
			{
				id: "s8-meaning",
				kind: "single",
				skill: "meaning",
				prompt: "What does upasamānussati mean?",
				options: [
					{ id: "a", text: "Recollection of peace" },
					{ id: "b", text: "Mindfulness of breathing" },
					{ id: "c", text: "Recollection of the Saṅgha" },
					{ id: "d", text: "Mindfulness of the body" },
				],
				correct: "a",
				hints: [
					"upasama means peace or calming.",
					"anussati means recollection.",
				],
				explanation:
					"Upasamānussati is recollection of peace, the final one-thing practice in this chapter.",
				grammarRuleIds: ["gender-i-feminine","sandhi-a-merge"],
			},
			{
				id: "s8-parts",
				kind: "multi",
				skill: "form",
				prompt: "Which two parts make up upasamānussati?",
				options: [
					{ id: "a", text: "upasama" },
					{ id: "b", text: "anussati" },
					{ id: "c", text: "ānāpāna" },
					{ id: "d", text: "upādāna" },
				],
				correct: ["a", "b"],
				hints: [
					"The first part means “peace” or “calming”.",
					"The second part is anussati, “recollection”.",
				],
				explanation:
					"Upasama (peace) + anussati (recollection). Upādāna, “clinging”, looks similar but is a different word.",
				grammarRuleIds: ["sandhi-a-merge"],
			},
			{
				id: "s8-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the Buddha’s answer in AN 1.305.",
				before: "Katamo ekadhammo? ",
				after: ".",
				answers: ["upasamānussati"],
				display: "upasamānussati",
				wordBank: [
					"upasamānussati",
					"ānāpānassati",
					"upasamasati",
					"buddhānussati",
				],
				hints: [
					"It means “recollection of peace”.",
					"It contains upasama + anussati.",
				],
				explanation:
					"Upasamānussati: upasama + anussati, “recollection of peace.”",
				grammarRuleIds: ["gender-i-feminine","sandhi-a-merge"],
			},
		],
	},
	{
		id: "metta-verse",
		title: "One who develops loving-kindness",
		suttaId: "iti27",
		suttaTitle: "Mettābhāvanā sutta, Itivuttaka 27",
		passageLabel: "Iti 27",
		pali: "“Yo ca mettaṁ bhāvayati,\nappamāṇaṁ paṭissato;\nTanū saṁyojanā honti,\npassato upadhikkhayaṁ.",
		english:
			"One who develops loving-kindness, boundless, and cultivated with mindfulness; their fetters become weak, and they see the wearing away of attachment.",
		contextNote:
			"These verses follow the Buddha’s similes of moonlight, the autumn sun, and the morning star. Loving-kindness is said to outshine limited kinds of merit and to weaken the fetters.",
		paliKey: {
			plain: "mettā is loving-kindness; bhāvayati is “develops” or “cultivates”. appamāṇaṁ means “boundless”. saṁyojanā are fetters or bonds; upadhikkhayaṁ is the wearing away of attachment.",
			examples: ["Yo ca mettaṁ bhāvayati", "appamāṇaṁ", "saṁyojanā", "upadhikkhayaṁ"],
		},
		grammarRuleIds: ["verb-present-singular","verb-present-plural-honti"],
		themeIds: ["loving-kindness"],
		items: [
			{
				id: "s9-meaning",
				kind: "single",
				skill: "meaning",
				prompt: "What does “Yo ca mettaṁ bhāvayati” mean?",
				options: [
					{ id: "a", text: "One who develops loving-kindness" },
					{ id: "b", text: "One who speaks harshly" },
					{ id: "c", text: "One who is bound by fetters" },
					{
						id: "d",
						text: "One who should develop loving-kindness",
						why: "That would be bhāvaye, as in the verse about the mother and her child. Bhāvayati ends in -ti, so it says what someone does, not what they should do.",
					},
				],
				correct: "a",
				hints: [
					"mettā = loving-kindness; bhāvayati = develops or cultivates.",
					"Yo ca introduces “one who …”.",
				],
				explanation:
					"Yo ca mettaṁ bhāvayati: “one who develops loving-kindness.” The next lines describe the result.",
				grammarRuleIds: ["verb-present-singular"],
			},
			{
				id: "s9-result",
				kind: "multi",
				skill: "meaning",
				prompt:
					"Which lines describe the result of developing loving-kindness in this verse?",
				options: [
					{ id: "a", text: "Tanū saṁyojanā honti — the fetters become weak" },
					{ id: "b", text: "passato upadhikkhayaṁ — seeing the wearing away of attachment" },
					{ id: "c", text: "mātā yathā niyaṁ puttaṁ — a mother’s only child" },
					{ id: "d", text: "appamāṇaṁ — boundless" },
				],
				correct: ["a", "b"],
				hints: [
					"The last two lines describe what happens to the practitioner.",
					"One result concerns the fetters; the other concerns seeing the wearing away of attachment.",
				],
				explanation:
					"Tanū saṁyojanā honti: the fetters become weak. Passato upadhikkhayaṁ: seeing the wearing away of attachment. The other options are not results in this verse.",
				grammarRuleIds: ["verb-present-plural-honti"],
			},
			{
				id: "s9-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the opening line of the verse.",
				before: "Yo ca mettaṁ ",
				after: ", appamāṇaṁ paṭissato;",
				answers: ["bhāvayati"],
				display: "bhāvayati",
				wordBank: ["bhāvayati", "bhāvanā", "bhāvito", "bhāventi"],
				hints: [
					"It is a verb meaning “develops” or “cultivates”.",
					"Its subject is yo, “one who”, so it ends in -ti, for one person. The form for many ends in -nti.",
				],
				explanation:
					"Bhāvayati is the present-tense verb: “one who develops loving-kindness.”",
				grammarRuleIds: ["verb-present-singular"],
			},
		],
	},
	{
		id: "metta-mother",
		title: "A mother’s protection",
		suttaId: "snp1.8",
		suttaTitle: "Metta sutta, Sutta Nipāta 1.8",
		passageLabel: "Snp 1.8",
		pali: "Mātā yathā niyaṁ puttam\nĀyusā ekaputtamanurakkhe;\nEvampi sabbabhūtesu,\nMānasaṁ bhāvaye aparimāṇaṁ.",
		english:
			"Just as a mother would protect her only child at the risk of her own life; so too, towards all beings, one should cultivate a boundless heart.",
		contextNote:
			"This is the famous simile at the heart of the Metta sutta. The measure of a mother’s care for her only child is applied to all beings without limit.",
		paliKey: {
			plain: "yathā … evampi sets up a comparison: “just as … so too”. mātā is mother; ekaputtam is “only child”. sabbabhūtesu means “towards all beings”. bhāvaye is “one should cultivate”; aparimāṇaṁ is “boundless” or “measureless”.",
			examples: [
				"Mātā yathā …",
				"Evampi sabbabhūtesu",
				"bhāvaye aparimāṇaṁ",
			],
		},
		grammarRuleIds: ["case-locative-plural","simile-yatha-evampi","verb-optative"],
		themeIds: ["loving-kindness"],
		items: [
			{
				id: "s10-simile",
				kind: "single",
				skill: "meaning",
				prompt: "What image does the verse use for boundless loving-kindness?",
				options: [
					{ id: "a", text: "A mother protecting her only child" },
					{ id: "b", text: "A king conquering a land" },
					{ id: "c", text: "A farmer ploughing a field" },
					{ id: "d", text: "A star shining at dawn" },
				],
				correct: "a",
				hints: [
					"Look at mātā, “mother”, and ekaputtam, “only child”.",
					"Her protection is the measure for the attitude towards all beings.",
				],
				explanation:
					"Just as a mother would protect her only child at the risk of her own life, so too one should cultivate a boundless heart towards all beings.",
				grammarRuleIds: ["simile-yatha-evampi"],
			},
			{
				id: "s10-yatha",
				kind: "single",
				skill: "function",
				prompt: "What does the pair “yathā … evampi” do?",
				options: [
					{ id: "a", text: "It sets up a comparison: “just as … so too”." },
					{ id: "b", text: "It asks a question." },
					{ id: "c", text: "It negates the sentence." },
					{ id: "d", text: "It changes the tense to the past." },
				],
				correct: "a",
				hints: [
					"The first line begins with mātā yathā, “just as a mother”.",
					"The third line begins with evampi, “so too”.",
				],
				explanation:
					"Yathā introduces the simile, and evampi applies it: just as a mother protects her only child, so too one should cultivate a boundless heart towards all beings.",
				grammarRuleIds: ["simile-yatha-evampi"],
			},
			{
				id: "s10-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the line about cultivating the heart.",
				before: "Mānasaṁ bhāvaye ",
				after: ".",
				answers: ["aparimāṇaṁ"],
				display: "aparimāṇaṁ",
				wordBank: ["aparimāṇaṁ", "appamāṇaṁ", "anurakkhe", "ekaputtam"],
				hints: [
					"It means “boundless” or “measureless”.",
					"It is a-, “not”, joined to parimāṇa, “measure”.",
				],
				explanation:
					"Aparimāṇaṁ means boundless or measureless: “one should cultivate a boundless heart.” Appamāṇaṁ, in the verse on loving-kindness in Iti 27, is a different word with much the same meaning.",
				grammarRuleIds: ["verb-optative"],
			},
		],
	},
	{
		id: "appamada-deathless",
		title: "Diligence and the deathless",
		suttaId: "dhp21-32",
		suttaTitle: "Appamādavagga, Dhammapada 21–23",
		passageLabel: "Dhp 21",
		pali: "Appamādo amatapadaṁ,\npamādo maccuno padaṁ;\nAppamattā na mīyanti,\nye pamattā yathā matā.",
		english:
			"Diligence is the path to the deathless, negligence is the path to death. The diligent do not die, the negligent are as if dead.",
		contextNote:
			"The opening verse of the Appamādavagga sets diligence and negligence side by side. The next two verses describe the wise who rejoice in diligence and attain Nibbāna.",
		paliKey: {
			plain: "appamāda is diligence or heedfulness; pamāda is negligence. amata is the deathless; maccu is death; padaṁ is path or state. appamattā means “the diligent”; pamattā means “the negligent”.",
			examples: ["appamādo", "pamādo", "amatapadaṁ", "maccuno padaṁ"],
		},
		grammarRuleIds: ["compound-amata-pada","negation-a-pamada","plural-a-people"],
		themeIds: ["heedfulness"],
		items: [
			{
				id: "s11-meaning",
				kind: "single",
				skill: "meaning",
				prompt: "What does “Appamādo amatapadaṁ” mean?",
				options: [
					{ id: "a", text: "Diligence is the path to the deathless" },
					{ id: "b", text: "Negligence is the path to death" },
					{ id: "c", text: "The diligent are as if dead" },
					{ id: "d", text: "The deathless is the path to diligence" },
				],
				correct: "a",
				hints: [
					"appamāda = diligence or heedfulness; amata = deathless; padaṁ = path or state.",
					"The next line gives the opposite pair: pamādo maccuno padaṁ.",
				],
				explanation:
					"Appamādo amatapadaṁ: “diligence is the path to the deathless.” The next line contrasts it with negligence, the path to death.",
				grammarRuleIds: ["compound-amata-pada","negation-a-pamada"],
			},
			{
				id: "s11-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the opening line.",
				before: "Appamādo ",
				after: ", pamādo maccuno padaṁ;",
				answers: ["amatapadaṁ"],
				display: "amatapadaṁ",
				wordBank: ["amatapadaṁ", "maccuno", "appamattā", "pamādaṁ"],
				hints: [
					"It contrasts with maccuno padaṁ, “the path to death”.",
					"It begins with amata, “deathless”.",
				],
				explanation:
					"Amatapadaṁ: amata (deathless) + padaṁ (path/state). “Diligence is the path to the deathless.”",
				grammarRuleIds: ["compound-amata-pada"],
			},
			{
				id: "s11-contrasts",
				kind: "multi",
				skill: "context",
				prompt: "Which contrasts appear in this verse?",
				options: [
					{ id: "a", text: "appamāda vs pamāda — diligence vs negligence" },
					{ id: "b", text: "amata vs maccu — the deathless vs death" },
					{ id: "c", text: "sīla vs samādhi — ethics vs concentration" },
					{ id: "d", text: "mettā vs karuṇā — loving-kindness vs compassion" },
				],
				correct: ["a", "b"],
				hints: [
					"The first line sets diligence against negligence.",
					"The same line sets the deathless against death.",
				],
				explanation:
					"The verse turns on two contrasts: appamāda/pamāda and amata/maccu. Ethics and concentration, loving-kindness and compassion, are not contrasted here.",
				grammarRuleIds: ["negation-a-pamada"],
			},
		],
	},
	{
		id: "appamada-nibbana",
		title: "The steadfast attain Nibbāna",
		suttaId: "dhp21-32",
		suttaTitle: "Appamādavagga, Dhammapada 21–23",
		passageLabel: "Dhp 23",
		pali: "Te jhāyino sātatikā,\nniccaṁ daḷhaparakkamā;\nPhusanti dhīrā nibbānaṁ,\nyogakkhemaṁ anuttaraṁ.",
		english:
			"Those meditators, practicing continuously, consistently firm in effort; the steadfast ones attain Nibbāna, the unsurpassed safety from all bonds.",
		contextNote:
			"This is the third verse of the Appamādavagga. It describes the meditators who practise continuously and firmly, and names what they attain.",
		paliKey: {
			plain: "jhāyino are meditators; sātatikā means practising continuously; daḷhaparakkamā means firm in effort. phusanti is “they attain” or “touch”; dhīrā are the steadfast ones; yogakkhemaṁ anuttaraṁ is “the unsurpassed safety from bonds”.",
			examples: ["jhāyino", "sātatikā", "daḷhaparakkamā", "phusanti nibbānaṁ"],
		},
		grammarRuleIds: ["case-accusative","plural-a-people","verb-present-plural"],
		themeIds: ["heedfulness"],
		items: [
			{
				id: "s12-meaning",
				kind: "single",
				skill: "meaning",
				prompt: "What does “Phusanti dhīrā nibbānaṁ” mean?",
				options: [
					{ id: "a", text: "The steadfast ones attain Nibbāna" },
					{ id: "b", text: "The negligent fall away from Nibbāna" },
					{ id: "c", text: "The wise ones desire sensual pleasure" },
					{
						id: "d",
						text: "The steadfast one attains Nibbāna",
						why: "The meaning is right, but the number is not. Phusanti has -nti and dhīrā has -ā, so there are several. One would be phusati dhīro.",
					},
				],
				correct: "a",
				hints: [
					"phusanti = they touch or attain; dhīrā = the steadfast or wise ones; nibbānaṁ = Nibbāna.",
					"The next line calls it “the unsurpassed safety from bonds”.",
				],
				explanation:
					"Phusanti dhīrā nibbānaṁ: “the steadfast ones attain Nibbāna.” The following line describes Nibbāna as yogakkhemaṁ anuttaraṁ, the unsurpassed safety from bonds.",
				grammarRuleIds: ["case-accusative","verb-present-plural"],
			},
			{
				id: "s12-qualities",
				kind: "multi",
				skill: "meaning",
				prompt: "Which descriptions belong to the meditators in this verse?",
				options: [
					{ id: "a", text: "jhāyino — meditators" },
					{ id: "b", text: "sātatikā — practising continuously" },
					{ id: "c", text: "daḷhaparakkamā — firm in effort" },
					{ id: "d", text: "pamattā — negligent" },
					{ id: "e", text: "bālā — immature" },
				],
				correct: ["a", "b", "c"],
				hints: [
					"Three descriptions appear in the first two lines.",
					"They are all positive qualities of meditators; the two wrong options describe negligent, immature people elsewhere.",
				],
				explanation:
					"The meditators are jhāyino, sātatikā, and daḷhaparakkamā: practising continuously and firm in effort. Pamattā and bālā are not descriptions here.",
				grammarRuleIds: ["plural-a-people"],
			},
			{
				id: "s12-cloze",
				kind: "cloze",
				skill: "production",
				prompt: "Complete the line about what the steadfast ones attain.",
				before: "Phusanti dhīrā ",
				after: ", yogakkhemaṁ anuttaraṁ.",
				answers: ["nibbānaṁ"],
				display: "nibbānaṁ",
				wordBank: ["nibbānaṁ", "dukkhaṁ", "maccuṁ", "kāme"],
				hints: [
					"It is the goal named as “the unsurpassed safety from bonds”.",
					"It begins with nibb-.",
				],
				explanation:
					"Nibbānaṁ is the object of phusanti: “they attain Nibbāna.” The next line describes it further.",
				grammarRuleIds: ["case-accusative"],
			},
		],
	},
	...FULL_TRUTH_SEEDS,
	...DEER_PARK_SEEDS,
	...KESAMUTTA_SEEDS,
	...KESAMUTTA_ELSEWHERE_SEEDS,
	...GAYA_SEEDS,
	...GAYA_FULLER_SEEDS,
	...KESAMUTTA_FULLER_SEEDS,
];
