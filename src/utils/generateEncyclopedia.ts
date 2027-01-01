#!/usr/bin/env node

/**
 * Build generated/encyclopedia-index.json from English MDX glosses plus the
 * topic, quality, person, and simile maps. A person's recorded discourses
 * are kept on that person's headword, alongside any gloss senses.
 * Quality and topic Pāli headwords also pick up discourses where that form
 * occurs in the Pāli text. Human YAML wins on key collision.
 */

import { curationOfPerson } from "../data/personSlugs";
import { readFileSync, existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { globSync } from "glob";
import matter from "gray-matter";
import {
	buildPersonAliasCatalog,
	canonicalSlugForPerson,
	isAnonymousPersonLabel,
	normalizePersonParts,
	resolvePersonLabel,
	stripPersonPrefixes,
} from "./personIdentity";
import { relatedWords } from "../data/encyclopediaVariants";
import { getAllTopics } from "./loadTopics";
import { toChicagoTitleCase } from "./toChicagoTitleCase";
import { replaceGlossMarkup } from "./glossDisplay";
import { memoizeText } from "./memoizeText";
import { writeGzipCompanion } from "./gzipJsonFile";
import {
	headwordNorms,
	listedHeadword,
	possibleDoubles,
} from "./encyclopediaHeadwords";
import {
	loadEncyclopediaOverlay,
	loadEncyclopediaPassageOverlay,
} from "./encyclopediaIndex";
import {
	automationKeyForText,
	collectionRank,
	displayNameNorms,
	extractGlossHits,
	glossesNamePerson,
	isPaliHeadword,
	mergeOverlayIntoIndex,
	mapDiscoursesAttachToNorm,
	mostCommonForm,
	onSlug,
	discourseCount,
	paliSurfaceTokens,
	paliTextHasDefiniendumLemma,
	paliTextHasLemma,
	paliLemmaFinder,
	paliTokensLemmaCount,
	type GlossHit,
	senseGroups,
	sortOccurrences,
	summarizeEncyclopedia,
} from "./encyclopedia";
import {
	PASSAGE_MAX_CHARS,
	SECONDARY_SENSE_BONUS,
	combinePassages,
	countTermMentions,
	definitionSignalText,
	definitionalSignalsForTarget,
	discourseBlocks,
	glossPassage,
	isDefinitionalPassage,
	isQuestionEnding,
	nextParagraphBlock,
	passageRelevanceScore,
	passageScore,
	pickPassages,
	rangePassage,
	termPassage,
	type DiscourseBlock,
	type PassageCandidate,
	type PassageRelevance,
	type PassageTermTarget,
} from "./encyclopediaPassages";
import type {
	EncyclopediaEntry,
	EncyclopediaItem,
	EncyclopediaKind,
	EncyclopediaManualPassage,
	EncyclopediaMeta,
	EncyclopediaOccurrence,
	EncyclopediaPassage,
	EncyclopediaRelated,
} from "../types/encyclopedia";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

const KIND_RANK: Record<"topic" | "quality" | "person" | "simile", number> = {
	topic: 4,
	quality: 3,
	person: 2,
	simile: 1,
};

interface CuratedLink {
	source: "topic" | "quality" | "person" | "simile";
	onSlug: string;
	title: string;
	/** Norms to attach to when an entry already exists (or is seeded). */
	norms: string[];
	/** Pāli norms that become entries even with no gloss. */
	seedNorms: string[];
	surfaces: Map<string, string>;
	/** Discourses from a person record. Attached only on that person's headword. */
	occurrences?: EncyclopediaOccurrence[];
	/** Pāli-text discourses for each seeded quality or topic headword. */
	occurrencesByNorm?: Map<string, EncyclopediaOccurrence[]>;
}

interface SenseDraft {
	glossCounts: Map<string, number>;
	labelCounts: Map<string, number>;
	occurrences: Map<string, EncyclopediaOccurrence>;
	hits: GlossHit[];
}

interface EntryDraft {
	formCounts: Map<string, number>;
	/** Written forms filed here whose own key differs from the headword's. */
	otherForms: Map<string, number>;
	labelCounts: Map<string, number>;
	senses: Map<string, SenseDraft>;
	links: CuratedLink[];
}

interface ParsedFile {
	id: string;
	title: string;
	body: string;
	similes: string[];
	characters: string[];
	priority?: number;
	qualities: string[];
	themes: string[];
}

interface DiscourseInfo {
	id: string;
	title: string;
	priority?: number;
	qualities: string[];
	themes: string[];
	tagNorms: string[];
}

interface CuratedRange {
	id: string;
	start: number;
	end: number;
	blocks: DiscourseBlock[];
	textLower: string;
}

interface CuratedIndex {
	ranges: CuratedRange[];
	byDiscourse: Map<string, Array<{ start: number; end: number }>>;
}

interface TermContext {
	labels: string[];
	pali: string;
	target: PassageTermTarget;
	tagNorms: Set<string>;
	paliTokenCount: (text: string) => number;
}

function bump(counts: Map<string, number>, key: string) {
	if (!key) return;
	counts.set(key, (counts.get(key) ?? 0) + 1);
}

function emptyDraft(): EntryDraft {
	return {
		formCounts: new Map(),
		otherForms: new Map(),
		labelCounts: new Map(),
		senses: new Map(),
		links: [],
	};
}

function ensureDraft(
	drafts: Map<string, EntryDraft>,
	norm: string,
): EntryDraft {
	let draft = drafts.get(norm);
	if (!draft) {
		draft = emptyDraft();
		drafts.set(norm, draft);
	}
	return draft;
}

/** Count a written form as the headword's own spelling, or as another form of it. */
function bumpForm(draft: EntryDraft, norm: string, form: string) {
	const own = automationKeyForText(form) === norm;
	bump(own ? draft.formCounts : draft.otherForms, form);
}

/** Point a map link at the headwords its Pāli is filed under. */
function fileLink(
	link: CuratedLink,
	filed: ReadonlyMap<string, string>,
): CuratedLink {
	const to = (norm: string) => filed.get(norm) ?? norm;
	const surfaces = new Map<string, string>();
	for (const [norm, surface] of link.surfaces) {
		const target = to(norm);
		if (!surfaces.has(target) || norm === target) surfaces.set(target, surface);
	}
	return {
		...link,
		norms: [...new Set(link.norms.map(to))],
		seedNorms: [...new Set(link.seedNorms.map(to))],
		surfaces,
	};
}

/** Create a map-only entry. Does not add a spelling vote when glosses already exist. */
function seedDraft(
	drafts: Map<string, EntryDraft>,
	norm: string,
	surface?: string,
) {
	if (drafts.has(norm)) return;
	const draft = emptyDraft();
	if (surface) bumpForm(draft, norm, surface);
	drafts.set(norm, draft);
}

function addPaliNorm(
	norms: Set<string>,
	seed: string[],
	surfaces: Map<string, string>,
	surface: string,
	seedEntry: boolean,
) {
	if (!isPaliHeadword(surface)) return;
	// Sanskrit aliases such as buddhānusmṛti are kept on the quality map for
	// search, but they are not Nikāya headwords.
	if (/[ṛṝḷḹ]/u.test(surface)) return;
	const norm = automationKeyForText(surface);
	if (norm.length < 2) return;
	norms.add(norm);
	if (!surfaces.has(norm)) surfaces.set(norm, surface);
	if (seedEntry) seed.push(norm);
}

function readJson(filePath: string): unknown | null {
	if (!existsSync(filePath)) return null;
	try {
		return JSON.parse(readFileSync(filePath, "utf8"));
	} catch (err) {
		console.warn(`encyclopedia: could not read ${filePath}`, err);
		return null;
	}
}

function topicLinks(): CuratedLink[] {
	const links: CuratedLink[] = [];
	for (const [slug, topic] of Object.entries(getAllTopics())) {
		const norms = new Set<string>();
		const seedNorms: string[] = [];
		const surfaces = new Map<string, string>();
		for (const pali of topic.pali ?? []) {
			for (const part of pali.split(",")) {
				addPaliNorm(norms, seedNorms, surfaces, part.trim(), true);
			}
		}
		const titleNorm = automationKeyForText(topic.title);
		if (titleNorm.length >= 2) norms.add(titleNorm);
		const linkSlug = onSlug(slug);
		if (!linkSlug) continue;
		links.push({
			source: "topic",
			onSlug: linkSlug,
			title: topic.title,
			norms: [...norms],
			seedNorms,
			surfaces,
		});
	}
	return links;
}

function qualityTitle(key: string): string {
	return key.charAt(0).toUpperCase() + key.slice(1);
}

function qualityLinks(root: string): CuratedLink[] {
	const file = readJson(path.join(root, "src/data/qualities.json")) as {
		qualities?: Record<string, unknown>;
	} | null;
	const table = file?.qualities ?? {};
	const links: CuratedLink[] = [];
	for (const [key, value] of Object.entries(table)) {
		if (!Array.isArray(value)) continue;
		const norms = new Set<string>();
		const seedNorms: string[] = [];
		const surfaces = new Map<string, string>();
		for (const item of value) {
			if (typeof item !== "string") continue;
			const bracket = item.match(/^\[([\s\S]+)\]$/);
			if (!bracket) continue;
			for (const part of bracket[1].split(",")) {
				addPaliNorm(norms, seedNorms, surfaces, part.trim(), true);
			}
		}
		const titleNorm = automationKeyForText(key);
		if (titleNorm.length >= 2) norms.add(titleNorm);
		const linkSlug = onSlug(key);
		if (!linkSlug) continue;
		links.push({
			source: "quality",
			onSlug: linkSlug,
			title: qualityTitle(key),
			norms: [...norms],
			seedNorms,
			surfaces,
		});
	}
	return links;
}

function simileLink(name: string): CuratedLink | null {
	const display = name.trim().toLowerCase();
	if (!display) return null;
	const linkSlug = onSlug(display);
	if (!linkSlug) return null;
	return {
		source: "simile",
		onSlug: linkSlug,
		title: toChicagoTitleCase(display),
		norms: displayNameNorms(display),
		seedNorms: [],
		surfaces: new Map(),
	};
}

function simileLinksFromJson(data: unknown): CuratedLink[] {
	if (!data || typeof data !== "object") return [];
	const links: CuratedLink[] = [];
	for (const group of Object.values(data as Record<string, unknown>)) {
		if (!group || typeof group !== "object") continue;
		for (const name of Object.keys(group as object)) {
			const link = simileLink(name);
			if (link) links.push(link);
		}
	}
	return links;
}

function simileLinksFromFiles(files: ParsedFile[]): CuratedLink[] {
	const bySlug = new Map<string, CuratedLink>();
	for (const file of files) {
		for (const name of file.similes) {
			const link = simileLink(name);
			if (!link || bySlug.has(link.onSlug)) continue;
			bySlug.set(link.onSlug, link);
		}
	}
	return [...bySlug.values()];
}

function personLink(
	slug: string,
	title: string,
	occurrences: EncyclopediaOccurrence[] = [],
	otherNames: readonly string[] = [],
): CuratedLink | null {
	const linkSlug = onSlug(slug);
	if (!linkSlug || isAnonymousPersonLabel(title)) return null;
	const seedNorms: string[] = [];
	const surfaces = new Map<string, string>();
	const core = stripPersonPrefixes(title);
	const norms = new Set<string>(displayNameNorms(core || title));
	if (linkSlug.length >= 2) norms.add(linkSlug);
	const tokens = core.split(/\s+/).filter(Boolean);
	if (tokens.length === 1 && isPaliHeadword(tokens[0])) {
		const norm = automationKeyForText(tokens[0]);
		if (norm.length >= 2) {
			norms.add(norm);
			seedNorms.push(norm);
			surfaces.set(norm, tokens[0]);
		}
	}
	// "Moggallāna" is a headword of its own, and it is Mahāmoggallāna.
	for (const name of otherNames) {
		const norm = automationKeyForText(name);
		if (/\s/.test(name.trim()) || !isPaliHeadword(name) || norm.length < 2) continue;
		norms.add(norm);
		if (!seedNorms.includes(norm)) seedNorms.push(norm);
		surfaces.set(norm, name);
	}
	const unique = sortOccurrences(dedupeOccurrences(occurrences));
	return {
		source: "person",
		onSlug: linkSlug,
		title,
		norms: [...norms],
		seedNorms,
		surfaces,
		...(unique.length > 0 ? { occurrences: unique } : {}),
	};
}

function dedupeOccurrences(
	occurrences: EncyclopediaOccurrence[],
): EncyclopediaOccurrence[] {
	const seen = new Set<string>();
	const unique: EncyclopediaOccurrence[] = [];
	for (const occurrence of occurrences) {
		const id = occurrence.id.trim();
		if (!id || seen.has(id)) continue;
		seen.add(id);
		unique.push({ id, title: occurrence.title.trim() || id });
	}
	return unique;
}

function discoursesFromPersonRow(row: unknown): EncyclopediaOccurrence[] {
	if (!row || typeof row !== "object") return [];
	const discourses = (row as { discourses?: unknown }).discourses;
	if (!Array.isArray(discourses)) return [];
	const occurrences: EncyclopediaOccurrence[] = [];
	for (const item of discourses) {
		if (!item || typeof item !== "object") continue;
		const record = item as { id?: unknown; title?: unknown };
		const id = typeof record.id === "string" ? record.id.trim() : "";
		if (!id) continue;
		const title =
			typeof record.title === "string" && record.title.trim()
				? record.title.trim()
				: id;
		occurrences.push({ id, title });
	}
	return occurrences;
}

function personLinksFromJson(data: unknown): CuratedLink[] {
	if (!data || typeof data !== "object") return [];
	const links: CuratedLink[] = [];
	for (const group of Object.values(data as Record<string, unknown>)) {
		if (!group || typeof group !== "object") continue;
		for (const [slug, row] of Object.entries(group as Record<string, unknown>)) {
			const title =
				row &&
				typeof row === "object" &&
				typeof (row as { title?: unknown }).title === "string"
					? (row as { title: string }).title
					: slug;
			const otherNames = (row as { otherNames?: unknown } | null)?.otherNames;
			const link = personLink(
				slug,
				title,
				discoursesFromPersonRow(row),
				Array.isArray(otherNames) ? otherNames.map(String) : [],
			);
			if (link) links.push(link);
		}
	}
	return links;
}

function personLinksFromFiles(root: string, files: ParsedFile[]): CuratedLink[] {
	const labels: string[] = [];
	for (const file of files) labels.push(...file.characters);
	const catalog = buildPersonAliasCatalog(labels);
	let curation: Record<string, { title?: string }> = {};
	const curationJson = readJson(path.join(root, "src/data/personCurations.json"));
	if (curationJson && typeof curationJson === "object") {
		curation = curationJson as Record<string, { title?: string }>;
	}
	const bySlug = new Map<string, CuratedLink>();
	for (const file of files) {
		const seenInFile = new Set<string>();
		for (const raw of file.characters) {
			const resolved = resolvePersonLabel(raw, catalog).label;
			if (isAnonymousPersonLabel(resolved)) continue;
			const slug = canonicalSlugForPerson(resolved, catalog);
			if (!slug || seenInFile.has(slug)) continue;
			seenInFile.add(slug);
			let link = bySlug.get(slug);
			if (!link) {
				const curated = curationOfPerson(curation, slug)?.title?.trim();
				const created = personLink(slug, curated || resolved);
				if (!created) continue;
				link = created;
				bySlug.set(slug, link);
			}
			const occurrences = link.occurrences ?? [];
			if (!occurrences.some((occurrence) => occurrence.id === file.id)) {
				occurrences.push({ id: file.id, title: file.title });
				link.occurrences = occurrences;
			}
		}
	}
	for (const link of bySlug.values()) {
		if (link.occurrences?.length) {
			link.occurrences = sortOccurrences(link.occurrences);
		} else {
			delete link.occurrences;
		}
	}
	return [...bySlug.values()];
}

interface PaliDiscourse {
	id: string;
	title: string;
	body: string;
}

function referenceTitles(root: string): Map<string, string> {
	const titles = new Map<string, string>();
	const files = globSync("src/content/references/sujato/**/*.md", { cwd: root });
	for (const rel of files) {
		try {
			const doc = matter(readFileSync(path.join(root, rel), "utf8"));
			const slug =
				typeof doc.data.slug === "string" && doc.data.slug.trim()
					? doc.data.slug.trim()
					: path.basename(rel, ".md");
			const title =
				typeof doc.data.title === "string" ? doc.data.title.trim() : "";
			if (slug && title) titles.set(slug, title);
		} catch {
			// A missing reference title falls back to the Pāli file title.
		}
	}
	return titles;
}

function parsePaliDiscourses(root: string): PaliDiscourse[] {
	const files = globSync("src/content/pli/**/*.md", { cwd: root });
	const parsed: PaliDiscourse[] = [];
	for (const rel of files) {
		try {
			const text = readFileSync(path.join(root, rel), "utf8");
			const doc = matter(text);
			const slug =
				typeof doc.data.slug === "string" && doc.data.slug.trim()
					? doc.data.slug.trim()
					: path.basename(rel, ".md");
			const title =
				typeof doc.data.title === "string" && doc.data.title.trim()
					? doc.data.title.trim()
					: slug;
			parsed.push({ id: slug, title, body: doc.content });
		} catch (err) {
			console.warn(`encyclopedia: skipped ${rel}`, err);
		}
	}
	return parsed;
}

function attachPaliOccurrences(
	links: CuratedLink[],
	paliFiles: PaliDiscourse[],
	titles: Map<string, string>,
) {
	const needles = new Map<string, string>();
	for (const link of links) {
		if (link.source !== "quality" && link.source !== "topic") continue;
		for (const norm of link.seedNorms) {
			if (!needles.has(norm)) {
				needles.set(norm, link.surfaces.get(norm) ?? norm);
			}
		}
	}
	const hits = new Map<string, EncyclopediaOccurrence[]>();
	const textsWith = paliLemmaFinder(paliFiles.map((file) => file.body));
	for (const [norm, surface] of needles) {
		hits.set(
			norm,
			textsWith(surface).map((at) => {
				const file = paliFiles[at]!;
				return {
					id: file.id,
					title: titles.get(file.id) || file.title || file.id,
				};
			}),
		);
	}
	for (const link of links) {
		if (link.source !== "quality" && link.source !== "topic") continue;
		const byNorm = new Map<string, EncyclopediaOccurrence[]>();
		for (const norm of link.seedNorms) {
			const occurrences = sortOccurrences(
				dedupeOccurrences(hits.get(norm) ?? []),
			);
			if (occurrences.length > 0) byNorm.set(norm, occurrences);
		}
		if (byNorm.size > 0) link.occurrencesByNorm = byNorm;
	}
}

function parseTagList(value: unknown): string[] {
	const tags: string[] = [];
	const add = (raw: unknown) => {
		if (typeof raw === "string") {
			for (const part of raw.split(",")) {
				const tag = part.trim();
				if (tag) tags.push(tag);
			}
		} else if (Array.isArray(raw)) {
			for (const item of raw) add(item);
		}
	};
	add(value);
	return [...new Set(tags)];
}

function parseDiscourses(root: string): ParsedFile[] {
	const files = globSync("src/content/en/**/*.mdx", { cwd: root });
	const parsed: ParsedFile[] = [];
	for (const rel of files) {
		try {
			const text = readFileSync(path.join(root, rel), "utf8");
			const doc = matter(text);
			const slug =
				typeof doc.data.slug === "string" && doc.data.slug.trim()
					? doc.data.slug.trim()
					: path.basename(rel, ".mdx");
			const title =
				typeof doc.data.title === "string" && doc.data.title.trim()
					? doc.data.title.trim()
					: slug;
			const similes =
				typeof doc.data.simile === "string"
					? doc.data.simile
							.split(",")
							.map((name) => name.trim())
							.filter(Boolean)
					: [];
			const priorityRaw = doc.data.priority;
			const priority =
				typeof priorityRaw === "number"
					? priorityRaw
					: typeof priorityRaw === "string" && priorityRaw.trim()
						? Number(priorityRaw)
						: undefined;
			parsed.push({
				id: slug,
				title,
				body: text,
				similes,
				characters: normalizePersonParts(doc.data.character),
				...(typeof priority === "number" && Number.isFinite(priority)
					? { priority }
					: {}),
				qualities: parseTagList(doc.data.qualities),
				themes: parseTagList(doc.data.theme),
			});
		} catch (err) {
			console.warn(`encyclopedia: skipped ${rel}`, err);
		}
	}
	return parsed;
}

function rankedLabels(counts: Map<string, number>): string[] {
	return [...counts.entries()]
		.filter(([label]) => label.trim().length > 0)
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.map(([label]) => label);
}

function relatedFrom(links: CuratedLink[]): EncyclopediaRelated[] {
	const bySlug = new Map<string, EncyclopediaRelated>();
	for (const link of links) {
		const previous = bySlug.get(link.onSlug);
		if (
			!previous ||
			KIND_RANK[link.source] > KIND_RANK[previous.kind]
		) {
			bySlug.set(link.onSlug, {
				slug: link.onSlug,
				kind: link.source,
				title: link.title,
			});
		}
	}
	return [...bySlug.values()].sort((a, b) => a.title.localeCompare(b.title));
}

function bestKind(links: CuratedLink[]): EncyclopediaKind {
	let kind: EncyclopediaKind = "term";
	let rank = 0;
	for (const link of links) {
		const next = KIND_RANK[link.source];
		if (next > rank) {
			rank = next;
			kind = link.source;
		}
	}
	return kind;
}

const MAX_PASSAGES = 4;
/** Discourses searched for a word without tooltip markup. */
const SURFACE_SEARCH_LIMIT = 40;
/** Smaller shortlist for entries that already have some gloss passages. */
const THIN_SEARCH_LIMIT = 20;
/** Important discourses checked for plain-text mentions beyond the shortlist. */
const IMPORTANT_SEARCH_LIMIT = 8;
/** Definitional blocks from important discourses checked for each entry. */
const DEFINITIONAL_SEARCH_LIMIT = 60;
/** Bounded fallback candidates considered alongside the sense hits. */
const SUPPLEMENTAL_LIMIT = 80;

function termContext(entry: EncyclopediaEntry): TermContext {
	const labels: string[] = [];
	const seen = new Set<string>();
	const addLabel = (raw: string | undefined) => {
		if (typeof raw !== "string") return;
		const label = raw.replace(/\s+/g, " ").trim();
		if (label.length < 2) return;
		const key = label.toLowerCase();
		if (seen.has(key)) return;
		seen.add(key);
		labels.push(label);
	};
	for (const label of entry.labels) addLabel(label);
	addLabel(entry.pali);
	const pali = entry.pali;
	const singleLemma = !/\s/.test(pali) && !pali.includes("+");
	const paliHasTerm = (text: string) => paliTextHasLemma(text, pali);
	const paliHasStandaloneTerm = (text: string) =>
		paliTextHasDefiniendumLemma(text, pali);
	const paliTokenCount = (text: string): number => {
		if (!text) return 0;
		const tokens = paliSurfaceTokens(text);
		const count = paliTokensLemmaCount(tokens, pali);
		if (count > 0) return count;
		if (!singleLemma && paliTextHasLemma(text, pali)) return 1;
		return 0;
	};
	const tagNorms = new Set<string>();
	const addTag = (raw: string) => {
		const norm = automationKeyForText(raw);
		if (norm) tagNorms.add(norm);
	};
	addTag(entry.norm);
	addTag(entry.pali);
	for (const label of entry.labels) addTag(label);
	for (const related of entry.related) addTag(related.title);
	return {
		labels,
		pali,
		target: { labels, pali, paliHasTerm, paliHasStandaloneTerm },
		tagNorms,
		paliTokenCount,
	};
}

function overlapsCurated(
	passage: EncyclopediaPassage,
	curated: CuratedIndex,
): boolean {
	const ranges = curated.byDiscourse.get(passage.id);
	if (!ranges) return false;
	const start = passage.paragraph;
	const end = passage.endParagraph ?? passage.paragraph;
	return ranges.some((range) => start <= range.end && end >= range.start);
}

function makeCandidate(
	passage: EncyclopediaPassage,
	options: {
		ctx: TermContext;
		meta?: DiscourseInfo;
		curated: CuratedIndex;
		pali?: string | null;
		forcedCurated?: boolean;
		qa?: boolean;
		termMatched?: boolean;
		unresolvedQuestion?: boolean;
	},
): PassageCandidate {
	const { ctx, meta, curated } = options;
	const englishHits = countTermMentions(passage.english, {
		labels: ctx.labels,
	});
	const termHits = Math.max(englishHits, options.termMatched ? 1 : 0);
	const sourcePali = options.pali ?? passage.pali ?? null;
	const paliHits = sourcePali ? ctx.paliTokenCount(sourcePali) : 0;
	const wordCount = passage.english.split(/\s+/).filter(Boolean).length;
	const containsTerm =
		Boolean(options.termMatched) || englishHits > 0 || paliHits > 0;
	const isCurated =
		options.forcedCurated ?? overlapsCurated(passage, curated);
	const definition = definitionalSignalsForTarget(
		passage.english,
		sourcePali,
		ctx.target,
	);
	const primaryLabel = ctx.labels[0];
	const signalText = definitionSignalText(passage.english).trim();
	const contextDependent =
		signalText.split(/\s+/).filter(Boolean).length <= 12 &&
		/^(?:this|these|that|those|it)\b/iu.test(signalText);
	const signals: PassageRelevance = {
		containsTerm,
		curated: isCurated,
		qa: options.qa,
		definitional: definition.definitional,
		directDefinitional: definition.directDefinitional,
		primaryTerm: primaryLabel
			? countTermMentions(passage.english, { labels: [primaryLabel] }) > 0
			: false,
		tagged: meta
			? meta.tagNorms.some((tag) => ctx.tagNorms.has(tag))
			: false,
		title: meta
			? countTermMentions(meta.title, { labels: ctx.labels }) > 0
			: false,
		contextDependent,
		termHits,
		paliHits,
		wordCount,
	};
	return {
		passage,
		relevance: passageRelevanceScore(signals),
		priority: meta?.priority,
		...(isCurated ? { curated: true } : {}),
		...(definition.definitional ? { definitional: true } : {}),
		...(options.unresolvedQuestion ? { unresolvedQuestion: true } : {}),
	};
}

function loadCuratedIndex(
	root: string,
	blocksById: Map<string, Map<number, DiscourseBlock>>,
): CuratedIndex {
	const ranges: CuratedRange[] = [];
	const byDiscourse = new Map<string, Array<{ start: number; end: number }>>();
	const seen = new Set<string>();
	const files = globSync("src/content/word-of-the-buddha/*.mdx", {
		cwd: root,
	}).sort();
	for (const rel of files) {
		let text = "";
		try {
			text = readFileSync(path.join(root, rel), "utf8");
		} catch {
			continue;
		}
		for (const match of text.matchAll(/<Passage\b([^>]*?)\/>/g)) {
			const attrs = match[1] ?? "";
			const id = /slug="([^"]+)"/.exec(attrs)?.[1]?.trim();
			if (!id) continue;
			const startRaw = /start=\{(\d+)\}/.exec(attrs)?.[1];
			const endRaw = /end=\{(\d+)\}/.exec(attrs)?.[1];
			const start = startRaw ? Number(startRaw) : 1;
			const end = endRaw ? Number(endRaw) : Number.MAX_SAFE_INTEGER;
			const key = `${id}:${start}:${end}`;
			if (seen.has(key)) continue;
			seen.add(key);
			const list = byDiscourse.get(id) ?? [];
			list.push({ start, end });
			byDiscourse.set(id, list);
			const blocksMap = blocksById.get(id);
			if (!blocksMap) continue;
			const blocks = [...blocksMap.values()]
				.filter(
					(block) => block.paragraph >= start && block.paragraph <= end,
				)
				.sort((a, b) => a.paragraph - b.paragraph);
			if (blocks.length === 0) continue;
			ranges.push({
				id,
				start,
				end,
				blocks,
				textLower: blocks.map((block) => block.english).join("\n").toLowerCase(),
			});
		}
	}
	return { ranges, byDiscourse };
}

interface ImportantWordIndex {
	words: Map<string, Set<string>>;
	/** Definitional paragraphs in important discourses, keyed by word. */
	definitionalBlocks: Map<string, Set<string>>;
}

function blockWords(english: string): Set<string> {
	const text = replaceGlossMarkup(english, (term) => term)
		.replace(/<[^>]+>/g, " ")
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/\[\^[^\]]+\]/g, " ")
		.replace(/[*_`#>]/g, " ")
		.toLowerCase();
	const words = new Set<string>();
	for (const match of text.matchAll(/\p{L}{2,}/gu)) {
		words.add(match[0]);
	}
	return words;
}

function buildImportantWordIndex(
	files: readonly ParsedFile[],
	blocksById: Map<string, Map<number, DiscourseBlock>>,
	curated: CuratedIndex,
): ImportantWordIndex {
	const words = new Map<string, Set<string>>();
	const definitionalBlocks = new Map<string, Set<string>>();
	for (const file of files) {
		if (file.priority == null && !curated.byDiscourse.has(file.id)) continue;
		const blocks = blocksById.get(file.id);
		if (!blocks) continue;
		const fileWords = new Set<string>();
		for (const [blockKey, block] of blocks) {
			const blockWordSet = blockWords(block.english);
			for (const word of blockWordSet) fileWords.add(word);
			if (!isDefinitionalPassage(block.english, block.pali)) continue;
			const ref = `${file.id}\u0000${blockKey}`;
			for (const word of blockWordSet) {
				let refs = definitionalBlocks.get(word);
				if (!refs) {
					refs = new Set();
					definitionalBlocks.set(word, refs);
				}
				refs.add(ref);
			}
		}
		for (const word of fileWords) {
			let ids = words.get(word);
			if (!ids) {
				ids = new Set();
				words.set(word, ids);
			}
			ids.add(file.id);
		}
	}
	return { words, definitionalBlocks };
}

function importantDiscourseIds(
	wordIndex: ImportantWordIndex,
	ctx: TermContext,
	curated: CuratedIndex,
	metaById: Map<string, DiscourseInfo>,
	limit: number,
): string[] {
	const ids = new Set<string>();
	for (const label of ctx.labels) {
		const cleaned = label.replace(/^\[[^\]]*\]\s*/u, "");
		const words = [
			...new Set(
				[...cleaned.toLowerCase().matchAll(/\p{L}{2,}/gu)].map(
					(match) => match[0],
				),
			),
		];
		if (words.length === 0) continue;
		let matches: Set<string> | null = null;
		for (const word of words) {
			const found = wordIndex.words.get(word);
			if (!found) {
				matches = null;
				break;
			}
			if (!matches) {
				matches = new Set(found);
			} else {
				for (const id of [...matches]) {
					if (!found.has(id)) matches.delete(id);
				}
			}
			if (matches.size === 0) break;
		}
		if (matches) for (const id of matches) ids.add(id);
	}
	return [...ids]
		.sort(
			(a, b) =>
				Number(curated.byDiscourse.has(b)) -
					Number(curated.byDiscourse.has(a)) ||
				(metaById.get(b)?.priority ?? Number.NEGATIVE_INFINITY) -
					(metaById.get(a)?.priority ?? Number.NEGATIVE_INFINITY) ||
				collectionRank(a) - collectionRank(b) ||
				a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }),
		)
		.slice(0, limit);
}

function curatedFallbackCandidates(
	ctx: TermContext,
	curated: CuratedIndex,
	metaById: Map<string, DiscourseInfo>,
	blocksById: Map<string, Map<number, DiscourseBlock>>,
): PassageCandidate[] {
	const labelsLower = [
		...new Set(
			ctx.labels
				.flatMap((label) => [
					label,
					label.replace(/^\[[^\]]*\]\s*/u, ""),
				])
				.filter((label) => label.length >= 2)
				.map((label) => label.toLowerCase()),
		),
	];
	if (labelsLower.length === 0) return [];
	const found: PassageCandidate[] = [];
	const seen = new Set<string>();
	for (const range of curated.ranges) {
		if (!labelsLower.some((label) => range.textLower.includes(label))) continue;
		const blocks = blocksById.get(range.id);
		if (!blocks) continue;
		const meta = metaById.get(range.id);
		const source = { id: range.id, title: meta?.title ?? range.id };
		for (const block of range.blocks) {
			const passage = termPassage(block, ctx.target, source, {
				markAll: false,
				allowPaliOnly: true,
			});
			if (!passage) continue;
			const resolved = attachAnswer(
				passage,
				blocks,
				ctx.target,
				source,
				block,
			);
			const key = `${range.id}:${resolved.passage.paragraph}:${resolved.passage.endParagraph ?? ""}:${resolved.passage.english}`;
			if (seen.has(key)) continue;
			seen.add(key);
			found.push(
				makeCandidate(resolved.passage, {
					ctx,
					meta,
					curated,
					pali: resolved.paliText ?? block.pali,
					forcedCurated: true,
					termMatched: true,
					qa: resolved.qa,
					unresolvedQuestion: resolved.unresolvedQuestion,
				}),
			);
		}
	}
	return found;
}

function definitionalFallbackCandidates(
	ctx: TermContext,
	wordIndex: ImportantWordIndex,
	curated: CuratedIndex,
	metaById: Map<string, DiscourseInfo>,
	blocksById: Map<string, Map<number, DiscourseBlock>>,
): PassageCandidate[] {
	const refs = new Map<string, { id: string; blockKey: number }>();
	for (const label of ctx.labels) {
		const cleaned = label.replace(/^\[[^\]]*\]\s*/u, "");
		const words = [
			...new Set(
				[...cleaned.toLowerCase().matchAll(/\p{L}{2,}/gu)].map(
					(match) => match[0],
				),
			),
		];
		if (words.length === 0) continue;
		let matches: Set<string> | null = null;
		for (const word of words) {
			const found = wordIndex.definitionalBlocks.get(word);
			if (!found) {
				matches = null;
				break;
			}
			if (!matches) {
				matches = new Set(found);
			} else {
				for (const ref of [...matches]) {
					if (!found.has(ref)) matches.delete(ref);
				}
			}
			if (matches.size === 0) break;
		}
		if (!matches) continue;
		for (const ref of matches) {
			const [id, key] = ref.split("\u0000");
			if (!id || key == null) continue;
			refs.set(ref, { id, blockKey: Number(key) });
		}
	}
	const primaryLabel = ctx.labels[0];
	const ordered = [...refs.values()]
		.map((ref) => {
			const block = blocksById.get(ref.id)?.get(ref.blockKey);
			if (!block) return null;
			const signals = definitionalSignalsForTarget(
				block.english,
				block.pali,
				ctx.target,
			);
			if (!signals.definitional) return null;
			const plain = definitionSignalText(block.english);
			const termHits = countTermMentions(plain, {
				labels: ctx.labels,
			});
			const primary = primaryLabel
				? countTermMentions(plain, { labels: [primaryLabel] }) > 0
				: false;
			return {
				ref,
				signals,
				termHits,
				primary,
				curated: curated.byDiscourse.has(ref.id),
				priority:
					metaById.get(ref.id)?.priority ?? Number.NEGATIVE_INFINITY,
			};
		})
		.filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
		.sort(
			(a, b) =>
				Number(b.signals.directDefinitional) -
					Number(a.signals.directDefinitional) ||
				b.termHits - a.termHits ||
				Number(b.primary) - Number(a.primary) ||
				Number(b.curated) - Number(a.curated) ||
				b.priority - a.priority ||
				collectionRank(a.ref.id) - collectionRank(b.ref.id) ||
				a.ref.id.localeCompare(b.ref.id, "en", {
					numeric: true,
					sensitivity: "base",
				}) ||
				a.ref.blockKey - b.ref.blockKey,
		);
	const foundCandidates: PassageCandidate[] = [];
	for (const { ref } of ordered.slice(0, DEFINITIONAL_SEARCH_LIMIT)) {
		const blocks = blocksById.get(ref.id);
		const block = blocks?.get(ref.blockKey);
		if (!blocks || !block) continue;
		const meta = metaById.get(ref.id);
		const source = { id: ref.id, title: meta?.title ?? ref.id };
		const passage = termPassage(block, ctx.target, source, {
			markAll: false,
			allowPaliOnly: true,
		});
		if (!passage) continue;
		const resolved = attachAnswer(passage, blocks, ctx.target, source, block);
		foundCandidates.push(
			makeCandidate(resolved.passage, {
				ctx,
				meta,
				curated,
				pali: resolved.paliText ?? block.pali,
				termMatched: true,
				qa: resolved.qa,
				unresolvedQuestion: resolved.unresolvedQuestion,
			}),
		);
	}
	return foundCandidates;
}

function shortlistDiscourseIds(
	entry: EncyclopediaEntry,
	blocksById: Map<string, Map<number, DiscourseBlock>>,
	metaById: Map<string, DiscourseInfo>,
	curated: CuratedIndex,
	limit: number,
	extraIds: readonly string[] = [],
): string[] {
	const ids = new Map<
		string,
		{ id: string; curated: boolean; priority: number }
	>();
	const addId = (id: string) => {
		if (ids.has(id) || !blocksById.has(id)) return;
		const meta = metaById.get(id);
		ids.set(id, {
			id,
			curated: curated.byDiscourse.has(id),
			priority: meta?.priority ?? Number.NEGATIVE_INFINITY,
		});
	};
	const extraSet = new Set(extraIds);
	for (const item of entry.items) {
		for (const occurrence of item.occurrences ?? []) addId(occurrence.id);
	}
	for (const id of extraIds) addId(id);
	const compare = (
		a: { id: string; curated: boolean; priority: number },
		b: { id: string; curated: boolean; priority: number },
	) =>
		Number(b.curated) - Number(a.curated) ||
		b.priority - a.priority ||
		collectionRank(a.id) - collectionRank(b.id) ||
		a.id.localeCompare(b.id, "en", { numeric: true, sensitivity: "base" });
	const all = [...ids.values()];
	const extras = all.filter((row) => extraSet.has(row.id)).sort(compare);
	const occurrences = all
		.filter((row) => !extraSet.has(row.id))
		.sort(compare);
	return [...extras, ...occurrences].slice(0, limit).map((row) => row.id);
}

const lowerCase = memoizeText((text) => text.toLowerCase());

function shortlistSurfaceCandidates(
	entry: EncyclopediaEntry,
	ctx: TermContext,
	blocksById: Map<string, Map<number, DiscourseBlock>>,
	metaById: Map<string, DiscourseInfo>,
	curated: CuratedIndex,
	limit: number,
	existingKeys: Set<string>,
	extraIds: readonly string[] = [],
): PassageCandidate[] {
	const found: PassageCandidate[] = [];
	const seenKeys = new Set(existingKeys);
	const occurrenceIds = new Set<string>();
	for (const item of entry.items) {
		for (const occurrence of item.occurrences ?? []) {
			occurrenceIds.add(occurrence.id);
		}
	}
	const extraSet = new Set(extraIds);
	const quickLabels = [
		...new Set(
			ctx.labels
				.flatMap((label) => [
					label,
					label.replace(/^\[[^\]]*\]\s*/u, ""),
				])
				.filter((label) => label.length >= 2)
				.map((label) => label.toLowerCase()),
		),
	];
	for (const id of shortlistDiscourseIds(
		entry,
		blocksById,
		metaById,
		curated,
		limit,
		extraIds,
	)) {
		const blocks = blocksById.get(id);
		if (!blocks) continue;
		const meta = metaById.get(id);
		const source = { id, title: meta?.title ?? id };
		const requireEnglish =
			extraSet.has(id) && !occurrenceIds.has(id) && quickLabels.length > 0;
		const ordered = [...blocks.values()].sort(
			(a, b) => a.paragraph - b.paragraph,
		);
		for (const block of ordered) {
			const key = `${id}:${block.paragraph}`;
			if (seenKeys.has(key)) continue;
			if (requireEnglish) {
				const lower = lowerCase(block.english);
				if (!quickLabels.some((label) => lower.includes(label))) continue;
			}
			const passage = termPassage(block, ctx.target, source, {
				markAll: false,
				allowPaliOnly: true,
			});
			if (!passage) continue;
			const resolved = attachAnswer(
				passage,
				blocks,
				ctx.target,
				source,
				block,
			);
			seenKeys.add(key);
			if (resolved.passage.endParagraph) {
				seenKeys.add(`${id}:${resolved.passage.endParagraph}`);
			}
			found.push(
				makeCandidate(resolved.passage, {
					ctx,
					meta,
					curated,
					pali: resolved.paliText ?? block.pali,
					termMatched: true,
					qa: resolved.qa,
					unresolvedQuestion: resolved.unresolvedQuestion,
				}),
			);
		}
	}
	return found;
}

function limitCandidates(
	candidates: readonly PassageCandidate[],
	limit: number,
): PassageCandidate[] {
	return [...candidates]
		.sort(
			(a, b) =>
				(b.relevance ?? 0) - (a.relevance ?? 0) ||
				passageScore(a.passage) - passageScore(b.passage) ||
				(b.priority ?? Number.NEGATIVE_INFINITY) -
					(a.priority ?? Number.NEGATIVE_INFINITY) ||
				a.passage.id.localeCompare(b.passage.id, "en", {
					numeric: true,
					sensitivity: "base",
				}) ||
				a.passage.paragraph - b.passage.paragraph ||
				a.passage.english.localeCompare(b.passage.english),
		)
		.slice(0, limit);
}

function dedupeCandidates(
	candidates: readonly PassageCandidate[],
): PassageCandidate[] {
	const seen = new Set<string>();
	const unique: PassageCandidate[] = [];
	for (const candidate of candidates) {
		const passage = candidate.passage;
		const key = `${passage.id}:${passage.paragraph}:${passage.endParagraph ?? ""}:${passage.english}`;
		if (seen.has(key)) continue;
		seen.add(key);
		unique.push(candidate);
	}
	return unique;
}

function attachAnswer(
	passage: EncyclopediaPassage,
	blocks: ReadonlyMap<number, DiscourseBlock>,
	target: PassageTermTarget,
	source: { id: string; title: string },
	questionBlock?: DiscourseBlock | null,
): {
	passage: EncyclopediaPassage;
	qa: boolean;
	unresolvedQuestion: boolean;
	paliText: string | null;
} {
	const sourcePali = questionBlock?.pali ?? passage.pali ?? null;
	if (!isQuestionEnding(passage.english)) {
		return {
			passage,
			qa: false,
			unresolvedQuestion: false,
			paliText: sourcePali,
		};
	}
	const answerBlock = nextParagraphBlock(blocks, passage.paragraph);
	const answer = answerBlock
		? termPassage(answerBlock, target, source, {
				markAll: false,
				allowPaliOnly: true,
			})
		: null;
	if (
		answerBlock &&
		answer &&
		answerBlock.paragraph > passage.paragraph &&
		!isQuestionEnding(answer.english)
	) {
		return {
			passage: combinePassages(passage, answer),
			qa: true,
			unresolvedQuestion: false,
			paliText:
				[sourcePali, answerBlock.pali].filter(Boolean).join("\n\n") ||
				null,
		};
	}
	return {
		passage,
		qa: false,
		unresolvedQuestion: true,
		paliText: sourcePali,
	};
}

function buildSenseCandidates(
	hits: readonly GlossHit[],
	ctx: TermContext,
	blocksById: Map<string, Map<number, DiscourseBlock>>,
	metaById: Map<string, DiscourseInfo>,
	curated: CuratedIndex,
): PassageCandidate[] {
	const found: PassageCandidate[] = [];
	const seen = new Set<string>();
	for (const hit of hits) {
		const blocks = blocksById.get(hit.discourseId);
		if (!blocks) continue;
		const block = blocks.get(hit.blockIndex);
		if (!block) continue;
		const meta = metaById.get(hit.discourseId);
		const source = {
			id: hit.discourseId,
			title: hit.discourseTitle || meta?.title || hit.discourseId,
		};
		const target: PassageTermTarget = {
			...ctx.target,
			gloss: hit.gloss,
		};
		const definitionalLongParagraph =
			block.english.length > PASSAGE_MAX_CHARS &&
			definitionalSignalsForTarget(block.english, block.pali, ctx.target)
				.definitional;
		const question =
			(definitionalLongParagraph
				? termPassage(block, ctx.target, source)
				: null) ?? glossPassage(block, hit.gloss, source, ctx.target.paliHasTerm);
		if (!question) continue;
		const resolved = attachAnswer(question, blocks, target, source, block);
		const passage = resolved.passage;
		const key = `${source.id}:${passage.paragraph}:${passage.endParagraph ?? ""}:${passage.english}`;
		if (seen.has(key)) continue;
		seen.add(key);
		found.push(
			makeCandidate(passage, {
				ctx,
				meta,
				curated,
				pali: resolved.paliText ?? block.pali,
				qa: resolved.qa,
				termMatched: true,
				unresolvedQuestion: resolved.unresolvedQuestion,
			}),
		);
	}
	return found;
}

function resolveManualPassages(
	requests: readonly EncyclopediaManualPassage[] | undefined,
	ctx: TermContext,
	blocksById: Map<string, Map<number, DiscourseBlock>>,
	metaById: Map<string, DiscourseInfo>,
	titles: Map<string, string>,
): EncyclopediaPassage[] {
	if (!requests?.length) return [];
	const picked: EncyclopediaPassage[] = [];
	const seenIds = new Set<string>();
	for (const request of requests) {
		if (picked.length >= MAX_PASSAGES) break;
		if (seenIds.has(request.id)) continue;
		const blocks = blocksById.get(request.id);
		if (!blocks) continue;
		const meta = metaById.get(request.id);
		const source = {
			id: request.id,
			title: meta?.title ?? titles.get(request.id) ?? request.id,
		};
		const passage = rangePassage(
			blocks,
			request.paragraph,
			request.end ?? request.paragraph,
			ctx.target,
			source,
			{
				markAll: true,
				clip: false,
				requireTerm: false,
				allowUnmarked: true,
			},
		);
		if (!passage) continue;
		seenIds.add(request.id);
		picked.push(passage);
	}
	return picked;
}

/**
 * Two passages for the main sense, then the strongest remaining candidates.
 * Each other sense may add at most one candidate and gets a small nudge so
 * genuinely different senses still surface when competitive.
 */
function sensePassages(
	entry: EncyclopediaEntry,
	candidatesByKey: Map<string, PassageCandidate[]>,
	supplemental: readonly PassageCandidate[],
	taken: readonly EncyclopediaPassage[],
): EncyclopediaPassage[] {
	const pickedAll = [...taken];
	const added: EncyclopediaPassage[] = [];
	const addFrom = (pool: readonly PassageCandidate[], count: number) => {
		const room = MAX_PASSAGES - pickedAll.length;
		if (room <= 0 || count <= 0) return;
		const picks = pickPassages(pool, Math.min(room, count), pickedAll);
		pickedAll.push(...picks);
		added.push(...picks);
	};
	const pools = senseGroups(entry).map((group) =>
		dedupeCandidates(
			group.keys.flatMap((key) => candidatesByKey.get(key) ?? []),
		),
	);
	const mainPool = dedupeCandidates([...(pools[0] ?? []), ...supplemental]);
	if (pools.length === 0) {
		addFrom(mainPool, MAX_PASSAGES - pickedAll.length);
		return added;
	}
	addFrom(mainPool, 2);
	// Term headwords carry distinct lexical senses, so give each remaining
	// sense a slot before definitional top-ups. Thematic entries let strong
	// definitional passages compete for the remaining slots.
	if (entry.kind === "term") {
		for (const pool of pools.slice(1)) {
			if (MAX_PASSAGES - pickedAll.length <= 0) break;
			addFrom(pool, 1);
		}
	}
	const remaining = MAX_PASSAGES - pickedAll.length;
	if (remaining > 0) {
		const secondaryBest: PassageCandidate[] = [];
		const pickedIds = new Set(pickedAll.map((passage) => passage.id));
		for (const pool of pools.slice(1)) {
			const best = limitCandidates(
				pool.filter((candidate) => !pickedIds.has(candidate.passage.id)),
				1,
			)[0];
			if (!best) continue;
			secondaryBest.push({
				...best,
				relevance: (best.relevance ?? 0) + SECONDARY_SENSE_BONUS,
			});
		}
		const remainingPool =
			entry.kind === "term"
				? dedupeCandidates([
						...mainPool,
						...pools.slice(1).flat(),
						...secondaryBest,
					])
				: dedupeCandidates([...mainPool, ...secondaryBest]);
		addFrom(remainingPool, remaining);
	}
	return added;
}

const MAX_FAMILY = 6;

/** Compounds and longer forms of a headword, and the headwords inside it. */
function attachFamilies(entries: Record<string, EncyclopediaEntry>) {
	const list = Object.values(entries)
		.filter((entry) => !/\s/.test(entry.norm))
		.map((entry) => ({ entry, uses: discourseCount(entry) }));
	const members = new Map<string, typeof list>();
	const add = (norm: string, member: (typeof list)[number]) => {
		const group = members.get(norm);
		if (group) group.push(member);
		else members.set(norm, [member]);
	};
	for (const short of list) {
		// Shorter lemmas turn up inside unrelated words.
		if (short.entry.norm.length < 5) continue;
		const stem = short.entry.norm.slice(0, -1);
		for (const long of list) {
			if (long === short || long.entry.norm.length <= short.entry.norm.length) continue;
			if (!long.entry.norm.includes(stem)) continue;
			if (!paliTextHasLemma(long.entry.pali, short.entry.pali)) continue;
			add(short.entry.norm, long);
			add(long.entry.norm, short);
		}
	}
	const uses = new Map(list.map((member) => [member.entry.norm, member]));
	for (const [word, others] of Object.entries(relatedWords)) {
		for (const other of others) {
			const [a, b] = [word, other].map((name) => {
				const entry = entries[automationKeyForText(name)];
				return entry && (uses.get(entry.norm) ?? { entry, uses: discourseCount(entry) });
			});
			if (!a || !b || members.get(a.entry.norm)?.includes(b)) continue;
			add(a.entry.norm, b);
			add(b.entry.norm, a);
		}
	}
	for (const [norm, group] of members) {
		entries[norm]!.family = group
			.sort((a, b) => b.uses - a.uses || a.entry.norm.localeCompare(b.entry.norm))
			.slice(0, MAX_FAMILY)
			.map(({ entry }) => ({
				norm: entry.norm,
				pali: entry.pali,
				...(entry.labels[0] ? { label: entry.labels[0] } : {}),
			}));
	}
}

function draftToEntry(norm: string, draft: EntryDraft): EncyclopediaEntry {
	const related = relatedFrom(draft.links);
	const isPerson = glossesNamePerson(norm, draft.labelCounts);
	const senses: EncyclopediaItem[] = [];
	for (const [key, sense] of draft.senses) {
		const gloss = mostCommonForm(sense.glossCounts, key);
		const label = mostCommonForm(sense.labelCounts, "");
		const occurrences = sortOccurrences([...sense.occurrences.values()]);
		senses.push({
			id: `tooltip:${key}`,
			origin: "automation",
			source: "tooltip",
			automationKey: key,
			gloss,
			...(label ? { label } : {}),
			occurrences,
		});
	}
	senses.sort(
		(a, b) =>
			(b.occurrences?.length ?? 0) - (a.occurrences?.length ?? 0) ||
			(a.gloss ?? "").localeCompare(b.gloss ?? ""),
	);
	const occurrencesBySlug = new Map<string, EncyclopediaOccurrence[]>();
	for (const link of draft.links) {
		if (!mapDiscoursesAttachToNorm(norm, link)) continue;
		if (link.source === "person" && !isPerson) continue;
		const incoming =
			link.source === "person"
				? (link.occurrences ?? [])
				: (link.occurrencesByNorm?.get(norm) ?? []);
		if (incoming.length === 0) continue;
		const prev = occurrencesBySlug.get(link.onSlug) ?? [];
		const seen = new Set(prev.map((occurrence) => occurrence.id));
		const merged = [...prev];
		for (const occurrence of incoming) {
			if (seen.has(occurrence.id)) continue;
			seen.add(occurrence.id);
			merged.push(occurrence);
		}
		occurrencesBySlug.set(link.onSlug, sortOccurrences(merged));
	}
	const maps: EncyclopediaItem[] = related.map((relatedLink) => {
		const occurrences = occurrencesBySlug.get(relatedLink.slug);
		return {
			id: `${relatedLink.kind}:${relatedLink.slug}`,
			origin: "automation",
			source: relatedLink.kind,
			automationKey: relatedLink.slug,
			onSlug: relatedLink.slug,
			...(occurrences && occurrences.length > 0 ? { occurrences } : {}),
		};
	});
	const forms = [
		...new Map(
			rankedLabels(draft.otherForms)
				.reverse()
				.map((form) => [automationKeyForText(form), form]),
		).values(),
	].reverse();
	const kind = bestKind(
		isPerson
			? draft.links
			: draft.links.filter((link) => link.source !== "person"),
	);
	return {
		norm,
		pali: listedHeadword(norm) ?? mostCommonForm(draft.formCounts, norm),
		...(forms.length > 0 ? { forms } : {}),
		labels: rankedLabels(draft.labelCounts),
		kind,
		status: related.length > 0 ? "seeded" : "raw",
		related,
		dictionary: null,
		items: [...senses, ...maps],
	};
}

export async function generateEncyclopedia(root = repoRoot): Promise<EncyclopediaMeta> {
	const start = Date.now();
	const files = parseDiscourses(root);
	const paliFiles = parsePaliDiscourses(root);
	const titles = new Map(referenceTitles(root));
	for (const file of files) titles.set(file.id, file.title);
	const drafts = new Map<string, EntryDraft>();
	const metaById = new Map<string, DiscourseInfo>();
	for (const file of files) {
		metaById.set(file.id, {
			id: file.id,
			title: file.title,
			...(file.priority != null ? { priority: file.priority } : {}),
			qualities: file.qualities,
			themes: file.themes,
			tagNorms: [
				...new Set(
					[...file.qualities, ...file.themes]
						.map((tag) => automationKeyForText(tag))
						.filter(Boolean),
				),
			],
		});
	}
	const overlayPassages = loadEncyclopediaPassageOverlay(root);

	const paliById = new Map(paliFiles.map((file) => [file.id, file.body]));
	const blocksById = new Map<string, Map<number, DiscourseBlock>>();
	const hits: GlossHit[] = [];
	const formUses = new Map<string, number>();
	for (const file of files) {
		const blocks = discourseBlocks(
			matter(file.body).content,
			paliById.get(file.id) ?? null,
		);
		blocksById.set(file.id, blocks);
		for (const hit of extractGlossHits(file.body, file.id)) {
			hits.push(hit);
			bump(formUses, hit.norm);
		}
	}

	const simileFile = path.join(root, "src/data/simileMappings.json");
	const personFile = path.join(root, "src/data/personMappings.json");
	const simileJson = readJson(simileFile);
	const personJson = readJson(personFile);
	const mapLinks = [
		...topicLinks(),
		...qualityLinks(root),
		...(simileJson ? simileLinksFromJson(simileJson) : simileLinksFromFiles(files)),
		...(personJson
			? personLinksFromJson(personJson)
			: personLinksFromFiles(root, files)),
	];
	const formNorms = [
		...formUses.keys(),
		...mapLinks.flatMap((link) => link.seedNorms),
	];
	const filed = headwordNorms(
		new Map(formNorms.map((norm) => [norm, formUses.get(norm) ?? 0])),
	);
	const links = mapLinks.map((link) => fileLink(link, filed));
	attachPaliOccurrences(links, paliFiles, titles);

	for (const hit of hits) {
		const norm = filed.get(hit.norm) ?? hit.norm;
		const draft = ensureDraft(drafts, norm);
		bumpForm(draft, norm, hit.pali);
		bump(draft.labelCounts, hit.label);
		const key = automationKeyForText(hit.gloss);
		let sense = draft.senses.get(key);
		if (!sense) {
			sense = {
				glossCounts: new Map(),
				labelCounts: new Map(),
				occurrences: new Map(),
				hits: [],
			};
			draft.senses.set(key, sense);
		}
		bump(sense.glossCounts, hit.gloss);
		bump(sense.labelCounts, hit.label);
		if (hit.discourseId) {
			const id = hit.discourseId;
			const occurrence: EncyclopediaOccurrence = sense.occurrences.get(id) ?? {
				id, title: hit.discourseTitle || id,
			};
			const paragraph = blocksById.get(id)?.get(hit.blockIndex)?.paragraph;
			if (paragraph && !occurrence.paragraphs?.includes(paragraph)) {
				(occurrence.paragraphs ??= []).push(paragraph);
			}
			sense.occurrences.set(id, occurrence);
		}
		sense.hits.push(hit);
	}
	const curated = loadCuratedIndex(root, blocksById);
	const importantWordIndex = buildImportantWordIndex(files, blocksById, curated);

	for (const link of links) {
		for (const norm of link.seedNorms) {
			seedDraft(drafts, norm, link.surfaces.get(norm));
		}
		for (const norm of link.norms) {
			const draft = drafts.get(norm);
			if (!draft) continue;
			if (
				draft.links.some(
					(existing) =>
						existing.source === link.source && existing.onSlug === link.onSlug,
				)
			) {
				continue;
			}
			draft.links.push(link);
		}
	}

	const entries: Record<string, EncyclopediaEntry> = {};
	const manualHandled = new Set<string>();
	for (const [norm, draft] of drafts) {
		const entry = draftToEntry(norm, draft);
		const ctx = termContext(entry);
		const manual = resolveManualPassages(
			overlayPassages.get(norm),
			ctx,
			blocksById,
			metaById,
			titles,
		);
		manualHandled.add(norm);
		let passages: EncyclopediaPassage[] = [];
		if (draft.senses.size > 0) {
			const candidatesByKey = new Map<string, PassageCandidate[]>();
			const existingKeys = new Set<string>();
			for (const [key, sense] of draft.senses) {
				const candidates = buildSenseCandidates(
					sense.hits,
					ctx,
					blocksById,
					metaById,
					curated,
				);
				candidatesByKey.set(key, candidates);
				for (const candidate of candidates) {
					existingKeys.add(
						`${candidate.passage.id}:${candidate.passage.paragraph}`,
					);
					if (candidate.passage.endParagraph) {
						existingKeys.add(
							`${candidate.passage.id}:${candidate.passage.endParagraph}`,
						);
					}
				}
			}
			const curatedFallback = curatedFallbackCandidates(
				ctx,
				curated,
				metaById,
				blocksById,
			);
			const definitionalFallback = definitionalFallbackCandidates(
				ctx,
				importantWordIndex,
				curated,
				metaById,
				blocksById,
			);
			const supplemental = [...curatedFallback, ...definitionalFallback];
			const extraIds = importantDiscourseIds(
				importantWordIndex,
				ctx,
				curated,
				metaById,
				IMPORTANT_SEARCH_LIMIT,
			);
			supplemental.push(
				...shortlistSurfaceCandidates(
					entry,
					ctx,
					blocksById,
					metaById,
					curated,
					THIN_SEARCH_LIMIT,
					existingKeys,
					extraIds,
				),
			);
			const boundedSupplemental = limitCandidates(
				dedupeCandidates(supplemental),
				SUPPLEMENTAL_LIMIT,
			);
			const automatic = sensePassages(
				entry,
				candidatesByKey,
				boundedSupplemental,
				manual,
			);
			passages = [...manual, ...automatic].slice(0, MAX_PASSAGES);
		} else {
			const extraIds = importantDiscourseIds(
				importantWordIndex,
				ctx,
				curated,
				metaById,
				IMPORTANT_SEARCH_LIMIT + 4,
			);
			const supplemental = dedupeCandidates([
				...curatedFallbackCandidates(ctx, curated, metaById, blocksById),
				...definitionalFallbackCandidates(
					ctx,
					importantWordIndex,
					curated,
					metaById,
					blocksById,
				),
				...shortlistSurfaceCandidates(
					entry,
					ctx,
					blocksById,
					metaById,
					curated,
					SURFACE_SEARCH_LIMIT,
					new Set(),
					extraIds,
				),
			]);
			const room = MAX_PASSAGES - manual.length;
			const automatic =
				room > 0
					? pickPassages(limitCandidates(supplemental, SUPPLEMENTAL_LIMIT), room, manual)
					: [];
			passages = [...manual, ...automatic].slice(0, MAX_PASSAGES);
		}
		entries[norm] = passages.length > 0 ? { ...entry, passages } : entry;
	}
	attachFamilies(entries);
	const merged = mergeOverlayIntoIndex(
		{ version: 1, entries },
		loadEncyclopediaOverlay(root),
	);
	for (const [norm, requests] of overlayPassages) {
		if (manualHandled.has(norm)) continue;
		const entry = merged.entries[norm];
		if (!entry) continue;
		const ctx = termContext(entry);
		const manual = resolveManualPassages(
			requests,
			ctx,
			blocksById,
			metaById,
			titles,
		);
		if (manual.length > 0) {
			const manualIds = new Set(manual.map((passage) => passage.id));
			const existing = (entry.passages ?? []).filter(
				(passage) => !manualIds.has(passage.id),
			);
			merged.entries[norm] = {
				...entry,
				passages: [...manual, ...existing].slice(0, MAX_PASSAGES),
			};
		}
	}
	const ordered: Record<string, EncyclopediaEntry> = {};
	for (const norm of Object.keys(merged.entries).sort()) {
		ordered[norm] = merged.entries[norm];
	}
	const index = { version: 1 as const, entries: ordered };
	const meta = summarizeEncyclopedia(index);

	const generatedDir = path.join(root, "generated");
	await mkdir(generatedDir, { recursive: true });
	const indexJson = JSON.stringify(index);
	const indexPath = path.join(generatedDir, "encyclopedia-index.json");
	await writeFile(indexPath, indexJson, "utf8");
	await writeGzipCompanion(indexPath, indexJson);
	await writeFile(
		path.join(generatedDir, "encyclopedia-meta.json"),
		`${JSON.stringify(meta, null, 2)}\n`,
		"utf8",
	);
	// Small manifest for the bottom-drawer encyclopedia link: every valid
	// /encyclopedia/<norm> key, other written forms included, so the client can
	// pick a direct entry or fall back to search without loading the full index.
	const normsJson = JSON.stringify(
		[...new Set([...Object.keys(ordered), ...filed.keys()])].sort(),
	);
	await writeFile(
		path.join(generatedDir, "encyclopedia-norms.json"),
		normsJson,
		"utf8",
	);

	const kb = Buffer.byteLength(indexJson, "utf8") / 1024;
	const ms = Date.now() - start;
	console.log(
		`encyclopedia: wrote ${meta.entries} entries (raw ${meta.byStatus.raw}, seeded ${meta.byStatus.seeded}, reviewed ${meta.byStatus.reviewed}; term ${meta.byKind.term}, topic ${meta.byKind.topic}, quality ${meta.byKind.quality}, person ${meta.byKind.person}, simile ${meta.byKind.simile}, place ${meta.byKind.place}) to generated/encyclopedia-index.json (${kb.toFixed(1)} KB) in ${ms}ms`,
	);
	for (const [a, b] of possibleDoubles(Object.values(ordered))) {
		console.warn(
			`encyclopedia: "${a}" and "${b}" may be one word. File them together or as separate words in src/data/encyclopediaVariants.ts`,
		);
	}
	return meta;
}

const isDirectRun = process.argv[1]?.includes("generateEncyclopedia");
if (isDirectRun) {
	generateEncyclopedia().catch((err) => {
		console.error("encyclopedia generation failed:", err);
		process.exit(1);
	});
}
