import assert from "node:assert/strict";
import { test } from "node:test";
import type { UnifiedContentItem } from "../types/discover";
import type { EncyclopediaEntry } from "../types/encyclopedia";
import { curationOfPerson } from "../data/personSlugs";
import { encyclopediaRedirect } from "./encyclopediaPath";
import { buildWordAddresses } from "./generateWordAddresses";
import { canonicalSlugForPerson } from "./personIdentity";
import { wordAddressBook, wordHref, wordSlugOfHref } from "./wordAddress";

const word = (norm: string, fields: Partial<EncyclopediaEntry> = {}) =>
	({ norm, pali: norm, labels: [], kind: "term", status: "raw", related: [], dictionary: null, items: [], ...fields }) as EncyclopediaEntry;
const item = (type: string, slug: string, redirects?: string[]) =>
	({ type, slug, title: slug, redirects, discourses: [] }) as unknown as UnifiedContentItem;

const entries = Object.fromEntries(
	[
		word("nibbana"),
		word("ceto + vimutti"),
		word("vedana"),
		word("ananda", { items: [{ id: "a", gloss: "the attendant" }] as EncyclopediaEntry["items"] }),
		word("citta"),
		word("moggallana"),
	].map((entry) => [entry.norm, entry]),
);
const data = buildWordAddresses(
	entries,
	["nibbana"],
	[
		item("topic", "felt-experience", ["vedana"]),
		item("person", "ananda"),
		item("person", "citta-the-householder"),
	],
	{ moggallana: "mahamoggallana" },
);
const book = wordAddressBook({ ...data, forms: { nibbuti: "nibbana" } });

test("a word has its own page unless another page answers to its name", () => {
	assert.deepEqual(data.own, ["nibbana", "ceto + vimutti", "citta"]);
	assert.deepEqual(data.pages, {
		vedana: "felt-experience",
		ananda: "ananda",
		moggallana: "mahamoggallana",
	});
	assert.equal(book.href("nibbana"), "/on/nibbana");
	assert.equal(book.href("ceto + vimutti"), "/on/ceto-vimutti");
	assert.equal(book.href("vedana"), "/on/felt-experience#pali-vedana");
});

test("two words cannot share an address", () => {
	assert.throws(
		() => buildWordAddresses({ a: word("ceto vimutti"), b: word("ceto + vimutti") }, [], []),
		/share the address/,
	);
});

test("words are found by name, written form and slug", () => {
	assert.equal(book.norm("ceto-vimutti"), "ceto + vimutti");
	assert.equal(book.norm("nibbuti"), "nibbana");
	assert.equal(book.norm("nib bana"), "nibbana");
	assert.equal(book.norm("nothing"), undefined);
	assert.equal(book.ownWord("citta"), "citta");
	assert.equal(book.ownWord("vedana"), undefined);
	for (const norm of ["ceto + vimutti", "vedana"]) {
		assert.equal(book.norm(wordSlugOfHref(book.href(norm))), norm);
	}
	assert.equal(wordHref("a b"), "/on/a-b");
});

test("old encyclopedia addresses lead to the word, the page or the index", () => {
	const go = (path: string, search = "") =>
		encyclopediaRedirect(path, new URLSearchParams(search), book, (name) =>
			name === "abhijika" ? "/on/abhijika" : undefined,
		);
	assert.equal(go("/encyclopedia/nibbana"), "/on/nibbana");
	assert.equal(go("/Encyclopedia/nibbana/index.html"), "/on/nibbana");
	assert.equal(go("/encylopedia/ceto%20%2B%20vimutti"), "/on/ceto-vimutti");
	assert.equal(go("/encyclopedia/vedana"), "/on/felt-experience#pali-vedana");
	assert.equal(go("/encyclopedia/abhijika"), "/on/abhijika");
	assert.equal(go("/encyclopedia/zzz"), "/discover?kind=word&q=zzz#browse");
	assert.equal(go("/encyclopedia"), "/discover#browse");
	assert.equal(go("/encyclopedia", "kind=gloss&letter=n"), "/discover?kind=word&letter=n#browse");
	assert.equal(go("/on/nibbana"), null);
	assert.equal(go("/"), null);
});

test("a person who shares a name with a word has a fuller address", () => {
	assert.equal(canonicalSlugForPerson("Citta the Householder"), "citta-the-householder");
	assert.equal(canonicalSlugForPerson("Venerable Ānanda"), "ananda");
	assert.equal(curationOfPerson({ citta: "bio" }, "citta-the-householder"), "bio");
	assert.equal(curationOfPerson({ ananda: "bio" }, "ananda"), "bio");
	assert.equal(curationOfPerson({}, "ananda"), undefined);
});
