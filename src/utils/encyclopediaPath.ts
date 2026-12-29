/** Old `/encyclopedia` addresses. No filesystem imports: safe in middleware. */

import { entryIndexHref, entryIndexQueryFromParams } from "./entryIndexList";
import type { WordAddressBook } from "./wordAddress";

/** `encylopedia` is the one-letter misspelling that was landing on search. */
const ENCYCLOPEDIA_PREFIX = /^(?:encyclopedia|encylopedia)$/i;

/**
 * Where an old `/encyclopedia` address leads now, or null for any other path.
 * Words went to `/on/<word>`, and the index went to Discover. Directory indexes
 * (`/encyclopedia/chanda/index.html`) and other letter case are followed too.
 */
export function encyclopediaRedirect(
	pathname: string,
	params: URLSearchParams,
	words: Pick<WordAddressBook, "norm" | "href">,
	/** The `/on/` page of a name that is not a word. */
	findPage: (name: string) => string | undefined = () => undefined,
): string | null {
	const bare = pathname
		.replace(/\/index\.html\/*$/i, "")
		.replace(/\.html\/*$/i, "");
	const [prefix = "", raw = "", ...rest] = bare.split("/").filter(Boolean);
	if (!ENCYCLOPEDIA_PREFIX.test(prefix)) return null;
	if (!raw || rest.length > 0) return entryIndexHref(entryIndexQueryFromParams(params));
	let name = raw;
	try {
		name = decodeURIComponent(raw);
	} catch {
		/* keep the raw segment */
	}
	name = name.trim();
	const norm = words.norm(name);
	if (norm) return words.href(norm);
	return findPage(name) ?? entryIndexHref({ kind: "word", q: name });
}
