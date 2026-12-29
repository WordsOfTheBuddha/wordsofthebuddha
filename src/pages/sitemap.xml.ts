/**
 * Prerendered at build so Vercel serves a static CDN file. The previous SSR
 * route (~1s cold TTFB) made Google Search Console report "Couldn't fetch".
 */
export const prerender = true;
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { routes } from "../utils/routes";
import { referenceOnlyRoutes } from "../utils/referenceOnlyRoutes";
import { getLastModified } from "../utils/getLastModified";
import topicMappings from "../data/topicMappings.json";
import qualityMappings from "../data/qualityMappings.json";
import simileMappings from "../data/simileMappings.json";
import personMappings from "../data/personMappings.json";
import { canonicalOnSlug } from "../utils/discover-data";
import { encyclopediaSitemapPaths } from "../utils/encyclopediaIndex";
import { wordAddresses } from "../utils/wordAddresses";
import {
	isRootPostCandidate,
	parsePostSlugFromGlobPath,
} from "../utils/rootPostSlugs";
import { directoryStructure } from "../data/directoryStructure";
import { getAllDhpStories } from "../utils/dhpStories";

const SITE_URL = "https://www.wordsofthebuddha.org";

/** Anthology content lives under /anthologies/; the bare slug is a redirect. */
import { anthologySlugSet as ANTHOLOGY_SLUGS } from "../utils/anthologySlugs";
import { getDraftAnthologySlugs } from "../utils/anthologies";

/** Homepage content entry; its slug must not be emitted as /index. */
const HOME_SLUG = "index";

/**
 * Hand-maintained non-discourse pages. `/random` is absent: it's a client-side
 * redirect stub with `noindex`. `/search` is included; canonical strips `?q=`
 * so unknown-slug redirects consolidate onto one URL.
 */
const STATIC_PAGES = [
	"/",
	"/search",
	"/discover",
	"/recent",
	"/anthologies",
	"/buddha-quotes",
	"/learn",
	"/qualities",
	"/simile",
	"/person",
	"/explorer",
	"/privacy",
	"/public-domain",
	"/embed",
	"/padadipa",
	"/support",
];

/**
 * Every collection index `[collection].astro` prerenders — top-level nikāyas
 * and the nested vagga/section indexes (`/sn12`, `/an1`, `/mn1-50`) alike.
 * Walking the same tree the route does keeps the two from drifting apart.
 */
function collectionSlugs(): string[] {
	const slugs: string[] = [];
	const walk = (map: Record<string, any>) => {
		for (const key of Object.keys(map)) {
			slugs.push(key);
			const children = map[key]?.children;
			if (children && typeof children === "object") walk(children);
		}
	};
	walk(directoryStructure);
	return slugs;
}

/**
 * Root-level editorial posts served by `[post].astro`. Frontmatter drafts are
 * previewable at `/:slug` but omitted here until published.
 */
function postSlugs(): string[] {
	const modules = import.meta.glob<{
		frontmatter?: { draft?: boolean };
	}>("./posts/*.{md,mdx}", { eager: true });
	const discourseSet = new Set(routes);
	return Object.entries(modules)
		.map(([filePath, mod]) => ({
			slug: parsePostSlugFromGlobPath(filePath),
			draft: mod?.frontmatter?.draft === true,
		}))
		.filter(({ slug, draft }) =>
			isRootPostCandidate(slug, {
				draft,
				includeDrafts: false,
				isDiscourse: discourseSet.has(slug),
			}),
		)
		.map(({ slug }) => slug);
}

function urlElement(path: string, lastmod?: string): string {
	return [
		"  <url>",
		`    <loc>${SITE_URL}${path}</loc>`,
		lastmod ? `    <lastmod>${lastmod}</lastmod>` : null,
		"  </url>",
	]
		.filter(Boolean)
		.join("\n");
}

export const GET: APIRoute = async () => {
	/** Path -> lastmod. A Map dedupes paths reachable from several sources. */
	const entries = new Map<string, string | undefined>();
	const add = (path: string, lastmod?: string) => {
		if (!entries.has(path) || (lastmod && !entries.get(path))) {
			entries.set(path, lastmod);
		}
	};

	STATIC_PAGES.forEach((path) => add(path));
	collectionSlugs().forEach((collection) => add(`/${collection}`));
	postSlugs().forEach((slug) => add(`/${slug}`));

	/**
	 * `lastmod` comes from the git-backed timestamp cache via the entry's real
	 * filePath. Only genuine dates are emitted — a `lastmod` that is always
	 * "today" (the previous behaviour) trains crawlers to ignore the field.
	 */
	const today = new Date().toISOString().split("T")[0];
	const lastmodBySlug = new Map<string, string>();
	for (const entry of await getCollection("all")) {
		if (!entry.filePath) continue;
		const iso = getLastModified(entry.filePath).toISOString().split("T")[0];
		if (iso !== today) lastmodBySlug.set(entry.id, iso);
	}

	// The site's own English translations.
	const draftAnthologies = await getDraftAnthologySlugs();
	routes.forEach((slug) => {
		if (slug === HOME_SLUG) return;
		// Work-in-progress anthologies (`draft: true`) stay out of the sitemap.
		if (draftAnthologies.has(slug)) return;
		const path = ANTHOLOGY_SLUGS.has(slug)
			? `/anthologies/${slug}`
			: `/${slug}`;
		add(path, lastmodBySlug.get(slug));
	});

	// Pāli + B. Sujato reference discourses: no in-house translation exists for
	// these slugs, so they are the site's only version and were absent entirely.
	referenceOnlyRoutes.forEach((slug) => add(`/${slug}`));

	Object.keys(topicMappings).forEach((slug) =>
		add(`/on/${canonicalOnSlug(slug)}`),
	);
	Object.keys(qualityMappings).forEach((slug) =>
		add(`/on/${canonicalOnSlug(slug)}`),
	);

	Object.values(simileMappings as Record<string, Record<string, unknown>>).forEach(
		(group) => {
			Object.keys(group).forEach((simile) =>
				add(`/on/${canonicalOnSlug(simile)}`),
			);
		},
	);

	Object.values(personMappings as Record<string, Record<string, unknown>>).forEach(
		(group) => {
			Object.keys(group).forEach((slug) => add(`/on/${slug}`));
		},
	);

	// Raw gloss clusters stay reachable from the index on Discover, but only
	// seeded and reviewed headwords are sitemap URLs.
	for (const wordPath of encyclopediaSitemapPaths(wordAddresses)) {
		add(wordPath);
	}

	add("/dhp/stories");
	for (const story of getAllDhpStories()) {
		add(`/dhp/stories/${story.slug}`);
	}

	const body = [...entries.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([path, lastmod]) => urlElement(path, lastmod))
		.join("\n");

	const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>`;

	return new Response(sitemap, {
		status: 200,
		headers: {
			"Content-Type": "application/xml",
			"Cache-Control": "max-age=3600",
		},
	});
};
