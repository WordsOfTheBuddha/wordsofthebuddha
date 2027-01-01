#!/usr/bin/env node
/**
 * Runs before `yarn dev`: the same generators as `prebuild`, but side by side
 * where neither needs the other's files. A step starts once every step in its
 * `after` list has finished. When you add a generator, list the steps whose
 * files it reads or imports, and add it to `prebuild` in package.json too.
 */
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(root, "node_modules/.bin");

const tsx = (name) => `tsx src/utils/${name}.ts`;
/** The maps behind Discover, which most indexes import. */
const maps = ["routes", "topics", "qualities", "similes", "persons"];

/** In the order `prebuild` runs them. */
const steps = [
	{ name: "images", run: "node src/utils/copyContentImages.mjs" },
	{ name: "mermaid", run: "node scripts/copy-mermaid-vendor.mjs" },
	{ name: "routes", run: "tsx --trace-deprecation src/utils/contentWatcher.mjs" },
	{ name: "timestamps", run: "node --trace-deprecation src/utils/updateTimestamps.mjs" },
	{ name: "additions", run: tsx("updateDiscourseAdditions"), after: ["timestamps"] },
	{ name: "counts", run: tsx("generateContentCounts") },
	{ name: "catalog", run: tsx("validateCatalog") },
	{ name: "references", run: tsx("generateCollectionReferenceIndex"), after: ["routes", "catalog"] },
	{ name: "availability", run: tsx("generateCollectionAvailability"), after: ["routes", "counts", "references"] },
	{ name: "topics", run: tsx("generateTopicMappings"), after: ["references"] },
	{ name: "qualities", run: tsx("generateQualityMappings"), after: ["topics"] },
	{ name: "similes", run: tsx("generateSimileMappings"), after: ["topics"] },
	{ name: "persons", run: tsx("generatePersonMappings"), after: ["routes"] },
	{ name: "category-search", run: tsx("generateCategorySearchIndex"), after: maps },
	{ name: "search", run: tsx("generateSearchIndex") },
	{ name: "reference-search", run: tsx("generateReferenceSearchIndex"), after: ["routes", "search"] },
	{ name: "ai-catalog", run: tsx("generateAiDiscourseCatalog"), after: ["search", "reference-search"] },
	{ name: "discourse-suggest", run: tsx("generateDiscourseSuggestIndex"), after: [...maps, "search", "reference-search"] },
	{ name: "suggestions", run: tsx("generateSuggestionsIndex"), after: maps },
	{ name: "encyclopedia", run: tsx("generateEncyclopedia"), after: maps, slow: true },
	{ name: "word-addresses", run: tsx("generateWordAddresses"), after: [...maps, "encyclopedia"] },
	{ name: "entry-pages", run: tsx("generateEntryPages"), after: ["references", "word-addresses"] },
	{ name: "entry-index", run: tsx("generateEntryIndex"), after: ["entry-pages"] },
	{ name: "embed", run: tsx("generateEmbedData"), after: ["entry-pages"] },
	{ name: "padadipa", run: tsx("generatePadadipaEntries"), after: ["word-addresses"], slow: true },
	{ name: "offline", run: tsx("generateOfflineManifest"), after: maps },
	{ name: "translation-memory", run: tsx("generateTranslationMemory") },
	{ name: "audio-status", run: "node scripts/generate-audio-status.mjs" },
	{ name: "audio-titles", run: "node scripts/generate-audio-titles.mjs" },
	{ name: "playlists", run: "node scripts/generate-playlists.mjs", after: ["routes"] },
];

const known = new Set();
for (const { name, after = [] } of steps) {
	const missing = after.find((other) => !known.has(other));
	if (missing) throw new Error(`"${name}" waits for "${missing}", which isn't above it`);
	known.add(name);
}

const limit = Math.max(2, Math.min(4, availableParallelism()));
const started = Date.now();
const waiting = [...steps];
const running = new Map();
const done = new Set();
let failed = false;

const env = {
	...process.env,
	PATH: `${bin}${process.platform === "win32" ? ";" : ":"}${process.env.PATH ?? ""}`,
};

function startReady() {
	while (!failed && running.size < limit) {
		const ready = waiting.filter(({ after = [] }) => after.every((name) => done.has(name)));
		// The slow ones first, as the rest fit beside them.
		const step = ready.find(({ slow }) => slow) ?? ready[0];
		if (!step) break;
		waiting.splice(waiting.indexOf(step), 1);
		start(step);
	}
}

function start(step) {
	const from = Date.now();
	const child = spawn(step.run, { cwd: root, env, shell: true, stdio: ["ignore", "pipe", "pipe"] });
	running.set(step.name, child);
	// Kept together, so lines of two steps don't mix.
	const output = [];
	child.stdout.on("data", (chunk) => output.push(chunk));
	child.stderr.on("data", (chunk) => output.push(chunk));
	child.on("error", (error) => output.push(Buffer.from(`${error}\n`)));
	child.on("close", (code) => {
		running.delete(step.name);
		process.stdout.write(Buffer.concat(output));
		if (code === 0) {
			done.add(step.name);
			const seconds = (Date.now() - from) / 1000;
			if (seconds >= 5) console.log(`generators: ${step.name} took ${seconds.toFixed(0)}s`);
		} else if (!failed) {
			failed = true;
			console.error(`generators: ${step.name} failed (${step.run})`);
		}
		if (failed) {
			// Let the others finish writing their files before giving up.
			if (running.size === 0) process.exit(1);
			return;
		}
		startReady();
		if (done.size === steps.length) {
			console.log(`generators: ${steps.length} steps in ${((Date.now() - started) / 1000).toFixed(0)}s`);
		}
	});
}

for (const signal of ["SIGINT", "SIGTERM"]) {
	process.on(signal, () => {
		for (const child of running.values()) child.kill(signal);
		process.exit(1);
	});
}

startReady();
