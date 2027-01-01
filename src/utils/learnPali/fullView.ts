/**
 * The grove, its map and the road between two groves over the whole page, and over the whole screen
 * where the browser allows it. It is one choice for all of them, so it is kept on the page itself.
 */
import { button, icon } from "./groveMenus";

const FULL = "lp-full";
const changed = new Set<() => void>();
let isHeard = false;

export const isFull = (): boolean => document.documentElement.classList.contains(FULL);

export function turnFull(full: boolean): void {
	document.documentElement.classList.toggle(FULL, full);
	if (full) document.documentElement.requestFullscreen?.().catch(() => {});
	else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
	for (const tell of changed) tell();
}

/** `tell` is called whenever it was turned on or off, until the function that comes back is called. */
export function onFull(tell: () => void): () => void {
	// Escape and the phone's own way back leave the full screen without asking the page.
	if (!isHeard) {
		isHeard = true;
		document.addEventListener("fullscreenchange", () => {
			if (!document.fullscreenElement && isFull()) turnFull(false);
		});
	}
	changed.add(tell);
	return () => changed.delete(tell);
}

/** The way out, for the map and the road. It is only there while they fill the screen. */
export function leaveFull(): HTMLButtonElement {
	const out = button(icon("small"), "lp-field-tool lp-leave-full", () => turnFull(false));
	out.title = "Leave full screen";
	out.setAttribute("aria-label", out.title);
	return out;
}
