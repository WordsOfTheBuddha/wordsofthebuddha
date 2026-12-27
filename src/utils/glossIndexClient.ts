/** Browser loaders for the gloss list and the index texts, fetched once each. */

import type { EntryIndexFile } from "../types/entryIndex";
import type { GlossIndexFile, GlossRow } from "./glossIndex";

let glossRows: readonly GlossRow[] = [];
let glossPromise: Promise<readonly GlossRow[]> | null = null;
let indexPromise: Promise<EntryIndexFile> | null = null;

async function fetchJson<T>(url: string): Promise<T> {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
	return (await res.json()) as T;
}

/** Glosses loaded so far; empty until `loadGlosses` resolves. */
export function loadedGlosses(): readonly GlossRow[] {
	return glossRows;
}

export function loadGlosses(): Promise<readonly GlossRow[]> {
	glossPromise ??= fetchJson<GlossIndexFile>("/gloss-index.json")
		.then((file) => (glossRows = file.glosses ?? []))
		.catch((error) => {
			glossPromise = null;
			throw error;
		});
	return glossPromise;
}

export function loadEntryIndex(): Promise<EntryIndexFile> {
	indexPromise ??= fetchJson<EntryIndexFile>("/entry-index.json").catch((error) => {
		indexPromise = null;
		throw error;
	});
	return indexPromise;
}
