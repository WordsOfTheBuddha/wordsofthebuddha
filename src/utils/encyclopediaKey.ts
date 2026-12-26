/**
 * Diacritic-folded key shared by the encyclopedia indexer and the client-side
 * bottom-drawer link resolver. Kept separate from encyclopedia.ts so the
 * browser never pulls in filesystem/markdown helpers.
 */

import { normalizeForComparison } from "./searchRanking";

/** Diacritic-folded key used for headwords and gloss-sense identity. */
export function automationKeyForText(value: string): string {
	return normalizeForComparison(value.replace(/\s+/g, " ").trim());
}
