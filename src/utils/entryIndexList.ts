/**
 * The index on Discover: one filterable list for qualities and topics,
 * persons, similes, and Pāli words. The server and the browser share the query
 * and the markup, so the page reads the same with or without scripts.
 */

import type { EntryIndexFile, EntryIndexPage } from "../types/entryIndex";
import {
	QUALITY_SIDE,
	QUALITY_SIDES,
	renderSideMark,
	type QualitySide,
} from "./qualitySide";
import { glossHref, glossKey, glossLabel, glossPaliKeys, type GlossRow } from "./glossIndex";

export const INDEX_KINDS = ["theme", "person", "simile", "word"] as const;
export type IndexKind = (typeof INDEX_KINDS)[number];

export const INDEX_PAGE_SIZE = 30;
/** The index is a section of Discover. */
export const INDEX_ANCHOR = "browse";

/** Each list in full on one page, with what the short rows leave out. */
export const FULL_LIST: Partial<Record<IndexKind, { href: string; label: string }>> = {
	theme: { href: "/qualities", label: "See how they connect" },
	person: { href: "/person", label: "See everyone with their discourses" },
	simile: { href: "/simile", label: "See them all with their discourses" },
};

export const KIND_NAME: Record<IndexKind, string> = {
	theme: "Qualities & Topics",
	person: "Persons",
	simile: "Similes",
	word: "Words",
};

export const KIND_ABOUT: Record<IndexKind, string> = {
	theme: "The main subjects of the teachings, each with a passage and where to start.",
	person: "The people who appear in the discourses.",
	simile: "The images used in the discourses, each opening with its passage.",
	word: "Pāli words, what they mean, and where they occur. The most used come first.",
};

export interface EntryIndexData {
	pages: readonly EntryIndexPage[];
	glossTexts: EntryIndexFile["glossTexts"];
	glosses: readonly GlossRow[];
}

export interface EntryIndexQuery {
	kind: IndexKind;
	q: string;
	letter: string;
	/** Only bright or only dark qualities. */
	side?: QualitySide;
	/** Every page before this one is listed too, so the list only grows. */
	page: number;
}

export interface IndexRow {
	title: string;
	href: string;
	discourses: number;
	about: string;
	isPali?: boolean;
	side?: QualitySide;
	/** The page this gloss belongs to. */
	see?: { title: string; href: string };
}

export interface EntryIndexResult extends EntryIndexQuery {
	rows: IndexRow[];
	total: number;
	/** Matches of each kind, before the letter. */
	counts: Record<IndexKind, number>;
	/** Matches on each side, before the letter. */
	sides: Record<QualitySide, number>;
	letters: string[];
}

export function escapeHtml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

const HONORIFIC =
	/^(the|venerable|bhikkhu|bhikkhuni|king|queen|prince|princess|general|minister|brahmin|householder|layman|laywoman|wanderer|deity) (?=.)/;

interface Item {
	names: string[];
	/** What a gloss means, for finding a word by its sense. */
	text: string;
	sort: string;
	uses: number;
	side?: QualitySide;
	source: EntryIndexPage | GlossRow;
}

const itemCache = new WeakMap<EntryIndexData, Record<IndexKind, Item[]>>();

function sortKey(title: string, isPerson: boolean): string {
	const key = glossKey(title);
	return isPerson ? key.replace(HONORIFIC, "") : key;
}

/** Word breakdowns, such as "sa + saṅkhāra", follow the words of their letter. */
function glossSortKey(pali: string): string {
	const key = glossKey(pali);
	return pali.includes("+") ? `${key.charAt(0)}~${key}` : key;
}

function itemsByKind(data: EntryIndexData): Record<IndexKind, Item[]> {
	let items = itemCache.get(data);
	if (items) return items;
	items = { theme: [], person: [], simile: [], word: [] };
	for (const page of data.pages) {
		const kind =
			page.kind === "topic" || page.kind === "quality" ? "theme" : page.kind;
		items[kind].push({
			names: [page.title, ...page.names].map(glossKey),
			text: "",
			sort: sortKey(page.title, kind === "person"),
			uses: page.discourses,
			side: page.side,
			source: page,
		});
	}
	for (const row of data.glosses) {
		items.word.push({
			names: [...glossPaliKeys(row), glossKey(row[2])],
			text: glossKey(data.glossTexts[row[0]] ?? ""),
			sort: glossSortKey(row[1]),
			uses: row[3],
			source: row,
		});
	}
	for (const kind of INDEX_KINDS) {
		items[kind].sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
	}
	itemCache.set(data, items);
	return items;
}

/**
 * 0 when nothing matches. Whole names beat starts, starts beat later words,
 * and those beat letters inside a word or a word in the gloss's meaning.
 */
function matchRank({ names, text }: Item, key: string): number {
	let best = key.length > 2 && ` ${text}`.includes(` ${key}`) ? 20 : 0;
	names.forEach((name, index) => {
		const rank =
			name === key
				? 300
				: name.startsWith(key)
					? 200
					: ` ${name}`.includes(` ${key}`)
						? 100
						: key.length > 2 && name.includes(key)
							? 50
							: 0;
		// The title counts a little more than a synonym.
		if (rank > 0) best = Math.max(best, rank - Math.min(index, 1));
	});
	return best;
}

function isGlossRow(source: Item["source"]): source is GlossRow {
	return Array.isArray(source);
}

export function pageHref(slug: string): string {
	return `/on/${encodeURIComponent(slug)}`;
}

export function glossIndexRow(
	row: GlossRow,
	data: Pick<EntryIndexData, "glossTexts"> & {
		titleOf: (slug: string) => string | undefined;
	},
): IndexRow {
	const seeTitle = row[4] && row[4] !== row[6] ? data.titleOf(row[4]) : undefined;
	const label = glossLabel(row);
	const text = data.glossTexts[row[0]] ?? "";
	return {
		title: row[1],
		href: glossHref(row),
		discourses: row[3],
		about: [label, text].filter(Boolean).join(": "),
		isPali: true,
		...(seeTitle ? { see: { title: seeTitle, href: pageHref(row[4]) } } : {}),
	};
}

export function titleLookup(
	pages: readonly EntryIndexPage[],
): (slug: string) => string | undefined {
	const titles = new Map(pages.map((page) => [page.slug, page.title]));
	return (slug) => titles.get(slug);
}

export function queryEntryIndex(
	query: EntryIndexQuery,
	data: EntryIndexData,
): EntryIndexResult {
	const items = itemsByKind(data);
	const key = glossKey(query.q);
	const matches = (kind: IndexKind) =>
		key
			? items[kind]
					.map((item) => ({ item, rank: matchRank(item, key) }))
					.filter(({ rank }) => rank > 0)
					.sort((a, b) => b.rank - a.rank || b.item.uses - a.item.uses)
					.map(({ item }) => item)
			: items[kind];
	const found = Object.fromEntries(
		INDEX_KINDS.map((kind) => [kind, matches(kind)]),
	) as Record<IndexKind, Item[]>;
	const sideCount = (side: QualitySide) =>
		query.kind === "theme"
			? found.theme.filter((item) => item.side === side).length
			: 0;
	const sides = { bright: sideCount("bright"), dark: sideCount("dark") };
	const side = query.kind === "theme" ? query.side : undefined;
	const ofKind = side
		? found.theme.filter((item) => item.side === side)
		: found[query.kind];
	const letters = [...new Set(ofKind.map((item) => item.sort.charAt(0)))]
		.filter((letter) => /[a-z]/.test(letter))
		.sort();
	const letter = letters.includes(query.letter) ? query.letter : "";
	let list = letter
		? ofKind.filter((item) => item.sort.startsWith(letter))
		: ofKind;
	if (query.kind === "word" && !key && !letter) {
		list = [...list].sort((a, b) => b.uses - a.uses);
	}
	const titleOf = titleLookup(data.pages);
	const pageCount = Math.max(1, Math.ceil(list.length / INDEX_PAGE_SIZE));
	const page = Math.min(Math.max(1, Math.floor(query.page) || 1), pageCount);
	return {
		...query,
		side,
		sides,
		letter,
		page,
		total: list.length,
		letters,
		counts: Object.fromEntries(
			INDEX_KINDS.map((kind) => [kind, found[kind].length]),
		) as Record<IndexKind, number>,
		rows: list.slice(0, page * INDEX_PAGE_SIZE).map(({ source }) =>
			isGlossRow(source)
				? glossIndexRow(source, { glossTexts: data.glossTexts, titleOf })
				: {
						title: source.title,
						href: pageHref(source.slug),
						discourses: source.discourses,
						about: source.about,
						...(source.side ? { side: source.side } : {}),
					},
		),
	};
}

/** Kinds in older links. */
const OLD_KINDS: Record<string, IndexKind> = {
	gloss: "word",
	term: "word",
	place: "word",
	topic: "theme",
	quality: "theme",
};

/** Older links send `?q=` or `?letter=` alone and expect words. */
export function entryIndexQueryFromParams(params: URLSearchParams): EntryIndexQuery {
	const q = (params.get("q") ?? "").trim().slice(0, 80);
	const letter = (params.get("letter") ?? "").toLowerCase().slice(0, 1);
	const kindParam = params.get("kind") ?? "";
	const kind =
		INDEX_KINDS.find((name) => name === kindParam) ??
		OLD_KINDS[kindParam] ??
		(q || letter ? "word" : "theme");
	const side = QUALITY_SIDES.find((name) => name === params.get("side"));
	return {
		kind,
		q,
		letter,
		page: Number(params.get("page")) || 1,
		...(side && kind === "theme" ? { side } : {}),
	};
}

export function entryIndexHref(query: Partial<EntryIndexQuery>): string {
	const params = new URLSearchParams();
	const kind = query.kind ?? "theme";
	if (kind !== "theme" || query.q || query.letter) params.set("kind", kind);
	if (query.q) params.set("q", query.q);
	if (query.side && kind === "theme") params.set("side", query.side);
	if (query.letter) params.set("letter", query.letter);
	if (query.page && query.page > 1) params.set("page", String(query.page));
	const search = params.toString();
	return `/discover${search ? `?${search}` : ""}#${INDEX_ANCHOR}`;
}

const formatCount = (count: number) => count.toLocaleString("en");

function countLabel(count: number): string {
	return `${formatCount(count)} ${count === 1 ? "discourse" : "discourses"}`;
}

/** One list row; the search page uses it for glosses too. */
export function renderIndexRow(row: IndexRow): string {
	const title = row.isPali
		? `<span lang="pi">${escapeHtml(row.title)}</span>`
		: escapeHtml(row.title);
	const see = row.see
		? ` <span class="index-see">See also <a href="${escapeHtml(row.see.href)}">${escapeHtml(row.see.title)}</a></span>`
		: "";
	const mark = row.side ? ` ${renderSideMark(row.side)}` : "";
	return `<li><div class="index-row-head"><span class="index-title"><a href="${escapeHtml(row.href)}">${title}</a>${mark}</span>${
		row.discourses > 0
			? `<span class="index-count">${countLabel(row.discourses)}</span>`
			: ""
	}</div>${row.about || see ? `<p class="index-about">${escapeHtml(row.about)}${see}</p>` : ""}</li>`;
}

/** Everything, or only what is to be cultivated or abandoned. */
function renderSideFilter(result: EntryIndexResult): string {
	const { bright, dark } = result.sides;
	if (!result.side && bright === 0 && dark === 0) return "";
	const link = (side: QualitySide | undefined, words: string, count?: number) =>
		`<a href="${escapeHtml(entryIndexHref({ kind: "theme", q: result.q, side }))}" data-index-side="${side ?? ""}"${
			side === result.side ? ' aria-current="true"' : ""
		}>${side ? `<span aria-hidden="true">${QUALITY_SIDE[side].emoji}</span> ` : ""}${words}${
			count === undefined ? "" : ` <span>${formatCount(count)}</span>`
		}</a>`;
	return `<nav class="index-kinds index-sides" aria-label="Bright or dark">${link(undefined, "All")}${link("bright", "Bright", bright)}${link("dark", "Dark", dark)}</nav>`;
}

/** Kinds and letters, as links that also work without scripts. */
export function renderIndexControls(result: EntryIndexResult): string {
	const kinds = INDEX_KINDS.map(
		(kind) =>
			`<a href="${escapeHtml(entryIndexHref({ kind, q: result.q }))}" data-index-kind="${kind}"${
				kind === result.kind ? ' aria-current="true"' : ""
			}>${escapeHtml(KIND_NAME[kind])} <span>${formatCount(result.counts[kind])}</span></a>`,
	).join("");
	const full = FULL_LIST[result.kind];
	const all = result.kind === "word" && !result.q ? "Most used" : "All";
	const letters = ["", ...result.letters]
		.map(
			(letter) =>
				`<a href="${escapeHtml(entryIndexHref({ kind: result.kind, q: result.q, side: result.side, letter }))}" data-index-letter="${letter}"${
					letter === result.letter ? ' aria-current="true"' : ""
				}>${letter ? letter.toUpperCase() : all}</a>`,
		)
		.join("");
	return `<nav class="index-kinds" aria-label="Kind">${kinds}</nav><p class="index-lead">${escapeHtml(KIND_ABOUT[result.kind])}${
		full ? ` <a href="${full.href}">${full.label}</a>.` : ""
	}</p>${renderSideFilter(result)}${
		result.letters.length > 1
			? `<nav class="index-letters" aria-label="First letter">${letters}</nav>`
			: ""
	}`;
}

export function renderIndexList(result: EntryIndexResult): string {
	if (result.total === 0) {
		const other = INDEX_KINDS.filter((kind) => result.counts[kind] > 0)
			.map(
				(kind) =>
					`<a href="${escapeHtml(entryIndexHref({ kind, q: result.q }))}" data-index-kind="${kind}">${formatCount(result.counts[kind])} in ${escapeHtml(KIND_NAME[kind])}</a>`,
			)
			.join(", ");
		return `<p class="index-empty">Nothing here matches “${escapeHtml(result.q)}”. ${
			other ? `Found ${other}.` : "Try another spelling."
		}</p>`;
	}
	const left = result.total - result.rows.length;
	const more =
		left > 0
			? `<a class="index-more" href="${escapeHtml(
					entryIndexHref({ ...result, page: result.page + 1 }),
				)}" data-index-more>Show ${formatCount(Math.min(INDEX_PAGE_SIZE, left))} more of ${formatCount(result.total)}</a>`
			: "";
	return `<ul class="index-rows">${result.rows.map(renderIndexRow).join("")}</ul>${more}`;
}
