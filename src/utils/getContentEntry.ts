import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { getCollection, getEntry } from "astro:content";
import { isAnthologySlug } from "./anthologySlugs";

export type ContentEntryData = {
	title?: string;
	slug?: string;
	description?: string;
	qualities?: string;
	theme?: string;
	simile?: string;
	commentary?: string | string[];
	priority?: number;
	image?: string;
	imageCaption?: string;
	[key: string]: unknown;
};

export type ContentEntryLike = {
	id: string;
	slug?: string;
	body: string;
	data: ContentEntryData;
	filePath?: string;
};

/**
 * Where the raw discourse files are, for dev only: they are read from disk so
 * edits show at once. In production every entry comes from the content store,
 * which holds all of these files already.
 *
 * Keep the paths inside this DEV check. Vercel's tracer copies any
 * `src/content` folder that the built code names into `_render.func`
 * (~48 MB), which pushed it over the 250 MB function limit.
 */
type ContentRoots = Record<"en" | "pli" | "sujato" | "pliMs" | "gu", string>;

const ROOTS: ContentRoots | null = import.meta.env.DEV
	? {
			en: path.join(process.cwd(), "src/content/en"),
			pli: path.join(process.cwd(), "src/content/pli"),
			sujato: path.join(process.cwd(), "src/content/references/sujato"),
			pliMs: path.join(process.cwd(), "src/content/references/pli-ms"),
			gu: path.join(process.cwd(), "src/content/gu"),
		}
	: null;

function resolveEnglishPath(slug: string, hintPath?: string): string | null {
	if (!ROOTS) return null;
	const cwd = process.cwd();
	if (hintPath) {
		const abs = path.join(cwd, hintPath);
		if (fs.existsSync(abs)) return abs;
	}

	const prefix = slug.match(/^([a-z]+)/i)?.[1]?.toLowerCase();
	if (prefix) {
		const direct = path.join(ROOTS.en, prefix, `${slug}.mdx`);
		if (fs.existsSync(direct)) return direct;
	}

	// Root-level files (e.g. index.mdx) live directly under ROOTS.en.
	const rootFile = path.join(ROOTS.en, `${slug}.mdx`);
	if (fs.existsSync(rootFile)) return rootFile;

	try {
		for (const entry of fs.readdirSync(ROOTS.en, { withFileTypes: true })) {
			if (!entry.isDirectory()) continue;
			const candidate = path.join(ROOTS.en, entry.name, `${slug}.mdx`);
			if (fs.existsSync(candidate)) return candidate;
		}
	} catch {
		// The folder is missing in tests or unusual cwd
	}

	return null;
}

function resolveReferencePath(
	root: Exclude<keyof ContentRoots, "en" | "pli">,
	slug: string,
	hintPath?: string,
): string | null {
	if (!ROOTS) return null;
	const cwd = process.cwd();
	if (hintPath) {
		const abs = path.join(cwd, hintPath);
		if (fs.existsSync(abs)) return abs;
	}

	const prefix = slug.match(/^([a-z]+)/i)?.[1]?.toLowerCase();
	if (prefix) {
		const direct = path.join(ROOTS[root], prefix, `${slug}.md`);
		if (fs.existsSync(direct)) return direct;
	}

	return null;
}

function resolvePaliPath(slug: string, hintPath?: string): string | null {
	if (!ROOTS) return null;
	const cwd = process.cwd();
	if (hintPath) {
		const abs = path.join(cwd, hintPath);
		if (fs.existsSync(abs)) return abs;
	}

	const prefix = slug.match(/^([a-z]+)/i)?.[1]?.toLowerCase();
	if (prefix) {
		const direct = path.join(ROOTS.pli, prefix, `${slug}.md`);
		if (fs.existsSync(direct)) return direct;
	}

	const enPath = resolveEnglishPath(slug);
	if (enPath) {
		const rel = path.relative(ROOTS.en, enPath);
		const paliPath = path.join(
			ROOTS.pli,
			path.dirname(rel),
			`${path.basename(rel, path.extname(rel))}.md`,
		);
		if (fs.existsSync(paliPath)) return paliPath;
	}

	return null;
}

function readMarkdownEntry(
	absPath: string,
	id: string,
): ContentEntryLike {
	const raw = fs.readFileSync(absPath, "utf-8");
	const { data, content } = matter(raw);
	const filePath = path.relative(process.cwd(), absPath).replace(/\\/g, "/");
	const slug =
		typeof data.slug === "string"
			? data.slug
			: path.basename(absPath, path.extname(absPath));

	return {
		id,
		slug,
		body: content.trimStart(),
		data: data as ContentEntryData,
		filePath,
	};
}

type StoredCollectionName =
	| "all"
	| "pliAll"
	| "referenceSujato"
	| "referencePliMs"
	| "gu";

type StoredEntry = NonNullable<Awaited<ReturnType<typeof getEntry>>>;

/**
 * `getEntry` misses (e.g. reference-only discourses have no English entry) used
 * to fall back to `getCollection(...).find(...)` on every request, loading and
 * scanning the whole collection each time. Build the fallback index once per
 * warm function instance instead, so a miss is an O(1) map lookup.
 */
const fallbackIndexes = new Map<
	StoredCollectionName,
	Promise<Map<string, StoredEntry>>
>();

function getFallbackIndex(
	collection: StoredCollectionName,
): Promise<Map<string, StoredEntry>> {
	// Dev: content changes live, so never reuse a stale index.
	let index = import.meta.env.DEV ? undefined : fallbackIndexes.get(collection);
	if (!index) {
		index = (async () => {
			const map = new Map<string, StoredEntry>();
			const entries = (await getCollection(
				collection as "all",
			)) as unknown as StoredEntry[];
			for (const item of entries) {
				const data = item.data as { slug?: string };
				if (!map.has(item.id)) map.set(item.id, item);
				if (data.slug && !map.has(data.slug)) map.set(data.slug, item);
				const tail = item.id.slice(item.id.lastIndexOf("/") + 1);
				if (!map.has(tail)) map.set(tail, item);
			}
			return map;
		})().catch((err) => {
			fallbackIndexes.delete(collection);
			throw err;
		});
		if (!import.meta.env.DEV) fallbackIndexes.set(collection, index);
	}
	return index;
}

async function findStoredEntry(
	collection: StoredCollectionName,
	slug: string,
) {
	try {
		// Glob-loaded collections (`all`, `pliAll`, `referenceSujato`, `referencePliMs`,
		// `gu`) key entries by `<prefix>/<slug>` (e.g. `dn/dn18`). Try that O(1) key
		// before building the full-collection fallback index via `getCollection()`.
		const prefix = slug.match(/^([a-z]+)/i)?.[1]?.toLowerCase();
		if (prefix && !slug.includes("/")) {
			const prefixed = await getEntry(collection as "all", `${prefix}/${slug}`);
			if (prefixed) return prefixed;
		}
		const entry = await getEntry(collection as "all", slug);
		if (entry) return entry;
		return (await getFallbackIndex(collection)).get(slug) ?? null;
	} catch {
		return null;
	}
}

async function findStoredEnglishEntry(slug: string) {
	return findStoredEntry("all", slug);
}

async function findStoredPaliEntry(slug: string) {
	// Skip content-store lookups that only produce "Entry … was not found" noise.
	if (isAnthologySlug(slug) || slug === "index") return null;
	return findStoredEntry("pliAll", slug);
}

async function findStoredReferenceEntry(
	collection: "referenceSujato" | "referencePliMs" | "gu",
	slug: string,
) {
	return findStoredEntry(collection, slug);
}

function storedToLike(entry: {
	id: string;
	slug?: string;
	body: string;
	data: Record<string, unknown>;
	filePath?: string;
}): ContentEntryLike {
	return {
		id: entry.id,
		slug: entry.slug,
		body: entry.body,
		data: entry.data,
		filePath: entry.filePath,
	};
}

/**
 * Resolve an English discourse entry. In dev, always reads the MDX file from
 * disk when present so edits show immediately without restarting Astro's
 * content store.
 */
export async function getEnglishEntry(
	slug: string,
): Promise<ContentEntryLike | null> {
	const diskPath = resolveEnglishPath(slug);

	// Dev: read the file directly before touching the content store. The stored
	// entry would be discarded in favor of the disk read anyway, and consulting
	// the store forces evaluation of the whole data-store module (~100 MB inline
	// JSON), which Astro re-invalidates after every content edit — the main
	// source of multi-second page loads in dev.
	if (diskPath) {
		return readMarkdownEntry(diskPath, slug);
	}

	const stored = await findStoredEnglishEntry(slug);

	if (stored) return storedToLike(stored);

	return null;
}

/**
 * Resolve a Pāli discourse entry. In dev, reads from disk when present.
 */
export async function getPaliEntry(
	slug: string,
): Promise<ContentEntryLike | null> {
	// Dev: disk-first, same rationale as getEnglishEntry — avoid the content
	// store (and its full re-evaluation after each edit) when the file exists.
	const devDiskPath = resolvePaliPath(slug);
	if (devDiskPath) {
		return readMarkdownEntry(devDiskPath, slug);
	}

	const stored = await findStoredPaliEntry(slug);
	const diskPath = resolvePaliPath(slug, stored?.filePath);

	if (diskPath) {
		return readMarkdownEntry(diskPath, stored?.id ?? slug);
	}

	if (stored) return storedToLike(stored);

	return null;
}

/**
 * Resolve a Sujato reference translation entry (glob ids may be `an/an4.10`).
 */
export async function getReferenceSujatoEntry(
	slug: string,
): Promise<ContentEntryLike | null> {
	// Dev: disk-first, same rationale as getEnglishEntry.
	const devDiskPath = resolveReferencePath("sujato", slug);
	if (devDiskPath) {
		return readMarkdownEntry(devDiskPath, slug);
	}

	const stored = await findStoredReferenceEntry("referenceSujato", slug);
	const diskPath = resolveReferencePath("sujato", slug, stored?.filePath);

	if (diskPath) {
		return readMarkdownEntry(diskPath, stored?.id ?? slug);
	}

	if (stored) return storedToLike(stored);

	return null;
}

/**
 * Resolve a Pāli MS segment reference entry (glob ids may be `an/an4.10`).
 */
export async function getReferencePliMsEntry(
	slug: string,
): Promise<ContentEntryLike | null> {
	// Dev: disk-first, same rationale as getEnglishEntry.
	const devDiskPath = resolveReferencePath("pliMs", slug);
	if (devDiskPath) {
		return readMarkdownEntry(devDiskPath, slug);
	}

	const stored = await findStoredReferenceEntry("referencePliMs", slug);
	const diskPath = resolveReferencePath("pliMs", slug, stored?.filePath);

	if (diskPath) {
		return readMarkdownEntry(diskPath, stored?.id ?? slug);
	}

	if (stored) return storedToLike(stored);

	return null;
}

/**
 * Resolve a sample Gujarati entry (glob ids may be `sn/sn56.11`).
 * Missing or unaligned discourses are not in this collection.
 */
export async function getGuEntry(
	slug: string,
): Promise<ContentEntryLike | null> {
	// Dev: disk-first, same rationale as getEnglishEntry.
	const devDiskPath = resolveReferencePath("gu", slug);
	if (devDiskPath) {
		return readMarkdownEntry(devDiskPath, slug);
	}

	const stored = await findStoredReferenceEntry("gu", slug);
	const diskPath = resolveReferencePath("gu", slug, stored?.filePath);

	if (diskPath) {
		return readMarkdownEntry(diskPath, stored?.id ?? slug);
	}

	if (stored) return storedToLike(stored);

	return null;
}

/** Resolve a neighbor entry for footer navigation (EN, Sujato ref, or Pāli). */
export async function getDiscourseNeighborEntry(
	slug: string,
): Promise<ContentEntryLike | null> {
	const english = await getEnglishEntry(slug);
	if (english) return { ...english, id: slug };

	const reference = await getReferenceSujatoEntry(slug);
	if (reference) {
		return {
			...reference,
			id: slug,
			data: {
				...reference.data,
				title: reference.data.title || slug,
			},
		};
	}

	const pali = await getPaliEntry(slug);
	if (pali) {
		return {
			...pali,
			id: slug,
			data: {
				...pali.data,
				title: (pali.data.title as string | undefined) || slug,
			},
		};
	}

	return null;
}
