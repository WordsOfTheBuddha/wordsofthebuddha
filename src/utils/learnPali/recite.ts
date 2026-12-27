/**
 * Compares a recitation, as a speech recogniser wrote it down, with the passage.
 *
 * No recogniser is trained on Pāli, so its spelling is only a rough guide to
 * the sounds. Both sides are folded to broad sounds and lined up letter by
 * letter, because chanting runs words together. What comes out says which words
 * were heard. It never says that a word was pronounced wrongly.
 */

/** Independent vowels, vowel signs, and consonants of the scripts a recogniser may answer in. */
const DEVANAGARI = {
	base: 0x0900,
	vowels: { 5: "a", 6: "a", 7: "i", 8: "i", 9: "u", 10: "u", 11: "ri", 15: "e", 16: "e", 19: "o", 20: "o" },
	signs: { 62: "a", 63: "i", 64: "i", 65: "u", 66: "u", 67: "ri", 71: "e", 72: "e", 75: "o", 76: "o" },
	consonants: "k kh g gh n c ch j jh n t th d dh n t th d dh n n p ph b bh m y r r l l l v s s s h",
	first: 21,
	virama: 77,
	nasals: [1, 2],
} as const;

const SINHALA_CONSONANTS: Record<number, string> = {
	0x9a: "k", 0x9b: "kh", 0x9c: "g", 0x9d: "gh", 0x9e: "n", 0x9f: "ng", 0xa0: "c", 0xa1: "ch", 0xa2: "j", 0xa3: "jh",
	0xa4: "n", 0xa5: "ny", 0xa6: "nj", 0xa7: "t", 0xa8: "th", 0xa9: "d", 0xaa: "dh", 0xab: "n", 0xac: "nd", 0xad: "t",
	0xae: "th", 0xaf: "d", 0xb0: "dh", 0xb1: "n", 0xb3: "nd", 0xb4: "p", 0xb5: "ph", 0xb6: "b", 0xb7: "bh", 0xb8: "m",
	0xb9: "mb", 0xba: "y", 0xbb: "r", 0xbd: "l", 0xc0: "v", 0xc1: "s", 0xc2: "s", 0xc3: "s", 0xc4: "h", 0xc5: "l", 0xc6: "f",
};
const SINHALA_VOWELS: Record<number, string> = {
	0x85: "a", 0x86: "a", 0x87: "e", 0x88: "e", 0x89: "i", 0x8a: "i", 0x8b: "u", 0x8c: "u", 0x91: "e", 0x92: "e",
	0x93: "e", 0x94: "o", 0x95: "o", 0x96: "o",
};
const SINHALA_SIGNS: Record<number, string> = {
	0xcf: "a", 0xd0: "e", 0xd1: "e", 0xd2: "i", 0xd3: "i", 0xd4: "u", 0xd6: "u", 0xd8: "ru", 0xd9: "e", 0xda: "e",
	0xdb: "e", 0xdc: "o", 0xdd: "o", 0xde: "o",
};

type Letter = { consonant?: string; vowel?: string; sign?: string; stop?: boolean; nasal?: boolean };

function indicLetter(char: string): Letter | null {
	const code = char.codePointAt(0) ?? 0;
	if (code >= 0x0900 && code <= 0x097f) {
		const at = code - DEVANAGARI.base;
		const consonants = DEVANAGARI.consonants.split(" ");
		if (at === DEVANAGARI.virama) return { stop: true };
		if (at === 1 || at === 2) return { nasal: true };
		const vowel = (DEVANAGARI.vowels as Record<number, string>)[at];
		if (vowel) return { vowel };
		const sign = (DEVANAGARI.signs as Record<number, string>)[at];
		if (sign) return { sign };
		const consonant = consonants[at - DEVANAGARI.first];
		return consonant ? { consonant } : {};
	}
	if (code >= 0x0d80 && code <= 0x0dff) {
		const at = code - 0x0d00;
		if (at === 0xca) return { stop: true };
		if (at === 0x82) return { nasal: true };
		if (SINHALA_VOWELS[at]) return { vowel: SINHALA_VOWELS[at] };
		if (SINHALA_SIGNS[at]) return { sign: SINHALA_SIGNS[at] };
		return SINHALA_CONSONANTS[at] ? { consonant: SINHALA_CONSONANTS[at] } : {};
	}
	return null;
}

/** Writes Devanagari and Sinhala in plain Roman letters. Other text is left alone. */
export function toRoman(text: string): string {
	let out = "";
	let open = false; // the last consonant still carries its own “a”
	for (const char of text.normalize("NFC")) {
		const letter = indicLetter(char);
		if (letter && !Object.keys(letter).length) continue; // joiners, nukta, digits
		if (open && !(letter?.sign || letter?.stop)) out += "a";
		open = false;
		if (!letter) out += char === "\u200d" || char === "\u200c" ? "" : char;
		else if (letter.consonant) {
			out += letter.consonant;
			open = true;
		} else out += letter.vowel ?? letter.sign ?? (letter.nasal ? "n" : "");
	}
	return open ? `${out}a` : out;
}

/** Broad sounds: no length, no aspiration, one nasal, one s. */
export function soundsOf(text: string): string {
	return toRoman(text)
		.toLowerCase()
		.replace(/[ŋɲɳṅñṇṁṃ]/g, "n")
		.replace(/[ʃʂśṣ]/g, "s")
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.replace(/[^a-z]/g, "")
		.replace(/([^aeiou])\1+/g, "$1")
		.replace(/sh/g, "s")
		.replace(/([kgcjtdpb])h/g, "$1")
		.replace(/ng(?![aeiou])/g, "n")
		.replace(/w/g, "v")
		.replace(/m(?![aeiou])/g, "n")
		.replace(/ai/g, "e")
		.replace(/au/g, "o")
		.replace(/ee/g, "i")
		.replace(/oo/g, "u")
		.replace(/(.)\1+/g, "$1");
}

const VOWELS = "aeiou";
/** Sounds that recognisers and accents often exchange. */
const ALIKE = ["td", "pb", "kg", "cj", "vb", "vu", "yi", "nm", "rl", "sc", "sj", "zs", "fp", "qk", "xk", "td"];

function gap(a: string, b: string): number {
	if (a === b) return 0;
	const vowels = Number(VOWELS.includes(a)) + Number(VOWELS.includes(b));
	if (vowels === 2) return 0.5;
	if (ALIKE.some((pair) => pair.includes(a) && pair.includes(b))) return 0.4;
	return vowels === 1 ? 1.4 : 1;
}

export type HeardWord = {
	word: string;
	/**
	 * - heard: it came through as it stands in the line, apart from vowel length and breath
	 * - other: something else was heard in its place, or only a part of it
	 * - unheard: nothing was heard in its place
	 */
	status: "heard" | "unheard" | "other";
	/** For “other”: what was heard, as it was written down. */
	instead?: string;
};

export type Hearing = {
	words: HeardWord[];
	/**
	 * - whole: every word was heard
	 * - gaps: some words were heard, and others were missing or different
	 * - unclear: not one word was clear
	 */
	verdict: "whole" | "gaps" | "unclear";
};

/** From this many changed sounds on, a word is not the same. One consonant counts 1, one vowel 0.5. */
const CHANGED = 0.5;
/** What it costs to leave a word of either side alone, as a share of a word. */
const PASS = 0.6;
/** The same for a word around the line. A little less, so that a word that both could have goes to the line. */
const AROUND = PASS - 0.001;
/** The whole passage counts only if it explains what was heard this much better than the line alone. */
const BETTER = PASS / 2;
/** Words written together, or one word written apart, may differ by this share of their sounds. */
const JOINED = 0.25;
const MOST_JOINED = 12;
/** Each of the words must still be recognisable, or a left out word would hide in a long neighbour. */
const JOINED_WORD = 0.5;
/** A word such as “ca” is too little sound to show that this line was said at all. */
const SHORT = 3;

const wordsOf = (text: string) => text.split(/[\s\p{Pd}\u2212]+/u).filter((word) => /\p{L}/u.test(word));
const joined = (sounds: string[]) => sounds.join("").replace(/(.)\1+/g, "$1");
/** Where a vowel meets a vowel, Pāli often keeps only the second: pañca + upādāna is pañcupādāna. */
const elided = (sounds: string[]) => joined(sounds.map((word, at) => (sounds[at + 1] && VOWELS.includes(sounds[at + 1][0]) ? word.replace(/[aeiou]$/, "") : word)));

/** How many sounds must change to turn each of the words, said together, into what was heard. */
function changes(words: string[], heard: string): number[] {
	const want: { sound: string; word: number }[] = [];
	words.forEach((word, index) => {
		for (const sound of word) {
			// Said together, “ayameva ariyo” has one “a” where the words meet.
			if (want.at(-1)?.sound !== sound) want.push({ sound, word: index });
		}
	});
	const table = Array.from({ length: want.length + 1 }, () => new Float64Array(heard.length + 1));
	for (let i = want.length; i >= 0; i--) {
		for (let j = heard.length; j >= 0; j--) {
			if (i === want.length) table[i][j] = heard.length - j;
			else if (j === heard.length) table[i][j] = want.length - i;
			else table[i][j] = Math.min(table[i + 1][j + 1] + gap(want[i].sound, heard[j]), table[i + 1][j] + 1, table[i][j + 1] + 1);
		}
	}
	const apart = words.map(() => 0);
	for (let i = 0, j = 0; i < want.length || j < heard.length; ) {
		const word = (want[i] ?? want[want.length - 1])?.word ?? 0;
		const here = table[i][j];
		const both = i < want.length && j < heard.length ? gap(want[i].sound, heard[j]) : Infinity;
		if (Math.abs(table[i + 1]?.[j + 1] + both - here) < 1e-9) {
			apart[word] += both;
			i++;
			j++;
		} else {
			apart[word] += 1;
			if (i < want.length && Math.abs(table[i + 1][j] + 1 - here) < 1e-9) i++;
			else j++;
		}
	}
	return apart;
}

/**
 * Lines the words up with the words that were heard, and says of each whether it
 * was the same. The line that was asked for begins at “first” and is “length”
 * words long. Any other words are those around it in its passage.
 */
function lineUp(words: string[], spoken: string[], first = 0, length = words.length): { cost: number; line: HeardWord[] } {
	const inLine = (index: number) => index >= first && index < first + length;
	const want = words.map(soundsOf);
	const got = spoken.map(soundsOf);
	const n = want.length;
	const m = got.length;

	type Step = { cost: number; di: number; dj: number; apart: number[] };
	const table: Step[][] = Array.from({ length: n + 1 }, () => []);
	for (let i = n; i >= 0; i--) {
		for (let j = m; j >= 0; j--) {
			let best: Step = { cost: i === n && j === m ? 0 : Infinity, di: 0, dj: 0, apart: [] };
			const take = (di: number, dj: number, own: number, apart: number[] = []) => {
				const cost = own + table[i + di][j + dj].cost;
				if (cost < best.cost - 1e-9) best = { cost, di, dj, apart };
			};
			if (i < n) take(1, 0, inLine(i) ? PASS : AROUND);
			if (j < m) take(0, 1, PASS);
			const pair = (di: number, dj: number) => {
				if (i + di > n || j + dj > m) return;
				const parts = want.slice(i, i + di);
				const pieces = got.slice(j, j + dj);
				const length = joined(parts).length;
				for (const said of new Set([joined(pieces), elided(pieces)])) {
					if (di + dj > 2 && Math.abs(length - said.length) >= JOINED * Math.max(length, said.length)) continue;
					const apart = changes(parts, said);
					const share = apart.reduce((sum, each) => sum + each, 0) / Math.max(length, said.length);
					// Joined words must match well. Otherwise anything could be joined to anything.
					const close = share < JOINED && apart.every((each, at) => each < parts[at].length * JOINED_WORD);
					if (di + dj === 2 || close) take(di, dj, share * di, apart);
				}
			};
			pair(1, 1);
			for (let more = 2; more <= MOST_JOINED; more++) {
				pair(1, more);
				pair(more, 1);
			}
			table[i][j] = best;
		}
	}

	const marked: HeardWord[] = [];
	for (let i = 0, j = 0; i < n || j < m; ) {
		const { di, dj, apart } = table[i][j];
		for (let each = 0; each < di; each++) {
			const word = words[i + each];
			if (!dj) marked.push({ word, status: "unheard" });
			else if (apart[each] < CHANGED) marked.push({ word, status: "heard" });
			else marked.push({ word, status: "other", instead: spoken.slice(j, j + dj).join(" ") });
		}
		i += di;
		j += dj;
	}
	// Nobody asked for the words around the line, so leaving them out costs nothing in the end.
	const around = marked.filter(({ status }, index) => status === "unheard" && !inLine(index)).length;
	return { cost: table[0][0].cost - around * AROUND, line: marked.filter((_, index) => inLine(index)) };
}

/**
 * Says of each word of the line whether it was heard. The recogniser is told the
 * passage, so it spells what it knows well, and even a small difference is worth
 * showing.
 *
 * The line may be one part of a passage, and a learner may say more of it than
 * that part. Then what was heard is lined up with the whole passage, and only the
 * line is marked. By the line alone, the “mā” that opens the next part would
 * count as a wrong ending of the long word before it.
 */
export function hear(line: string, heard: string, passage = line): Hearing {
	const asked = wordsOf(line);
	const all = wordsOf(passage);
	const spoken = toRoman(heard).split(/[^\p{L}\p{M}]+/u).filter((word) => soundsOf(word));
	const alone = lineUp(asked, spoken);
	let words = alone.line;
	const first = all.findIndex((_, from) => asked.every((word, index) => word === all[from + index]));
	if (first >= 0 && all.length > asked.length) {
		const within = lineUp(all, spoken, first, asked.length);
		if (within.cost + BETTER < alone.cost) words = within.line;
	}
	const clear = words.some(({ status, word }) => status === "heard" && soundsOf(word).length > SHORT);
	const verdict = !clear ? "unclear" : words.every(({ status }) => status === "heard") ? "whole" : "gaps";
	return { words, verdict };
}
