/**
 * What an ending says, in the words the grammar guides use, so that a wrong
 * ending can be told apart from the right one. Words come in folded: small
 * letters, no marks, as a learner may type them.
 *
 * Letters alone don't show everything. Where an ending has several jobs, `many`
 * is set, and what it does in the line at hand is left to the explanation.
 */
export type Ending = { shown: string; says: string; many?: true };
type Row = [ending: RegExp, shown: string, says: string, many?: true];

/** Forms made from a verb. Each can be told by its letters. */
const MADE_FROM_VERBS: Row[] = [
	[/i?tum$/, "-tuṁ", "says “to do”"],
	[/i?tabb(?:a|o|am|e|ena|assa)$/, "-tabba", "says “to be done, should be done”"],
	[/aniy(?:a|o|am|e|ena|assa|esu|eva)$/, "-anīya", "says “to be done, should be done”"],
	[/i?tva(?:na)?$/, "-tvā", "says “having done”"],
	[/amano$|amana$|amanam$|amanassa$/, "-māna", "says “while doing”"],
	[/anto$/, "-anto", "says “while doing”"],
	[/it(?:a|o|am)$/, "-ita", "says “has been done”"],
];

/** Who does it, and whether it does, will or should be done. */
const WHO_DOES_IT: Row[] = [
	[/[ie]ssanti$/, "-issanti", "says “they will”"],
	[/[ie]ssati$/, "-issati", "says “he, she or it will”"],
	[/[ie]ssami$/, "-issāmi", "says “I will”"],
	[/[ie]ssama$/, "-issāma", "says “we will”"],
	[/eyyatha$/, "-eyyātha", "says “you should” or “you would”, to several people"],
	[/eyya(?:m|n)$/, "-eyyaṁ", "says “I should” or “I would”"],
	[/eyya(?:ti)?$/, "-eyya", "says “he, she or it should”"],
	[/a?ntu$/, "-ntu", "says “may they”"],
	[/[ae]?nti$/, "-nti", "says “they do”"],
	[/[ae]?ti$/, "-ti", "says “he, she or it does”"],
	[/[ae]?mi$/, "-mi", "says “I do”"],
	[/[ae]ma$/, "-ma", "says “we do”"],
	[/[ae]?si$/, "-si", "says “you do”, to one person"],
	[/[ae]?tha$/, "-tha", "says “you do”, to several people"],
	[/e$/, "-e", "says “one should”"],
];

/** What a naming or describing word does in the line. */
const IN_THE_LINE: Row[] = [
	[/ehi$/, "-ehi", "says “by, with” or “from”, of several"],
	[/esu$/, "-esu", "says “in, among”, of several"],
	[/ena$/, "-ena", "says “by, with”"],
	[/assa$/, "-assa", "says “of, for”, of one"],
	[/anam$/, "-ānaṁ", "says “of, for”, of several"],
	[/a?smim$/, "-smiṁ", "says “in” or “when”"],
	[/aya$/, "-āya", "says “to, for”, or also “of”, “by” and “from” in words like taṇhā", true],
	[/iya$/, "-iyā", "says “of, to, by” or “from” in words like sati", true],
	[/am$/, "-aṁ", "is for what the action reaches, or for what the line is about in words like rūpaṁ", true],
	[/im$/, "-iṁ", "is for what the action reaches, in words like sati"],
	[/o$/, "-o", "is for one thing that the line is about, in words like maggo"],
	[/i$/, "-i", "is for one thing that the line is about, in words like sati"],
	[/a$/, "-ā", "is for several things, for “from”, or for one thing in words like taṇhā", true],
	[/e$/, "-e", "says “in, on” in words like loka, or is for several in words like sabba", true],
];

/** Read by their last letters, these would be read wrongly: “having done” in -ya, words like bhikkhu, aggi and ceto, and small words joined on. */
const NOT_AS_THEY_LOOK = /^(?:disva|asmi|.*(?:tthaya|ssaya|[ui]n[ao]|attan(?:a|o|am)|(?:et|an)as[ao]|nca|(?<!aniy)eva|(?<!kar)oti|[ai]pi|mpi|aham))$/;
/** Nouns in -ti, which say nothing of who does it. */
const NOUN_IN_TI = /(?:tti|(?:nu|pana|gata|samma)s?sati|^(?:sati|nati|jati|a?rati)|(?:su|du)g+ati|bhuti)$/;
/** Written short, the last letter isn't one of these endings. */
const LONG: Record<string, RegExp> = { "-ā": /ā$/, "-āya": /āy[aā]$/, "-ānaṁ": /ān[aā][ṁṃ]$/, "-ma": /[āe]ma$/ };

/** The longest ending of a word whose stem goes on for no more than a vowel, or -ay- in a verb, past where the two part. */
function read(word: string, shared: number, rows: Row[], written?: string): Ending | null {
	const inLine = rows === IN_THE_LINE;
	const between = inLine ? /^[aeiou]?$/ : /^[aeiou]?y?[aeiou]?$/;
	for (const [ending, shown, says, many] of rows) {
		const at = word.search(ending);
		if (shown === "-i" && !NOUN_IN_TI.test(word)) continue;
		// Endings of verbs share a letter more: -tuṁ and -tvā, -emi and -ema.
		if (at < 3 || at < shared - (inLine ? 1 : 2) || !between.test(word.slice(shared, at))) continue;
		if (written && LONG[shown] && !LONG[shown].test(written)) continue;
		return { shown, says, many };
	}
	return null;
}

/**
 * The endings of two forms of one word, and what each says. Null when they are
 * not seen to be forms of one word, or when an ending could be read wrongly.
 * `written` is the answer with its marks.
 */
export function endingsOf(answer: string, typed: string, written = ""): { answer: Ending; typed: Ending } | null {
	let shared = 0;
	while (shared < answer.length && answer[shared] === typed[shared]) shared++;
	if (shared < 3 || answer === typed) return null;
	if ([answer, typed].some((word) => NOT_AS_THEY_LOOK.test(word))) return null;
	const marked = written.normalize("NFC").toLowerCase().replace(/[^\p{L}]+$/u, "");
	const [a, b] = [answer, typed].map((word, index) => ({
		made: read(word, shared, MADE_FROM_VERBS),
		who: NOUN_IN_TI.test(word) ? null : read(word, shared, WHO_DOES_IT, index ? undefined : marked),
		line: read(word, shared, IN_THE_LINE, index ? undefined : marked),
	}));
	const pairs = [
		[a.made, b.made],
		[a.made, b.who],
		[a.who, b.made],
		[a.who, b.who],
		[a.made, b.line],
		[a.line, b.made],
		[a.line, b.line],
	];
	for (const [one, other] of pairs) {
		if (one && other && one.shown !== other.shown) return { answer: one, typed: other };
	}
	return null;
}
