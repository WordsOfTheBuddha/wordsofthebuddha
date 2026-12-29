#!/usr/bin/env node

/**
 * Write the open data under public/embed/v1: a file per entry for the pop-up
 * card, `index.json` to look entries up by name, and `encyclopedia.json` with
 * everything. Runs after generateEntryPages.ts. The files are git-ignored.
 */

import { existsSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { encyclopediaVariants } from "../data/encyclopediaVariants";
import type { EncyclopediaIndexFile } from "../types/encyclopedia";
import type { EntryPagesFile } from "../types/entryPage";
import {
	buildAllContent,
	findContentBySlug,
	getStaticOnSlugs,
} from "./discover-data";
import {
	EMBED_BASE,
	EMBED_LICENSE,
	EMBED_VERSION,
	SITE,
	buildEmbedFiles,
	embedFileName,
} from "./embedData";
import { personRedirects } from "./personRedirects";
import { wordAddresses } from "./wordAddresses";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function readGenerated<T>(root: string, file: string): T | null {
	const full = path.join(root, "generated", file);
	return existsSync(full) ? (JSON.parse(readFileSync(full, "utf8")) as T) : null;
}

export async function generateEmbedData(root = repoRoot): Promise<void> {
	const started = Date.now();
	const words = readGenerated<EncyclopediaIndexFile>(root, "encyclopedia-index.json");
	const pages = readGenerated<EntryPagesFile>(root, "entry-pages.json");
	if (!words || !pages) {
		throw new Error("run generateEncyclopedia.ts and generateEntryPages.ts first");
	}
	const items = buildAllContent();
	const { entries, moved } = buildEmbedFiles({
		items,
		onSlugs: getStaticOnSlugs(),
		find: (slug) => findContentBySlug(slug, items).item,
		pages: pages.pages,
		words: words.entries,
		movedPersons: personRedirects,
		wordForms: encyclopediaVariants,
		pageOfWord: wordAddresses.pageOf,
	});

	const out = path.join(root, "public", EMBED_BASE);
	for (const dir of ["on", "encyclopedia"]) {
		await rm(path.join(out, dir), { recursive: true, force: true });
		await mkdir(path.join(out, dir), { recursive: true });
	}
	const files = [
		...entries.map((entry) => [entry.id, entry] as const),
		...moved.map((row) => [row.id, row] as const),
	];
	const names = new Set(files.map(([id]) => embedFileName(id)));
	if (names.size !== files.length) {
		throw new Error("two entries share a file name; see embedFileName");
	}
	for (let i = 0; i < files.length; i += 200) {
		await Promise.all(
			files
				.slice(i, i + 200)
				.map(([id, body]) => writeFile(path.join(out, `${embedFileName(id)}.json`), JSON.stringify(body), "utf8")),
		);
	}
	const about = {
		name: "Words of the Buddha: encyclopedia",
		site: SITE,
		version: EMBED_VERSION,
		license: EMBED_LICENSE,
	};
	await writeFile(
		path.join(out, "index.json"),
		JSON.stringify({
			...about,
			entries: entries.map(({ id, title, kind, status, side, pali }) => ({
				id,
				title,
				kind,
				status,
				...(side ? { side } : {}),
				...(pali ? { pali: pali.map((word) => word.text) } : {}),
			})),
		}),
		"utf8",
	);
	const all = JSON.stringify({ ...about, entries, moved });
	await writeFile(path.join(out, "encyclopedia.json"), all, "utf8");
	console.log(
		`embed-data: wrote ${entries.length} entries and ${moved.length} old addresses (${(all.length / 1e6).toFixed(1)} MB together) in ${Date.now() - started}ms`,
	);
}

if (process.argv[1]?.includes("generateEmbedData")) {
	generateEmbedData().catch((err) => {
		console.error("embed-data generation failed:", err);
		process.exit(1);
	});
}
