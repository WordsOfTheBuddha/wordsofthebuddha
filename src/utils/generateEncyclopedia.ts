#!/usr/bin/env node

/**
 * Build generated/encyclopedia-index.json from English MDX glosses plus the
 * topic, quality, person, and simile maps. A person's recorded discourses
 * are kept on that person's headword, alongside any gloss senses.
 * Quality and topic Pāli headwords also pick up discourses where that form
 * occurs in the Pāli text. Human YAML wins on key collision.
 */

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
import { getAllTopics } from "./loadTopics";
import { toChicagoTitleCase } from "./toChicagoTitleCase";
import { writeGzipCompanion } from "./gzipJsonFile";
import { loadEncyclopediaOverlay } from "./encyclopediaIndex";
import {
	automationKeyForText,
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
	paliTextHasLemma,
	paliTokensHaveLemma,
	senseGroups,
	sortOccurrences,
	summarizeEncyclopedia,
} from "./encyclopedia";
import {
	discourseBlocks,
	glossPassage,
	pickPassages,
	surfacePassage,
	type DiscourseBlock,
} from "./encyclopediaPassages";
import type {
	EncyclopediaEntry,
	EncyclopediaItem,
	EncyclopediaKind,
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
	occurrences: Map<string, string>;
	passages: EncyclopediaPassage[];
}

interface EntryDraft {
	formCounts: Map<string, number>;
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
}

function bump(counts: Map<string, number>, key: string) {
	if (!key) return;
	counts.set(key, (counts.get(key) ?? 0) + 1);
}

function emptyDraft(): EntryDraft {
	return {
		formCounts: new Map(),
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

/** Create a map-only entry. Does not add a spelling vote when glosses already exist. */
function seedDraft(
	drafts: Map<string, EntryDraft>,
	norm: string,
	surface?: string,
) {
	if (drafts.has(norm)) return;
	const draft = emptyDraft();
	if (surface) bump(draft.formCounts, surface);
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
			const link = personLink(slug, title, discoursesFromPersonRow(row));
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
				const curated = curation[slug]?.title?.trim();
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
	for (const norm of needles.keys()) hits.set(norm, []);
	for (const file of paliFiles) {
		const tokens = paliSurfaceTokens(file.body);
		for (const [norm, surface] of needles) {
			if (!paliTokensHaveLemma(tokens, file.body, surface)) continue;
			hits.get(norm)?.push({
				id: file.id,
				title: titles.get(file.id) || file.title || file.id,
			});
		}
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
			parsed.push({
				id: slug,
				title,
				body: text,
				similes,
				characters: normalizePersonParts(doc.data.character),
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
/** Discourses searched for a word that no gloss names. */
const SURFACE_SEARCH_LIMIT = 40;

/** Two passages for the main sense, one for each other sense, then top up. */
function sensePassages(
	entry: EncyclopediaEntry,
	draft: EntryDraft,
): EncyclopediaPassage[] {
	const pools = senseGroups(entry).map((group) =>
		group.keys.flatMap((key) => draft.senses.get(key)?.passages ?? []),
	);
	const picked: EncyclopediaPassage[] = [];
	pools.forEach((pool, index) => {
		const room = MAX_PASSAGES - picked.length;
		if (room > 0) {
			picked.push(...pickPassages(pool, Math.min(room, index === 0 ? 2 : 1), picked));
		}
	});
	for (const pool of pools) {
		const room = MAX_PASSAGES - picked.length;
		if (room > 0) picked.push(...pickPassages(pool, room, picked));
	}
	return picked;
}

function surfacePassages(
	entry: EncyclopediaEntry,
	blocksById: Map<string, Map<number, DiscourseBlock>>,
): EncyclopediaPassage[] {
	const candidates: EncyclopediaPassage[] = [];
	const seen = new Set<string>();
	for (const item of entry.items) {
		for (const occurrence of item.occurrences ?? []) {
			if (seen.size >= SURFACE_SEARCH_LIMIT) break;
			const blocks = blocksById.get(occurrence.id);
			if (!blocks || seen.has(occurrence.id)) continue;
			seen.add(occurrence.id);
			for (const block of blocks.values()) {
				const passage = surfacePassage(
					block,
					entry.pali,
					(pali) => paliTextHasLemma(pali, entry.pali),
					occurrence,
				);
				if (passage) candidates.push(passage);
			}
		}
	}
	return pickPassages(candidates, MAX_PASSAGES);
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
		const occurrences = sortOccurrences(
			[...sense.occurrences.entries()].map(([id, title]) => ({ id, title })),
		);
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
	const kind = bestKind(
		isPerson
			? draft.links
			: draft.links.filter((link) => link.source !== "person"),
	);
	return {
		norm,
		pali: mostCommonForm(draft.formCounts, norm),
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

	const paliById = new Map(paliFiles.map((file) => [file.id, file.body]));
	const blocksById = new Map<string, Map<number, DiscourseBlock>>();
	for (const file of files) {
		const blocks = discourseBlocks(
			matter(file.body).content,
			paliById.get(file.id) ?? null,
		);
		blocksById.set(file.id, blocks);
		for (const hit of extractGlossHits(file.body, file.id)) {
			const draft = ensureDraft(drafts, hit.norm);
			bump(draft.formCounts, hit.pali);
			bump(draft.labelCounts, hit.label);
			const key = automationKeyForText(hit.gloss);
			let sense = draft.senses.get(key);
			if (!sense) {
				sense = {
					glossCounts: new Map(),
					labelCounts: new Map(),
					occurrences: new Map(),
					passages: [],
				};
				draft.senses.set(key, sense);
			}
			bump(sense.glossCounts, hit.gloss);
			bump(sense.labelCounts, hit.label);
			if (hit.discourseId && !sense.occurrences.has(hit.discourseId)) {
				sense.occurrences.set(hit.discourseId, hit.discourseTitle || hit.discourseId);
			}
			const block = blocks.get(hit.blockIndex);
			const passage =
				block &&
				glossPassage(block, hit.gloss, {
					id: hit.discourseId,
					title: hit.discourseTitle,
				});
			if (passage) sense.passages.push(passage);
		}
	}

	const simileFile = path.join(root, "src/data/simileMappings.json");
	const personFile = path.join(root, "src/data/personMappings.json");
	const simileJson = readJson(simileFile);
	const personJson = readJson(personFile);
	const links = [
		...topicLinks(),
		...qualityLinks(root),
		...(simileJson ? simileLinksFromJson(simileJson) : simileLinksFromFiles(files)),
		...(personJson
			? personLinksFromJson(personJson)
			: personLinksFromFiles(root, files)),
	];
	attachPaliOccurrences(links, paliFiles, titles);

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
	for (const [norm, draft] of drafts) {
		const entry = draftToEntry(norm, draft);
		const passages =
			draft.senses.size > 0
				? sensePassages(entry, draft)
				: surfacePassages(entry, blocksById);
		entries[norm] = passages.length > 0 ? { ...entry, passages } : entry;
	}
	attachFamilies(entries);
	const merged = mergeOverlayIntoIndex(
		{ version: 1, entries },
		loadEncyclopediaOverlay(root),
	);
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

	const kb = Buffer.byteLength(indexJson, "utf8") / 1024;
	const ms = Date.now() - start;
	console.log(
		`encyclopedia: wrote ${meta.entries} entries (raw ${meta.byStatus.raw}, seeded ${meta.byStatus.seeded}, reviewed ${meta.byStatus.reviewed}; term ${meta.byKind.term}, topic ${meta.byKind.topic}, quality ${meta.byKind.quality}, person ${meta.byKind.person}, simile ${meta.byKind.simile}, place ${meta.byKind.place}) to generated/encyclopedia-index.json (${kb.toFixed(1)} KB) in ${ms}ms`,
	);
	return meta;
}

const isDirectRun = process.argv[1]?.includes("generateEncyclopedia");
if (isDirectRun) {
	generateEncyclopedia().catch((err) => {
		console.error("encyclopedia generation failed:", err);
		process.exit(1);
	});
}
