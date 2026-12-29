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

export function buildEncyclopediaDrawerLinkHtml(
	terms: string[],
): string | null {
	const link = resolveEncyclopediaDrawerLink(terms, knownNorms);
	return link ? renderDrawerEncyclopediaLink(link) : null;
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
