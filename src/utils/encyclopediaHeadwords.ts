/**
 * One headword for the written forms of a word. Glosses bracket the Pāli as it
 * suits the passage, so [dhammesu] and [ariya + aṭṭhaṅgika + magga] would each
 * open an entry of their own. No file or markdown imports here.
 */

import { encyclopediaVariants, separateWords } from "../data/encyclopediaVariants";
import { automationKeyForText } from "./encyclopediaKey";

/** Same key for "pañca + bala", "pañca bala" and "pañcabalā". */
export function joinedKey(value: string): string {
	return automationKeyForText(value).replace(/[\s+]+/g, "");
}

const headwordByKey = new Map<string, string>();
for (const [headword, forms] of Object.entries(encyclopediaVariants)) {
	for (const form of [headword, ...forms]) {
		headwordByKey.set(joinedKey(form), headword);
	}
}

/** The listed headword for a written form, in Pāli. */
export function listedHeadword(form: string): string | undefined {
	return headwordByKey.get(joinedKey(form));
}

/**
 * The key each written form is filed under. Forms come from the list first;
 * after that, forms that differ only in spacing share one key: the one written
 * without "+", then the most used.
 */
export function headwordNorms(
	uses: ReadonlyMap<string, number>,
): Map<string, string> {
	const groups = new Map<string, string[]>();
	for (const norm of uses.keys()) {
		const key = joinedKey(norm);
		groups.set(key, [...(groups.get(key) ?? []), norm]);
	}
	const filed = new Map<string, string>();
	for (const group of groups.values()) {
		const listed = listedHeadword(group[0]!);
		const [best] = [...group].sort(
			(a, b) =>
				Number(a.includes("+")) - Number(b.includes("+")) ||
				(uses.get(b) ?? 0) - (uses.get(a) ?? 0) ||
				a.localeCompare(b),
		);
		const target = listed ? automationKeyForText(listed) : best!;
		for (const norm of group) filed.set(norm, target);
	}
	return filed;
}

const joinedIndex = new WeakMap<object, Map<string, string>>();

/** The entry that holds a written form, so the address of an old form still opens it. */
export function findHeadwordNorm(
	form: string,
	entries: Record<string, unknown>,
): string | null {
	const norm = automationKeyForText(form);
	if (Object.hasOwn(entries, norm)) return norm;
	const listed = listedHeadword(form);
	if (listed) {
		const target = automationKeyForText(listed);
		if (Object.hasOwn(entries, target)) return target;
	}
	let index = joinedIndex.get(entries);
	if (!index) {
		index = new Map(Object.keys(entries).map((key) => [joinedKey(key), key]));
		joinedIndex.set(entries, index);
	}
	return index.get(joinedKey(form)) ?? null;
}

/** Endings that only a case, a number or a quotation gives, longest first. */
const CASE_ENDINGS = [
	"asmim", "anam", "inam", "unam", "assa", "amhi", "anti", "ani", "ini", "uni",
	"aya", "ena", "ina", "una", "esu", "isu", "usu", "ehi", "ihi", "uhi", "ayo",
	"iyo", "iya", "ato", "am", "im", "um", "e", "o",
];
const VERB_ENDINGS = ["ayanti", "ayati", "eyya", "enti", "anti", "eti", "ati"];

function dropEnding(word: string, endings: readonly string[]): string {
	const ending = endings.find(
		(end) => word.endsWith(end) && word.length - end.length >= 3,
	);
	return ending ? word.slice(0, -ending.length) : word;
}

const words = (norm: string) => norm.split(/[\s+]+/).filter(Boolean);
/** Without the final vowel, so dhamma and dhammā + su meet. */
const stem = (word: string) => word.replace(/[aeiou]$/, "");
const caseStem = (norm: string) =>
	words(norm).map((word) => stem(dropEnding(word, CASE_ENDINGS))).join("");
const looseStem = (norm: string) =>
	words(norm)
		.map((word) => stem(dropEnding(dropEnding(word, VERB_ENDINGS), CASE_ENDINGS)))
		.join("")
		.replace(/v/g, "b")
		.replace(/(.)\1/g, "$1");

const separate = new Set(
	separateWords.flatMap((group) =>
		group.flatMap((a) => group.map((b) => `${joinedKey(a)}|${joinedKey(b)}`)),
	),
);

/**
 * Entries that look like one word: they differ only in a case ending, or they
 * share an English word and differ in ending or a doubled letter. Pairs listed
 * as separate words are left out.
 */
export function possibleDoubles(
	entries: Iterable<{ norm: string; pali: string; labels: readonly string[] }>,
): Array<[string, string]> {
	const byStem = new Map<string, Array<{ norm: string; pali: string; heads: Set<string> }>>();
	for (const entry of entries) {
		const item = {
			norm: entry.norm,
			pali: entry.pali,
			heads: new Set(
				entry.labels.map((label) => automationKeyForText(label).replace(/s$/, "")),
			),
		};
		const key = looseStem(entry.norm);
		byStem.set(key, [...(byStem.get(key) ?? []), item]);
	}
	const pairs: Array<[string, string]> = [];
	for (const group of byStem.values()) {
		for (const [at, a] of group.entries()) {
			for (const b of group.slice(at + 1)) {
				if (separate.has(`${joinedKey(a.norm)}|${joinedKey(b.norm)}`)) continue;
				const sameHead = [...a.heads].some((head) => b.heads.has(head));
				const inCase = (norm: string) =>
					words(norm).some((word) => dropEnding(word, CASE_ENDINGS) !== word);
				const sameStem =
					caseStem(a.norm) === caseStem(b.norm) && inCase(a.norm) !== inCase(b.norm);
				if (sameHead || sameStem) pairs.push([a.pali, b.pali]);
			}
		}
	}
	return pairs;
}
