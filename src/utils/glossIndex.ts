/**
 * The compact gloss list used by suggestions, search and the encyclopedia
 * index. Safe in the browser: no file or markdown imports.
 */

import { normalizeForComparison } from "./searchRanking";
import { wordHref } from "./wordAddress";

/** `norm`, Pāli headword, English label, discourses, slug of its own page, other written forms. */
export type GlossRow = [
	norm: string,
	pali: string,
	label: string,
	discourses: number,
	page: string,
	forms?: string,
	/** The page that holds this word, when it has none of its own. */
	heldBy?: string,
];

export interface GlossIndexFile {
	version: 1;
	glosses: GlossRow[];
}

/** Shortest typed text that matches the start of a longer word. */
const MIN_PREFIX_LEN = 4;

/** Lower case, no diacritics, punctuation as spaces. */
export function glossKey(value: string): string {
	return normalizeForComparison(value)
		.replace(/['’`]/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

/** Keys for the headword and its other written forms. */
export function glossPaliKeys(row: GlossRow): string[] {
	return [row[1], ...(row[5] ? row[5].split(", ") : [])].map(glossKey);
}

interface KeyedRow {
	row: GlossRow;
	/** The headword and its other written forms. */
	palis: string[];
	label: string;
}
const keyed = new WeakMap<readonly GlossRow[], KeyedRow[]>();

function keyedRows(rows: readonly GlossRow[]): KeyedRow[] {
	let list = keyed.get(rows);
	if (!list) {
		list = rows.map((row) => ({
			row,
			palis: glossPaliKeys(row),
			label: glossKey(row[2]),
		}));
		keyed.set(rows, list);
	}
	return list;
}

const byUse = (a: GlossRow, b: GlossRow) => b[3] - a[3];

export function glossHref(row: GlossRow): string {
	return wordHref(row[0], row[6]);
}

/** The English label, unless it only repeats the headword. */
export function glossLabel(row: GlossRow): string {
	return row[2] && row[2] !== row[1] ? row[2] : "";
}

/**
 * Glosses for the suggestion list. Only the Pāli word itself counts as exact,
 * because many words share an English one.
 */
export function matchGlosses(
	query: string,
	rows: readonly GlossRow[],
): { exact: GlossRow[]; longer: GlossRow[] } {
	const key = glossKey(query);
	const exact: GlossRow[] = [];
	const longer: GlossRow[] = [];
	if (!key) return { exact, longer };
	for (const { row, palis, label } of keyedRows(rows)) {
		if (palis.includes(key)) exact.push(row);
		else if (
			key.length >= MIN_PREFIX_LEN &&
			(palis.some((pali) => pali.startsWith(key)) || label.startsWith(key))
		) {
			longer.push(row);
		}
	}
	return { exact: exact.sort(byUse), longer: longer.sort(byUse) };
}

/** Glosses for a search: the word itself first, then the most used. */
export function searchGlosses(
	query: string,
	rows: readonly GlossRow[],
): GlossRow[] {
	const key = glossKey(query);
	if (key.length < 2) return [];
	const exact: GlossRow[] = [];
	const rest: GlossRow[] = [];
	for (const { row, palis, label } of keyedRows(rows)) {
		if (palis.includes(key)) exact.push(row);
		else if (
			key.length >= 3 &&
			[...palis, label].some((text) => ` ${text}`.includes(` ${key}`))
		) {
			rest.push(row);
		}
	}
	return [...exact.sort(byUse), ...rest.sort(byUse)];
}
