#!/usr/bin/env node

// Build-time generator for a client-usable search dataset (English + Pali).
// Outputs (copied to the client by searchIndexStatic):
// - generated/search-index.json (full docs; API / body search)
// - generated/search-meta.json (slug/title/description only; light client search)
// - matching .json.gz companions (Vercel function includeFiles; ~5 MB vs ~26 MB)

import { readFile, writeFile, mkdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { glob } from "glob";
import matter from "gray-matter";
import { getPtsDisplay } from "./ptsReferences";
import { writeGzipCompanion } from "./gzipJsonFile";
interface SearchDoc {
	slug: string;
	title: string;
	description?: string;
	content?: string;
	contentPali?: string; // Pali source text for Pali-only search (lower weight)
	maxScore?: number; // Cap the maximum score for this doc (lower = appears lower in results)
	priority?: number; // Optional priority multiplier for discourses (from frontmatter)
	contentSearchable?: boolean; // If false, don't match on content or show content snippets
	/** Display form, e.g. "PTS 4.152–4.155" */
	volpage?: string;
}

// Pages to exclude from search index (slugs without leading slash)
const BLACKLISTED_SLUGS = new Set([
	"index", // Home page
	"search", // Search page itself
	"signin", // Auth pages
	"register",
	"profile",
	"privacy", // Legal pages
	"public-domain",
	"embed",
	"review-room", // User-specific pages
	"dashboard", // Redirects to review-room
	"admin", // Private admin surfaces
	"sitemap.xml", // Technical pages
	"robots.txt",
]);

// Virtual pages that aren't MDX but should be searchable
// These are added manually with their metadata
const VIRTUAL_PAGES: SearchDoc[] = [
	{
		slug: "offline",
		title: "Offline Control Center",
		description:
			"Download suttas and collections for offline reading. Manage cached content and install the app.",
	},
];

// Pages where content should not be searched or shown in snippets
// (only title and description are used for matching)
const NO_CONTENT_SEARCH_SLUGS = new Set([
	"in-the-buddhas-words",
	"noble-truths-noble-path",
]);

// Keep content semantically intact but make paragraph boundaries consistent with Astro's body
function normalizeMdContent(md: string): string {
	if (!md) return "";
	// Normalize Windows/Mac newlines to LF and trim trailing spaces
	let s = md.replace(/\r\n?/g, "\n");
	s = s.replace(/[ \t]+$/gm, "");
	// Preserve tooltip syntax |text::tooltip| and blank lines
	return s;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const contentRoot = path.join(repoRoot, "src", "content", "en");
const pliRoot = path.join(repoRoot, "src", "content", "pli");
const generatedDir = path.join(repoRoot, "generated");
const jsonOutFile = path.join(generatedDir, "search-index.json");
const metaOutFile = path.join(generatedDir, "search-meta.json");

function toMetaDocs(docs: SearchDoc[]): Omit<
	SearchDoc,
	"content" | "contentPali"
>[] {
	return docs.map(({ content: _c, contentPali: _p, ...rest }) => rest);
}

/**
 * Get the path to the corresponding Pali file for an English content file.
 * e.g. en/mn/mn19.mdx -> pli/mn/mn19.md
 */
function getPaliPathForEnFile(enFilePath: string): string {
	const relFromEn = path.relative(contentRoot, enFilePath);
	// relFromEn is e.g. "mn/mn19.mdx" or "an/an4.116.mdx"
	const dir = path.dirname(relFromEn);
	const base = path.basename(relFromEn).replace(/\.mdx?$/, ".md");
	return path.join(pliRoot, dir, base);
}

/**
 * Parse a single MDX file into a SearchDoc (or null if blacklisted/invalid).
 * When a corresponding Pali file exists, adds contentPali for Pali-only search.
 */
async function parseFileToDoc(
	filePath: string,
	raw: string,
): Promise<SearchDoc | null> {
	const parsed = matter(raw);
	const data = parsed.data as Record<string, any>;
	const body = parsed.content || "";

	const slug =
		(data.slug as string) ||
		path.basename(filePath).replace(/\.[^.]+$/, "");
	const title = (data.title as string) || slug;
	const description = (data.description as string) || undefined;
	const content = normalizeMdContent(body);
	const contentSearchable = !NO_CONTENT_SEARCH_SLUGS.has(slug);

	// Read optional numeric priority from frontmatter, supporting both number and string
	let priority: number | undefined;
	if (typeof data.priority === "number") {
		priority = data.priority;
	} else if (typeof data.priority === "string") {
		const parsedPriority = parseFloat(data.priority);
		if (!Number.isNaN(parsedPriority)) {
			priority = parsedPriority;
		}
	}

	if (!slug) return null;
	if (BLACKLISTED_SLUGS.has(slug)) return null;

	let contentPali: string | undefined;
	try {
		const paliPath = getPaliPathForEnFile(filePath);
		const paliRaw = await readFile(paliPath, "utf8");
		const paliParsed = matter(paliRaw);
		contentPali = normalizeMdContent(paliParsed.content || "");
		if (!contentPali) contentPali = undefined;
	} catch {
		// No Pali file or unreadable - omit contentPali
	}

	const doc: SearchDoc = {
		slug,
		title,
		description,
		content: contentSearchable ? content : "",
		contentSearchable: contentSearchable ? undefined : false,
	};
	if (priority !== undefined) {
		doc.priority = priority;
	}
	if (contentPali) doc.contentPali = contentPali;
	const volpage = getPtsDisplay(slug);
	if (volpage) doc.volpage = volpage;
	return doc;
}

/**
 * Replace `filePath` only after the new bytes are fully on disk.
 * A reader then sees the previous complete file or the new one, never a
 * truncated JSON document that an incremental update could mistake for empty.
 */
async function atomicWriteFile(
	filePath: string,
	data: string | Buffer,
): Promise<void> {
	const tmp = `${filePath}.${process.pid}.tmp`;
	try {
		await writeFile(tmp, data);
		await rename(tmp, filePath);
	} catch (error) {
		await rm(tmp, { force: true });
		throw error;
	}
}

/** Write the full index and the metadata-only sibling used by light client search. */
async function writeSearchIndex(docs: SearchDoc[]) {
	await mkdir(generatedDir, { recursive: true });
	const json = JSON.stringify(docs);
	const meta = JSON.stringify(toMetaDocs(docs));
	await atomicWriteFile(jsonOutFile, json);
	await atomicWriteFile(metaOutFile, meta);
	await writeGzipCompanion(jsonOutFile, json);
	await writeGzipCompanion(metaOutFile, meta);
	return json;
}

type ExistingIndexRead =
	| { status: "ok"; docs: SearchDoc[] }
	| { status: "missing" | "invalid"; detail: string };

async function readExistingDocs(): Promise<ExistingIndexRead> {
	let existing: string;
	try {
		existing = await readFile(jsonOutFile, "utf8");
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code;
		if (code === "ENOENT") {
			return { status: "missing", detail: "search-index.json is not on disk" };
		}
		return {
			status: "invalid",
			detail: error instanceof Error ? error.message : String(error),
		};
	}

	try {
		const parsed: unknown = JSON.parse(existing);
		if (!Array.isArray(parsed)) {
			return { status: "invalid", detail: "search-index.json is not an array" };
		}
		return { status: "ok", docs: parsed as SearchDoc[] };
	} catch (error) {
		return {
			status: "invalid",
			detail: error instanceof Error ? error.message : String(error),
		};
	}
}

async function countEnglishContentFiles(): Promise<number> {
	const files = await glob(path.join(contentRoot, "**/*.mdx"));
	return files.length;
}

export type IncrementalIndexPlan = "apply" | "rebuild";

/**
 * An incremental write may add, replace, or drop a single slug. It must not
 * publish an index that is only a fragment of the English corpus — that is
 * what removes the surrounding discourses from collection pages.
 * Half the file count leaves room for non-discourse pages and still treats
 * a wiped index (a handful of docs against a full nikāya) as unsafe.
 */
export function planIncrementalIndexWrite(input: {
	readStatus: ExistingIndexRead["status"];
	existingCount: number;
	contentFileCount: number;
}): IncrementalIndexPlan {
	if (input.readStatus !== "ok") return "rebuild";
	if (input.contentFileCount <= 0) return "rebuild";
	if (input.existingCount < Math.floor(input.contentFileCount / 2)) {
		return "rebuild";
	}
	return "apply";
}

/**
 * Load the on-disk index for an incremental edit.
 * A missing, unreadable, or truncated index is rebuilt from content instead
 * of being replaced with the single file that just changed.
 */
async function loadIndexOrRebuild(): Promise<SearchDoc[] | "rebuilt"> {
	const read = await readExistingDocs();
	const contentFileCount =
		read.status === "ok" ? await countEnglishContentFiles() : 0;
	const plan = planIncrementalIndexWrite({
		readStatus: read.status,
		existingCount: read.status === "ok" ? read.docs.length : 0,
		contentFileCount,
	});
	if (plan === "apply" && read.status === "ok") return read.docs;

	const why =
		read.status === "ok"
			? `index has ${read.docs.length} docs but ${contentFileCount} English files`
			: `${read.status} index (${read.detail})`;
	console.warn(
		`search-index: ${why}; rebuilding from content instead of an incremental write`,
	);
	await fullBuild();
	return "rebuilt";
}

/** One incremental update at a time so two saves cannot clobber each other's write. */
let incrementalChain: Promise<void> = Promise.resolve();

/**
 * Incrementally update the search index for a single changed English file.
 * Loads the existing index, replaces/adds the entry for this file, and rewrites.
 */
export function incrementalSearchIndexUpdate(
	changedFile: string,
): Promise<void> {
	const run = incrementalChain.then(() =>
		applyIncrementalSearchIndexUpdate(changedFile),
	);
	incrementalChain = run.then(
		() => undefined,
		() => undefined,
	);
	return run;
}

async function applyIncrementalSearchIndexUpdate(changedFile: string) {
	const start = Date.now();
	const absPath = path.isAbsolute(changedFile)
		? changedFile
		: path.resolve(changedFile);
	const logStatus = isDirectRun;

	// Read the changed file
	let raw: string;
	try {
		raw = await readFile(absPath, "utf8");
	} catch {
		// File was deleted — remove from index
		const slug = path.basename(absPath).replace(/\.[^.]+$/, "");
		const docs = await loadIndexOrRebuild();
		if (docs === "rebuilt") return;
		const filtered = docs.filter((d) => d.slug !== slug);
		if (filtered.length === docs.length) return;
		await writeSearchIndex(filtered);
		if (logStatus) {
			console.log(
				`search-index: removed ${slug} (${Date.now() - start}ms)`,
			);
		}
		return;
	}

	const newDoc = await parseFileToDoc(absPath, raw);
	if (!newDoc) return;

	const docs = await loadIndexOrRebuild();
	if (docs === "rebuilt") return;

	// Replace existing entry or add new one
	const existingIdx = docs.findIndex((d) => d.slug === newDoc.slug);
	if (existingIdx !== -1) {
		const old = docs[existingIdx];
		// Skip write if only body content changed (avoids Vite re-render).
		// Title/description changes still trigger a write for collection pages.
		if (
			old.slug === newDoc.slug &&
			old.title === newDoc.title &&
			old.description === newDoc.description &&
			old.priority === newDoc.priority &&
			old.volpage === newDoc.volpage
		) {
			if (logStatus) {
				console.log(
					`search-index: skipped (body-only change) for ${newDoc.slug} (${Date.now() - start}ms)`,
				);
			}
			return;
		}
		docs[existingIdx] = newDoc;
	} else {
		docs.push(newDoc);
	}

	await writeSearchIndex(docs);
	const ms = Date.now() - start;
	if (logStatus) {
		console.log(
			`search-index: ${existingIdx !== -1 ? "updated" : "added"} ${newDoc.slug} (${ms}ms)`,
		);
	}
}

export async function fullBuild() {
	const start = Date.now();

	const patterns = ["**/*.mdx"]; // English content only
	const files = (
		await Promise.all(patterns.map((p) => glob(path.join(contentRoot, p))))
	).flat();

	if (files.length === 0) {
		throw new Error(
			"search-index: no English content files found; refusing to replace the index",
		);
	}

	const docs: SearchDoc[] = [];

	for (const file of files) {
		try {
			const raw = await readFile(file, "utf8");
			const doc = await parseFileToDoc(file, raw);
			if (doc) docs.push(doc);
		} catch (e) {
			console.warn("[search-index] Skipping file due to error:", file, e);
		}
	}

	// Add virtual pages (non-MDX pages that should be searchable)
	for (const virtualPage of VIRTUAL_PAGES) {
		docs.push(virtualPage);
	}

	const json = await writeSearchIndex(docs);

	const bytes = Buffer.byteLength(json, "utf8");
	const kb = bytes / 1024;
	const ms = Date.now() - start;
	const metaBytes = Buffer.byteLength(
		JSON.stringify(toMetaDocs(docs)),
		"utf8",
	);
	console.log(
		`search-index: wrote ${docs.length} docs to generated/search-index.json (${kb.toFixed(
			1,
		)} KB) and search-meta.json (${(metaBytes / 1024).toFixed(1)} KB) in ${ms}ms`,
	);
}

async function main() {
	// Parse CLI args: --file <path> for incremental update
	const args = process.argv.slice(2);
	const fileIdx = args.indexOf("--file");

	if (fileIdx !== -1 && args[fileIdx + 1]) {
		await incrementalSearchIndexUpdate(args[fileIdx + 1]);
	} else {
		await fullBuild();
	}
}

// Only run when this file is the entry script. A substring check also matches
// generateSearchIndex.test.ts and would rebuild the index on every test run.
const isDirectRun =
	path.basename(process.argv[1] ?? "").replace(/\.[^.]+$/, "") ===
	"generateSearchIndex";
if (isDirectRun) {
	main().catch((err) => {
		console.error("search-index generation failed:", err);
		process.exit(1);
	});
}
