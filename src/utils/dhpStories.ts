/**
 * Dhammapada Commentary Stories & Illustrations helpers.
 *
 * Stories live outside `src/content/en/` (under `src/data/dhp-stories/`) so
 * canonical CC0 discourse translations, split-view Pāli alignment, listen mode,
 * and canonical sutta search remain completely untouched.
 */

import chapter01 from "../data/dhp-stories/chapter-01.json";
import chapter02 from "../data/dhp-stories/chapter-02.json";
import chapter03 from "../data/dhp-stories/chapter-03.json";
import chapter04 from "../data/dhp-stories/chapter-04.json";
import chapter05 from "../data/dhp-stories/chapter-05.json";
import chapter06 from "../data/dhp-stories/chapter-06.json";
import chapter07 from "../data/dhp-stories/chapter-07.json";
import chapter08 from "../data/dhp-stories/chapter-08.json";
import chapter09 from "../data/dhp-stories/chapter-09.json";
import chapter10 from "../data/dhp-stories/chapter-10.json";
import chapter11 from "../data/dhp-stories/chapter-11.json";
import chapter12 from "../data/dhp-stories/chapter-12.json";
import chapter13 from "../data/dhp-stories/chapter-13.json";
import chapter14 from "../data/dhp-stories/chapter-14.json";
import chapter15 from "../data/dhp-stories/chapter-15.json";
import chapter16 from "../data/dhp-stories/chapter-16.json";
import chapter17 from "../data/dhp-stories/chapter-17.json";
import chapter18 from "../data/dhp-stories/chapter-18.json";
import chapter19 from "../data/dhp-stories/chapter-19.json";
import chapter20 from "../data/dhp-stories/chapter-20.json";
import chapter21 from "../data/dhp-stories/chapter-21.json";
import chapter22 from "../data/dhp-stories/chapter-22.json";
import chapter23 from "../data/dhp-stories/chapter-23.json";
import chapter24 from "../data/dhp-stories/chapter-24.json";
import chapter25 from "../data/dhp-stories/chapter-25.json";
import chapter26 from "../data/dhp-stories/chapter-26.json";
import {
	extractDhpVersesFromMarkdown,
	matchesDhpStoryQuery,
	normalizeDhpSearchText,
} from "./dhpStorySearch";

export {
	extractDhpVersesFromMarkdown,
	matchesDhpStoryQuery,
	normalizeDhpSearchText,
};

export interface DhpIllustration {
	verse: number;
	/** Relative path under the art root, e.g. "dhp-001.webp" */
	file: string;
	/** Moral caption from Treasury of Truth */
	caption: string;
	alt: string;
	width?: number;
	height?: number;
}

export interface DhpStory {
	/** Canonical story slug, matching its verse or verse range (e.g. "dhp1", "dhp3-4") */
	slug: string;
	/** Parent chapter discourse slug (e.g. "dhp1-20") */
	chapterSlug: string;
	chapterNumber: number;
	/** Sequential story number across the Dhammapada */
	storyIndex: number;
	/** Verse numbers covered by this story */
	verses: number[];
	/** Traditional Dhammapada-aṭṭhakathā Pāli heading (e.g. "Cakkhupālattheravatthu") */
	paliVatthu: string;
	title: string;
	summary: string;
	story: string[];
	illustrations: DhpIllustration[];
	/** Verified slugs from personMappings.json (linked to /on/<slug>) */
	persons?: string[];
}

export interface DhpStoryChapter {
	chapterNumber: number;
	chapterSlug: string;
	paliTitle: string;
	englishTitle: string;
	verseStart: number;
	verseEnd: number;
	sourceCredit: string;
	stories: DhpStory[];
}

export interface DhpStoryClientPayload {
	slug: string;
	chapterSlug: string;
	chapterNumber: number;
	verses: number[];
	verseLabel: string;
	paliVatthu: string;
	title: string;
	summary: string;
	story: string[];
	illustrations: {
		verse: number;
		src: string;
		fallbackSrc: string;
		caption: string;
		alt: string;
	}[];
	storyHref: string;
	sourceCredit: string;
}

export const DHP_DEFAULT_SOURCE_CREDIT =
	"Treasury of Truth: Illustrated Dhammapada — Ven. Weragoda Sarada Maha Thero (1993); illustrations by P. Wickramanayaka. Free distribution.";

const CHAPTERS: DhpStoryChapter[] = (
	[
		chapter01,
		chapter02,
		chapter03,
		chapter04,
		chapter05,
		chapter06,
		chapter07,
		chapter08,
		chapter09,
		chapter10,
		chapter11,
		chapter12,
		chapter13,
		chapter14,
		chapter15,
		chapter16,
		chapter17,
		chapter18,
		chapter19,
		chapter20,
		chapter21,
		chapter22,
		chapter23,
		chapter24,
		chapter25,
		chapter26,
	] as DhpStoryChapter[]
).sort((a, b) => a.chapterNumber - b.chapterNumber);

const ALL_STORIES: DhpStory[] = CHAPTERS.flatMap((chapter) => chapter.stories);

const STORY_BY_SLUG = new Map<string, DhpStory>(
	ALL_STORIES.map((story) => [story.slug, story]),
);

const STORY_BY_VERSE = new Map<number, DhpStory>();
for (const story of ALL_STORIES) {
	for (const verse of story.verses) {
		STORY_BY_VERSE.set(verse, story);
	}
}

const CHAPTER_BY_SLUG = new Map<string, DhpStoryChapter>(
	CHAPTERS.map((chapter) => [chapter.chapterSlug, chapter]),
);

/**
 * Resolve an illustration path against optional `PUBLIC_DHP_ART_BASE_URL`
 * (e.g. a Cloudflare R2 public bucket origin) or fall back to local `/dhp-art/`.
 */
export function getDhpArtUrl(relativePath: string): string {
	const cleaned = relativePath.replace(/^\/+/, "");
	const envBase =
		typeof import.meta !== "undefined" &&
		(import.meta as { env?: Record<string, string | undefined> }).env
			?.PUBLIC_DHP_ART_BASE_URL;
	const base = (envBase || "/dhp-art").replace(/\/+$/, "");
	return `${base}/${cleaned}`;
}

/**
 * Same-origin fallback thumbnail URL committed in git under `public/dhp-art/thumbs/`.
 * Used automatically via `onerror` if the R2 800px master is unreachable or unset locally.
 */
export function getDhpArtFallbackUrl(relativePath: string): string {
	const cleaned = relativePath.replace(/^\/+/, "").replace(/^thumbs\//, "");
	return `/dhp-art/thumbs/${cleaned}`;
}

export function getDhpStoryChapters(): DhpStoryChapter[] {
	return CHAPTERS;
}

export function getDhpStoryChapter(
	chapterSlug: string,
): DhpStoryChapter | undefined {
	return CHAPTER_BY_SLUG.get(chapterSlug);
}

export function getAllDhpStories(): DhpStory[] {
	return ALL_STORIES;
}

export function getDhpStoryBySlug(slug: string): DhpStory | undefined {
	return STORY_BY_SLUG.get(slug.toLowerCase());
}

export function getDhpStoryForVerse(verse: number): DhpStory | undefined {
	return STORY_BY_VERSE.get(verse);
}

export function getDhpStoriesByChapter(chapterSlug: string): DhpStory[] {
	return CHAPTER_BY_SLUG.get(chapterSlug)?.stories ?? [];
}

/** Format verses array as compact display label: "Dhp 1" or "Dhp 3–4". */
export function formatDhpVerseLabel(verses: number[]): string {
	if (verses.length === 0) return "Dhp";
	if (verses.length === 1) return `Dhp ${verses[0]}`;
	const first = verses[0];
	const last = verses[verses.length - 1];
	return `Dhp ${first}–${last}`;
}

/**
 * Build a pre-normalized, diacritic-folded ASCII search blob for a story card,
 * including metadata, illustration captions, persons, and canonical Pāli + English verse text.
 */
export function buildDhpStorySearchText(
	story: DhpStory,
	options?: {
		chapter?: DhpStoryChapter;
		paliVerses?: Map<number, string>;
		englishVerses?: Map<number, string>;
	},
): string {
	const parts: string[] = [
		formatDhpVerseLabel(story.verses),
		story.slug,
		story.verses.join(" "),
		story.title,
		story.paliVatthu,
		story.summary,
		...story.illustrations.map((ill) => ill.caption),
		...(story.persons ?? []),
	];
	if (options?.chapter) {
		parts.push(options.chapter.paliTitle, options.chapter.englishTitle);
	}
	if (options?.paliVerses) {
		for (const v of story.verses) {
			const text = options.paliVerses.get(v);
			if (text) parts.push(text);
		}
	}
	if (options?.englishVerses) {
		for (const v of story.verses) {
			const text = options.englishVerses.get(v);
			if (text) parts.push(text);
		}
	}
	return normalizeDhpSearchText(parts.join(" "));
}

/** Return unique stories covering any verse in `verses`, in canonical order. */
export function getDhpStoriesForVerses(verses: number[]): DhpStory[] {
	const seen = new Set<string>();
	const result: DhpStory[] = [];
	for (const v of verses) {
		const story = STORY_BY_VERSE.get(v);
		if (story && !seen.has(story.slug)) {
			seen.add(story.slug);
			result.push(story);
		}
	}
	return result;
}

export function getDhpStoryNeighbors(slug: string): {
	prev: DhpStory | null;
	next: DhpStory | null;
} {
	const idx = ALL_STORIES.findIndex((s) => s.slug === slug);
	if (idx === -1) return { prev: null, next: null };
	return {
		prev: idx > 0 ? ALL_STORIES[idx - 1] : null,
		next: idx < ALL_STORIES.length - 1 ? ALL_STORIES[idx + 1] : null,
	};
}

export function toDhpStoryClientPayload(
	story: DhpStory,
): DhpStoryClientPayload {
	const chapter = CHAPTER_BY_SLUG.get(story.chapterSlug);
	return {
		slug: story.slug,
		chapterSlug: story.chapterSlug,
		chapterNumber: story.chapterNumber,
		verses: story.verses,
		verseLabel: formatDhpVerseLabel(story.verses),
		paliVatthu: story.paliVatthu,
		title: story.title,
		summary: story.summary,
		story: story.story,
		illustrations: story.illustrations.map((ill) => ({
			verse: ill.verse,
			src: getDhpArtUrl(ill.file),
			fallbackSrc: getDhpArtFallbackUrl(ill.file),
			caption: ill.caption,
			alt: ill.alt,
		})),
		storyHref: `/dhp/stories/${story.slug}`,
		sourceCredit: chapter?.sourceCredit ?? DHP_DEFAULT_SOURCE_CREDIT,
	};
}

/**
 * Resolve the Dhammapada commentary stories relevant to a discourse page:
 * - Full chapter (`/dhp1-20`) → all stories in that chapter
 * - Single verse (`/dhp4`) → the story covering verse 4 (e.g. `dhp3-4`)
 * - Verse range (`/dhp3-6`) → all stories overlapping verses 3..6
 * - Non-Dhp discourse → empty array
 */
export function resolveDhpStoriesForDiscourse(
	canonicalSlug: string,
	options?: {
		sectionNumber?: string;
		discourseRange?: { start: string; end: string } | null;
	},
): DhpStoryClientPayload[] {
	if (!canonicalSlug.toLowerCase().startsWith("dhp")) return [];

	if (options?.discourseRange) {
		const start = Number(options.discourseRange.start);
		const end = Number(options.discourseRange.end);
		if (
			Number.isInteger(start) &&
			Number.isInteger(end) &&
			start > 0 &&
			end >= start
		) {
			const verses: number[] = [];
			for (let v = start; v <= end; v++) verses.push(v);
			return getDhpStoriesForVerses(verses).map(toDhpStoryClientPayload);
		}
	}

	if (options?.sectionNumber) {
		const verse = Number(options.sectionNumber);
		if (Number.isInteger(verse) && verse > 0) {
			const story = getDhpStoryForVerse(verse);
			return story ? [toDhpStoryClientPayload(story)] : [];
		}
	}

	return getDhpStoriesByChapter(canonicalSlug.toLowerCase()).map(
		toDhpStoryClientPayload,
	);
}
