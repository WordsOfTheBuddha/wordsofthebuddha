const DEFAULT_BASE = "https://www.wordsofthebuddha.org";

/** True when `slug` identifies a Research report (shared or interactive). */
export function isResearchHighlightSlug(slug: string | null | undefined): boolean {
	if (!slug) return false;
	return (
		slug.startsWith("/research/") ||
		slug.startsWith("/search?mode=research&")
	);
}

/**
 * Highlight documents are keyed by pathname for discourses/pages (so Pāli /
 * layout toggles share one set), and by canonical report URL for research
 * reports (`/research/:slug`, `/search?mode=research&research=:id`,
 * `/search?mode=research&sample=:slug`).
 */
export function highlightSlugFromUrl(
	href: string,
	base = DEFAULT_BASE,
): string {
	const url = new URL(href, base);
	const trimmedPath = url.pathname.replace(/\/+$/, "") || "/";

	if (trimmedPath === "/search") {
		const researchJobId = (url.searchParams.get("research") || "")
			.replace(/\s+/g, "")
			.trim();
		if (researchJobId) {
			return `/search?mode=research&research=${encodeURIComponent(researchJobId)}`;
		}
		const mode = url.searchParams.get("mode");
		const sample = (url.searchParams.get("sample") || "")
			.replace(/\s+/g, "")
			.trim()
			.toLowerCase();
		if (mode === "research" && sample) {
			return `/search?mode=research&sample=${encodeURIComponent(sample)}`;
		}
		return "/search";
	}

	if (/^\/research\/[^/]+$/.test(trimmedPath)) {
		return trimmedPath;
	}

	return url.pathname || "/";
}

/**
 * Canonical slug accepted by highlight APIs: drops view query params on
 * discourses (`/mn1?pli=true` → `/mn1`) while preserving research report keys.
 */
export function canonicalHighlightSlug(raw: string): string {
	const trimmed = (raw || "").trim();
	if (!trimmed) return "/";
	try {
		return highlightSlugFromUrl(trimmed, DEFAULT_BASE);
	} catch {
		return trimmed.split("?")[0] || "/";
	}
}

/**
 * Firestore doc id for a highlight slug.
 * - `/` → `/home` (historical)
 * - single-segment paths like `/mn1` or `/search?mode=research&research=...`
 *   stay unchanged (leading `/` is stripped by Firestore `.doc()`).
 * - multi-segment paths like `/research/my-slug` encode internal `/` as `__`
 *   so Firestore does not treat them as subcollection paths.
 */
export function normalizeHighlightSlug(slug: string): string {
	if (slug === "/") return "/home";
	const withoutLeading = slug.replace(/^\/+/, "");
	if (!withoutLeading) return "/home";
	if (!withoutLeading.includes("/")) return slug;
	return withoutLeading.replace(/\//g, "__");
}

/**
 * Keys older builds wrote for the same page: pathname plus the Pāli / layout
 * params in effect when the highlight was made.
 */
export function legacyHighlightSlugs(pathname: string): string[] {
	if (isResearchHighlightSlug(pathname)) return [];
	const path = pathname.split("?")[0] || "/";
	return [
		`${path}?pli=true&layout=interleaved`,
		`${path}?pli=true&layout=split`,
		`${path}?layout=interleaved`,
		`${path}?layout=split`,
	];
}

/** Display parts for Review Room highlight & note cards. */
export function highlightHeadingParts(
	slug: string | null | undefined,
	title: string | null | undefined,
	formatDiscourseId: (id: string) => string,
): { prefix: string; title: string; isResearch: boolean } {
	const cleanTitle = (title || "").trim();
	if (isResearchHighlightSlug(slug)) {
		return {
			prefix: "Research",
			title: cleanTitle || "Research report",
			isResearch: true,
		};
	}
	const id = (slug || "").replace(/^\//, "").split("?")[0] || "";
	return {
		prefix: formatDiscourseId(id),
		title: cleanTitle,
		isResearch: false,
	};
}
