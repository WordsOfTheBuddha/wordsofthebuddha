/**
 * Client entry for the bottom-drawer encyclopedia link. Importing this module
 * pulls the small generated norms manifest; BottomDrawer loads it lazily.
 */

import norms from "../../generated/encyclopedia-norms.json";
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
