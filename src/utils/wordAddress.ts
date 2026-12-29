/**
 * Where each Pāli word lives under `/on/`. Safe in the browser and in
 * middleware: no file or content imports.
 *
 * A word has a page of its own unless a topic, quality, person or simile
 * already answers to its name. Then it is a section of that page.
 */

export interface WordAddresses {
	/** Words with a page of their own. */
	own: string[];
	/** Words told on another page: word to the slug of that page. */
	pages: Record<string, string>;
	/** Other written forms: form to headword. */
	forms: Record<string, string>;
}

/** `ceto + vimutti` and `ceto vimutti` as one URL segment. */
export function wordSlug(norm: string): string {
	return norm
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

/** The id of a word's section on the page that holds it. */
export function wordSectionId(norm: string): string {
	return `pali-${wordSlug(norm)}`;
}

/** The address of a word, given the page that holds it, if one does. */
export function wordHref(norm: string, page?: string): string {
	return page ? `/on/${page}#${wordSectionId(norm)}` : `/on/${wordSlug(norm)}`;
}

/** The slug of the word a `/on/` link names, for a link made by `wordHref`. */
export function wordSlugOfHref(href: string): string {
	const [path = "", hash = ""] = href.split("#");
	if (hash.startsWith("pali-")) return hash.slice("pali-".length);
	return path.split("?")[0]!.split("/").filter(Boolean).pop() ?? "";
}

export interface WordAddressBook {
	/** The headword for a word, one of its written forms, or its slug. */
	norm(name: string): string | undefined;
	/** The word whose own page is at `/on/<slug>`. */
	ownWord(slug: string): string | undefined;
	/** The page that holds this word, when it has none of its own. */
	pageOf(norm: string): string | undefined;
	/** Address of a known word. */
	href(norm: string): string;
}

export function wordAddressBook(data: WordAddresses): WordAddressBook {
	const known = new Set([...data.own, ...Object.keys(data.pages)]);
	const ownBySlug = new Map(data.own.map((norm) => [wordSlug(norm), norm]));
	const bySlug = new Map<string, string>();
	for (const [form, norm] of Object.entries(data.forms)) bySlug.set(wordSlug(form), norm);
	for (const norm of known) bySlug.set(wordSlug(norm), norm);
	const pageOf = (norm: string) =>
		Object.hasOwn(data.pages, norm) ? data.pages[norm] : undefined;
	const norm = (name: string): string | undefined => {
		const key = name.trim().toLowerCase();
		if (known.has(key)) return key;
		if (Object.hasOwn(data.forms, key)) return data.forms[key];
		const slug = wordSlug(key);
		// "ceto vimutti" for cetovimutti.
		return bySlug.get(slug) ?? bySlug.get(slug.replace(/-/g, ""));
	};
	return {
		norm,
		ownWord: (slug) => ownBySlug.get(slug),
		pageOf,
		href: (word) => wordHref(word, pageOf(word)),
	};
}
