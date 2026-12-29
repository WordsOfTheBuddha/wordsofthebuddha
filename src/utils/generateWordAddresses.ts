#!/usr/bin/env node

/**
 * Write generated/word-addresses.json: which Pāli words have their own page at
 * `/on/<word>`, and which are part of a topic, quality, person or simile page.
 * Beside it, word-names.json spells them with their accents, for the drawer's
 * search.
 * Runs after generateEncyclopedia.ts and before everything that links to words.
 */

import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { UnifiedContentItem } from "../types/discover";
import type { EncyclopediaEntry, EncyclopediaIndexFile } from "../types/encyclopedia";
import { buildAllContent, canonicalOnSlug, findContentBySlug } from "./discover-data";
import { personPageOfGloss } from "./encyclopedia";
import { findHeadwordNorm } from "./encyclopediaHeadwords";
import { personRedirects } from "./personRedirects";
import { wordSlug, type WordAddresses } from "./wordAddress";

const generatedDir = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../../generated",
);

export function buildWordAddresses(
	entries: Record<string, EncyclopediaEntry>,
	forms: readonly string[],
	items: UnifiedContentItem[],
	movedPersons: Record<string, string> = {},
): WordAddresses {
	const own: string[] = [];
	const pages: Record<string, string> = {};
	const taken = new Map<string, string>();
	for (const entry of Object.values(entries)) {
		const slug = wordSlug(entry.norm);
		const { item } = findContentBySlug(slug, items);
		const page =
			personPageOfGloss(entry) ||
			(item ? canonicalOnSlug(item.slug) : "") ||
			(Object.hasOwn(movedPersons, slug) ? movedPersons[slug] : "");
		if (page) {
			pages[entry.norm] = page;
			continue;
		}
		const other = taken.get(slug);
		if (other) throw new Error(`"${other}" and "${entry.norm}" share the address /on/${slug}`);
		taken.set(slug, entry.norm);
		own.push(entry.norm);
	}
	const formMap: Record<string, string> = {};
	for (const form of forms) {
		if (Object.hasOwn(entries, form)) continue;
		const norm = findHeadwordNorm(form, entries);
		if (norm) formMap[form] = norm;
	}
	return { own, pages, forms: formMap };
}

/** `sarāga` for `saraga`. A word spelled the same way is left out. */
export function wordNames(
	entries: Record<string, EncyclopediaEntry>,
): Record<string, string> {
	return Object.fromEntries(
		Object.values(entries)
			.filter((entry) => entry.pali && entry.pali !== entry.norm)
			.map((entry) => [entry.norm, entry.pali.replace(/\s*\+\s*/g, " ")]),
	);
}

export async function generateWordAddresses(): Promise<void> {
	const read = <T>(name: string): T =>
		JSON.parse(readFileSync(path.join(generatedDir, name), "utf8")) as T;
	const { entries } = read<EncyclopediaIndexFile>("encyclopedia-index.json");
	const addresses = buildWordAddresses(
		entries,
		read<string[]>("encyclopedia-norms.json"),
		buildAllContent(),
		personRedirects,
	);
	await writeFile(
		path.join(generatedDir, "word-addresses.json"),
		JSON.stringify(addresses),
		"utf8",
	);
	await writeFile(
		path.join(generatedDir, "word-names.json"),
		JSON.stringify(wordNames(entries)),
		"utf8",
	);
	console.log(
		`word-addresses: ${addresses.own.length} words with a page, ${Object.keys(addresses.pages).length} on another page`,
	);
}

if (process.argv[1]?.includes("generateWordAddresses")) {
	generateWordAddresses().catch((err) => {
		console.error("word-addresses generation failed:", err);
		process.exit(1);
	});
}
