/**
 * The encyclopedia as open data: one small JSON file per entry, which the
 * pop-up card (`public/embed/v1/card.js`) reads, and one file with everything.
 * Only named fields are copied, so nothing reaches the open files by accident.
 */

import type {
	EncyclopediaEntry,
	EncyclopediaPassage,
	EncyclopediaRelated,
} from "../types/encyclopedia";
import type { UnifiedContentItem } from "../types/discover";
import type { EntryLink, EntryPage } from "../types/entryPage";
import { qualitySideOf } from "./ContentTagUtils";
import { canonicalOnSlug } from "./discover-data";
import { personPageOfGloss, senseGroups } from "./encyclopedia";
import { findHeadwordNorm } from "./encyclopediaHeadwords";
import { automationKeyForText } from "./encyclopediaKey";
import { passageAnchor } from "./entryPassageView";
import { plainSummary } from "./entryStart";
import { splitDescriptionParagraphs } from "./renderInlineDescription";
import type { QualitySide } from "./qualitySide";
import { transformId } from "./transformId";
import { wordHref, wordSlug } from "./wordAddress";

export const EMBED_VERSION = 1;
export const EMBED_BASE = "/embed/v1";
export const SITE = "https://www.wordsofthebuddha.org";

/** SPDX names. The discourses, with the glosses in them, were public domain first and stay so. */
const CC_BY = "CC-BY-4.0";
const CC0 = "CC0-1.0";

/** Which license covers which part, for `index.json` and `encyclopedia.json`. */
export const EMBED_LICENSE = {
	written: {
		text: CC_BY,
		url: "https://creativecommons.org/licenses/by/4.0/",
		covers:
			"Entries with the status `written`: meanings, biographies, connections, similes and reading notes.",
		credit: "Words of the Buddha, https://www.wordsofthebuddha.org",
	},
	discourses: {
		text: CC0,
		url: "https://creativecommons.org/publicdomain/zero/1.0/",
		covers:
			"Everything that comes from the discourses: the quotes and titles in every entry, and entries with the status `gathered`, which hold the glosses.",
	},
	pali: "Quoted Pāli is the Mahāsaṅgīti edition as published by SuttaCentral, which marks it as public domain.",
};

/** SPDX names for one entry: its own text, and the discourses it quotes. */
export interface EmbedEntryLicense {
	entry: typeof CC_BY | typeof CC0;
	quotes: typeof CC0;
}

export type EmbedKind = "topic" | "quality" | "person" | "simile" | "word";

export interface EmbedLink {
	/** `on/craving` or `encyclopedia/tanha`: the address on the site. */
	id: string;
	title: string;
	side?: QualitySide;
}

export interface EmbedDiscourse {
	/** `sn12.2`, as in the address on the site. */
	id: string;
	/** `SN 12.2`, to show a reader. */
	ref: string;
	title: string;
}

export interface EmbedQuote extends EmbedDiscourse {
	url: string;
	english: string;
	/** Start and end of each place in `english` that names the entry. */
	marks?: Array<[number, number]>;
	pali?: string;
}

export interface EmbedSense {
	head: string;
	meaning?: string;
	/** Other wordings of the same meaning. */
	also?: string[];
	/** Pāli form, when it differs from the headword. */
	form?: string;
	discourses: string[];
}

export interface EmbedEntry {
	id: string;
	kind: EmbedKind[];
	title: string;
	url: string;
	/** `written`: composed for the page. `gathered`: collected from the glosses in the discourses, not reviewed. */
	status: "written" | "gathered";
	license: EmbedEntryLicense;
	side?: QualitySide;
	pali?: Array<{ text: string; id?: string }>;
	/** Plain text. A blank line separates paragraphs. */
	meaning?: string;
	also?: string[];
	senses?: EmbedSense[];
	quotes?: EmbedQuote[];
	/** Quotes of the simile, where a person and a simile share an address. */
	simileQuotes?: EmbedQuote[];
	connections?: Partial<
		Record<
			"supportedBy" | "guardedBy" | "leadsTo" | "related" | "opposite",
			EmbedLink[]
		>
	>;
	similes?: EmbedLink[];
	entries?: EmbedLink[];
	start?: Array<EmbedDiscourse & { note?: string }>;
	discourses?: EmbedDiscourse[];
}

/** What an old address holds. */
export interface EmbedMoved {
	id: string;
	movedTo: string;
}

/**
 * File of an entry, without `.json`. A word can hold spaces and `+`
 * ("kayagata + sati"), which not every host serves from a file name. `card.js`
 * holds the same rule.
 */
export function embedFileName(id: string): string {
	const [folder = "", name = ""] = id.split("/");
	return `${folder}/${name.replace(/\s*\+\s*/g, "_").replace(/[^a-z0-9_]+/g, "-")}`;
}

type FindItem = (slug: string) => UnifiedContentItem | null;

function discourse(id: string, title: string | undefined): EmbedDiscourse {
	return { id, ref: transformId(id), title: title ?? id };
}

function quote(passage: EncyclopediaPassage): EmbedQuote {
	const marks = passage.marks?.length
		? passage.marks
		: passage.mark
			? [passage.mark]
			: [];
	return {
		...discourse(passage.id, passage.title),
		url: `${SITE}/${passage.id}#${passageAnchor(passage)}`,
		english: passage.english,
		...(marks.length > 0 ? { marks } : {}),
		...(passage.pali ? { pali: passage.pali } : {}),
	};
}

function onLink(slug: string, title: string, redirects: readonly string[] = []): EmbedLink {
	const side = qualitySideOf(slug, redirects);
	return { id: `on/${slug}`, title, ...(side ? { side } : {}) };
}

/** Drops empty lists and strings, so a reader can test a field by its presence. */
function compact<T extends object>(value: T): T {
	return Object.fromEntries(
		Object.entries(value).filter(
			([, field]) =>
				field !== undefined &&
				field !== "" &&
				!(Array.isArray(field) && field.length === 0) &&
				!(
					field &&
					typeof field === "object" &&
					!Array.isArray(field) &&
					Object.keys(field).length === 0
				),
		),
	) as T;
}

export function plainMeaning(description: string | undefined): string {
	return splitDescriptionParagraphs(description ?? "")
		.map(plainSummary)
		.filter(Boolean)
		.join("\n\n");
}

/** A topic, quality, person or simile: what `/on/<slug>` shows. */
export function embedPageEntry(
	slug: string,
	item: UnifiedContentItem,
	page: EntryPage | undefined,
	find: FindItem,
	hasEntry: (id: string) => boolean,
): EmbedEntry {
	const side =
		item.type === "topic" || item.type === "quality"
			? qualitySideOf(slug, item.redirects)
			: undefined;
	const links = (values: string[] | undefined): EmbedLink[] =>
		(values ?? []).flatMap((value) => {
			const target = find(canonicalOnSlug(value));
			if (!target) return [];
			return [onLink(canonicalOnSlug(target.slug), target.title, target.redirects)];
		});
	const pageLinks = (values: EntryLink[] | undefined): EmbedLink[] =>
		(values ?? [])
			.filter((link) => hasEntry(`on/${link.slug}`))
			.map((link) => onLink(link.slug, link.title));
	const pali = (item.pali ?? [])
		.flatMap((raw) => raw.split(","))
		.map((word) => word.trim())
		.filter(Boolean)
		.map((text) => {
			const norm = page?.words?.[text];
			const id = norm ? `encyclopedia/${norm}` : undefined;
			return { text, ...(id && hasEntry(id) ? { id } : {}) };
		});
	const titles = new Map(item.discourses.map((row) => [row.id, row.title]));
	const isQuality = item.type === "topic" && side !== undefined;
	return compact<EmbedEntry>({
		id: `on/${slug}`,
		kind: [
			item.type as EmbedKind,
			...(isQuality ? (["quality"] as const) : []),
			...(page?.simile ? (["simile"] as const) : []),
		],
		title: item.title,
		url: `${SITE}/on/${slug}`,
		status: "written",
		license: { entry: CC_BY, quotes: CC0 },
		side,
		pali,
		meaning: plainMeaning(item.description),
		also: item.synonyms ?? [],
		quotes: (page?.passages ?? []).map(quote),
		simileQuotes: (page?.simile?.passages ?? []).map(quote),
		connections: compact({
			supportedBy: links(item.supportedBy),
			guardedBy: links(item.guardedBy),
			leadsTo: links(item.leadsTo),
			related: links(item.related),
			opposite: links(item.opposite),
		}),
		similes: pageLinks(page?.similes),
		start: (page?.start ?? []).map(({ id, title, note }) => ({
			...discourse(id, title ?? titles.get(id)),
			...(note ? { note } : {}),
		})),
		discourses: [...titles].map(([id, title]) => discourse(id, title)),
	});
}

/**
 * A Pāli word: what `/on/<word>` shows, or its part of another page. Its id
 * stays `encyclopedia/<word>`, the address words had when version 1 came out,
 * because sites that use these files hold that id.
 */
export function embedWordEntry(
	entry: EncyclopediaEntry,
	hasEntry: (id: string) => boolean,
	heldBy?: string,
): EmbedEntry {
	const groups = senseGroups(entry);
	const written = entry.status === "reviewed";
	const discourses = new Map<string, string>();
	for (const group of groups) {
		for (const { id, title } of group.occurrences) discourses.set(id, title);
	}
	const related = (entry.related as EncyclopediaRelated[])
		.filter((link) => hasEntry(`on/${link.slug}`))
		.map((link) => onLink(link.slug, link.title));
	const family = (entry.family ?? [])
		.filter((member) => hasEntry(`encyclopedia/${member.norm}`))
		.map((member) => ({
			id: `encyclopedia/${member.norm}`,
			title: member.pali,
		}));
	return compact<EmbedEntry>({
		id: `encyclopedia/${entry.norm}`,
		kind: ["word"],
		title: entry.pali,
		url: `${SITE}${wordHref(entry.norm, heldBy)}`,
		status: written ? "written" : "gathered",
		license: { entry: written ? CC_BY : CC0, quotes: CC0 },
		senses: groups.map((group) =>
			compact<EmbedSense>({
				head: group.head,
				meaning: group.definition,
				also: group.variants,
				form: group.form,
				discourses: group.occurrences.map((row) => row.id),
			}),
		),
		quotes: (entry.passages ?? []).map(quote),
		entries: [...related, ...family],
		discourses: [...discourses].map(([id, title]) => discourse(id, title)),
	});
}

export interface EmbedSources {
	items: UnifiedContentItem[];
	/** Every `/on/` address the site answers, old ones included. */
	onSlugs: string[];
	find: FindItem;
	pages: Record<string, EntryPage>;
	words: Record<string, EncyclopediaEntry>;
	/** Old person slug to the slug that has the person, or "" for nobody. */
	movedPersons: Record<string, string>;
	/** Written forms that share an entry, by headword. */
	wordForms?: Readonly<Record<string, readonly string[]>>;
	/** The page that holds a word, when it has none of its own. */
	pageOfWord?: (norm: string) => string | undefined;
}

export interface EmbedFiles {
	entries: EmbedEntry[];
	moved: EmbedMoved[];
}

export function buildEmbedFiles(sources: EmbedSources): EmbedFiles {
	const { items, onSlugs, find, pages, words, movedPersons, wordForms = {} } = sources;
	const pageOfWord = sources.pageOfWord ?? (() => undefined);
	const pageItems = new Map<string, UnifiedContentItem>();
	const moved = new Map<string, string>();
	const addresses = new Set([
		...items.map((item) => canonicalOnSlug(item.slug)),
		...onSlugs,
	]);
	for (const address of addresses) {
		// The page's own lookup, so a card and its page always agree.
		const item = address ? find(address) : null;
		if (!item) continue;
		const slug = canonicalOnSlug(item.slug);
		pageItems.set(slug, item);
		if (slug !== address) moved.set(`on/${address}`, `on/${slug}`);
	}
	for (const item of items) {
		for (const old of item.redirects ?? []) {
			const slug = canonicalOnSlug(old);
			const target = canonicalOnSlug(item.slug);
			if (slug && !pageItems.has(slug) && pageItems.has(target)) {
				moved.set(`on/${slug}`, `on/${target}`);
			}
		}
	}
	for (const [old, target] of Object.entries(movedPersons)) {
		if (target && pageItems.has(target) && !pageItems.has(old)) {
			moved.set(`on/${old}`, `on/${target}`);
			if (!words[old]) moved.set(`encyclopedia/${old}`, `on/${target}`);
		}
	}

	for (const form of Object.values(wordForms).flat()) {
		const norm = automationKeyForText(form);
		const target = findHeadwordNorm(form, words);
		if (target && target !== norm) moved.set(`encyclopedia/${norm}`, `encyclopedia/${target}`);
	}

	const wordEntries: EncyclopediaEntry[] = [];
	for (const entry of Object.values(words)) {
		const person = personPageOfGloss(entry);
		if (person) {
			if (pageItems.has(person)) moved.set(`encyclopedia/${entry.norm}`, `on/${person}`);
			continue;
		}
		wordEntries.push(entry);
		// The word's page is at `/on/<word>`, so a link to it finds the card too.
		const slug = wordSlug(entry.norm);
		if (!pageOfWord(entry.norm) && !pageItems.has(slug)) {
			moved.set(`on/${slug}`, `encyclopedia/${entry.norm}`);
		}
	}

	const ids = new Set([
		...[...pageItems.keys()].map((slug) => `on/${slug}`),
		...wordEntries.map((entry) => `encyclopedia/${entry.norm}`),
	]);
	const hasEntry = (id: string) => ids.has(id);
	const entries = [
		...[...pageItems].map(([slug, item]) =>
			embedPageEntry(slug, item, pages[slug], find, hasEntry),
		),
		...wordEntries.map((entry) => embedWordEntry(entry, hasEntry, pageOfWord(entry.norm))),
	];
	return {
		entries,
		moved: [...moved]
			.filter(([id]) => !ids.has(id))
			.map(([id, movedTo]) => ({ id, movedTo })),
	};
}
