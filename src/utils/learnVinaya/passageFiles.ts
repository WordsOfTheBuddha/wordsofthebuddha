import { byReference, parsePassage, type Passage } from "./passages";

/**
 * The files are read only here. They stand outside src/content/en, so none of the
 * indexes, counts, suggestions or sitemaps that are built from that folder can
 * pick up a draft.
 */
const files = import.meta.glob<string>("../../content/vinaya/*.md", {
	query: "?raw",
	import: "default",
	eager: true,
});

export const PASSAGES: Passage[] = Object.entries(files)
	.map(([path, text]) => parsePassage(path.split("/").pop()!.replace(/\.md$/, ""), text))
	.sort(byReference);

/** The ones that this site has no page for yet. */
export const DRAFTS: Passage[] = PASSAGES.filter(({ site }) => !site);
