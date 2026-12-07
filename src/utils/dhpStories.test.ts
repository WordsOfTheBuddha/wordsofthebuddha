import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
	buildDhpStorySearchText,
	extractDhpVersesFromMarkdown,
	formatDhpVerseLabel,
	getAllDhpStories,
	getDhpArtFallbackUrl,
	getDhpArtUrl,
	getDhpStoriesByChapter,
	getDhpStoryBySlug,
	getDhpStoryChapters,
	getDhpStoryForVerse,
	getDhpStoryNeighbors,
	matchesDhpStoryQuery,
	normalizeDhpSearchText,
	resolveDhpStoriesForDiscourse,
} from "./dhpStories";

describe("dhpStories (Full Dhammapada — Chapters 1–26)", () => {
	it("covers all 26 chapters, 302 stories, and all 423 verses with 423 illustrations", () => {
		const chapters = getDhpStoryChapters();
		assert.equal(chapters.length, 26);

		const all = getAllDhpStories();
		assert.equal(all.length, 302);

		const coveredVerses = all.flatMap((s) => s.verses).sort((a, b) => a - b);
		assert.deepEqual(
			coveredVerses,
			Array.from({ length: 423 }, (_, i) => i + 1),
		);

		const illustrationVerses = all
			.flatMap((s) => s.illustrations.map((ill) => ill.verse))
			.sort((a, b) => a - b);
		assert.deepEqual(
			illustrationVerses,
			Array.from({ length: 423 }, (_, i) => i + 1),
		);

		// Verify Chapter 1 remains intact (14 stories, 20 verses)
		assert.equal(getDhpStoriesByChapter("dhp1-20").length, 14);
	});

	it("has all 423 committed fallback thumbnails and valid artwork filenames", () => {
		const artRoot = path.join(process.cwd(), "public", "dhp-art");
		const thumbRoot = path.join(artRoot, "thumbs");
		const all = getAllDhpStories();
		for (const story of all) {
			assert.ok(story.title.length > 0, `Missing title for ${story.slug}`);
			assert.ok(story.paliVatthu.length > 0, `Missing vatthu for ${story.slug}`);
			assert.ok(story.story.length > 0, `Missing prose for ${story.slug}`);
			for (const ill of story.illustrations) {
				assert.match(
					ill.file,
					/^dhp-\d{3}\.webp$/,
					`Unexpected artwork filename: ${ill.file}`,
				);
				assert.ok(
					fs.existsSync(path.join(thumbRoot, ill.file)),
					`Missing committed fallback thumbnail: thumbs/${ill.file}`,
				);
			}
		}
	});

	it("looks up stories by slug and by any verse across all chapters", () => {
		const tissaBySlug = getDhpStoryBySlug("dhp3-4");
		assert.ok(tissaBySlug);
		assert.equal(tissaBySlug.paliVatthu, "Tissattheravatthu");

		assert.equal(getDhpStoryForVerse(3)?.slug, "dhp3-4");
		assert.equal(getDhpStoryForVerse(4)?.slug, "dhp3-4");
		assert.equal(getDhpStoryForVerse(20)?.slug, "dhp19-20");
		assert.equal(getDhpStoryForVerse(21)?.slug, "dhp21-23");
		assert.equal(getDhpStoryForVerse(215)?.slug, "dhp215");
		assert.equal(getDhpStoryForVerse(395)?.slug, "dhp395");
		assert.equal(getDhpStoryForVerse(423)?.slug, "dhp423");
	});

	it("resolves discourse stories for chapter, single verse, and verse range pages", () => {
		assert.equal(resolveDhpStoriesForDiscourse("mn1").length, 0);
		assert.equal(resolveDhpStoriesForDiscourse("dhp1-20").length, 14);
		assert.equal(resolveDhpStoriesForDiscourse("dhp209-220").length, 9);

		const singleVerse = resolveDhpStoriesForDiscourse("dhp1-20", {
			sectionNumber: "4",
		});
		assert.deepEqual(
			singleVerse.map((s) => s.slug),
			["dhp3-4"],
		);

		const ch16Verse = resolveDhpStoriesForDiscourse("dhp209-220", {
			sectionNumber: "215",
		});
		assert.deepEqual(
			ch16Verse.map((s) => s.slug),
			["dhp215"],
		);

		const range = resolveDhpStoriesForDiscourse("dhp1-20", {
			discourseRange: { start: "2", end: "5" },
		});
		assert.deepEqual(
			range.map((s) => s.slug),
			["dhp2", "dhp3-4", "dhp5"],
		);
	});

	it("computes prev/next neighbors cleanly across chapters", () => {
		const all = getAllDhpStories();
		const first = getDhpStoryNeighbors(all[0].slug);
		assert.equal(first.prev, null);
		assert.equal(first.next?.slug, "dhp2");

		// Cross-chapter boundary (Ch 1 last story -> Ch 2 first story)
		const ch1End = getDhpStoryNeighbors("dhp19-20");
		assert.equal(ch1End.prev?.slug, "dhp18");
		assert.equal(ch1End.next?.slug, "dhp21-23");

		const last = getDhpStoryNeighbors(all[all.length - 1].slug);
		assert.equal(last.next, null);
		assert.equal(last.prev?.slug, "dhp422");
	});

	it("formats verse labels and art URLs cleanly", () => {
		assert.equal(formatDhpVerseLabel([1]), "Dhp 1");
		assert.equal(formatDhpVerseLabel([3, 4]), "Dhp 3–4");
		assert.equal(formatDhpVerseLabel([21, 22, 23]), "Dhp 21–23");
		assert.equal(getDhpArtUrl("dhp-001.webp"), "/dhp-art/dhp-001.webp");
		assert.equal(getDhpArtUrl("/dhp-423.webp"), "/dhp-art/dhp-423.webp");
		assert.equal(
			getDhpArtFallbackUrl("dhp-001.webp"),
			"/dhp-art/thumbs/dhp-001.webp",
		);
	});

	it("matches canonical Pāli and English verses without diacritics", () => {
		assert.equal(
			normalizeDhpSearchText("Sāre cāsāradassino;"),
			"sare casaradassino",
		);
		assert.equal(
			normalizeDhpSearchText("perceive |essence::core [sāra]| in Dhp 11–12"),
			"perceive essence in dhp 11-12",
		);

		const pliCh1 = fs.readFileSync(
			path.join(process.cwd(), "src/content/pli/dhp/dhp1-20.md"),
			"utf-8",
		);
		const enCh1 = fs.readFileSync(
			path.join(process.cwd(), "src/content/en/dhp/dhp1-20.mdx"),
			"utf-8",
		);
		const paliVerses = extractDhpVersesFromMarkdown(pliCh1);
		const englishVerses = extractDhpVersesFromMarkdown(enCh1);
		assert.equal(paliVerses.size, 20);
		assert.equal(englishVerses.size, 20);

		const dhp11 = getDhpStoryBySlug("dhp11-12");
		assert.ok(dhp11);
		const haystack = buildDhpStorySearchText(dhp11, {
			paliVerses,
			englishVerses,
		});

		assert.equal(matchesDhpStoryQuery(haystack, "sare"), true);
		assert.equal(matchesDhpStoryQuery(haystack, "sāre"), true);
		assert.equal(matchesDhpStoryQuery(haystack, "sāre cāsāradassino;"), true);
		assert.equal(matchesDhpStoryQuery(haystack, "sare casaradassino"), true);
		assert.equal(matchesDhpStoryQuery(haystack, "essence essenceless"), true);
		assert.equal(matchesDhpStoryQuery(haystack, "Assaji"), true);
		assert.equal(matchesDhpStoryQuery(haystack, "dhp 11–12"), true);
		assert.equal(matchesDhpStoryQuery(haystack, "nonexistentwordxyz"), false);
	});
});
