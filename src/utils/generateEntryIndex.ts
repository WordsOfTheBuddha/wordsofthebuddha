#!/usr/bin/env node

/**
 * Two lists for the browser, written after the encyclopedia and entry pages:
 * - gloss-index.json: every gloss, compact, for suggestions and search
 * - entry-index.json: the curated pages and gloss texts, for the index
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { EntryIndexFile, EntryIndexPage } from "../types/entryIndex";
import type { EncyclopediaEntry } from "../types/encyclopedia";
import type { EntryPage } from "../types/entryPage";
import { qualitySideOf } from "./ContentTagUtils";
import { buildAllContent, canonicalOnSlug } from "./discover-data";
import { discourseCount, personPageOfGloss, senseGroups } from "./encyclopedia";
import { loadEncyclopediaIndex } from "./encyclopediaIndex";
import { getEntryPage } from "./entryPages";
import { plainSummary } from "./entryStart";
import { type GlossIndexFile, type GlossRow } from "./glossIndex";
import { wordAddresses } from "./wordAddresses";
import { writeGzipCompanion } from "./gzipJsonFile";

const ABOUT_CHARS = 130;
const GLOSS_CHARS = 120;

const generatedDir = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../../generated",
);

/** Cut at a word, so a row stays one or two lines. */
export function clip(text: string, max: number): string {
	const clean = text.replace(/\s+/g, " ").trim();
	if (clean.length <= max) return clean;
	return `${clean.slice(0, clean.lastIndexOf(" ", max))} …`;
}

export function buildEntryIndexPages(
	getPage: (slug: string) => EntryPage | undefined,
): EntryIndexPage[] {
	const pages = new Map<string, EntryIndexPage>();
	const items = buildAllContent(["topics", "qualities", "similes", "persons"]);
	// Old addresses that now lead to another page, such as /on/stream.
	const moved = new Set(
		items.flatMap((item) => (item.type === "topic" ? (item.redirects ?? []) : [])),
	);
	for (const item of items) {
		if (
			item.type !== "topic" &&
			item.type !== "quality" &&
			item.type !== "simile" &&
			item.type !== "person"
		) {
			continue;
		}
		const slug = canonicalOnSlug(item.slug);
		// A topic or quality wins its address. A person and a simile can share one,
		// because that page shows both.
		if (pages.has(slug) || (item.type !== "topic" && moved.has(slug))) continue;
		const page = getPage(slug);
		if (!page) continue;
		const shared = item.type === "simile" ? page.simile?.passages[0] : undefined;
		const quote = (shared ?? page.passages[0])?.english.replace(/^[“"]|[”"]$/g, "");
		const about = plainSummary(item.description ?? "") || (quote ? `“${quote}”` : "");
		const side =
			item.type === "topic" || item.type === "quality"
				? qualitySideOf(slug, item.redirects)
				: undefined;
		pages.set(item.type === "simile" || item.type === "person" ? `${item.type}:${slug}` : slug, {
			slug,
			title: item.title,
			kind: item.type,
			...(side ? { side } : {}),
			names: [...new Set([...(item.pali ?? []), ...(item.synonyms ?? [])])],
			discourses: item.discourses?.length ?? 0,
			about: clip(about, ABOUT_CHARS),
		});
	}
	return [...pages.values()];
}

export function buildGlossRows(
	entries: Iterable<EncyclopediaEntry>,
	pages: readonly EntryIndexPage[],
	getPage: (slug: string) => EntryPage | undefined,
	heldBy: (norm: string) => string | undefined = () => undefined,
): GlossRow[] {
	const pageByWord = new Map<string, string>();
	for (const page of pages) {
		for (const norm of Object.values(getPage(page.slug)?.words ?? {})) {
			if (!pageByWord.has(norm)) pageByWord.set(norm, page.slug);
		}
	}
	const rows: GlossRow[] = [];
	for (const entry of entries) {
		// These have no text of their own, and their address opens the person.
		if (personPageOfGloss(entry)) continue;
		const holder = heldBy(entry.norm);
		const forms = entry.forms?.join(", ") ?? "";
		rows.push([
			entry.norm,
			entry.pali,
			entry.labels[0] ?? "",
			discourseCount(entry),
			pageByWord.get(entry.norm) ?? "",
			...(forms || holder ? [forms] : []),
			...(holder ? [holder] : []),
		] as GlossRow);
	}
	return rows;
}

export async function generateEntryIndex(): Promise<void> {
	const start = Date.now();
	const entries = Object.values(loadEncyclopediaIndex().entries);
	const pages = buildEntryIndexPages(getEntryPage);
	const glosses = buildGlossRows(entries, pages, getEntryPage, wordAddresses.pageOf);
	const listed = new Set(glosses.map(([norm]) => norm));
	const glossTexts: Record<string, string> = {};
	for (const entry of entries) {
		const text = senseGroups(entry)[0]?.definition;
		if (text && listed.has(entry.norm)) {
			glossTexts[entry.norm] = clip(text, GLOSS_CHARS);
		}
	}
	const files: Array<[string, GlossIndexFile | EntryIndexFile]> = [
		["gloss-index.json", { version: 1, glosses }],
		["entry-index.json", { version: 1, pages, glossTexts }],
	];
	await mkdir(generatedDir, { recursive: true });
	for (const [name, payload] of files) {
		const file = path.join(generatedDir, name);
		const json = JSON.stringify(payload);
		await writeFile(file, json, "utf8");
		await writeGzipCompanion(file, json);
	}
	console.log(
		`entry-index: wrote ${pages.length} pages and ${glosses.length} glosses in ${Date.now() - start}ms`,
	);
}

if (process.argv[1]?.includes("generateEntryIndex")) {
	generateEntryIndex().catch((err) => {
		console.error("entry-index generation failed:", err);
		process.exit(1);
	});
}
