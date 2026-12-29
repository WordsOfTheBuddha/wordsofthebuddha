/**
 * Client entry for the bottom-drawer encyclopedia link. Importing this module
 * pulls the small generated word addresses; BottomDrawer loads it lazily.
 */

import {
	renderDrawerEncyclopediaLink,
	resolveEncyclopediaDrawerLink,
} from "./encyclopediaPopoverLink";
import { wordAddresses } from "./wordAddresses";

export function buildEncyclopediaDrawerLinkHtml(
	terms: string[],
): string | null {
	const link = resolveEncyclopediaDrawerLink(terms, wordAddresses);
	return link ? renderDrawerEncyclopediaLink(link) : null;
}
