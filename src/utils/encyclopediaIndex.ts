/**
 * Read path for the encyclopedia: generated index plus the git YAML overlay.
 * The generator merges before it writes; this applies the overlay again so a
 * YAML edit is visible before the next regen.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { decodeMaybeGzip } from "./gzipJsonFile";
import { listedHeadword } from "./encyclopediaHeadwords";
import { automationKeyForText } from "./encyclopediaKey";
import { getIndexFilePath } from "./loadSearchIndexData.server";
import {
	manualPassagesFromDocument,
	mergeEncyclopediaItems,
	mergeOverlayIntoIndex,
	overlayItemsFromDocument,
	queryEncyclopedia,
	resolveEncyclopediaNorm,
	summarizeEncyclopedia,
	type EncyclopediaQuery,
	type EncyclopediaQueryResult,
} from "./encyclopedia";
import type { WordAddressBook } from "./wordAddress";
import type {
	EncyclopediaEntry,
	EncyclopediaIndexFile,
	EncyclopediaItem,
	EncyclopediaManualPassage,
	EncyclopediaMeta,
} from "../types/encyclopedia";

const INDEX_FILE = "encyclopedia-index.json";

export function encyclopediaOverlayDir(root = process.cwd()): string {
	return path.join(root, "src", "data", "encyclopedia");
}

/** A note written for another form of a word goes on its headword. */
function headwordNorm(norm: string): string {
	const headword = listedHeadword(norm);
	return headword ? automationKeyForText(headword) : norm;
}

export function loadEncyclopediaOverlay(
	root = process.cwd(),
): Map<string, EncyclopediaItem[]> {
	const overlay = new Map<string, EncyclopediaItem[]>();
	const dir = encyclopediaOverlayDir(root);
	let files: string[] = [];
	try {
		files = readdirSync(dir)
			.filter((name) => name.endsWith(".yaml") || name.endsWith(".yml"))
			.sort();
	} catch {
		return overlay;
	}

	for (const name of files) {
		const filePath = path.join(dir, name);
		const fallbackNorm = name.replace(/\.ya?ml$/, "");
		try {
			const doc = yaml.load(readFileSync(filePath, "utf8"));
			const parsed = overlayItemsFromDocument(doc, fallbackNorm);
			if (!parsed) continue;
			const norm = headwordNorm(parsed.norm);
			const previous = overlay.get(norm);
			overlay.set(
				norm,
				previous
					? mergeEncyclopediaItems(parsed.items, previous)
					: parsed.items,
			);
		} catch (err) {
			console.warn(`encyclopedia: skipped overlay ${name}`, err);
		}
	}
	return overlay;
}

/** Manual passage overrides keyed by entry norm, read from the YAML overlay. */
export function loadEncyclopediaPassageOverlay(
	root = process.cwd(),
): Map<string, EncyclopediaManualPassage[]> {
	const overlay = new Map<string, EncyclopediaManualPassage[]>();
	const dir = encyclopediaOverlayDir(root);
	let files: string[] = [];
	try {
		files = readdirSync(dir)
			.filter((name) => name.endsWith(".yaml") || name.endsWith(".yml"))
			.sort();
	} catch {
		return overlay;
	}
	for (const name of files) {
		const filePath = path.join(dir, name);
		const fallbackNorm = name.replace(/\.ya?ml$/, "");
		try {
			const doc = yaml.load(readFileSync(filePath, "utf8"));
			const parsed = manualPassagesFromDocument(doc, fallbackNorm);
			if (!parsed) continue;
			const norm = headwordNorm(parsed.norm);
			overlay.set(norm, [
				...(overlay.get(norm) ?? []),
				...parsed.passages,
			]);
		} catch (err) {
			console.warn(`encyclopedia: skipped overlay passages ${name}`, err);
		}
	}
	return overlay;
}

function readRawIndex(): EncyclopediaIndexFile | null {
	const filePath = getIndexFilePath(INDEX_FILE);
	if (!filePath) return null;
	try {
		const json = JSON.parse(
			decodeMaybeGzip(filePath, readFileSync(filePath)),
		) as EncyclopediaIndexFile;
		if (!json || typeof json !== "object" || !json.entries) return null;
		return { version: 1, entries: json.entries };
	} catch (err) {
		console.error("encyclopedia: failed to read index", err);
		return null;
	}
}

function mtime(filePath: string): number {
	try {
		return statSync(filePath).mtimeMs;
	} catch {
		return 0;
	}
}

function cacheStamp(root = process.cwd()): string {
	const indexPath = getIndexFilePath(INDEX_FILE);
	const parts = [`index:${indexPath ? mtime(indexPath) : 0}`];
	const dir = encyclopediaOverlayDir(root);
	try {
		for (const name of readdirSync(dir).sort()) {
			if (!name.endsWith(".yaml") && !name.endsWith(".yml")) continue;
			const filePath = path.join(dir, name);
			parts.push(`${name}:${mtime(filePath)}`);
		}
	} catch {
		parts.push("overlay:missing");
	}
	return parts.join("|");
}

let cache: { root: string; stamp: string; index: EncyclopediaIndexFile } | null = null;

export function loadEncyclopediaIndex(
	root = process.cwd(),
): EncyclopediaIndexFile {
	// In production the generated index and YAML overlays are immutable for the
	// lifetime of the serverless container, so avoid readdirSync/statSync on
	// every SSR request.
	if (import.meta.env?.PROD && cache?.root === root) return cache.index;
	const stamp = import.meta.env?.PROD ? "prod" : cacheStamp(root);
	if (cache?.root === root && cache.stamp === stamp) return cache.index;
	const raw = readRawIndex() ?? { version: 1, entries: {} };
	const index = mergeOverlayIntoIndex(raw, loadEncyclopediaOverlay(root));
	cache = { root, stamp, index };
	return index;
}

export function loadEncyclopediaMeta(root = process.cwd()): EncyclopediaMeta {
	return summarizeEncyclopedia(loadEncyclopediaIndex(root));
}

export function queryEncyclopediaIndex(
	query: EncyclopediaQuery,
	root = process.cwd(),
): EncyclopediaQueryResult {
	return queryEncyclopedia(loadEncyclopediaIndex(root), query);
}

export function encyclopediaQueryFromUrl(url: URL): EncyclopediaQuery {
	const limitRaw = url.searchParams.get("limit");
	const limit =
		limitRaw == null || limitRaw === "" ? undefined : Number(limitRaw);
	const pageRaw = url.searchParams.get("page");
	const page =
		pageRaw == null || pageRaw === "" ? undefined : Number(pageRaw);
	return {
		q: url.searchParams.get("q") ?? "",
		kind: url.searchParams.get("kind"),
		status: url.searchParams.get("status"),
		letter: url.searchParams.get("letter"),
		limit: Number.isFinite(limit) ? limit : undefined,
		page: Number.isFinite(page) ? page : undefined,
	};
}

export function getEncyclopediaEntry(
	rawNorm: string,
	root = process.cwd(),
): { entry: EncyclopediaEntry; canonical: string } | null {
	const index = loadEncyclopediaIndex(root);
	const canonical = resolveEncyclopediaNorm(rawNorm, index.entries);
	if (!canonical) return null;
	const entry = index.entries[canonical];
	if (!entry) return null;
	return { entry, canonical };
}

/** Seeded and reviewed words with a page of their own. Raw clusters stay out of the sitemap. */
export function encyclopediaSitemapPaths(
	words: Pick<WordAddressBook, "pageOf" | "href">,
	root = process.cwd(),
): string[] {
	const paths: string[] = [];
	try {
		const index = loadEncyclopediaIndex(root);
		const norms = Object.values(index.entries)
			.filter((entry) => entry.status === "seeded" || entry.status === "reviewed")
			.filter((entry) => !words.pageOf(entry.norm))
			.map((entry) => entry.norm)
			.sort();
		for (const norm of norms) paths.push(words.href(norm));
	} catch (err) {
		console.warn("encyclopedia: sitemap skipped term URLs", err);
	}
	return paths;
}
