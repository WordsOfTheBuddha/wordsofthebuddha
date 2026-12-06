import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	formatDhpVerseLabel,
	getAllDhpStories,
	getDhpArtUrl,
	getDhpStoriesByChapter,
	getDhpStoryBySlug,
	getDhpStoryForVerse,
	getDhpStoryNeighbors,
	resolveDhpStoriesForDiscourse,
} from "./dhpStories";

describe("dhpStories (Phase 1 — Chapter 1)", () => {
	it("covers all 20 verses of Chapter 1 across 14 stories with 20 illustrations", () => {
		const stories = getDhpStoriesByChapter("dhp1-20");
		assert.equal(stories.length, 14);

		const coveredVerses = stories.flatMap((s) => s.verses).sort((a, b) => a - b);
		assert.deepEqual(
			coveredVerses,
			Array.from({ length: 20 }, (_, i) => i + 1),
		);

		const illustrationVerses = stories
			.flatMap((s) => s.illustrations.map((ill) => ill.verse))
			.sort((a, b) => a - b);
		assert.deepEqual(
			illustrationVerses,
			Array.from({ length: 20 }, (_, i) => i + 1),
		);
	});

	it("looks up stories by slug and by any verse within a multi-verse story", () => {
		const tissaBySlug = getDhpStoryBySlug("dhp3-4");
		assert.ok(tissaBySlug);
		assert.equal(tissaBySlug.paliVatthu, "Tissattheravatthu");

		assert.equal(getDhpStoryForVerse(3)?.slug, "dhp3-4");
		assert.equal(getDhpStoryForVerse(4)?.slug, "dhp3-4");
		assert.equal(getDhpStoryForVerse(20)?.slug, "dhp19-20");
	});

	it("resolves discourse stories for chapter, single verse, and verse range pages", () => {
		assert.equal(resolveDhpStoriesForDiscourse("mn1").length, 0);
		assert.equal(resolveDhpStoriesForDiscourse("dhp1-20").length, 14);

		const singleVerse = resolveDhpStoriesForDiscourse("dhp1-20", {
			sectionNumber: "4",
		});
		assert.deepEqual(
			singleVerse.map((s) => s.slug),
			["dhp3-4"],
		);

		const range = resolveDhpStoriesForDiscourse("dhp1-20", {
			discourseRange: { start: "2", end: "5" },
		});
		assert.deepEqual(
			range.map((s) => s.slug),
			["dhp2", "dhp3-4", "dhp5"],
		);
	});

	it("computes prev/next neighbors cleanly", () => {
		const all = getAllDhpStories();
		const first = getDhpStoryNeighbors(all[0].slug);
		assert.equal(first.prev, null);
		assert.equal(first.next?.slug, "dhp2");

		const mid = getDhpStoryNeighbors("dhp3-4");
		assert.equal(mid.prev?.slug, "dhp2");
		assert.equal(mid.next?.slug, "dhp5");

		const last = getDhpStoryNeighbors(all[all.length - 1].slug);
		assert.equal(last.next, null);
		assert.equal(last.prev?.slug, "dhp18");
	});

	it("formats verse labels and art URLs cleanly", () => {
		assert.equal(formatDhpVerseLabel([1]), "Dhp 1");
		assert.equal(formatDhpVerseLabel([3, 4]), "Dhp 3–4");
		assert.equal(getDhpArtUrl("dhp-001.webp"), "/dhp-art/dhp-001.webp");
		assert.equal(
			getDhpArtUrl("/thumbs/dhp-001.webp"),
			"/dhp-art/thumbs/dhp-001.webp",
		);
	});
});
