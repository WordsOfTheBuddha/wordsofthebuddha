/**
 * Encyclopedia links inside the bottom-drawer popovers (gloss tooltips and
 * Pāli dictionary lookups). Pure helpers only — the generated norms manifest
 * is loaded by encyclopediaPopoverLinkClient.ts so tests stay filesystem-free.
 */

import { entryIndexHref } from "./entryIndexList";
import type { WordAddressBook } from "./wordAddress";
import { automationKeyForText } from "./encyclopediaKey";

export interface EncyclopediaDrawerLink {
	href: string;
	/** True when the term resolved to its own page, or its section of another. */
	direct: boolean;
	/** The candidate term the link was built from. */
	term: string;
}

/** Split the trailing `[pāli]` tooltip annotation (comma-separated) into terms. */
export function tooltipEncyclopediaTerms(
	paliTerm: string | null | undefined,
	primaryText: string | null | undefined,
): string[] {
	const rawPali = (paliTerm ?? "").trim();
	if (rawPali) {
		const terms = rawPali
			.split(",")
			.map((part) => part.trim())
			.filter((part) => part.length > 0);
		if (terms.length > 0) return terms;
	}
	const fallback = (primaryText ?? "").replace(/\s+/g, " ").trim();
	return fallback ? [fallback] : [];
}

/**
 * Resolve the encyclopedia destination for candidate terms, trying each in
 * order. The first direct headword match wins; otherwise the first term drives
 * the word list so the link never lands on a 404.
 */
export function resolveEncyclopediaDrawerLink(
	terms: string[],
	words: Pick<WordAddressBook, "norm" | "href">,
): EncyclopediaDrawerLink | null {
	const cleaned = terms
		.map((term) => term.replace(/\s+/g, " ").trim())
		.filter((term) => term.length > 0);
	if (cleaned.length === 0) return null;

	for (const term of cleaned) {
		const norm = words.norm(automationKeyForText(term));
		if (norm) {
			return { href: words.href(norm), direct: true, term };
		}
	}

	const term = cleaned[0];
	return {
		href: entryIndexHref({ kind: "word", q: term }),
		direct: false,
		term,
	};
}

function escapeAttribute(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

const ENCYCLOPEDIA_ICON = `<svg class="enc-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 7.2C10.3 6 8.1 5.3 5.8 5.3H4v13h1.8c2.3 0 4.5.7 6.2 1.9 1.7-1.2 3.9-1.9 6.2-1.9H20v-13h-1.8c-2.3 0-4.5.7-6.2 1.9Z"/><path d="M12 7.2v13"/></svg>`;

/**
 * Header pill markup shared by the gloss and dictionary drawers. Desktop
 * shows the book icon + label; phones show the icon alone with the same
 * accessible name. Direct matches open the inline reader, search fallbacks
 * keep their normal navigation.
 */
export function renderDrawerEncyclopediaLink(
	link: EncyclopediaDrawerLink,
): string {
	const action = link.direct
		? `Open the entry on ${link.term}`
		: `Search the Pāli words for ${link.term}`;
	return `<a class="drawer-encyclopedia-link" href="${escapeAttribute(link.href)}" data-encyclopedia-direct="${link.direct ? "true" : "false"}" aria-label="${escapeAttribute(action)}" title="More on this word">${ENCYCLOPEDIA_ICON}<span class="enc-label-full">More on this word</span><span class="enc-arrow" aria-hidden="true">→</span></a>`;
}
