/** Rows for "Where to start" and the discourse list on `/on/<slug>`. */

import { collectionName, collectionRank, discourseCollection } from "./encyclopedia";

export interface EntryListRow {
	id: string;
	title: string;
	/** Plain text: links in a summary are reduced to their words. */
	description?: string;
	/** The hand-written line beside a pick. */
	note?: string;
	/** A reference translation rather than one of the site's own. */
	reference?: boolean;
}

/** Hand picks shown before the reader asks for the rest. */
export const START_SHOWN = 6;

/**
 * Up to eight picks show together, so a button never hides only one or two.
 * A longer list shows six and keeps the rest, notes included, right below.
 */
export function splitStart<T>(rows: readonly T[]): { shown: T[]; rest: T[] } {
	const cut = rows.length <= START_SHOWN + 2 ? rows.length : START_SHOWN;
	return { shown: rows.slice(0, cut), rest: rows.slice(cut) };
}

export function plainSummary(text: string | undefined): string {
	return (text ?? "")
		.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
		.replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1")
		.replace(/\s+/g, " ")
		.trim();
}

export interface EntryListGroup {
	id: string;
	name: string;
	rows: EntryListRow[];
}

/** Rows under their collection, in canon order. */
export function groupRows(rows: readonly EntryListRow[]): EntryListGroup[] {
	const groups = new Map<string, EntryListRow[]>();
	const sorted = [...rows].sort(
		(a, b) =>
			collectionRank(a.id) - collectionRank(b.id) ||
			a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" }),
	);
	for (const row of sorted) {
		const id = discourseCollection(row.id);
		groups.set(id, [...(groups.get(id) ?? []), row]);
	}
	return [...groups].map(([id, list]) => ({
		id,
		name: collectionName(id),
		rows: list,
	}));
}
