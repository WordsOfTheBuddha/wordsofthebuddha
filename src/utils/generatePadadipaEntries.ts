#!/usr/bin/env node

/**
 * Write the drawer's words under public/padadipa/v1: a file per word and
 * `index.json`. Written entries come from src/data/padadipa/batch-*.json and
 * win over the ones gathered from the glosses. Runs after
 * generateWordAddresses.ts. The files are git-ignored.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { globSync } from "glob";
import matter from "gray-matter";
import type { EncyclopediaIndexFile } from "../types/encyclopedia";
import {
	normalizePaliSurface,
	paliSurfaceTokens,
	paliTextHasStandaloneLemma,
} from "./encyclopedia";
import { automationKeyForText } from "./encyclopediaKey";
import { discourseBlocks, type DiscourseBlock } from "./encyclopediaPassages";
import type { PadadipaData } from "./padadipa/entries";
import { gatheredEntry, isSlip, spelling, wordName, wordsOf, writtenForms } from "./padadipa/gathered";
import {
	GATHERED,
	RARELY_GLOSSED,
	WORDS_BASE,
	WRITTEN,
	formsOf,
	splitEntries,
	wordFileName,
	type WordIndex,
	type WordRow,
} from "./padadipa/wordFiles";
import { wordAddressBook, type WordAddresses } from "./wordAddress";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Discourse texts by slug, front matter off. */
function texts(root: string, pattern: string): Map<string, string> {
	const out = new Map<string, string>();
	for (const rel of globSync(pattern, { cwd: root })) {
		const { data, content } = matter(readFileSync(path.join(root, rel), "utf8"));
		const slug =
			typeof data.slug === "string" && data.slug.trim()
				? data.slug.trim()
				: path.basename(rel).replace(/\.mdx?$/, "");
		out.set(slug, content);
	}
	return out;
}

export async function generatePadadipaEntries(root = repoRoot): Promise<void> {
	const started = Date.now();
	const index = path.join(root, "generated", "encyclopedia-index.json");
	if (!existsSync(index)) throw new Error("run generateEncyclopedia.ts first");
	const { entries } = JSON.parse(readFileSync(index, "utf8")) as EncyclopediaIndexFile;

	const addresses = wordAddressBook(
		JSON.parse(
			readFileSync(path.join(root, "generated", "word-addresses.json"), "utf8"),
		) as WordAddresses,
	);

	const english = texts(root, "src/content/en/**/*.mdx");
	const pali = texts(root, "src/content/pli/**/*.md");
	const cache = new Map<string, Map<number, DiscourseBlock> | null>();
	const blocks = (id: string) => {
		let found = cache.get(id);
		if (found === undefined) {
			const text = english.get(id);
			found = text ? discourseBlocks(text, pali.get(id) ?? null) : null;
			cache.set(id, found);
		}
		return found;
	};

	const files = new Map<string, PadadipaData>();
	const rows: WordRow[] = [];
	const taken = new Set(["index"]);
	/** Written words, the pilot's too: the drawer carries those itself. */
	const written = new Set<string>();
	const spelled = new Set<string>();
	const spelledAs = (word: string) => `${automationKeyForText(word)} ${spelling(word)}`;
	const claim = (id: string) => {
		written.add(automationKeyForText(id));
		spelled.add(spelledAs(id));
	};

	const dir = path.join(root, "src/data/padadipa");
	const pilot = JSON.parse(readFileSync(path.join(dir, "pilot.json"), "utf8")) as PadadipaData;
	for (const [id, entry] of Object.entries(pilot.words)) if (!entry.dpd) claim(id);
	for (const name of readdirSync(dir).filter((x) => /^batch-.+\.json$/.test(x)).sort()) {
		const data = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as PadadipaData;
		const forms = formsOf(data);
		for (const [id, own] of splitEntries(data)) {
			const file = wordFileName(id, taken);
			const entry = own.words[id];
			claim(id);
			files.set(file, own);
			rows.push([file, id, entry.sum ?? entry.one ?? "", WRITTEN, ...(forms.get(id) ?? [])]);
		}
	}

	const stems = new Set<string>();
	/** Each written form with the discourses it is in, under its first letters. */
	const uses = new Map<string, Map<string, Set<string>>>();
	for (const [id, text] of pali) {
		for (const token of new Set(paliSurfaceTokens(text))) {
			for (let n = 2; n <= token.length; n++) stems.add(token.slice(0, n));
			const start = token.slice(0, 2);
			if (!uses.has(start)) uses.set(start, new Map());
			const tokens = uses.get(start)!;
			if (!tokens.has(token)) tokens.set(token, new Set());
			tokens.get(token)!.add(id);
		}
	}
	/** In how many discourses a word stands on its own, by its endings. */
	const usedIn = (forms: string[]) => {
		const ids = new Set<string>();
		for (const form of forms.map(normalizePaliSurface))
			for (const [token, where] of uses.get(form.slice(0, 2)) ?? [])
				if (paliTextHasStandaloneLemma(token, form)) for (const id of where) ids.add(id);
		return ids.size;
	};
	const gathered = Object.values(entries)
		.flatMap((entry) => wordsOf(entry, (stem) => stems.has(stem)))
		// `raja`, dust, stays when `rāja`, a king, has been written.
		.filter((entry) => !spelled.has(spelledAs(entry.pali)))
		.filter((entry) => !isSlip(entry.pali));
	const known = new Set(
		gathered.filter((entry) => gatheredEntry(entry, () => null)).map((entry) => entry.norm),
	);
	for (const entry of gathered) {
		if (!known.has(entry.norm)) continue;
		const own = gatheredEntry(
			entry,
			blocks,
			(norm) => known.has(norm) || written.has(norm),
			addresses.href,
		)!;
		const [id, word] = Object.entries(own.words)[0];
		const file = wordFileName(id, taken);
		files.set(file, own);
		const [name, gloss] = word.s![0];
		const forms = writtenForms(entry).map(wordName);
		const used = /\s/.test(id) ? 0 : usedIn(forms);
		rows.push([
			file,
			id,
			name || gloss.split(/[,;]/)[0].slice(0, 60),
			used >= 20 && word.d / used < 0.1 ? RARELY_GLOSSED : GATHERED,
			...forms.filter((form) => form !== id),
		]);
	}

	const out = path.join(root, "public", WORDS_BASE);
	await rm(out, { recursive: true, force: true });
	await mkdir(out, { recursive: true });
	const list = [...files];
	let size = 0;
	for (let i = 0; i < list.length; i += 200) {
		await Promise.all(
			list.slice(i, i + 200).map(([file, data]) => {
				const text = JSON.stringify(data);
				size += text.length;
				return writeFile(path.join(out, `${file}.json`), text, "utf8");
			}),
		);
	}
	const words: WordIndex = { version: 1, words: rows };
	await writeFile(path.join(out, "index.json"), JSON.stringify(words), "utf8");
	console.log(
		`padadipa: wrote ${rows.length} words, ${rows.filter((row) => row[3] === WRITTEN).length} of them written (${(size / 1e6).toFixed(1)} MB) in ${Date.now() - started}ms`,
	);
}

if (process.argv[1]?.includes("generatePadadipaEntries")) {
	generatePadadipaEntries().catch((err) => {
		console.error("padadipa word files failed:", err);
		process.exit(1);
	});
}
