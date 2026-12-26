#!/usr/bin/env node

/**
 * Build generated/entry-pages.json: what each `/on/<slug>` page quotes, where
 * it says to start, and the paragraph every simile sits in. Runs after
 * generateEncyclopedia.ts, whose passages and word links it reuses.
 * The rules are in entryPageSelection.ts.
 */

import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { globSync } from "glob";
import matter from "gray-matter";
import yaml from "js-yaml";
import {
	automationKeyForText,
	paliTextHasDefiniendumLemma,
	paliTextHasLemma,
} from "./encyclopedia";
import {
	discourseBlocks,
	pickPassages,
	rangePassage,
	type DiscourseBlock,
	type PassageCandidate,
	type PassageTermTarget,
} from "./encyclopediaPassages";
import {
	ENTRY_PASSAGE_LIMIT,
	discoursesCitedIn,
	entryLabels,
	entryOverrideFromDocument,
	entryPassageCandidates,
	foremostPassage,
	locateSimile,
	namesEntry,
	narrowingSubjects,
	rankStart,
	similePassage,
	type EntryDiscourse,
} from "./entryPageSelection";
import { OPEN_LIST_MAX } from "./entryListLimits";
import { buildAllContent, canonicalOnSlug, findContentBySlug } from "./discover-data";
import { buildOnPageLists, type OnPageDiscourseItem } from "./onPageLists";
import type { UnifiedContentItem } from "../types/discover";
import type {
	EncyclopediaEntry,
	EncyclopediaIndexFile,
	EncyclopediaPassage,
} from "../types/encyclopedia";
import type {
	EntryLink,
	EntryPage,
	EntryPageOverride,
	EntryPagesFile,
	EntryStartItem,
} from "../types/entryPage";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Links shown on a page before the reader asks for the rest. */
const MAX_ABOUT = 4;

interface Library {
	blocks: Map<string, Map<number, DiscourseBlock>>;
	titles: Map<string, string>;
	curated: Map<string, Array<{ start: number; end: number }>>;
}

function loadLibrary(root: string): Library {
	const pali = new Map<string, string>();
	for (const rel of globSync("src/content/pli/**/*.{md,mdx}", { cwd: root })) {
		const doc = matter(readFileSync(path.join(root, rel), "utf8"));
		const slug = String(doc.data.slug ?? path.basename(rel).replace(/\.mdx?$/, ""));
		pali.set(slug, doc.content);
	}
	const blocks = new Map<string, Map<number, DiscourseBlock>>();
	const titles = new Map<string, string>();
	for (const rel of globSync("src/content/en/**/*.mdx", { cwd: root })) {
		const doc = matter(readFileSync(path.join(root, rel), "utf8"));
		const slug = String(doc.data.slug ?? path.basename(rel, ".mdx"));
		blocks.set(slug, discourseBlocks(doc.content, pali.get(slug) ?? null));
		titles.set(slug, String(doc.data.title ?? slug));
	}
	const curated: Library["curated"] = new Map();
	for (const rel of globSync("src/content/word-of-the-buddha/*.mdx", { cwd: root })) {
		const text = readFileSync(path.join(root, rel), "utf8");
		for (const [, attrs = ""] of text.matchAll(/<Passage\b([^>]*?)\/>/g)) {
			const id = /slug="([^"]+)"/.exec(attrs)?.[1]?.trim();
			if (!id) continue;
			const start = Number(/start=\{(\d+)\}/.exec(attrs)?.[1] ?? 1);
			const end = Number(/end=\{(\d+)\}/.exec(attrs)?.[1] ?? Infinity);
			curated.set(id, [...(curated.get(id) ?? []), { start, end }]);
		}
	}
	return { blocks, titles, curated };
}

export function loadEntryOverrides(root = repoRoot): Map<string, EntryPageOverride> {
	const overrides = new Map<string, EntryPageOverride>();
	const file = path.join(root, "src", "data", "entryPages.yaml");
	if (!existsSync(file)) return overrides;
	const doc = yaml.load(readFileSync(file, "utf8"));
	if (!doc || typeof doc !== "object") return overrides;
	for (const [slug, row] of Object.entries(doc)) {
		const parsed = entryOverrideFromDocument(row);
		if (parsed) overrides.set(slug, parsed);
		else console.warn(`entry-pages: nothing usable under ${slug} in entryPages.yaml`);
	}
	return overrides;
}

function paliHeads(item: UnifiedContentItem): string[] {
	return (item.pali ?? [])
		.flatMap((raw) => raw.split(","))
		.map((word) => word.trim())
		.filter(Boolean);
}

/** "Venerable Ānanda" is "Ānanda" in the running text. */
function personName(title: string): string {
	return title.replace(
		/^(?:Venerable|Bhikkhunī|Bhikkhu|Brahmin|King|Queen|Headman|Householder|Deity|Buddha|Prince|Layman|Laywoman)\s+/u,
		"",
	);
}

function isTheme(item: UnifiedContentItem): boolean {
	return item.type === "topic" || item.type === "quality";
}

export function buildEntryPages(root = repoRoot): EntryPagesFile {
	const library = loadLibrary(root);
	const overrides = loadEntryOverrides(root);
	const indexPath = path.join(root, "generated", "encyclopedia-index.json");
	const glosses: Record<string, EncyclopediaEntry> = existsSync(indexPath)
		? (JSON.parse(readFileSync(indexPath, "utf8")) as EncyclopediaIndexFile).entries
		: {};
	const all = buildAllContent();
	const pages: Record<string, EntryPage> = {};

	// One item per address, the one `/on/<slug>` shows.
	const items = new Map<string, UnifiedContentItem>();
	for (const candidate of all) {
		const slug = canonicalOnSlug(candidate.slug);
		if (items.has(slug)) continue;
		const { item } = findContentBySlug(slug, all);
		if (item) items.set(slug, item);
	}
	const themes = [...items].filter(([, item]) => isTheme(item));
	const themeNames = themes.map(([slug, item]) => ({
		slug,
		title: item.title,
		ids: new Set(item.discourses.map((discourse) => discourse.id)),
	}));

	const breadth = new Map<string, number>();
	for (const { ids } of themeNames) {
		for (const id of ids) breadth.set(id, (breadth.get(id) ?? 0) + 1);
	}

	const discoursesOf = (slug: string, item: UnifiedContentItem) => {
		const lists = buildOnPageLists(
			slug,
			item.type,
			item.title,
			item.discourses as OnPageDiscourseItem[],
		);
		return [...lists.primaryDiscourses, ...lists.additionalDiscourses].map(
			(discourse) =>
				({
					...discourse,
					breadth: breadth.get(discourse.id),
				}) as EntryDiscourse,
		);
	};

	const narrow = (slug: string, page: EntryPage, discourses: EntryDiscourse[]) => {
		const subjects = narrowingSubjects(
			slug,
			discourses.map((discourse) => discourse.id),
			themeNames,
		);
		if (subjects.length > 0) page.narrow = subjects;
	};

	const manualPassages = (
		slug: string,
		target: PassageTermTarget,
	): EncyclopediaPassage[] =>
		(overrides.get(slug)?.passages ?? []).flatMap((request) => {
			const blocks = library.blocks.get(request.id);
			const passage =
				blocks &&
				rangePassage(
					blocks,
					request.paragraph,
					request.end ?? request.paragraph,
					request.mark ? { labels: [request.mark] } : target,
					{ id: request.id, title: library.titles.get(request.id) ?? request.id },
					{
						markAll: true,
						clip: Boolean(request.mark),
						requireTerm: false,
						allowUnmarked: true,
					},
				);
			if (!passage) {
				console.warn(
					`entry-pages: ${slug} quotes ${request.id} paragraph ${request.paragraph}, which does not exist`,
				);
				return [];
			}
			return [passage];
		});

	const manualStart = (slug: string): EntryStartItem[] =>
		(overrides.get(slug)?.start ?? []).flatMap((row) => {
			const title = library.titles.get(row.id);
			if (title) return [{ ...row, title }];
			console.warn(`entry-pages: ${slug} starts with ${row.id}, which does not exist`);
			return [];
		});

	for (const [slug, item] of themes) {
		const discourses = discoursesOf(slug, item);
		const heads = paliHeads(item);
		const words: Record<string, string> = {};
		const glossLabels: string[] = [];
		for (const head of heads) {
			const norm = automationKeyForText(head.replace(/\s*\+\s*/g, " + "));
			const entry = glosses[norm] ?? glosses[automationKeyForText(head)];
			if (!entry) continue;
			words[head] = entry.norm;
			glossLabels.push(
				...entry.labels.filter((label) => namesEntry(label, item.title)).slice(0, 4),
			);
		}
		const target: PassageTermTarget = {
			labels: entryLabels(item.title, item.synonyms, glossLabels),
			...(heads[0]
				? {
						pali: heads[0],
						paliHasTerm: (text) =>
							heads.some((head) => paliTextHasLemma(text, head)),
						paliHasStandaloneTerm: (text) =>
							heads.some((head) => paliTextHasDefiniendumLemma(text, head)),
					}
				: {}),
		};
		const manual = manualPassages(slug, target);
		const candidates: PassageCandidate[] = entryPassageCandidates(
			discourses.flatMap((discourse) => {
				const blocks = library.blocks.get(discourse.id);
				if (!blocks) return [];
				const ranges = library.curated.get(discourse.id);
				return [
					{
						discourse,
						blocks,
						isCurated: (paragraph: number) =>
							!!ranges?.some(
								(range) => paragraph >= range.start && paragraph <= range.end,
							),
					},
				];
			}),
			item.title,
			target,
		);
		const passages = [
			...manual,
			...pickPassages(candidates, ENTRY_PASSAGE_LIMIT - manual.length, manual),
		];
		// Nothing in the page's own discourses says the word: use its gloss.
		if (passages.length < 2) {
			const seen = new Set(passages.map((passage) => passage.id));
			for (const norm of new Set(Object.values(words))) {
				for (const passage of glosses[norm]?.passages ?? []) {
					if (passages.length >= ENTRY_PASSAGE_LIMIT || seen.has(passage.id)) continue;
					seen.add(passage.id);
					passages.push(passage);
				}
			}
		}

		const page: EntryPage = { passages, start: [] };
		const chosen = manualStart(slug);
		// A topic file can name a discourse twice, each time with its own note.
		const picks = new Map<string, string[]>();
		for (const { id, note, isFeatured } of discourses) {
			if (!isFeatured) continue;
			picks.set(id, [...(picks.get(id) ?? []), ...(note ? [note] : [])]);
		}
		if (chosen.length > 0) {
			page.start = chosen;
			page.startSource = "override";
		} else if (picks.size > 0) {
			page.start = [...picks].map(([id, notes]) => ({
				id,
				...(notes.length > 0 ? { note: notes.join("; ") } : {}),
			}));
			page.startSource = "topic";
		} else if (discourses.length > OPEN_LIST_MAX) {
			page.start = rankStart(
				discourses,
				{ title: item.title, synonyms: item.synonyms, pali: heads },
				new Set(passages.map((passage) => passage.id)),
			);
			page.startSource = "ranked";
		}
		if (Object.keys(words).length > 0) page.words = words;
		narrow(slug, page, discourses);
		pages[slug] = page;
	}

	const persons = [...items].filter(([, item]) => item.type === "person");
	// The chapters where the Buddha names the foremost of his disciples. A name
	// two persons share is left alone, since the line may be about the other.
	const foremostIds = [...library.blocks.keys()].filter((id) => {
		const from = Number(/^an1\.(\d+)/.exec(id)?.[1] ?? 0);
		return from >= 188 && from <= 267;
	});
	const nameCounts = new Map<string, number>();
	for (const [, item] of persons) {
		const words = automationKeyForText(personName(item.title)).split(" ");
		for (const word of new Set([words.join(" "), ...words])) {
			nameCounts.set(word, (nameCounts.get(word) ?? 0) + 1);
		}
	}
	for (const [slug, item] of persons) {
		const discourses = discoursesOf(slug, item);
		const name = personName(item.title);
		const target = { labels: entryLabels(name) };
		const passages = manualPassages(slug, target);
		if (passages.length === 0 && nameCounts.get(automationKeyForText(name)) === 1) {
			for (const id of foremostIds) {
				const passage = foremostPassage(library.blocks.get(id)!, target, {
					id,
					title: library.titles.get(id) ?? id,
				});
				// "Bhadda" the monk is not the nun Bhadda Kaccānā.
				const isNun = /\bbhikkhunī disciples\b/u.test(passage?.english ?? "");
				if (!passage || (isNun && item.title.startsWith("Venerable"))) continue;
				passages.push(passage);
				if (passages.length >= 2) break;
			}
		}
		const page: EntryPage = { passages, start: [] };
		const chosen = manualStart(slug);
		if (chosen.length > 0) {
			page.start = chosen;
			page.startSource = "override";
		} else if (discourses.length > OPEN_LIST_MAX) {
			const cited = discoursesCitedIn(
				item.description,
				new Set(discourses.map((discourse) => discourse.id)),
			);
			page.start =
				cited.length >= 3
					? cited.map((id) => ({ id }))
					: rankStart(discourses, { title: name });
			page.startSource = cited.length >= 3 ? "bio" : "ranked";
		}
		narrow(slug, page, discourses);
		pages[slug] = page;
	}

	const similesByTheme = new Map<string, Array<EntryLink & { near: number }>>();
	const missed: string[] = [];
	const similes = new Map<string, UnifiedContentItem>();
	const similesIn = new Map<string, EntryLink[]>();
	for (const item of all) {
		if (item.type !== "simile") continue;
		const slug = canonicalOnSlug(item.slug);
		if (similes.has(slug)) continue;
		similes.set(slug, item);
		for (const { id } of item.discourses) {
			similesIn.set(id, [...(similesIn.get(id) ?? []), { slug, title: item.title }]);
		}
	}
	for (const [slug, item] of similes) {
		const page: EntryPage = { passages: [], start: [] };
		const about: Record<string, EntryLink[]> = {};
		const manual = manualPassages(slug, { labels: entryLabels(item.title) });
		const manualIds = new Set(manual.map((passage) => passage.id));
		page.passages.push(...manual);
		for (const discourse of item.discourses) {
			const blocks = library.blocks.get(discourse.id);
			const place = blocks && locateSimile(item.title, blocks);
			if (!blocks || !place) {
				if (!manualIds.has(discourse.id)) missed.push(`${item.title} in ${discourse.id}`);
				continue;
			}
			const passage = similePassage(item.title, place, {
				id: discourse.id,
				title: discourse.title,
			});
			if (passage && !manualIds.has(discourse.id)) page.passages.push(passage);
			const around = [...blocks.values()]
				.filter((block) => Math.abs(block.paragraph - place.block.paragraph) <= 1)
				.map((block) => block.english);
			const said: Array<EntryLink & { near: number }> = [];
			for (const theme of themeNames) {
				if (!theme.ids.has(discourse.id)) continue;
				const near = namesEntry(place.block.english, theme.title)
					? 0
					: around.some((text) => namesEntry(text, theme.title))
						? 1
						: 2;
				if (near === 2) continue;
				said.push({ slug: theme.slug, title: theme.title, near });
				const list = similesByTheme.get(theme.slug) ?? [];
				if (place.cue && !list.some((row) => row.slug === slug)) {
					list.push({ slug, title: item.title, near });
				}
				similesByTheme.set(theme.slug, list);
			}
			said.sort((a, b) => a.near - b.near);
			if (said.length > 0) {
				about[discourse.id] = said
					.slice(0, MAX_ABOUT)
					.map(({ slug: link, title }) => ({ slug: link, title }));
			}
		}
		if (Object.keys(about).length > 0) page.about = about;
		const shared = pages[slug];
		if (shared) {
			shared.simile = { passages: page.passages, about: page.about };
			continue;
		}
		const near = new Map<string, EntryLink>();
		for (const { id } of item.discourses) {
			for (const link of similesIn.get(id) ?? []) {
				if (link.slug !== slug) near.set(link.slug, link);
			}
		}
		if (near.size > 0) page.similes = [...near.values()];
		pages[slug] = page;
	}
	for (const [slug, list] of similesByTheme) {
		const page = pages[slug];
		if (!page || list.length === 0) continue;
		page.similes = list
			.sort((a, b) => a.near - b.near)
			.map(({ slug: link, title }) => ({ slug: link, title }));
	}
	if (missed.length > 0) {
		console.log(
			`entry-pages: ${missed.length} simile places have no paragraph and show the discourse instead: ${missed.join("; ")}`,
		);
	}
	for (const slug of overrides.keys()) {
		if (!pages[slug]) console.warn(`entry-pages: ${slug} in entryPages.yaml matches no page`);
	}
	return { version: 1, pages };
}

export async function generateEntryPages(root = repoRoot): Promise<void> {
	const started = Date.now();
	const file = buildEntryPages(root);
	const dir = path.join(root, "generated");
	await mkdir(dir, { recursive: true });
	const json = JSON.stringify(file);
	await writeFile(path.join(dir, "entry-pages.json"), json, "utf8");
	console.log(
		`entry-pages: wrote ${Object.keys(file.pages).length} pages (${Math.round(json.length / 1024)} KB) in ${Date.now() - started}ms`,
	);
}

if (process.argv[1]?.includes("generateEntryPages")) {
	generateEntryPages().catch((err) => {
		console.error("entry-pages generation failed:", err);
		process.exit(1);
	});
}
