/**
 * The compact gloss list used by suggestions, search and the encyclopedia
 * index. Safe in the browser: no file or markdown imports.
 */

import { normalizeForComparison } from "./searchRanking";

/** `norm`, Pāli headword, English label, discourses, slug of its own page. */
export type GlossRow = [
	norm: string,
	pali: string,
	label: string,
	discourses: number,
	page: string,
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

interface KeyedRow {
	row: GlossRow;
	pali: string;
	label: string;
}
const keyed = new WeakMap<readonly GlossRow[], KeyedRow[]>();

function keyedRows(rows: readonly GlossRow[]): KeyedRow[] {
	let list = keyed.get(rows);
	if (!list) {
		list = rows.map((row) => ({
			row,
			pali: glossKey(row[1]),
			label: glossKey(row[2]),
		}));
		keyed.set(rows, list);
	}
	return list;
}

const byUse = (a: GlossRow, b: GlossRow) => b[3] - a[3];

export function glossHref(row: GlossRow): string {
	return `/encyclopedia/${encodeURIComponent(row[0])}`;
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
	for (const { row, pali, label } of keyedRows(rows)) {
		if (pali === key) exact.push(row);
		else if (
			key.length >= MIN_PREFIX_LEN &&
			(pali.startsWith(key) || label.startsWith(key))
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
	for (const { row, pali, label } of keyedRows(rows)) {
		if (pali === key) exact.push(row);
		else if (
			key.length >= 3 &&
			(` ${pali}`.includes(` ${key}`) || ` ${label}`.includes(` ${key}`))
		) {
			rest.push(row);
		}
	}
	return [...exact.sort(byUse), ...rest.sort(byUse)];
}
