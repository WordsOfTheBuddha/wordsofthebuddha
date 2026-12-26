/** Read path for generated/entry-pages.json (build and dev only, not client). */

import { readFileSync, statSync } from "node:fs";
import { getIndexFilePath } from "./loadSearchIndexData.server";
import type { EntryPage, EntryPagesFile } from "../types/entryPage";

const EMPTY: EntryPage = { passages: [], start: [] };

let cache: { stamp: number; pages: EntryPagesFile["pages"] } | null = null;

/**
 * The generated part of `/on/<slug>`. Without the file the page still renders:
 * meaning, connections, hand picks, and the full list.
 */
export function getEntryPage(slug: string): EntryPage {
	const filePath = getIndexFilePath("entry-pages.json");
	if (!filePath) return EMPTY;
	const stamp = statSync(filePath).mtimeMs;
	if (cache?.stamp !== stamp) {
		const file = JSON.parse(readFileSync(filePath, "utf8")) as EntryPagesFile;
		cache = { stamp, pages: file.pages };
	}
	return cache.pages[slug] ?? EMPTY;
}
