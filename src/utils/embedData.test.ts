import assert from "node:assert/strict";
import { test } from "node:test";
import type { UnifiedContentItem } from "../types/discover";
import type { EncyclopediaEntry } from "../types/encyclopedia";
import { buildEmbedFiles, embedFileName, plainMeaning } from "./embedData";

const item = (fields: Partial<UnifiedContentItem>): UnifiedContentItem =>
	({ discourses: [], ...fields }) as UnifiedContentItem;

const craving = item({
	type: "quality",
	slug: "craving",
	title: "Craving",
	description: "A driving *thirst*.",
	pali: ["taṇhā, abhijjhā"],
	supportedBy: ["ignorance", "no such quality"],
	discourses: [{ id: "sn12.2", title: "Analysis" }] as UnifiedContentItem["discourses"],
});
const ignorance = item({ type: "quality", slug: "ignorance", title: "Ignorance" });
const moggallana = item({
	type: "person",
	slug: "mahamoggallana",
	title: "Venerable Mahāmoggallāna",
	description: "First ([AN 1.190](/an1.190)).\n\nSecond.",
});
const items = [craving, ignorance, moggallana];

const word = (norm: string, fields: Partial<EncyclopediaEntry> = {}): EncyclopediaEntry => ({
	norm,
	pali: norm,
	labels: [],
	kind: "term",
	status: "raw",
	related: [],
	dictionary: null,
	items: [],
	...fields,
});

const { entries, moved } = buildEmbedFiles({
	items,
	onSlugs: ["craving", "ignorance", "mahamoggallana"],
	find: (slug) => items.find((row) => row.slug === slug) ?? null,
	pages: {
		craving: {
			passages: [
				{ id: "sn12.2", title: "Analysis", paragraph: 9, endParagraph: 10, english: "And what is craving?", mark: [12, 19], pali: "Katamā ca taṇhā?" },
			],
			start: [{ id: "sn12.2", note: "Read this" }],
			words: { taṇhā: "tanha" },
			similes: [{ slug: "gone", title: "Gone" }],
		},
	},
	words: {
		tanha: word("tanha", {
			pali: "taṇhā",
			related: [{ slug: "craving", kind: "quality", title: "Craving" }],
			items: [
				{ id: "a", origin: "automation", source: "tooltip", automationKey: "a", gloss: "wanting, thirst [taṇhā]", label: "craving", occurrences: [{ id: "sn12.2", title: "Analysis" }] },
			],
			...({ secret: "never copied" } as object),
		}),
		mahamoggallana: word("mahamoggallana", {
			kind: "person",
			related: [{ slug: "mahamoggallana", kind: "person", title: "Mahāmoggallāna" }],
		}),
	},
	movedPersons: { moggallana: "mahamoggallana", nobody: "" },
});
const byId = new Map(entries.map((entry) => [entry.id, entry]));

test("a page entry holds what its page shows, and only links that lead somewhere", () => {
	const entry = byId.get("on/craving")!;
	assert.equal(entry.side, "dark");
	assert.equal(entry.status, "written");
	assert.deepEqual(entry.license, { entry: "CC-BY-4.0", quotes: "CC0-1.0" });
	assert.equal(entry.meaning, "A driving thirst.");
	assert.deepEqual(entry.pali, [{ text: "taṇhā", id: "encyclopedia/tanha" }, { text: "abhijjhā" }]);
	assert.deepEqual(entry.connections, {
		supportedBy: [{ id: "on/ignorance", title: "Ignorance", side: "dark" }],
	});
	assert.equal(entry.similes, undefined);
	assert.equal(entry.quotes![0]!.url, "https://www.wordsofthebuddha.org/sn12.2#9-10");
	assert.equal(entry.quotes![0]!.ref, "SN 12.2");
	assert.deepEqual(entry.start, [{ id: "sn12.2", ref: "SN 12.2", title: "Analysis", note: "Read this" }]);
});

test("a word entry is marked as gathered, and copies no field by accident", () => {
	const entry = byId.get("encyclopedia/tanha")!;
	assert.equal(entry.status, "gathered");
	assert.deepEqual(entry.license, { entry: "CC0-1.0", quotes: "CC0-1.0" });
	assert.deepEqual(entry.senses, [
		{ head: "craving", meaning: "wanting, thirst", discourses: ["sn12.2"] },
	]);
	assert.equal(JSON.stringify(entries).includes("never copied"), false);
	assert.equal(JSON.stringify(entries).includes("dictionary"), false);
});

test("old and doubled person addresses lead to the person", () => {
	const targets = Object.fromEntries(moved.map((row) => [row.id, row.movedTo]));
	assert.equal(targets["on/moggallana"], "on/mahamoggallana");
	assert.equal(targets["on/tanha"], "encyclopedia/tanha");
	assert.equal(targets["encyclopedia/moggallana"], "on/mahamoggallana");
	assert.equal(targets["encyclopedia/mahamoggallana"], "on/mahamoggallana");
	assert.equal("on/nobody" in targets, false);
	assert.equal(byId.has("encyclopedia/mahamoggallana"), false);
});

test("a word entry someone wrote is not public domain, but its quotes are", () => {
	const chanda = word("chanda", { status: "reviewed" });
	const [entry] = buildEmbedFiles({
		items: [], onSlugs: [], find: () => null, pages: {}, words: { chanda }, movedPersons: {},
	}).entries;
	assert.equal(entry!.status, "written");
	assert.deepEqual(entry!.license, { entry: "CC-BY-4.0", quotes: "CC0-1.0" });
});

test("another form of a word leads to its entry", () => {
	const { moved } = buildEmbedFiles({
		items: [], onSlugs: [], find: () => null, pages: {}, movedPersons: {},
		words: { arahant: word("arahant"), dukkha: word("dukkha") },
		wordForms: { arahant: ["arahā", "arahat"], absent: ["absentena"] },
	});
	assert.deepEqual(moved, [
		{ id: "encyclopedia/araha", movedTo: "encyclopedia/arahant" },
		{ id: "encyclopedia/arahat", movedTo: "encyclopedia/arahant" },
		{ id: "on/arahant", movedTo: "encyclopedia/arahant" },
		{ id: "on/dukkha", movedTo: "encyclopedia/dukkha" },
	]);
});

test("a biography becomes plain paragraphs", () => {
	assert.equal(plainMeaning(moggallana.description), "First (AN 1.190).\n\nSecond.");
});

test("file names are safe, and tell a compound from a phrase", () => {
	assert.equal(embedFileName("on/craving"), "on/craving");
	assert.equal(embedFileName("encyclopedia/akuppa cetovimutti"), "encyclopedia/akuppa-cetovimutti");
	assert.equal(embedFileName("encyclopedia/akuppa + cetovimutti"), "encyclopedia/akuppa_cetovimutti");
});
