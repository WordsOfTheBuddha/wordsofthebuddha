#!/usr/bin/env node

/**
 * Write the drawer's words under public/padadipa/v1: a file per word and
 * `index.json`. Written entries come from src/data/padadipa/batch-*.json and
 * win over the ones gathered from the glosses. `here/` says which meaning a
 * word has in each paragraph, as far as we know. Runs after
 * generateWordAddresses.ts. The files are git-ignored.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { globSync } from "glob";
import matter from "gray-matter";
import type { EncyclopediaIndexFile } from "../types/encyclopedia";
import { paliSurfaceTokens } from "./encyclopedia";
import { automationKeyForText } from "./encyclopediaKey";
import { discourseBlocks, type DiscourseBlock } from "./encyclopediaPassages";
import { createEntries, formKey, type PadadipaData } from "./padadipa/entries";
import { gatheredEntry, isSlip, pageAbout, sharedNames, spelling, wordName, wordsOf, writtenForms } from "./padadipa/gathered";
import { HERE_BASE, paragraphKey, shardOf, type HereFile } from "./padadipa/here";
import { countForms, coverage } from "./padadipa/coverage";
import { createPicks, type GlossSenses, type PicksFile } from "./padadipa/picks";
import {
	DPD_FIRST,
	GATHERED,
	WORDS_BASE,
	WRITTEN,
	formsOf,
	splitEntries,
	wordFileName,
	type WordIndex,
	type Lookups,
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

	const copies = new Map<string, Set<string>>();
	const paragraphs = new Set<string>();
	for (const [id, text] of pali)
		for (const paragraph of text.split(/\n\n+/)) {
			const key = paragraphKey(paragraph);
			if (!copies.has(key)) {
				copies.set(key, new Set());
				paragraphs.add(paragraph);
			}
			copies.get(key)!.add(id);
		}
	const picks = createPicks(blocks, (key) => copies.get(key) ?? new Set());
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
	const own = new Map(Object.entries(pilot.words).filter(([, entry]) => !entry.dpd));
	for (const id of own.keys()) claim(id);
	for (const name of readdirSync(dir).filter((x) => /^batch-.+\.json$/.test(x)).sort()) {
		const data = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as PadadipaData;
		const forms = formsOf(data);
		for (const [id, split] of splitEntries(data)) {
			if (own.has(id)) throw new Error(`"${id}" is written twice: drop the older one`);
			const file = wordFileName(id, taken);
			const entry = split.words[id];
			claim(id);
			own.set(id, entry);
			files.set(file, split);
			rows.push([file, id, entry.sum ?? entry.one ?? "", WRITTEN, ...(forms.get(id) ?? [])]);
		}
	}

	const stems = new Set<string>();
	for (const text of pali.values())
		for (const token of new Set(paliSurfaceTokens(text)))
			for (let n = 2; n <= token.length; n++) stems.add(token.slice(0, n));
	const apart = Object.values(entries).flatMap((entry) =>
		wordsOf(entry, (stem) => stems.has(stem)),
	);
	const read = <T>(name: string): T | null =>
		existsSync(path.join(dir, name))
			? (JSON.parse(readFileSync(path.join(dir, name), "utf8")) as T)
			: null;
	const byRules = read<PicksFile>("picks.json");
	const lost = byRules ? picks.addRules(byRules, own) : [];
	const plain = read<GlossSenses>("gloss-senses.json")!;
	const lookups = read<Lookups>("lookups.json")!;
	picks.addPhrases(plain.phrases, own, paragraphs);
	const ownBy = new Map([...own.keys()].map((id) => [spelledAs(id), id]));
	for (const entry of apart) {
		const id = ownBy.get(spelledAs(entry.pali));
		if (id) picks.addWritten(entry, id, own.get(id)!, plain);
	}

	const gathered = apart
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
		picks.addGathered(entry, id);
		const [name, gloss] = word.s![0];
		const forms = writtenForms(entry).map(wordName);
		rows.push([
			file,
			id,
			name || gloss.split(/[,;]/)[0].slice(0, 60),
			lookups.dpdFirst[id] ? DPD_FIRST : GATHERED,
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
	const here = picks.lines();
	const shards = new Map<string, HereFile>();
	for (const [key, line] of here.picks) {
		const name = shardOf(key);
		if (!shards.has(name)) shards.set(name, { version: 1, words: [], picks: {} });
		const shard = shards.get(name)!;
		shard.picks[key] = line.replace(/(?<=[ ,])(\d+)(?=\.)/g, (n) => {
			const word = here.words[Number(n)];
			const at = shard.words.indexOf(word);
			return String(at < 0 ? shard.words.push(word) - 1 : at);
		});
	}
	const hereDir = path.join(root, "public", HERE_BASE);
	await mkdir(hereDir, { recursive: true });
	for (const [name, shard] of shards)
		await writeFile(path.join(hereDir, `${name}.json`), JSON.stringify(shard), "utf8");
	await writeFile(
		path.join(root, "generated", "padadipa-disagreements.json"),
		JSON.stringify(picks.disagreements, null, "\t"),
		"utf8",
	);
	console.log(
		`padadipa: meanings in ${here.picks.size} paragraphs, ${picks.disagreements.length} disagreements${lost.length ? `; senses not found any more: ${lost.join(", ")}` : ""}`,
	);

	const have = new Set([...own.keys(), ...rows.map((row) => row[1])]);
	const unknown = [...Object.keys(lookups.dpdFirst), ...Object.values(lookups.forms)].filter(
		(word) => !have.has(word),
	);
	if (unknown.length) console.warn(`padadipa: lookups.json names words without an entry: ${unknown.join(", ")}`);
	const about: NonNullable<WordIndex["about"]> = {};
	const shared = sharedNames(Object.values(entries));
	for (const entry of Object.values(entries)) {
		const page = pageAbout(entry, shared);
		if (page) about[formKey(wordName(entry.pali))] ??= page;
	}
	const words: WordIndex = {
		version: 1,
		usual: byRules?.usual ?? [],
		forms: lookups.forms,
		about,
		words: rows,
	};
	await writeFile(path.join(out, "index.json"), JSON.stringify(words), "utf8");
	const seen = new Map([
		...createEntries(pilot).forms(),
		...rows.map((row): [string, string[]] => [row[1], row.slice(4) as string[]]),
	]);
	const share = coverage(
		countForms(pali.values()),
		[...own].map(([word, entry]) => ({ word, uses: entry.n ?? 0, forms: seen.get(word) ?? [] })),
		rows,
		lookups.forms,
	);
	await writeFile(
		path.join(root, "generated", "padadipa-coverage.json"),
		JSON.stringify(share),
		"utf8",
	);
	console.log(
		`padadipa: of 100 running words, ${share.written} open a written entry and ${share.gathered} a gathered one`,
	);
	// The same, where /padadipa/report and /padadipa/ask can import it.
	await writeFile(
		path.join(root, "generated", "padadipa-index.json"),
		JSON.stringify(words),
		"utf8",
	);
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
