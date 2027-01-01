/**
 * What grammar books call the things that the guides say in plain words. It is there for
 * whoever wants it, and no lesson or question asks for it. Each guide shows its own rows.
 */
export type GrammarTerm = {
	/** What the guides say. */
	plain: string;
	/** The forms it covers. */
	forms: string;
	/** What an English grammar calls it. */
	term: string;
	/** What the Pāli grammarians call it. Left out where the sources we checked give no name. */
	paliTerm?: string;
	/** An example from an open passage or from a guide. */
	pali: string;
	english: string;
	/** The guides that teach it. A row waits until one of them is open. */
	guides: string[];
};

export type GrammarTermTable = { title: string; note?: string; rows: GrammarTerm[] };

export const GRAMMAR_TERMS: GrammarTermTable[] = [
	{
		title: "What a word does in the line: the cases",
		note: "The Pāli names simply count: paṭhamā is “first”, dutiyā “second”, and so on up to sattamī, “seventh”.",
		rows: [
			{ plain: "what the line is about", forms: "-o, -ā, -aṁ", term: "nominative (the subject)", paliTerm: "paṭhamā", pali: "chando", english: "desire", guides: ["gender-nominative", "one-ending-several-jobs"] },
			{ plain: "what the action reaches", forms: "-aṁ", term: "accusative (the object)", paliTerm: "dutiyā", pali: "dhammaṁ desemi", english: "I teach the Dhamma", guides: ["case-endings", "one-ending-several-jobs"] },
			{ plain: "by, with", forms: "-ena, -āya", term: "instrumental", paliTerm: "tatiyā", pali: "mārapāsena", english: "by Māra’s snare", guides: ["case-endings", "one-ending-several-jobs"] },
			{ plain: "to, for", forms: "-āya, -iyā", term: "dative", paliTerm: "catutthī", pali: "visuddhiyā", english: "to purification", guides: ["case-endings"] },
			{ plain: "from, because of", forms: "-ā, -to, -āya", term: "ablative", paliTerm: "pañcamī", pali: "manasikārā", english: "through attention", guides: ["from-because", "one-ending-several-jobs"] },
			{ plain: "of", forms: "-assa, -ānaṁ, -āya", term: "genitive", paliTerm: "chaṭṭhī", pali: "dukkhassa", english: "of suffering", guides: ["case-endings", "one-ending-several-jobs"] },
			{ plain: "in, on, among", forms: "-e, -esu", term: "locative", paliTerm: "sattamī", pali: "loke", english: "in the world", guides: ["case-endings", "in-on-when"] },
			{ plain: "when it happens", forms: "-smiṁ, -e", term: "locative absolute", pali: "vimuttasmiṁ", english: "when it is released", guides: ["in-on-when"] },
			{ plain: "the person spoken to", forms: "bhikkhave, ānanda", term: "vocative", paliTerm: "ālapana", pali: "bhikkhave", english: "bhikkhus!", guides: ["speaking-to"] },
		],
	},
	{
		title: "Families of words, and one or many",
		rows: [
			{ plain: "words like maggo", forms: "-o", term: "masculine", paliTerm: "pulliṅga", pali: "maggo", english: "path", guides: ["gender-nominative"] },
			{ plain: "words like taṇhā", forms: "-ā, -i", term: "feminine", paliTerm: "itthiliṅga", pali: "taṇhā", english: "craving", guides: ["gender-nominative"] },
			{ plain: "words like rūpaṁ", forms: "-aṁ", term: "neuter", paliTerm: "napuṁsakaliṅga", pali: "rūpaṁ", english: "form", guides: ["gender-nominative"] },
			{ plain: "one", forms: "-o", term: "singular", paliTerm: "ekavacana", pali: "puggalo", english: "the person", guides: ["agreement-plurals"] },
			{ plain: "several", forms: "-ā", term: "plural", paliTerm: "bahuvacana", pali: "bhārā", english: "burdens", guides: ["agreement-plurals"] },
			{ plain: "the describing word copies the ending", forms: "-o … -o", term: "agreement", pali: "ariyo aṭṭhaṅgiko maggo", english: "the noble eightfold path", guides: ["agreement-plurals"] },
			{ plain: "words like bhikkhu", forms: "-u, -unā, -uno", term: "stems in -u", paliTerm: "ukāranta", pali: "bhikkhuno", english: "of a bhikkhu", guides: ["bhikkhu-aggi"] },
			{ plain: "words like aggi", forms: "-i, -inā, -ino", term: "stems in -i", paliTerm: "ikāranta", pali: "rāgagginā", english: "with the fire of passion", guides: ["bhikkhu-aggi"] },
		],
	},
	{
		title: "Verbs",
		note: "Pāli counts the persons the other way round, so “he, she, it” is the first and “I” the last. Pañcamī and sattamī name a case and also a kind of verb.",
		rows: [
			{ plain: "he, she, it does; they do", forms: "-ti, -nti", term: "present, third person", paliTerm: "vattamānā, paṭhamapurisa", pali: "passati", english: "sees", guides: ["verbs-moods"] },
			{ plain: "you do", forms: "-si, -tha", term: "present, second person", paliTerm: "vattamānā, majjhimapurisa", pali: "maññatha", english: "you think", guides: ["speaking-to"] },
			{ plain: "I do, we do", forms: "-mi, -ma", term: "present, first person", paliTerm: "vattamānā, uttamapurisa", pali: "desemi", english: "I teach", guides: ["i-we-future"] },
			{ plain: "will", forms: "-iss-", term: "future", paliTerm: "bhavissantī", pali: "bhavissati", english: "there will be", guides: ["i-we-future"] },
			{ plain: "one should, one would", forms: "-e, -eyya", term: "optative", paliTerm: "sattamī", pali: "bhāvaye", english: "one should cultivate", guides: ["verbs-moods", "if-it-is-so"] },
			{ plain: "do this! may they …", forms: "-tha, -ntu", term: "imperative", paliTerm: "pañcamī", pali: "odahatha", english: "lend an ear!", guides: ["speaking-to"] },
			{ plain: "did", forms: "-i, -si, -uṁ", term: "aorist", paliTerm: "ajjatanī", pali: "udapādi", english: "arose", guides: ["the-past"] },
			{ plain: "is said, is done", forms: "vuccati", term: "passive", paliTerm: "kammakāraka", pali: "vuccati", english: "is said", guides: ["done-to"] },
		],
	},
	{
		title: "Words made from verbs",
		rows: [
			{ plain: "having done", forms: "-tvā, -ya", term: "absolutive, or gerund", paliTerm: "pubbakiriyā", pali: "viditvā", english: "having understood", guides: ["having-done"] },
			{ plain: "to be done", forms: "-tabba, -anīya", term: "gerundive, or future passive participle", paliTerm: "kicca", pali: "veditabbaṁ", english: "to be known", guides: ["having-done"] },
			{ plain: "to do", forms: "-tuṁ", term: "infinitive", paliTerm: "tumanta", pali: "kaṅkhituṁ", english: "to be perplexed", guides: ["having-done"] },
			{ plain: "has been done", forms: "-ta, -na", term: "past participle", pali: "adhigataṁ", english: "attained", guides: ["done-to"] },
			{ plain: "while doing", forms: "-anto, -māno, -aṁ, -ato", term: "present participle", paliTerm: "missakiriya", pali: "samāno", english: "being", guides: ["while-doing"] },
		],
	},
	{
		title: "Long words, and how words meet",
		rows: [
			{ plain: "a long word", forms: "X + Y", term: "compound", paliTerm: "samāsa", pali: "kāmataṇhā", english: "craving for sensual pleasures", guides: ["compounds"] },
			{ plain: "“Y of X”, “Y for X”", forms: "X + Y", term: "dependent compound", paliTerm: "tappurisa", pali: "dukkhanirodha", english: "the cessation of suffering", guides: ["compounds"] },
			{ plain: "the first piece describes the second", forms: "X + Y", term: "descriptive compound", paliTerm: "kammadhāraya", pali: "ariyasaccaṁ", english: "noble truth", guides: ["compounds"] },
			{ plain: "someone or something that has it", forms: "X + Y", term: "possessive compound", paliTerm: "bahubbīhi", pali: "jātidhammo", english: "one whose nature is to be born", guides: ["compounds"] },
			{ plain: "two sounds run together", forms: "a + a → ā, -ṁ → -m-", term: "sandhi", paliTerm: "sandhi", pali: "bhārādānaṁ", english: "taking up the burden", guides: ["compounds", "small-words"] },
		],
	},
	{
		title: "Small words",
		rows: [
			{ plain: "words that never change", forms: "ca, vā, eva, kho, yadā", term: "indeclinables, or particles", paliTerm: "avyaya, nipāta", pali: "seyyathidaṁ", english: "namely", guides: ["indeclinables-frames", "small-words"] },
			{ plain: "the one who … that one", forms: "yo … so", term: "relative and correlative pronouns", paliTerm: "aniyamita, niyamita", pali: "yaṁ … taṁ", english: "whatever … that", guides: ["who-that"] },
			{ plain: "this, that, these", forms: "ayaṁ, idaṁ, ime", term: "demonstrative pronouns", paliTerm: "sabbanāma", pali: "ime dhammā", english: "these things", guides: ["this-all-other"] },
			{ plain: "who? what? by what?", forms: "ko, kiṁ, kena", term: "interrogative pronouns", paliTerm: "sabbanāma", pali: "kena", english: "by what?", guides: ["who-what"] },
			{ plain: "I, my, mine", forms: "ahaṁ, mama, me", term: "personal pronouns", paliTerm: "sabbanāma", pali: "netaṁ mama", english: "this is not mine", guides: ["i-we-future"] },
		],
	},
];

/** The tables with only the rows whose guides are open. The rest wait with their groves. */
export const openTerms = (isOpen: (guideId: string) => boolean): GrammarTermTable[] =>
	GRAMMAR_TERMS.map((table) => ({ ...table, rows: table.rows.filter(({ guides }) => guides.some(isOpen)) })).filter(
		({ rows }) => rows.length,
	);

/** The rows that belong to one guide. */
export const termsOfGuide = (guideId: string): GrammarTerm[] =>
	GRAMMAR_TERMS.flatMap(({ rows }) => rows.filter(({ guides }) => guides.includes(guideId)));
