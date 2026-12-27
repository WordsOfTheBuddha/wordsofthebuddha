/** Server read of the lists behind the encyclopedia index. */

import type { EntryIndexFile } from "../types/entryIndex";
import type { EntryIndexData } from "./entryIndexList";
import type { GlossIndexFile } from "./glossIndex";
import { readJsonFromDisk } from "./loadSearchIndexData.server";

let cache: Promise<EntryIndexData> | null = null;

async function read(): Promise<EntryIndexData> {
	const [index, glosses] = await Promise.all([
		readJsonFromDisk<EntryIndexFile>("entry-index.json"),
		readJsonFromDisk<GlossIndexFile>("gloss-index.json"),
	]);
	if (!index || !glosses) {
		console.error("encyclopedia index: lists are missing; run gen:entry-pages");
	}
	return {
		pages: index?.pages ?? [],
		glossTexts: index?.glossTexts ?? {},
		glosses: glosses?.glosses ?? [],
	};
}

/** Read once per process in production; the lists only change with a build. */
export function readEntryIndexData(): Promise<EntryIndexData> {
	if (!import.meta.env?.PROD) return read();
	cache ??= read();
	return cache;
}
