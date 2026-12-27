import qualities from "../data/qualities.json";
import { QUALITY_SIDE, type QualitySide } from "./qualitySide";

// Export the shared configurations for content types
export const contentTypeConfigs = {
	"bright-quality": {
		emoji: QUALITY_SIDE.bright.emoji,
		label: "bright quality",
		tooltip: QUALITY_SIDE.bright.tooltip,
		cssClass:
			"text-xs border border-amber-300 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 rounded-full px-2 py-0.5 whitespace-nowrap",
	},
	"negative-quality": {
		emoji: QUALITY_SIDE.dark.emoji,
		label: "dark quality",
		tooltip: QUALITY_SIDE.dark.tooltip,
		cssClass:
			"text-xs border border-slate-300 text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/20 rounded-full px-2 py-0.5 whitespace-nowrap",
	},
	"neutral-quality": {
		emoji: "💠",
		label: "neutral quality",
		tooltip:
			"This quality can be either skillful or unskillful depending on how it is applied and the context in which it arises.",
		cssClass:
			"text-xs border border-cyan-300 text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/20 rounded-full px-2 py-0.5 whitespace-nowrap",
	},
	simile: {
		emoji: "🌱",
		label: "simile",
		tooltip:
			"A teaching illustration that uses comparison to make the Dhamma easier to understand.",
		cssClass:
			"text-xs bg-green-200 dark:bg-green-900 text-gray-600 dark:text-green-200 rounded-full px-2 py-0.5 whitespace-nowrap",
	},
	topic: {
		emoji: "",
		label: "topic",
		tooltip:
			"A curated collection of discourses on a specific theme or subject.",
		cssClass:
			"text-xs bg-blue-200 dark:bg-blue-500 text-gray-600 dark:text-gray-300 rounded-full px-2 py-0.5 whitespace-nowrap",
	},
	person: {
		emoji: "",
		label: "person",
		tooltip:
			"A person mentioned in the discourses, often a student or interlocutor of the Buddha.",
		cssClass: "content-tag-person",
	},
};

/** Match spaced (`ill will`) and hyphenated (`ill-will`) quality keys. */
export function qualityListIncludes(
	list: readonly string[],
	slug: string,
): boolean {
	const target = slug
		.toLowerCase()
		.replace(/\s+/g, "-")
		.replace(/[^a-z0-9-]/g, "");
	return list.some(
		(q) =>
			q
				.toLowerCase()
				.replace(/\s+/g, "-")
				.replace(/[^a-z0-9-]/g, "") === target,
	);
}

/** Which side a page's quality is on; `others` are its old addresses. */
export function qualitySideOf(
	slug: string,
	others: readonly string[] = [],
): QualitySide | undefined {
	const names = [slug, ...others];
	if (names.some((name) => qualityListIncludes(qualities.positive, name))) return "bright";
	if (names.some((name) => qualityListIncludes(qualities.negative, name))) return "dark";
	return undefined;
}

export function getQualityContentType(
	qualitySlug: string
): "bright-quality" | "negative-quality" | "neutral-quality" {
	if (qualityListIncludes(qualities.positive, qualitySlug))
		return "bright-quality";
	if (qualityListIncludes(qualities.negative, qualitySlug))
		return "negative-quality";
	return "neutral-quality";
}

export function getContentTypeFromApiData(
	item: any
):
	| "bright-quality"
	| "negative-quality"
	| "neutral-quality"
	| "simile"
	| "topic"
	| "person" {
	if (item.type === "quality") {
		return getQualityContentType(item.slug);
	}
	if (item.type === "person") {
		return "person";
	}
	return item.type as "simile" | "topic" | "person";
}

// Server-side HTML generation for ContentTag
export function generateContentTagHtml(
	contentType:
		| "bright-quality"
		| "negative-quality"
		| "neutral-quality"
		| "simile"
		| "topic"
		| "person",
	options?: { tooltipPos?: "top" | "bottom" }
): string {
	const config = contentTypeConfigs[contentType];
	const posAttr = options?.tooltipPos ? options.tooltipPos : "top";

	const emoji = config.emoji ? `${config.emoji} ` : "";
	const styleAttr =
		contentType === "person" ? ' style="text-transform: none"' : "";
	return `<span class="content-tag ${config.cssClass}" data-tooltip="${config.tooltip}" data-tooltip-pos="${posAttr}"${styleAttr}>${emoji}${config.label}</span>`;
}
