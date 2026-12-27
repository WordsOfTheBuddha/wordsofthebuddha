import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { needsTextSearch, searchTextsOnServer } from "./searchInsideFallback";
import type { ScoredResult } from "./searchRanking";

const found = (...titles: string[]): ScoredResult[] =>
	titles.map((title, index) => ({
		type: "discourse",
		score: 50,
		item: { slug: `mn${index + 1}`, title, description: "" },
	}));
const realFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = realFetch;
});

test("looks inside when titles only hold letters of the word", () => {
	assert.ok(needsTextSearch("animitta", found("Pubbanimitta", "Sanimitta", "Nimitta")));
	assert.ok(needsTextSearch("right attention jhana", []));
	assert.ok(needsTextSearch("right jhana", found("Jhāna", "Jhāna", "Jhāna")));
});

test("stays with the titles when three hold every word", () => {
	assert.ok(!needsTextSearch("jhana", found("Jhāna sutta", "The jhānas", "On jhāna")));
	assert.ok(!needsTextSearch("jhana !fire", found("Jhāna", "Jhāna", "Jhāna")));
	assert.ok(needsTextSearch("jhana", found("Jhāna sutta", "The jhānas")));
});

test("quoted words need their exact spelling", () => {
	assert.ok(needsTextSearch("'jhana", found("Jhāna", "Jhāna", "Jhāna")));
	assert.ok(!needsTextSearch("'jhāna", found("Jhāna", "Jhāna", "Jhāna")));
});

test("IDs and very short words never ask the server", () => {
	for (const query of ["SN 22.101", "mn10", "to", "of the", ""]) {
		assert.ok(!needsTextSearch(query, []), query);
	}
});

test("server matches keep the page's full description", async () => {
	let asked = "";
	globalThis.fetch = (async (url: string) => {
		asked = url;
		return Response.json({
			results: [
				{ slug: "mn43", title: "T", description: "cut sho", contentSnippet: "<mark>x</mark>", snippetParagraph: 3, score: 70 },
			],
		});
	}) as typeof fetch;
	const [hit] = await searchTextsOnServer(
		"a & b",
		[{ slug: "mn43", title: "The Greater Series", description: "The whole description" }],
		{ references: false, signal: new AbortController().signal },
	);
	assert.equal(new URL(asked, "https://x.test").searchParams.get("q"), "a & b");
	assert.equal(hit?.item.description, "The whole description");
	assert.equal(hit?.item.contentSnippet, "<mark>x</mark>");
	assert.equal(hit?.score, 70);
});
