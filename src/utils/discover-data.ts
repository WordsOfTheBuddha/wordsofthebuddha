import topicMappings from "../data/topicMappings.json";
import qualityMappings from "../data/qualityMappings.json";
import simileMappings from "../data/simileMappings.json";
import personMappings from "../data/personMappings.json";
import qualities from "../data/qualities.json";
import { toChicagoTitleCase } from "./toChicagoTitleCase";
import { memoizeText } from "./memoizeText";
import type { UnifiedContentItem } from "../types/discover";
import { referenceOnlyRouteSet } from "./referenceOnlyRoutes";

type Kind = "topics" | "qualities" | "similes" | "persons";

export interface BuildOptions {
	include?: Kind[]; // defaults to all
	filter?: string | null; // optional filter like the API supports
}

// Ordering fallback among collections for stable sort
const collectionPriority: Record<string, number> = {
	mn: 1,
	iti: 2,
	sn: 3,
	snp: 4,
	an: 5,
	ud: 6,
	dhp: 7,
};

function normalizeQualityKey(value: string): string {
	return value
		.toLowerCase()
		.replace(/\s+/g, "-")
		.replace(/[^a-z0-9-]/g, "");
}

function qualityKeyMatches(a: string, b: string): boolean {
	return normalizeQualityKey(a) === normalizeQualityKey(b);
}

function qualityListIncludes(list: string[] | undefined, slug: string): boolean {
	if (!Array.isArray(list)) return false;
	return list.some((q) => qualityKeyMatches(q, slug));
}

function resolveQualityDataKey(qualitySlug: string): string | undefined {
	const syn = (qualities as any).qualities || {};
	if (Array.isArray(syn[qualitySlug])) return qualitySlug;
	return Object.keys(syn).find((key) => qualityKeyMatches(key, qualitySlug));
}

function getQualityType(
	qualitySlug: string,
): "positive" | "negative" | "neutral" {
	if (qualityListIncludes((qualities as any).positive, qualitySlug))
		return "positive";
	if (qualityListIncludes((qualities as any).negative, qualitySlug))
		return "negative";
	if (qualityListIncludes((qualities as any).neutral, qualitySlug))
		return "neutral";
	return "neutral";
}

function getQualitySynonyms(qualitySlug: string): string[] {
	const syn = (qualities as any).qualities || {};
	const key = resolveQualityDataKey(qualitySlug);
	if (!key || !Array.isArray(syn[key])) return [];
	return syn[key].filter(
		(s: string) =>
			!s.startsWith("[") &&
			!s.startsWith("Related:") &&
			!s.startsWith("Supported by:") &&
			!s.startsWith("Leads to:") &&
			!s.startsWith("Guarded by:") &&
			!s.startsWith("Opposite:") &&
			!s.startsWith("Context:"),
	);
}

function getQualityPali(qualitySlug: string): string[] {
	const syn = (qualities as any).qualities || {};
	const key = resolveQualityDataKey(qualitySlug);
	if (!key || !Array.isArray(syn[key])) return [];
	return syn[key]
		.filter((s: string) => s.startsWith("["))
		.map((s: string) => s.slice(1, -1));
}

function getQualityContext(qualitySlug: string): string | undefined {
	const syn = (qualities as any).qualities || {};
	const key = resolveQualityDataKey(qualitySlug);
	if (!key || !Array.isArray(syn[key])) return undefined;
	const ctx = syn[key].find((s: string) => s.startsWith("Context:"));
	return ctx ? ctx.replace("Context: ", "") : undefined;
}

function extractBracketed(list: string[], label: string): string[] {
	const item = list.find((s) => s.startsWith(label));
	if (!item) return [];
	return item
		.replace(label, "")
		.replace(/[{}]/g, "")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
}

function createContentItem(
	base: Omit<UnifiedContentItem, "description">,
	description?: string,
): UnifiedContentItem {
	const item: UnifiedContentItem = { ...(base as any) };
	if (description && description.trim())
		(item as any).description = description;
	return item;
}

function buildPriorityMap(): Map<string, number> {
	const priorityMap: Map<string, number> = new Map();
	try {
		Object.values(qualityMappings as any).forEach((discourses: any) => {
			(discourses as any[]).forEach((d) => {
				if (typeof (d as any)?.priority === "number") {
					const id = (d as any).id;
					const current = priorityMap.get(id);
					// Keep the maximum priority value seen for a discourse
					if (
						current === undefined ||
						(d as any).priority > current
					) {
						priorityMap.set(id, (d as any).priority);
					}
				}
			});
		});
	} catch {
		// ignore
	}
	return priorityMap;
}

function sortDiscoursesInPlace(arr: any[]) {
	arr.sort((a, b) => {
		const fa = a.isFeatured ? 0 : 1;
		const fb = b.isFeatured ? 0 : 1;
		if (fa !== fb) return fa - fb;
		// Priority: higher numeric priority first; undefined goes last
		const aHasPriority = typeof a.priority === "number";
		const bHasPriority = typeof b.priority === "number";
		if (aHasPriority && bHasPriority) {
			if (a.priority !== b.priority) {
				return (b.priority as number) - (a.priority as number);
			}
		} else if (aHasPriority !== bHasPriority) {
			return aHasPriority ? -1 : 1;
		}
		const cpa = collectionPriority[a.collection] ?? 999;
		const cpb = collectionPriority[b.collection] ?? 999;
		if (cpa !== cpb) return cpa - cpb;
		return a.id.localeCompare(b.id, undefined, {
			numeric: true,
			sensitivity: "base",
		});
	});
}

/**
 * Build the unified content list without search filtering.
 */
export function buildAllContent(
	include: Kind[] = ["topics", "qualities", "similes", "persons"],
): UnifiedContentItem[] {
	const priorityMap = buildPriorityMap();
	const items: UnifiedContentItem[] = [];

	if (include.includes("topics")) {
		Object.entries(topicMappings as any).forEach(([slug, topic]: any) => {
			const topicDiscourses = (topic.discourses as any[]).map((d) => ({
				id: d.id,
				title: d.title,
				description: d.description,
				collection: d.collection,
				note: d.note,
				isFeatured: !!d.isFeatured,
				priority: priorityMap.get(d.id),
			}));

			// Fallback to quality data if topic data is missing
			let qualityData = (qualities as any).qualities?.[slug];
			let qualitySlug = (qualities as any).qualities?.[slug]
				? slug
				: undefined;

			if (!qualityData) {
				const allQualities = (qualities as any).qualities || {};
				const candidates = [topic.title, ...(topic.synonyms || [])];
				for (const c of candidates) {
					const k = c.toLowerCase();
					// Try exact match first
					if (allQualities[k]) {
						qualityData = allQualities[k];
						qualitySlug = k;
						break;
					}
					// Try hyphenated match
					const hyphenated = k.replace(/\s+/g, "-");
					if (allQualities[hyphenated]) {
						qualityData = allQualities[hyphenated];
						qualitySlug = hyphenated;
						break;
					}
				}
			}

			const resolveAttr = (
				topicAttr: string[] | undefined,
				qualityLabel: string,
			) => {
				if (topicAttr?.length) return topicAttr;
				if (!qualityData) return undefined;
				const fromQuality = extractBracketed(qualityData, qualityLabel);
				return fromQuality.length ? fromQuality : undefined;
			};

			const supportedBy = resolveAttr(topic.supportedBy, "Supported by:");
			const leadsTo = resolveAttr(topic.leadsTo, "Leads to:");
			const related = resolveAttr(topic.related, "Related:");
			const opposite = resolveAttr((topic as any).opposite, "Opposite:");
			const guardedBy = resolveAttr(undefined, "Guarded by:");

			// Merge discourses from quality if available (deduplicated)
			if (qualitySlug && (qualityMappings as any)[qualitySlug]) {
				const qDiscourses = (qualityMappings as any)[qualitySlug];
				const existingIds = new Set(topicDiscourses.map((d) => d.id));
				qDiscourses.forEach((d: any) => {
					if (!existingIds.has(d.id)) {
						topicDiscourses.push({
							id: d.id,
							title: d.title,
							description: d.description,
							collection: d.collection,
							note: undefined,
							isFeatured: false,
							priority: priorityMap.get(d.id),
						});
						existingIds.add(d.id);
					}
				});
			}

			items.push(
				createContentItem(
					{
						id: slug,
						slug,
						type: "topic",
						title: topic.title,
						synonyms: topic.synonyms,
						pali: topic.pali,
						redirects: topic.redirects,
						related,
						supportedBy,
						leadsTo,
						opposite,
						...(guardedBy ? { guardedBy } : {}),
						post: topic.post,
						discourses: topicDiscourses,
					},
					topic.description,
				),
			);
		});
	}

	if (include.includes("qualities")) {
		Object.entries(qualityMappings as any).forEach(([rawSlug, discourses]) => {
			const list = discourses as any[];
			// Display title from the source key; URL slug is always hyphenated.
			const title = rawSlug
				.split(/[-\s]+/)
				.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
				.join(" ");
			const slug = canonicalOnSlug(rawSlug);
			const dataKey = resolveQualityDataKey(rawSlug) || rawSlug;
			const synonymsList = (qualities as any).qualities?.[dataKey] || [];
			const qualityType = getQualityType(rawSlug);
			const synonyms = getQualitySynonyms(rawSlug);
			const pali = getQualityPali(rawSlug);
			const context = getQualityContext(rawSlug);
			const related = extractBracketed(synonymsList, "Related:");
			const supportedBy = extractBracketed(synonymsList, "Supported by:");
			const leadsTo = extractBracketed(synonymsList, "Leads to:");
			const opposite = extractBracketed(synonymsList, "Opposite:");
			const guardedBy = extractBracketed(synonymsList, "Guarded by:");

			// Check if this quality is a synonym for a topic to pull in featured discourses
			let featuredDiscourses: any[] = [];
			const slugLower = slug.toLowerCase();

			for (const [tSlug, topic] of Object.entries(topicMappings as any)) {
				const t = topic as any;
				// Check for direct match or synonym match
				const matchesTopic = tSlug === slugLower;
				const matchesSynonym = t.synonyms?.some(
					(s: string) =>
						s.toLowerCase().replace(/\s+/g, "-") === slugLower,
				);

				if (matchesTopic || matchesSynonym) {
					const topicFeatured = (t.discourses || [])
						.filter((d: any) => d.isFeatured)
						.map((d: any) => ({
							id: d.id,
							title: d.title,
							description: d.description,
							collection: d.collection,
							note: d.note,
							isFeatured: true,
							priority: priorityMap.get(d.id),
						}));
					featuredDiscourses = [
						...featuredDiscourses,
						...topicFeatured,
					];
				}
			}

			const qualityDiscourses = list.map((d) => ({
				id: d.id,
				title: d.title,
				description: d.description,
				collection: d.collection,
				isFeatured: false,
				priority:
					typeof d.priority === "number"
						? d.priority
						: priorityMap.get(d.id),
			}));

			// Merge featured discourses, avoiding duplicates
			const featuredIds = new Set(featuredDiscourses.map((d) => d.id));
			const uniqueQualityDiscourses = qualityDiscourses.filter(
				(d) => !featuredIds.has(d.id),
			);
			const finalDiscourses = [
				...featuredDiscourses,
				...uniqueQualityDiscourses,
			];

			items.push(
				createContentItem(
					{
						id: slug,
						slug,
						type: "quality",
						title,
						qualityType,
						synonyms,
						supportedBy,
						leadsTo,
						pali,
						related,
						opposite,
						...(guardedBy.length ? { guardedBy } : {}),
						discourses: finalDiscourses,
					},
					context || "",
				),
			);
		});
	}

	if (include.includes("similes")) {
		Object.entries(simileMappings as any).forEach(
			([letter, group]: any) => {
				Object.entries(group as any).forEach(
					([key, discourses]: any) => {
						const slug = canonicalOnSlug(key);
						const title = toChicagoTitleCase(key);
						const list = discourses as any[];
						items.push(
							createContentItem({
								id: slug,
								slug,
								type: "simile",
								title,
								browseLetter: String(letter).toUpperCase(),
								discourses: list.map((d) => ({
									id: d.id,
									title: d.title,
									description: d.description,
									collection: d.collection,
									isFeatured: false,
									priority: undefined,
								})),
							}),
						);
					},
				);
			},
		);
	}

	if (include.includes("persons")) {
		Object.entries(personMappings as any).forEach(
			([letter, group]: any) => {
				Object.entries(group as any).forEach(
					([slug, data]: any) => {
						const d = data as {
							title: string;
							description?: string;
							otherNames?: string[];
							discourses: any[];
						};
						items.push(
							createContentItem(
								{
									id: slug,
									slug,
									type: "person",
									title: d.title,
									...(d.otherNames ? { synonyms: d.otherNames } : {}),
									browseLetter: String(letter).toUpperCase(),
									discourses: (d.discourses || []).map(
										(x: any) => ({
											id: x.id,
											title: x.title,
											description: x.description,
											collection: x.collection,
											isFeatured: false,
											priority: undefined,
											referenceOnly:
												referenceOnlyRouteSet.has(x.id),
										}),
									),
								},
								d.description,
							),
						);
					},
				);
			},
		);
	}

	// Sort discourses inside each item, but avoid re-sorting qualities (sorted at build time)
	// Also avoid re-sorting topics to preserve YAML order (e.g. featured items order)
	items.forEach((it) => {
		if (
			Array.isArray(it.discourses) &&
			it.type !== "quality" &&
			it.type !== "topic"
		) {
			sortDiscoursesInPlace(it.discourses);
		}
	});

	// Default browse letter from title when not set (topics, qualities)
	items.forEach((it) => {
		if (!it.browseLetter && it.title) {
			(it as UnifiedContentItem).browseLetter = it.title
				.charAt(0)
				.toUpperCase();
		}
	});

	// Sort items alphabetically by title
	items.sort((a, b) => a.title.localeCompare(b.title));
	return items;
}

/**
 * Build content similarly to the API (supports include + filter).
 */
export function buildUnifiedContent(
	options: BuildOptions = {},
): UnifiedContentItem[] {
	const include = options.include ?? [
		"topics",
		"qualities",
		"similes",
		"persons",
	];
	const filterParam = options.filter?.trim() ?? "";

	let allContent = buildAllContent(include);

	if (filterParam) {
		const filterLower = filterParam.toLowerCase();
		const filterWithSpaces = filterLower.replace(/-/g, " ");
		const matchesFilter = (text: string): boolean => {
			const textLower = text.toLowerCase();
			return (
				textLower.includes(filterLower) ||
				textLower.includes(filterWithSpaces)
			);
		};

		allContent = allContent
			.map((item) => {
				const itemLevelMatch =
					matchesFilter(item.title) ||
					(item.description && matchesFilter(item.description)) ||
					(item.synonyms &&
						item.synonyms.some((s) => matchesFilter(s))) ||
					(item.pali && item.pali.some((p) => matchesFilter(p))) ||
					(item.redirects &&
						item.redirects.some((r) => matchesFilter(r))) ||
					(item.related &&
						item.related.some((r) => matchesFilter(r)));

				if (itemLevelMatch) return item;

				const matchingDiscourses = item.discourses.filter(
					(d) =>
						matchesFilter(d.id) ||
						matchesFilter(d.collection) ||
						matchesFilter(d.title) ||
						matchesFilter(d.description),
				);

				if (matchingDiscourses.length > 0) {
					return {
						...item,
						discourses: matchingDiscourses,
					} as UnifiedContentItem;
				}
				return null;
			})
			.filter((it): it is UnifiedContentItem => it !== null);
	}

	// Items are already sorted in buildAllContent
	return allContent;
}

/** URL path segment for /on/:slug (hyphenated, lowercase). */
export function canonicalOnSlug(value: string): string {
	return value
		.toLowerCase()
		.replace(/\s+/g, "-")
		.replace(/[^a-z0-9-]/g, "");
}

export const createSlugVariants: (value: string) => readonly string[] = memoizeText((value) => {
	const collapseWhitespace = (s: string) => s.replace(/\s+/g, " ").trim();
	const lower = collapseWhitespace(value.toLowerCase());
	const hyphenated = lower
		.replace(/[\s_]+/g, "-")
		.replace(/-+/g, "-")
		.trim();
	const spacedFromHyphen = collapseWhitespace(hyphenated.replace(/-+/g, " "));
	const underscoreAsSpace = collapseWhitespace(lower.replace(/[_]+/g, " "));
	return Array.from(
		new Set([lower, hyphenated, spacedFromHyphen, underscoreAsSpace]),
	);
});

export function matchesSlugValue(
	value: string | undefined,
	referenceVariants: Set<string>,
): boolean {
	if (!value) return false;
	return createSlugVariants(value).some((variant) =>
		referenceVariants.has(variant),
	);
}

function matchesSlugArray(
	values: string[] | undefined,
	referenceVariants: Set<string>,
): boolean {
	if (!Array.isArray(values)) return false;
	return values.some((value) => matchesSlugValue(value, referenceVariants));
}

/**
 * Helper for /on/[...slug].astro: find an item by slug with priority
 * Topic slug -> topic redirects -> quality -> person -> simile.
 */
export function findContentBySlug(
	slug: string,
	items?: UnifiedContentItem[],
): {
	item: UnifiedContentItem | null;
	type: UnifiedContentItem["type"] | null;
} {
	const all = items ?? buildAllContent();
	const slugVariants = new Set(createSlugVariants(slug));

	let content: UnifiedContentItem | undefined;
	content = all.find(
		(i) => i.type === "topic" && matchesSlugValue(i.slug, slugVariants),
	);
	if (content) return { item: content, type: content.type };

	content = all.find(
		(i) =>
			i.type === "topic" &&
			matchesSlugArray(i.redirects as string[] | undefined, slugVariants),
	);
	if (content) return { item: content, type: content.type };

	content = all.find(
		(i) => i.type === "quality" && matchesSlugValue(i.slug, slugVariants),
	);
	if (content) return { item: content, type: content.type };

	content = all.find(
		(i) => i.type === "person" && matchesSlugValue(i.slug, slugVariants),
	);
	if (content) return { item: content, type: content.type };

	content = all.find(
		(i) => i.type === "simile" && matchesSlugValue(i.slug, slugVariants),
	);
	if (content) return { item: content, type: content.type };

	return { item: null, type: null };
}

/** Hyphen-bounded stem: `personal-existence` matches `personal-existence-view`. */
function hyphenBoundedRelated(a: string, b: string): boolean {
	return a === b || a.startsWith(`${b}-`) || b.startsWith(`${a}-`);
}

/** Readable search query for an unknown `/on/:slug` (hyphens → spaces). */
export function onSlugSearchQuery(rawSlug: string): string {
	let decoded = rawSlug;
	try {
		decoded = decodeURIComponent(rawSlug);
	} catch {
		/* keep rawSlug */
	}
	return decoded
		.replace(/[/_+]+/g, " ")
		.replace(/-/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

export type OnSlugFallback =
	| { kind: "on"; slug: string }
	| { kind: "search"; query: string }
	| { kind: "not-found" };

/**
 * Resolve a missing or non-canonical `/on/:slug`.
 * Exact match or a unique hyphen-stem (including topic redirects) → canonical
 * `/on/` slug; otherwise search, or not-found when the slug is empty.
 */
export function resolveOnSlugFallback(
	rawSlug: string,
	items?: UnifiedContentItem[],
): OnSlugFallback {
	const all = items ?? buildAllContent();
	const exact = findContentBySlug(rawSlug, all);
	if (exact.item) {
		return { kind: "on", slug: canonicalOnSlug(exact.item.slug) };
	}

	const stem = canonicalOnSlug(rawSlug);
	if (stem) {
		const matches = new Set<string>();
		for (const entry of all) {
			const canonical = canonicalOnSlug(entry.slug);
			const aliases = [canonical];
			if (Array.isArray(entry.redirects)) {
				for (const redirect of entry.redirects) {
					const alias = canonicalOnSlug(redirect);
					if (alias) aliases.push(alias);
				}
			}
			if (aliases.some((alias) => hyphenBoundedRelated(stem, alias))) {
				matches.add(canonical);
				if (matches.size > 1) break;
			}
		}
		if (matches.size === 1) {
			return { kind: "on", slug: matches.values().next().value as string };
		}
	}

	const query = onSlugSearchQuery(rawSlug);
	return query ? { kind: "search", query } : { kind: "not-found" };
}

/**
 * Static slugs for /on pages (topics + redirects + qualities + similes).
 */
export function getStaticOnSlugs(): string[] {
	const paths = new Set<string>();
	Object.entries(topicMappings as any).forEach(([slug, topic]: any) => {
		paths.add(canonicalOnSlug(slug));
		if (Array.isArray(topic.redirects)) {
			(topic.redirects as string[]).forEach((r) =>
				paths.add(canonicalOnSlug(r)),
			);
		}
	});
	Object.keys(qualityMappings as any).forEach((slug) =>
		paths.add(canonicalOnSlug(slug)),
	);
	Object.values(simileMappings as any).forEach((group: any) => {
		Object.keys(group).forEach((k) => {
			paths.add(canonicalOnSlug(k));
		});
	});
	Object.values(personMappings as any).forEach((group: any) => {
		Object.keys(group as object).forEach((slug) =>
			paths.add(canonicalOnSlug(slug)),
		);
	});
	return Array.from(paths);
}
