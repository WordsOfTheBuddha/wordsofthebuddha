/**
 * Client entry for the bottom-drawer encyclopedia link. Importing this module
 * pulls the small generated norms manifest; BottomDrawer loads it lazily.
 */

import norms from "../../generated/encyclopedia-norms.json";
import { automationKeyForText } from "./encyclopediaKey";
import { encyclopediaPath } from "./encyclopediaPath";
import {
	renderDrawerEncyclopediaLink,
	resolveEncyclopediaDrawerLink,
} from "./encyclopediaPopoverLink";

const knownNorms = new Set<string>(norms as string[]);

/**
 * A gloss without a headword of its own links to a search. A dictionary word
 * without one gets no link: most have none, and the search finds nothing.
 */
export function buildEncyclopediaDrawerLinkHtml(
	terms: string[],
	{ entriesOnly = false } = {},
): string | null {
	const link = resolveEncyclopediaDrawerLink(terms, knownNorms);
	if (!link || (entriesOnly && !link.direct)) return null;
	return renderDrawerEncyclopediaLink(link);
}

/**
 * Encyclopedia headwords that begin with what was typed, the exact one first,
 * then the shortest. Headwords in the manifest carry no accents.
 */
export function encyclopediaNamesStartingWith(
	typed: string,
	limit = 6,
): { name: string; href: string }[] {
	const key = automationKeyForText(typed);
	if (!key || key.length < 2) return [];
	return (norms as string[])
		.filter((norm) => norm.startsWith(key))
		.sort((a, b) => a.length - b.length || a.localeCompare(b))
		.slice(0, limit)
		.map((norm) => ({ name: norm, href: encyclopediaPath(norm) }));
}
