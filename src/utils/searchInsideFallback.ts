/**
 * When titles and descriptions say little about a search, the search page asks
 * the server, which also reads the discourse texts. Nothing is downloaded
 * beyond the matches themselves.
 */

import type { SearchIndexDoc } from "./loadSearchIndexData";
import {
	compactDiscourseIdQuery,
	getParsedSearchTerms,
	normalizeForComparison,
	stripAnnotations,
	textContainsStrictWord,
	textContainsWholeWordNormalized,
	type ScoredResult,
} from "./searchRanking";

/** With this many good matches, a reader has enough to go on. */
const ENOUGH_GOOD_MATCHES = 3;
const MAX_RESULTS = 200;
/** Shortest word worth looking for inside the texts. */
const MIN_TERM_LEN = 3;

interface ServerHit {
	slug: string;
	title: string;
	description?: string;
	contentSnippet?: string;
	snippetParagraph?: number | null;
	score: number;
	matchType?: ScoredResult["matchType"];
	priority?: number;
	nonStopwordMatches?: number;
	referenceOnly?: boolean;
	volpage?: string;
	ptsMatch?: boolean;
}

/**
 * True when fewer than three discourses hold every searched word, whole, in
 * their title or description. `query` is normalized and has no `^` prefix.
 */
export function needsTextSearch(
	query: string,
	discourses: readonly ScoredResult[],
): boolean {
	if (compactDiscourseIdQuery(query)) return false;
	const wantedWords = query
		.split(/\s+/)
		.filter((word) => !word.startsWith("!"))
		.join(" ");
	const terms = getParsedSearchTerms(wantedWords).filter(
		({ term, isStopword }) => !isStopword && term.length >= MIN_TERM_LEN,
	);
	if (terms.length === 0) return false;
	let good = 0;
	for (const { item } of discourses) {
		// A page reference found its discourse already.
		if (item.ptsMatch === true) return false;
		const text = stripAnnotations(`${item.title ?? ""} ${item.description ?? ""}`);
		const plain = normalizeForComparison(text);
		const holdsAll = terms.every(({ term, exact }) =>
			exact
				? textContainsStrictWord(text, term, 0)
				: textContainsWholeWordNormalized(plain, term),
		);
		if (holdsAll && ++good >= ENOUGH_GOOD_MATCHES) return false;
	}
	return true;
}

/** Discourse matches from the server, on the page's own record of each. */
export async function searchTextsOnServer(
	query: string,
	docs: readonly SearchIndexDoc[],
	options: { references: boolean; signal: AbortSignal },
): Promise<ScoredResult[]> {
	const params = new URLSearchParams({
		q: query,
		categories: "false",
		limit: String(MAX_RESULTS),
	});
	if (options.references) params.set("references", "true");
	const res = await fetch(`/api/search?${params}`, { signal: options.signal });
	if (!res.ok) throw new Error(`Text search failed: ${res.status}`);
	const body = (await res.json()) as { results?: ServerHit[] };
	const hits = body.results ?? [];
	const wanted = new Set(hits.map((hit) => hit.slug));
	const known = new Map(
		docs.filter((doc) => wanted.has(doc.slug)).map((doc) => [doc.slug, doc]),
	);
	return hits.map((hit) => ({
		type: "discourse",
		score: hit.score,
		item: { ...hit, ...known.get(hit.slug), ...matchFields(hit) },
		matchType: hit.matchType,
		priority: hit.priority,
		nonStopwordMatches: hit.nonStopwordMatches,
		contentSnippet: hit.contentSnippet,
	}));
}

/** What the match itself adds to a discourse's record. */
function matchFields(hit: ServerHit) {
	return {
		contentSnippet: hit.contentSnippet,
		snippetParagraph: hit.snippetParagraph,
		referenceOnly: hit.referenceOnly,
	};
}
