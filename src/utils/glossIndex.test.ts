import assert from "node:assert/strict";
import { test } from "node:test";
import { glossHref, matchGlosses, searchGlosses, type GlossRow } from "./glossIndex";
import {
	composeNavSuggestions,
	composeWordSuggestions,
	type PageSuggestEntry,
} from "./pageSuggest";
import type { DiscourseSuggestHit } from "./discourseIdSuggest";

const ROWS: GlossRow[] = [
	["tanhakkhaya", "taṇhakkhaya", "wearing away of craving", 9, ""],
	["tanha", "taṇha", "craving", 223, "craving"],
	["rupatanha", "rūpataṇhā", "craving for forms", 4, ""],
	["animitta", "animitta", "signless", 12, ""],
];
const PAGES: PageSuggestEntry[] = [
	{ kind: "person", title: "Craving's End", href: "/on/x", aliases: [] },
	{ kind: "quality", title: "Craving", href: "/on/craving", aliases: ["wanting"] },
];
const norms = (rows: GlossRow[]) => rows.map(([norm]) => norm);

test("matchGlosses: only the Pāli word is exact, and longer words go by use", () => {
	const typed = matchGlosses("Taṇhā", ROWS);
	assert.deepEqual(norms(typed.exact), ["tanha"]);
	assert.deepEqual(norms(typed.longer), ["tanhakkhaya"]);
	assert.deepEqual(norms(matchGlosses("craving", ROWS).exact), []);
	assert.deepEqual(norms(matchGlosses("tan", ROWS).longer), []);
});

test("searchGlosses: quotes are ignored, the word comes first, then use", () => {
	assert.deepEqual(norms(searchGlosses("'tanha", ROWS))[0], "tanha");
	assert.deepEqual(norms(searchGlosses("craving", ROWS)), [
		"tanha",
		"tanhakkhaya",
		"rupatanha",
	]);
	assert.deepEqual(searchGlosses("x", ROWS), []);
	assert.equal(glossHref(ROWS[3]!), "/on/animitta");
	assert.equal(
		glossHref(["vedana", "vedanā", "feeling", 9, "felt-experience", "", "felt-experience"]),
		"/on/felt-experience#pali-vedana",
	);
});

test("suggestions: the word's own page leads and glosses come last", () => {
	const items = composeNavSuggestions("craving", [], PAGES, ROWS);
	assert.equal(items[0]!.hit.href, "/on/craving");
	assert.equal(items.filter((item) => item.hit.href === "/on/craving").length, 1);
	const firstGloss = items.findIndex((item) => item.type === "gloss");
	assert.ok(firstGloss > 0);
	assert.ok(items.slice(firstGloss).every((item) => item.type === "gloss"));
});

test("suggestions: glosses never remove a suggestion", () => {
	const before = composeNavSuggestions("crav", [], PAGES);
	const after = composeNavSuggestions("crav", [], PAGES, ROWS);
	assert.deepEqual(after.slice(0, before.length), before);
});

test("suggestions: a full list gets one gloss, a short list two", () => {
	const shown = Array.from({ length: 5 }, (_, index) => ({
		type: "discourse" as const,
		hit: { slug: `mn${index + 1}`, href: `/mn${index + 1}` } as DiscourseSuggestHit,
	}));
	const rows: GlossRow[] = [ROWS[3]!, ["animittaceto", "animitta ceto", "", 4, ""]];
	assert.equal(composeWordSuggestions("animitta", [], rows, []).glosses.length, 2);
	assert.equal(composeWordSuggestions("animitta", [], rows, shown).glosses.length, 1);
});

test("suggestions: a Pāli word opens its page, and an ID adds nothing", () => {
	const word = composeWordSuggestions("taṇha", PAGES, ROWS);
	assert.equal(word.page?.hit.href, "/on/craving");
	assert.ok(word.glosses.every((item) => item.hit.href !== "/on/tanha"));
	assert.deepEqual(composeWordSuggestions("SN 22.101", PAGES, ROWS), {
		page: null,
		glosses: [],
	});
});
