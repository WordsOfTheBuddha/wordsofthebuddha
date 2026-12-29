/**
 * Client entry for the bottom-drawer encyclopedia link. Importing this module
 * pulls the small generated word addresses; BottomDrawer loads it lazily.
 */

import data from "../../generated/word-addresses.json";
import { automationKeyForText } from "./encyclopediaKey";
import {
	renderDrawerEncyclopediaLink,
	resolveEncyclopediaDrawerLink,
} from "./encyclopediaPopoverLink";
import { wordAddresses } from "./wordAddresses";

/**
 * A gloss without a headword of its own links to a search. A dictionary word
 * without one gets no link: most have none, and the search finds nothing.
 */
export function buildEncyclopediaDrawerLinkHtml(
	terms: string[],
	{ entriesOnly = false } = {},
): string | null {
	const link = resolveEncyclopediaDrawerLink(terms, wordAddresses);
	if (!link || (entriesOnly && !link.direct)) return null;
	return renderDrawerEncyclopediaLink(link);
}

/**
 * Words on this site that begin with what was typed, the exact one first, then
 * the shortest. The addresses carry no accents, so the names come from a file
 * of their own, fetched with the first search.
 */
export async function encyclopediaNamesStartingWith(
	typed: string,
	limit = 6,
): Promise<{ name: string; href: string }[]> {
	const key = automationKeyForText(typed);
	if (!key || key.length < 2) return [];
	const names: Record<string, string> = await import(
		"../../generated/word-names.json"
	).then(
		(file) => file.default,
		() => ({}),
	);
	return [...data.own, ...Object.keys(data.pages)]
		.filter((norm) => norm.startsWith(key))
		.sort((a, b) => a.length - b.length || a.localeCompare(b))
		.slice(0, limit)
		.map((norm) => ({ name: names[norm] ?? norm, href: wordAddresses.href(norm) }));
}
