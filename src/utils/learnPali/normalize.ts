import type { LearnPaliItem, OrderItem } from "../../data/learnPali/types";

const QUOTE_MAP: Record<string, string> = {
	"\u2018": "'",
	"\u2019": "'",
	"\u201A": "'",
	"\u201B": "'",
	"\u2032": "'",
	"\u201C": '"',
	"\u201D": '"',
	"\u201E": '"',
	"\u201F": '"',
	"\u2033": '"',
};

/**
 * Normalise whitespace, quotes, and trailing punctuation shared by both
 * diacritic-free and strict comparisons.
 */
function normalizeBasics(input: string): string {
	let out = String(input ?? "");
	for (const [from, to] of Object.entries(QUOTE_MAP)) {
		out = out.split(from).join(to);
	}
	out = out.replace(/\s+/g, " ").trim();
	// Strip wrapping quotes and terminal punctuation from free-typed answers.
	out = out.replace(/^["'\s]+|["'\s]+$/g, "");
	out = out.replace(/[.,;:!?]+$/g, "").trim();
	return out.toLowerCase();
}

/**
 * Fold a Pali answer for comparison.
 *
 * Default (learner-friendly) mode ignores diacritics, so `dukkha`, `dukkhā`,
 * `nibbana`, and `nibbāna` all match. `ṁ` and `ṃ` are always equivalent, but a
 * final `ṁ` may not be added or dropped: it changes the grammatical form.
 * Strict mode keeps diacritics but still normalises ṁ/ṃ, quotes, and spacing;
 * the UI keeps strict mode off during the pilot.
 */
export function normalizePaliAnswer(
	input: string,
	options: { strict?: boolean } = {},
): string {
	const basic = normalizeBasics(input);
	if (options.strict) {
		return basic.normalize("NFC").replace(/\u1E41/g, "\u1E43");
	}
	return basic
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.normalize("NFC");
}

export function canonicalAnswer(item: LearnPaliItem): string | null {
	if (item.kind === "cloze") return item.display || item.answers[0] || null;
	return null;
}

/** Every piece on offer: those of the line, then those that do not belong. */
export const orderPieces = ({ chunks, extra = [] }: OrderItem): string[] => [...chunks, ...extra];

export function isItemCorrect(
	item: LearnPaliItem,
	response: string | string[] | null | undefined,
	options: { strict?: boolean } = {},
): boolean {
	if (item.kind === "single") {
		return typeof response === "string" && response === item.correct;
	}
	if (item.kind === "multi") {
		if (!Array.isArray(response)) return false;
		const picked = [...new Set(response)].sort();
		const expected = [...new Set(item.correct)].sort();
		if (picked.length !== expected.length) return false;
		return picked.every((value, index) => value === expected[index]);
	}
	if (item.kind === "order") {
		return (
			Array.isArray(response) &&
			response.map((index) => orderPieces(item)[Number(index)]).join(" ") ===
				item.chunks.join(" ")
		);
	}
	if (item.kind === "tap") {
		return (
			Array.isArray(response) &&
			new Set(response).size === item.correct.length &&
			item.correct.every((index) => response.includes(String(index)))
		);
	}
	if (item.kind === "sort") {
		return (
			Array.isArray(response) &&
			item.cards.every(([, group], index) => response[index] === String(group))
		);
	}
	if (item.kind === "match") {
		return (
			Array.isArray(response) &&
			item.pairs.every(([, meaning], index) => response[index] === meaning)
		);
	}
	if (typeof response !== "string") return false;
	if (item.kind === "own") return response.trim().length > 0;
	if (item.kind === "recall") {
		return isLineRecalled(compareLine(item.line, response, item.passage));
	}
	const typed = normalizePaliAnswer(response, options);
	if (!typed) return false;
	if (item.answers.some((answer) => normalizePaliAnswer(answer, options) === typed)) {
		return true;
	}
	// A comma, a hyphen or a space between words is never a mistake.
	const letters = foldWord(response);
	if (!letters) return false;
	if (!options.strict && item.answers.some((answer) => foldWord(answer) === letters)) return true;
	// Another word from the bank is a different answer, not a slip.
	const isOtherWord = item.wordBank?.some((word) => foldWord(word) === letters);
	return (
		!options.strict &&
		!isOtherWord &&
		item.answers.some((answer) => isNearMiss(answer, response))
	);
}

const foldWord = (text: string) =>
	normalizePaliAnswer(text.replace(/[^\p{L}\p{M}]+/gu, ""));

const wordsOf = (line: string) =>
	line.split(/[\s\p{Pd}\u2212]+/u).filter((word) => foldWord(word));

/** Case and verb endings, compared so that a changed ending is never a mere slip. */
const ENDING = /(?:[aeiou](?:n|s|h|y|mh|sm)[aeiou]m?|[aeiou]m?)$/;

function endingOf(folded: string): string {
	return ENDING.exec(folded.replace(/(.)\1/g, "$1"))?.[0] ?? "";
}

export type LetterSlip = {
	kind: "missing" | "added" | "changed" | "swapped";
	/** Where the slip falls in the answer, counted in letters. */
	at: number;
	letter: string;
	typed: string;
};

/** The one letter that differs between two words, or null when more do. */
export function letterSlip(answer: string, typed: string): LetterSlip | null {
	const a = foldWord(answer);
	const b = foldWord(typed);
	if (a === b || Math.abs(a.length - b.length) > 1) return null;
	let at = 0;
	while (at < a.length && a[at] === b[at]) at++;
	const letter = a[at] ?? "";
	const other = b[at] ?? "";
	if (a.length > b.length) {
		return a.slice(at + 1) === b.slice(at) ? { kind: "missing", at, letter, typed: "" } : null;
	}
	if (a.length < b.length) {
		return a.slice(at) === b.slice(at + 1) ? { kind: "added", at, letter: "", typed: other } : null;
	}
	if (a.slice(at + 1) === b.slice(at + 1)) return { kind: "changed", at, letter, typed: other };
	if (letter === b[at + 1] && other === a[at + 1] && a.slice(at + 2) === b.slice(at + 2)) {
		return { kind: "swapped", at, letter, typed: other };
	}
	return null;
}

export type Difference = { start: string; answer: string; typed: string; end: string; typedStart: string; typedEnd: string };

/** The stretch where two words differ, with what stands before and after it in each. Punctuation is left out. */
export function differenceOf(answer: string, typed: string): Difference {
	const lettersOf = (text: string) => [...text.normalize("NFC").replace(/[^\p{L}\p{M} ]+/gu, "").trim()];
	const a = lettersOf(answer);
	const b = lettersOf(typed);
	const same = (x: string, y: string) => x === y || normalizePaliAnswer(x) === normalizePaliAnswer(y);
	let from = 0;
	while (from < a.length && from < b.length && same(a[from], b[from])) from++;
	let after = 0;
	while (after < a.length - from && after < b.length - from && same(a[a.length - 1 - after], b[b.length - 1 - after])) after++;
	const cut = (letters: string[]) => [
		letters.slice(0, from).join(""),
		letters.slice(from, letters.length - after).join(""),
		letters.slice(letters.length - after).join(""),
	];
	const [start, right, end] = cut(a);
	const [typedStart, wrong, typedEnd] = cut(b);
	return { start, answer: right, typed: wrong, end, typedStart, typedEnd };
}

/** One wrong letter that leaves the ending alone still counts as recalled. */
export function isNearMiss(answer: string, typed: string): boolean {
	const a = foldWord(answer);
	return (
		a.length >= 4 &&
		letterSlip(answer, typed) !== null &&
		endingOf(a) === endingOf(foldWord(typed))
	);
}

/** Loosely alike: enough to show the two words side by side. */
function isAttemptAt(answer: string, typed: string): boolean {
	const a = foldWord(answer);
	const b = foldWord(typed);
	let row = Array.from({ length: b.length + 1 }, (_, index) => index);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			next[j] = Math.min(
				row[j] + 1,
				next[j - 1] + 1,
				row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
			);
		}
		row = next;
	}
	return row[b.length] <= Math.max(a.length, b.length) / 2;
}

export type MarkedWord = {
	/** The word as the passage has it, or as typed when it is extra. */
	word: string;
	/**
	 * - ok, near: recalled, with one letter off when near
	 * - wrong: tried, but more than a slip
	 * - missed: left out
	 * - extra: not in the passage
	 * - beyond: from the passage, before or after the part asked for
	 */
	status: "ok" | "near" | "wrong" | "missed" | "extra" | "beyond";
	typed?: string;
};

/** How many words may be written together or apart without it mattering. */
const MAX_JOINED = 4;

/**
 * Judges each word of a line on its own. The typed words are lined up with the
 * whole passage at the lowest cost, so a slip in one word never spoils the next.
 */
export function compareLine(line: string, typed: string, passage = line): MarkedWord[] {
	const start = Math.max(0, passage.indexOf(line));
	const before = wordsOf(passage.slice(0, start));
	const asked = wordsOf(line);
	const want = [...before, ...asked, ...wordsOf(passage.slice(start + line.length))];
	const got = wordsOf(typed);
	const isAsked = (i: number) => i >= before.length && i < before.length + asked.length;

	type Step = { cost: number; i: number; j: number; marks: MarkedWord[] };
	const table: Step[][] = Array.from({ length: want.length + 1 }, () => []);
	for (let i = want.length; i >= 0; i--) {
		for (let j = got.length; j >= 0; j--) {
			if (i === want.length && j === got.length) {
				table[i][j] = { cost: 0, i, j, marks: [] };
				continue;
			}
			const steps: Step[] = [];
			const add = (cost: number, di: number, dj: number, marks: MarkedWord[]) =>
				steps.push({ cost: cost + table[i + di][j + dj].cost, i: i + di, j: j + dj, marks });
			if (i < want.length && j < got.length) {
				const pair = (di: number, dj: number) => {
					if (di > 1 && isAsked(i) !== isAsked(i + di - 1)) return;
					const words = want.slice(i, i + di);
					const word = words.join(" ");
					const entry = got.slice(j, j + dj).join(" ");
					const same = foldWord(word) === foldWord(entry);
					const near = !same && isNearMiss(word, entry);
					if (!same && !near && (di + dj > 2 || !isAttemptAt(word, entry))) return;
					if (!isAsked(i)) {
						add(same ? 0.01 : near ? 0.2 : 1.2, di, dj, [{ word, status: "beyond" }]);
					} else if (same) {
						add(0, di, dj, words.map((each) => ({ word: each, status: "ok" })));
					} else {
						add(near ? 0.1 : 1, di, dj, [{ word, status: near ? "near" : "wrong", typed: entry }]);
					}
				};
				pair(1, 1);
				for (let n = 2; n <= MAX_JOINED; n++) {
					if (j + n <= got.length) pair(1, n);
					if (i + n <= want.length) pair(n, 1);
				}
			}
			if (i < want.length) {
				if (isAsked(i)) add(1, 1, 0, [{ word: want[i], status: "missed" }]);
				else add(0, 1, 0, []);
			}
			if (j < got.length) add(1, 0, 1, [{ word: got[j], status: "extra" }]);
			table[i][j] = steps.reduce((best, step) => (step.cost < best.cost ? step : best));
		}
	}

	const out: MarkedWord[] = [];
	for (let i = 0, j = 0; i < want.length || j < got.length; ) {
		const step = table[i][j];
		out.push(...step.marks);
		i = step.i;
		j = step.j;
	}
	return out;
}

/** True when every word asked for was recalled and nothing foreign was added. */
export function isLineRecalled(marks: MarkedWord[]): boolean {
	return marks.every(({ status }) => status === "ok" || status === "near" || status === "beyond");
}

/** True when the word is right except for its ending, so feedback can say so. */
export function endingSlip(answer: string, typed: string): boolean {
	const a = foldWord(answer);
	const b = foldWord(typed);
	if (!b || a === b || endingOf(a) === endingOf(b)) return false;
	let shared = 0;
	while (shared < a.length && a[shared] === b[shared]) shared++;
	return shared >= 3 && a.length - shared <= 2 && b.length - shared <= 2;
}

export function hintDisplayCount(hintsUsed: number): number {
	return Math.max(0, Math.floor(hintsUsed));
}
