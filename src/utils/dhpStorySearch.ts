/**
 * Pure, data-free search & normalization helpers for Dhammapada Illustrated Stories.
 *
 * Kept separate from `dhpStories.ts` (which statically imports all 26 chapter JSONs)
 * so client-side `<script>` bundles can import `matchesDhpStoryQuery` without pulling
 * commentary JSON into client JavaScript.
 */

const GLOSS_RE = /\|([^:|]+)::[^|]*\|/g;
const COMBINING_MARKS_RE = /\p{M}/gu;
const DASHES_RE = /[–—]/g;
const PUNCTUATION_RE = /[;:,."'“”‘’!?()[\]{}/\\*`~]/g;

/**
 * Strip inline gloss annotations (`|term::gloss|` → `term`), fold Pāli diacritics
 * to plain ASCII (`sāre` → `sare`, `maṭṭakuṇḍalī` → `mattakundali`), lowercase,
 * and normalize punctuation/whitespace.
 */
export function normalizeDhpSearchText(text: string): string {
	return text
		.replace(GLOSS_RE, "$1")
		.normalize("NFD")
		.replace(COMBINING_MARKS_RE, "")
		.toLowerCase()
		.replace(DASHES_RE, "-")
		.replace(PUNCTUATION_RE, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Split a Dhammapada chapter markdown body (`src/content/{pli,en}/dhp/dhp*.md*`)
 * keyed by `#### <verseNumber>` headings into plain text per verse number.
 */
export function extractDhpVersesFromMarkdown(
	markdownBody: string,
): Map<number, string> {
	const verses = new Map<number, string>();
	if (!markdownBody) return verses;

	let currentVerse: number | null = null;
	let buffer: string[] = [];

	const flush = () => {
		if (currentVerse !== null) {
			const joined = buffer.join(" ").replace(/\s+/g, " ").trim();
			if (joined) verses.set(currentVerse, joined);
		}
		buffer = [];
	};

	for (const rawLine of markdownBody.split(/\r?\n/)) {
		const headingMatch = rawLine.match(/^####\s+(\d+)\b(.*)$/);
		if (headingMatch) {
			flush();
			currentVerse = Number(headingMatch[1]);
			const trailing = headingMatch[2].trim();
			if (trailing) buffer.push(trailing);
			continue;
		}
		if (currentVerse !== null) {
			const trimmed = rawLine.trim();
			if (trimmed) buffer.push(trimmed);
		}
	}
	flush();
	return verses;
}

/**
 * Match a raw user filter query against a pre-normalized story search haystack.
 * Every whitespace-separated token in the normalized query must appear in the haystack.
 */
export function matchesDhpStoryQuery(
	normalizedHaystack: string,
	rawQuery: string,
): boolean {
	const normalizedQuery = normalizeDhpSearchText(rawQuery);
	if (!normalizedQuery) return true;
	const tokens = normalizedQuery.split(" ");
	return tokens.every((token) => normalizedHaystack.includes(token));
}
