// @ts-check
import { defineConfig } from "astro/config";
import { globSync } from "glob";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import tailwind from "@astrojs/tailwind";

import mdx from "@astrojs/mdx";
import { unified } from "@astrojs/markdown-remark";
import vercel from "@astrojs/vercel";
import rehypeExternalLinks from "rehype-external-links";
import { searchIndexStatic } from "./src/integrations/searchIndexStatic.mjs";
import {
	silentDevReload,
	silentDevReloadViteConfig,
} from "./src/integrations/silentDevReload.mjs";
import { mermaidVendorVitePlugin } from "./scripts/copy-mermaid-vendor.mjs";
import { contentImagesVitePlugin } from "./src/utils/copyContentImages.mjs";
import { externalDataStoreVitePlugin } from "./src/integrations/externalDataStore.mjs";
import { mnVaggaSections } from "./src/data/mnVaggaStructure.generated.ts";
import { WOTB_LEGACY_SLUG, WOTB_SLUG } from "./src/utils/anthologySlugs.ts";
import { organicSearchRedirects } from "./src/utils/organicSearch.ts";
import { personPageRedirects } from "./src/utils/personRedirects.ts";

const mnVaggaRedirects = Object.fromEntries(
	Object.entries(mnVaggaSections).flatMap(([pannasa, sections]) =>
		Object.keys(sections).map((slug) => [
			`/${slug}`,
			`/${pannasa}#${slug}`,
		]),
	),
);

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * PDF export (`/api/export/*`) reads SVG markup with `fs.readFileSync` from
 * `public/content-images/`. Vercel serverless bundles do not include `public/`
 * by default (those files are static assets on the CDN), so production would
 * see ENOENT unless we attach them here. `prebuild` runs `copyContentImages.mjs`
 * before `astro build`, so this glob is populated on CI.
 */
const vercelPdfIncludeContentImages = globSync("public/content-images/**/*", {
	cwd: __dirname,
	nodir: true,
	dot: false,
});

/**
 * Ask / `/api/search` need the indexes on disk in SSR. Uncompressed JSON is
 * ~26 MB and pushed `_render` over Vercel's 250 MB limit; gzip companions
 * are ~5 MB. `prebuild` writes the `.gz` files before `astro build`.
 */
const vercelSearchIndexFiles = globSync(
	"generated/{search-index,search-meta,reference-search-index,category-search-index}.json.gz",
	{
		cwd: __dirname,
		nodir: true,
		dot: false,
	},
);

/**
 * Mermaid UMD for Playwright-side diagram rendering in PDF/EPUB export
 * (`hydratePlaywrightMermaid` / `hydrateMermaidHtml`). The npm package itself
 * (~140 MB) must never be reachable from the SSR module graph; only this
 * single vendored file ships. Copied by `copyMermaidVendor` in `prebuild`.
 */
const vercelMermaidUmd = existsSync(
	join(__dirname, "public/vendor/mermaid/mermaid.min.js"),
)
	? ["public/vendor/mermaid/mermaid.min.js"]
	: [];

/**
 * `getLastModified` reads this from `process.cwd()` when SSR pages render
 * (reference discourses, anthologies); without it they show today's date.
 * Written by `updateTimestamps.mjs` in `prebuild`.
 */
const vercelTimestampCache = existsSync(join(__dirname, ".timestamp-cache.json"))
	? [".timestamp-cache.json"]
	: [];

/**
 * Encyclopedia SSR reads the generated index (gzip companion) and the git
 * YAML overlay. `prebuild` writes the index before `astro build`.
 */
const vercelEncyclopediaFiles = [
	"generated/encyclopedia-index.json.gz",
	"generated/encyclopedia-meta.json",
	"generated/gloss-index.json.gz",
	"generated/entry-index.json.gz",
	...globSync("src/data/encyclopedia/*.yaml", {
		cwd: __dirname,
		nodir: true,
		dot: false,
	}),
].filter((file) => existsSync(join(__dirname, file)));

const externalLinksOptions = {
	target: "_blank",
	rel: ["noopener", "noreferrer"],
	content: { type: "text", value: " ↗" },
};

const CLIENT_CORE_UTILS = new Set([
	"appApiPath",
	"authReturnTo",
	"breadcrumbTrail",
	"breadcrumbVisibility",
	"collectionLinkHints",
	"collectionPatterns",
	"discourseSlug",
	"discourseSort",
	"glossDisplay",
	"highlightSlug",
	"listenDisplayWords",
	"listenParagraphRange",
	"navAuthClient",
	"pageUserStateClient",
	"paliInflectionUtils",
	"paragraphNumbers",
	"parentNavShortcut",
	"personIndexCopy",
	"plainCopy",
	"readPages",
	"recentDiscourses",
	"refModeClient",
	"routes",
	"searchFocusShortcut",
	"searchGatewayClient",
	"signInPrompt",
	"slugDiscourseCount",
	"splitPrintLayout",
	"splitViewClient",
	"theme",
	"tocClient",
	"tooltipFormatter",
	"transformId",
	"urlRefParam",
]);

/**
 * Collapse ~30 tiny (0.3-6 KB) shared client utility chunks into a single
 * immutably-cached `client-core` chunk so discourse & encyclopedia pages do
 * not stall behind a 60-file ES module waterfall. Scoped strictly to the
 * client environment so the SSR `_render.func` bundle is unaffected.
 */
function clientCoreChunkVitePlugin() {
	return {
		name: "client-core-chunk",
		configEnvironment(name, config) {
			if (name !== "client") return;
			const build = (config.build ??= {});
			const ro = (build.rolldownOptions ??= {});
			const prevOutput = ro.output;
			const groupRule = {
				name: "client-core",
				test(id) {
					const match = id.match(/\/src\/utils\/([^/]+)\.(?:ts|js|mjs)$/);
					return Boolean(match && CLIENT_CORE_UTILS.has(match[1]));
				},
			};
			const attach = (out) => {
				const prev = out.codeSplitting;
				const prevGroups =
					prev && typeof prev === "object" && Array.isArray(prev.groups)
						? prev.groups
						: [];
				return {
					...out,
					codeSplitting: {
						...(prev && typeof prev === "object" ? prev : {}),
						groups: [...prevGroups, groupRule],
					},
				};
			};
			if (Array.isArray(prevOutput)) {
				ro.output = prevOutput.map(attach);
			} else {
				ro.output = attach(prevOutput ?? {});
			}
		},
	};
}

// https://astro.build/config
export default defineConfig({
	// Production serves www; the bare domain 308s to it. Required for absolute
	// canonical/OG URLs — without it `Astro.url` on prerendered pages resolves
	// against the build-time dev origin (localhost:4321).
	site: "https://www.wordsofthebuddha.org",

	markdown: {
		processor: unified({
			rehypePlugins: [[rehypeExternalLinks, externalLinksOptions]],
		}),
	},

	integrations: [
		silentDevReload(),
		searchIndexStatic(),
		tailwind({
			applyBaseStyles: false,
		}),
		mdx(),
	],

	vite: {
		...silentDevReloadViteConfig(),
		plugins: [
			mermaidVendorVitePlugin(),
			contentImagesVitePlugin(),
			externalDataStoreVitePlugin(),
			clientCoreChunkVitePlugin(),
		],
		optimizeDeps: {
			// firebase/auth is dynamically imported in signin.astro; pre-bundle in
			// dev so lazy discovery never triggers 504 Outdated Optimize Dep.
			include: ["rangy", "firebase/app", "firebase/auth"],
		},
		build: {
			commonjsOptions: {
				include: [/rangy/],
			},
			// Vite 8's default lightningcss minify drops unprefixed backdrop-filter
			// when the -webkit- prefix is also present, so Chromium loses frost/glass
			// in prod. https://github.com/vitejs/vite/issues/22649
			cssMinify: "esbuild",
		},
		logLevel: "error",
		clearScreen: false,
		ssr: {
			noExternal: ["rangy"],
		},
	},

	adapter: vercel({
		// PDF export (/api/export/*) launches headless Chromium; Hobby Fluid Compute
		// caps serverless functions at 300s.
		maxDuration: 300,
		includeFiles: [
			...vercelPdfIncludeContentImages,
			...vercelSearchIndexFiles,
			...vercelMermaidUmd,
			...vercelTimestampCache,
			...vercelEncyclopediaFiles,
		],
		excludeFiles: [
			"generated/search-index.json",
			"generated/search-meta.json",
			"generated/reference-search-index.json",
			"generated/suggestions-index.json",
			"generated/discourse-suggest-index.json",
			"generated/encyclopedia-index.json",
			"generated/gloss-index.json",
			"generated/entry-index.json",
		],
	}),

	redirects: {
		...organicSearchRedirects,
		...personPageRedirects,
		"/dhammapada": "/dhp",
		"/suttanipata": "/snp",
		"/sitemap.rss": "/sitemap.xml",
		"/in-the-buddhas-words": "/anthologies/in-the-buddhas-words",
		[`/${WOTB_LEGACY_SLUG}`]: `/anthologies/${WOTB_SLUG}`,
		[`/anthologies/${WOTB_LEGACY_SLUG}`]: `/anthologies/${WOTB_SLUG}`,
		// Chapter paths stay out of this map. A dynamic destination has to be an
		// existing route pattern, and these pages live under /anthologies/[...id].
		// Middleware and the catch-all redirect /anthologies/word-of-the-buddha/*.
		"/noble-truths-noble-path": "/anthologies/noble-truths-noble-path",
		"/buddha-quote": "/buddha-quotes",
		"/explore": "/discover",
		"/give": "/support",
		"/donate": "/support",
		...mnVaggaRedirects,
	},
});
