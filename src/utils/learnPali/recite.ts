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
	/** From 0 to 1: how much of the word was found where it belongs. */
	match: number;
	status: "heard" | "unsure" | "unheard" | "other";
	/** For “other”: the word that was heard in its place, as it was written down. */
	instead?: string;
};

export type Hearing = {
	words: HeardWord[];
	/** Share of the passage's sounds that were found. */
	share: number;
	/**
	 * - whole: every word was heard, or as good as
	 * - gaps: some words were missing or different, or only a part was said
	 * - unclear: too few words were clear to say anything about the others
	 */
	verdict: "whole" | "gaps" | "unclear";
};

const HEARD = 0.65;
const UNHEARD = 0.3;
/** A word this close was clearly said. */
const CLEAR = 0.75;
/** What a sound in the middle of a word that does not belong there takes from its match. */
const STRAY = 0.6;
/**
 * Any two lines of Pāli share many sounds, so a recording is only judged when
 * clearly said words make up this much of the passage, or this much of what was
 * heard (someone who said only a part). In the trial clips, the right passage
 * came to 0.52 or more, and 99 in 100 other passages of the course to 0.34 or less.
 */
const ENOUGH = 0.5;
const ENOUGH_HEARD = 0.7;
/** Joined words count as the same when less than this share of the sounds differs. */
const ALMOST = 0.2;
/** Another word differs by at least this many sounds, and this share. Less is taken for rough spelling. */
const OTHER_SOUNDS = 1.8;
const OTHER_SHARE = 0.25;
/** A short word such as “ca” is too little sound to judge alone. */
const SHORT = 3;

/** How many sounds must change to turn one word into the other. */
function changes(a: string, b: string): number {
	let row = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + gap(a[i - 1], b[j - 1]));
		}
		row = next;
	}
	return row[b.length];
}

/**
 * Words with another word in their place. A wrong word often shares sounds with
 * the right one (sammāñāṇaṁ, sammāvācā), so the letters alone would let it by.
 * Only a word that stands between two clearly heard words counts, as then the
 * writing down can be trusted at that spot.
 */
function swapped(words: string[], heard: string): Map<number, string> {
	const heardWords = toRoman(heard).split(/[^\p{L}\p{M}]+/u).filter((word) => soundsOf(word));
	const want = words.map(soundsOf);
	const got = heardWords.map(soundsOf);
	const n = want.length;
	const m = got.length;

	// Line the words up. A few may be written together or apart.
	const PASS = 0.55;
	type Step = { cost: number; di: number; dj: number; apart: number };
	const table: Step[][] = Array.from({ length: n + 1 }, () => []);
	for (let i = n; i >= 0; i--) {
		for (let j = m; j >= 0; j--) {
			let best: Step = { cost: i === n && j === m ? 0 : Infinity, di: 0, dj: 0, apart: 0 };
			const take = (di: number, dj: number, own: number, apart = 0) => {
				const cost = own + table[i + di][j + dj].cost;
				if (cost < best.cost) best = { cost, di, dj, apart };
			};
			if (i < n) take(1, 0, PASS);
			if (j < m) take(0, 1, PASS);
			const pair = (di: number, dj: number) => {
				if (i + di > n || j + dj > m) return;
				const a = want.slice(i, i + di).join("").replace(/(.)\1+/g, "$1");
				const b = got.slice(j, j + dj).join("").replace(/(.)\1+/g, "$1");
				const apart = changes(a, b);
				const share = apart / Math.max(a.length, b.length, 1);
				// Joined words must match well. Otherwise anything could be joined to anything.
				if (di + dj === 2 || share < ALMOST) take(di, dj, share, apart);
			};
			for (const [di, dj] of [[1, 1], [1, 2], [1, 3], [2, 1], [3, 1]]) pair(di, dj);
			table[i][j] = best;
		}
	}

	const steps: (Step & { i: number; j: number })[] = [];
	for (let i = 0, j = 0; i < n || j < m; ) {
		const step = table[i][j];
		steps.push({ ...step, i, j });
		i += step.di;
		j += step.dj;
	}
	const clear = (step?: Step) => !step || (step.di > 0 && step.dj > 0 && step.apart < OTHER_SOUNDS);
	const found = new Map<number, string>();
	steps.forEach((step, at) => {
		if (step.di !== 1 || step.dj !== 1 || step.apart < OTHER_SOUNDS) return;
		const share = step.apart / Math.max(want[step.i].length, 1);
		if (share >= OTHER_SHARE && clear(steps[at - 1]) && clear(steps[at + 1])) found.set(step.i, heardWords[step.j]);
	});
	return found;
}

export function hear(passage: string, heard: string): Hearing {
	const words = passage.split(/[\s\p{Pd}\u2212]+/u).filter((word) => /\p{L}/u.test(word));
	const want: { sound: string; word: number; starts: boolean }[] = [];
	words.forEach((word, index) => {
		[...soundsOf(word)].forEach((sound, at) => {
			// Said together, “ayameva ariyo” has one “a” where the words meet.
			if (at === 0 && want.at(-1)?.sound === sound) return;
			want.push({ sound, word: index, starts: want.at(-1)?.word !== index });
		});
	});
	const got = soundsOf(heard);
	const n = want.length;
	const m = got.length;

	// Lowest cost from each point to the end, in two layers: 1 is inside a gap,
	// where sounds of the passage were not heard. People leave out whole words,
	// so a gap that begins and ends between words costs less than one that cuts
	// through them. Without that, a missing “sammāvācā” is spread over its
	// neighbours, which begin the same way.
	const SKIP = 0.6;
	const CUT = 0.5;
	const EXTRA = 0.45;
	const between = (i: number) => i >= n || want[i].starts;
	const layer = () => Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
	const cost = [layer(), layer()];
	const same = (i: number, j: number) => cost[0][i + 1][j + 1] + gap(want[i].sound, got[j]);
	const skip = (i: number, j: number) => cost[1][i + 1][j] + SKIP;
	const extra = (i: number, j: number) => cost[0][i][j + 1] + (i === 0 ? 0 : EXTRA);
	const cut = (i: number) => (between(i) ? 0.1 : CUT);
	// Anything before the beginning or after the end is free.
	for (let i = n - 1; i >= 0; i--) {
		for (let j = m; j >= 0; j--) {
			const said = j < m ? Math.min(same(i, j), extra(i, j)) : Infinity;
			// The gap layer depends only on later sounds of the passage, or on “said”.
			cost[1][i][j] = Math.min(skip(i, j), said + cut(i));
			cost[0][i][j] = Math.min(said, skip(i, j) + cut(i));
		}
	}

	const found = words.map(() => 0);
	const total = words.map(() => 0);
	const stray = words.map(() => 0);
	for (let i = 0, j = 0, inGap = 0; i < n; ) {
		const { sound, word } = want[i];
		const here = cost[inGap][i][j];
		const near = (value: number) => Math.abs(value - here) < 1e-9;
		const ends = inGap ? cut(i) : 0;
		if (j < m && near(same(i, j) + ends)) {
			total[word]++;
			found[word] += Math.max(0, 1 - gap(sound, got[j]));
			i++;
			j++;
			inGap = 0;
		} else if (j < m && near(extra(i, j) + ends)) {
			if (!want[i].starts) stray[word]++;
			j++;
			inGap = 0;
		} else {
			total[word]++;
			i++;
			inGap = 1;
		}
	}

	const share = n ? found.reduce((sum, value) => sum + value, 0) / n : 0;
	const match = words.map((_, index) => (total[index] ? Math.max(0, found[index] - stray[index] * STRAY) / total[index] : 1));
	const clear = total.reduce((sum, sounds, index) => (match[index] >= CLEAR && sounds > SHORT ? sum + sounds : sum), 0);
	const unclear = clear < n * ENOUGH && !(clear > 0 && clear >= m * ENOUGH_HEARD);
	const instead = unclear ? new Map<number, string>() : swapped(words, heard);
	const marked = words.map((word, index): HeardWord => {
		const other = instead.get(index);
		if (other) return { word, match: match[index], status: "other", instead: other };
		const value = match[index];
		let status: HeardWord["status"] = value >= HEARD ? "heard" : value <= UNHEARD ? "unheard" : "unsure";
		if (status === "unheard" && total[index] <= SHORT) {
			const beside = [match[index - 1], match[index + 1]].filter((each) => each !== undefined);
			if (!beside.some((each) => each <= UNHEARD)) status = "unsure";
		}
		return { word, match: value, status };
	});
	const verdict = unclear ? "unclear" : marked.some(({ status }) => status === "unheard" || status === "other") ? "gaps" : "whole";
	return { words: marked, share, verdict };
}
