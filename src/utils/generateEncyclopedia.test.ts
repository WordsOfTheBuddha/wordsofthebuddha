import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import yaml from "js-yaml";
import {
	automationKeyForText,
	collectionGroups,
	discourseCount,
	discourseCountLabel,
	extractGlossHits,
	glossLineDistinctFromLabel,
	glossesNamePerson,
	mergeEncyclopediaItems,
	mergeHumanOverlay,
	overlayItemsFromDocument,
	mapDiscourseGroups,
	mapDiscoursesAttachToNorm,
	paliTextHasLemma,
	personDiscourseGroups,
	personDiscoursesAttachToNorm,
	queryEncyclopedia,
	senseGroups,
} from "./encyclopedia";
import {
	PASSAGE_MAX_CHARS,
	discourseBlocks,
	glossPassage,
	pickPassages,
} from "./encyclopediaPassages";
import { normalizeEncyclopediaPathname } from "./encyclopediaPath";
import type { EncyclopediaEntry, EncyclopediaItem } from "../types/encyclopedia";

describe("extractGlossHits", () => {
	it("reads bracketed Pāli, skips vocatives and markdown links, and keeps the discourse", () => {
		const source = `---
title: "Two Things"
slug: an2.3
---

|Bhikkhus,::::| |desire::aspiration, goal [chanda]| and |lust::intense desire [rāga, lobha]|.
|mindfulness::four foundations. [Read more in MN 10](/mn10) [cattāro + satipaṭṭhānā]|
|Dhamma::teachings of the Buddha [dhamma]::dah-muh|
`;
		const hits = extractGlossHits(source);
		const norms = hits.map((hit) => hit.norm).sort();
		assert.deepEqual(norms, [
			"cattaro + satipatthana",
			"chanda",
			"dhamma",
			"lobha",
			"raga",
		]);

		const chanda = hits.find((hit) => hit.norm === "chanda");
		assert.equal(chanda?.discourseId, "an2.3");
		assert.equal(chanda?.discourseTitle, "Two Things");
		assert.equal(chanda?.label, "desire");
		assert.equal(chanda?.gloss, "aspiration, goal [chanda]");
		assert.equal(chanda?.pali, "chanda");

		const dhamma = hits.find((hit) => hit.norm === "dhamma");
		assert.equal(dhamma?.gloss, "teachings of the Buddha [dhamma]");
		assert.equal(dhamma?.gloss.includes("dah-muh"), false);

		assert.equal(
			hits.some((hit) => hit.norm.includes("read") || hit.label.startsWith("Bhikkhus")),
			false,
		);
		assert.equal(
			automationKeyForText("Intense desire [rāga]"),
			automationKeyForText("intense desire [raga]"),
		);
	});
});

describe("mergeEncyclopediaItems", () => {
	it("does not clobber a human sense and updates occurrences on its own sense", () => {
		const human: EncyclopediaItem = {
			id: "h1",
			origin: "human",
			source: "editor",
			automationKey: "human gloss",
			gloss: "kept as written [chanda]",
			occurrences: [{ id: "mn1", title: "Human" }],
		};
		const previous: EncyclopediaItem = {
			id: "a1",
			origin: "automation",
			source: "tooltip",
			automationKey: "auto gloss",
			gloss: "auto [chanda]",
			occurrences: [{ id: "an1", title: "Old" }],
		};
		const clobber: EncyclopediaItem = {
			id: "nope",
			origin: "automation",
			source: "tooltip",
			automationKey: "human gloss",
			gloss: "OVERWRITE",
			occurrences: [{ id: "sn1", title: "Nope" }],
		};
		const updated: EncyclopediaItem = {
			id: "a2",
			origin: "automation",
			source: "tooltip",
			automationKey: "auto gloss",
			gloss: "auto [chanda]",
			occurrences: [
				{ id: "an1", title: "Old" },
				{ id: "an2", title: "New" },
			],
		};
		const added: EncyclopediaItem = {
			id: "a3",
			origin: "automation",
			source: "tooltip",
			automationKey: "third gloss",
			gloss: "third [chanda]",
			occurrences: [{ id: "sn9", title: "Added" }],
		};

		const merged = mergeEncyclopediaItems(
			[clobber, updated, added],
			[human, previous],
		);

		assert.equal(
			merged.find((item) => item.automationKey === "human gloss"),
			human,
		);
		const auto = merged.find((item) => item.automationKey === "auto gloss");
		assert.equal(auto?.id, "a1");
		assert.deepEqual(
			auto?.occurrences?.map((occurrence) => occurrence.id),
			["an1", "an2"],
		);
		assert.equal(
			merged.some((item) => item.automationKey === "third gloss"),
			true,
		);
		assert.equal(merged.length, 3);
	});

	it("keeps the committed chanda overlay when automation repeats that key", () => {
		const file = path.join(
			process.cwd(),
			"src/data/encyclopedia/chanda.yaml",
		);
		const parsed = overlayItemsFromDocument(
			yaml.load(readFileSync(file, "utf8")),
			"chanda",
		);
		assert.ok(parsed);
		assert.equal(parsed.norm, "chanda");
		assert.equal(parsed.items[0]?.origin, "human");
		assert.equal(
			parsed.items[0]?.gloss,
			"a wholesome motivation to act [chanda]",
		);

		const entry: EncyclopediaEntry = {
			norm: "chanda",
			pali: "chanda",
			labels: ["aspiration"],
			kind: "topic",
			status: "seeded",
			related: [{ slug: "desire", kind: "topic", title: "Desire" }],
			dictionary: null,
			items: [
				{
					id: "tooltip:auto",
					origin: "automation",
					source: "tooltip",
					automationKey: "aspiration goal [chanda]",
					gloss: "aspiration, goal [chanda]",
					occurrences: [{ id: "sn51.15", title: "Uṇṇābha" }],
				},
			],
		};
		const attack: EncyclopediaItem = {
			id: "tooltip:human",
			origin: "automation",
			source: "tooltip",
			automationKey: parsed.items[0].automationKey,
			gloss: "OVERWRITE",
			occurrences: [{ id: "mn1", title: "Nope" }],
		};
		const once = mergeHumanOverlay(
			{ ...entry, items: [...entry.items, attack] },
			parsed.items,
		);
		const human = once.items.find((item) => item.origin === "human");
		assert.equal(human?.gloss, "a wholesome motivation to act [chanda]");
		assert.equal(
			once.items.some((item) => item.gloss === "OVERWRITE"),
			false,
		);
		assert.equal(
			once.items.some((item) => item.automationKey === "aspiration goal [chanda]"),
			true,
		);
		assert.equal(once.status, "reviewed");
		assert.equal(once.kind, "topic");
		assert.equal(once.labels[0], "desire");

		const twice = mergeHumanOverlay(once, parsed.items);
		assert.equal(
			twice.items.filter((item) => item.origin === "human").length,
			1,
		);
	});
});

describe("person discourses", () => {
	const canki: EncyclopediaEntry = {
		norm: "canki",
		pali: "Caṅkī",
		labels: [],
		kind: "person",
		status: "seeded",
		related: [{ slug: "canki", kind: "person", title: "Brahmin Caṅkī" }],
		dictionary: null,
		items: [
			{
				id: "person:canki",
				origin: "automation",
				source: "person",
				automationKey: "canki",
				onSlug: "canki",
				occurrences: [
					{ id: "mn95", title: "Caṅkī sutta - With Caṅkī" },
				],
			},
		],
	};

	it("keeps a person's discourses on that person's headword", () => {
		assert.equal(
			personDiscoursesAttachToNorm("canki", {
				onSlug: "canki",
				seedNorms: ["canki"],
			}),
			true,
		);
		assert.equal(
			personDiscoursesAttachToNorm("kosala", {
				onSlug: "pasenadi",
				seedNorms: ["pasenadi"],
			}),
			false,
		);
	});

	it("lists person discourses when no gloss names the headword", () => {
		assert.equal(discourseCount(canki), 1);
		const groups = personDiscourseGroups(canki);
		assert.equal(groups.length, 1);
		assert.equal(groups[0]?.title, "Brahmin Caṅkī");
		assert.deepEqual(
			groups[0]?.occurrences.map((occurrence) => occurrence.id),
			["mn95"],
		);
	});

	it("lists quality discourses from Pāli occurrences when no gloss names the headword", () => {
		const entry: EncyclopediaEntry = {
			norm: "nanupadaya",
			pali: "nānupādāya",
			labels: [],
			kind: "quality",
			status: "seeded",
			related: [
				{
					slug: "free-from-attachment",
					kind: "quality",
					title: "Free from attachment",
				},
			],
			dictionary: null,
			items: [
				{
					id: "quality:free-from-attachment",
					origin: "automation",
					source: "quality",
					automationKey: "free-from-attachment",
					onSlug: "free-from-attachment",
					occurrences: [
						{ id: "mn32", title: "Mahāgosiṅga" },
						{ id: "an3.130", title: "Anuruddha" },
					],
				},
			],
		};
		assert.equal(discourseCount(entry), 2);
		assert.equal(
			mapDiscoursesAttachToNorm("nanupadaya", {
				source: "quality",
				onSlug: "free-from-attachment",
				seedNorms: ["nanupadaya"],
			}),
			true,
		);
		const groups = mapDiscourseGroups(entry);
		assert.deepEqual(
			groups[0]?.occurrences.map((occurrence) => occurrence.id),
			["mn32", "an3.130"],
		);
	});

	it("does not repeat a discourse already listed under a gloss", () => {
		const glossed: EncyclopediaEntry = {
			...canki,
			items: [
				{
					id: "tooltip:canki",
					origin: "automation",
					source: "tooltip",
					automationKey: "brahmin [canki]",
					gloss: "a brahmin [caṅkī]",
					label: "Caṅkī",
					occurrences: [
						{ id: "mn95", title: "Caṅkī sutta - With Caṅkī" },
					],
				},
				...canki.items,
			],
		};
		assert.equal(discourseCount(glossed), 1);
		assert.deepEqual(personDiscourseGroups(glossed), []);
	});
});

describe("paliTextHasLemma", () => {
	it("finds nānupādāya and ignores the shorter anupādāya form", () => {
		assert.equal(
			paliTextHasLemma(
				"yāva me nānupādāya āsavehi cittaṁ vimuccissatī",
				"nānupādāya",
			),
			true,
		);
		assert.equal(
			paliTextHasLemma(
				"anupādāya āsavehi cittaṁ vimucci",
				"nānupādāya",
			),
			false,
		);
	});

	it("matches compound members without swallowing sammāsamādhi into asamādhi", () => {
		assert.equal(
			paliTextHasLemma("ānāpānassatisamādhi bhāvito", "ānāpāna"),
			true,
		);
		assert.equal(
			paliTextHasLemma("dhammavicayasambojjhaṅgo", "dhammavicaya"),
			true,
		);
		assert.equal(
			paliTextHasLemma("dhammavicayasambojjhaṅgo", "vicaya"),
			true,
		);
		assert.equal(
			paliTextHasLemma("kammārāmatā", "ārāmatā"),
			true,
		);
		assert.equal(
			paliTextHasLemma("sammāsamādhi", "asamādhi"),
			false,
		);
		assert.equal(
			paliTextHasLemma("chandasamādhi", "asamādhi"),
			false,
		);
		assert.equal(
			paliTextHasLemma("samādhi maggo, asamādhi kummaggo", "asamādhi"),
			true,
		);
		assert.equal(
			paliTextHasLemma("manasānupekkhitā", "anupekkhita"),
			true,
		);
		assert.equal(paliTextHasLemma("medhāvī", "medhā"), false);
		assert.equal(paliTextHasLemma("vuṭṭhāna", "uṭṭhāna"), false);
		assert.equal(
			paliTextHasLemma("pariyuṭṭhānajjhosānahetu", "uṭṭhāna"),
			false,
		);
		assert.equal(paliTextHasLemma("pariyuṭṭhāna", "uṭṭhāna"), false);
		assert.equal(paliTextHasLemma("paccuṭṭhāna", "uṭṭhāna"), false);
	});

	it("requires every part of a plus-joined gloss phrase", () => {
		assert.equal(
			paliTextHasLemma(
				"anuyogo akusalānaṁ dhammānaṁ",
				"anuyoga + akusala",
			),
			true,
		);
		assert.equal(
			paliTextHasLemma(
				"tassa cittaṁ na namati ātappāya anuyogāya",
				"anuyoga + akusala",
			),
			false,
		);
		assert.equal(
			paliTextHasLemma(
				"anuyogo kusalānaṁ dhammānaṁ",
				"anuyoga + kusala",
			),
			true,
		);
	});
});

describe("normalizeEncyclopediaPathname", () => {
	it("keeps term URLs and pulls directory indexes off the search catch-all", () => {
		assert.equal(
			normalizeEncyclopediaPathname("/encyclopedia/chanda"),
			"/encyclopedia/chanda",
		);
		assert.equal(
			normalizeEncyclopediaPathname("/encyclopedia/chanda/"),
			"/encyclopedia/chanda",
		);
		assert.equal(
			normalizeEncyclopediaPathname("/encyclopedia/chanda/index.html"),
			"/encyclopedia/chanda",
		);
		assert.equal(
			normalizeEncyclopediaPathname("/encyclopedia/index.html"),
			"/encyclopedia",
		);
		assert.equal(
			normalizeEncyclopediaPathname("/Encyclopedia/chanda"),
			"/encyclopedia/chanda",
		);
		assert.equal(
			normalizeEncyclopediaPathname("encyclopedia/chanda/index.html"),
			"/encyclopedia/chanda",
		);
		assert.equal(
			normalizeEncyclopediaPathname("/encylopedia"),
			"/encyclopedia",
		);
		assert.equal(
			normalizeEncyclopediaPathname("/encylopedia/chanda"),
			"/encyclopedia/chanda",
		);
		assert.equal(normalizeEncyclopediaPathname("/mn10"), null);
	});
});

describe("queryEncyclopedia", () => {
	it("pages the list and clamps a page past the end", () => {
		const entries: Record<string, EncyclopediaEntry> = {};
		for (let i = 0; i < 5; i++) {
			entries[`t${i}`] = {
				norm: `t${i}`,
				pali: `t${i}`,
				labels: [],
				kind: "term",
				status: "raw",
				related: [],
				dictionary: null,
				items: [],
			};
		}
		const index = { version: 1 as const, entries };
		const page = queryEncyclopedia(index, { limit: 2, page: 2 });
		assert.equal(page.total, 5);
		assert.equal(page.page, 2);
		assert.equal(page.pageCount, 3);
		assert.equal(page.offset, 2);
		assert.deepEqual(
			page.results.map((item) => item.norm),
			["t2", "t3"],
		);
		const clamped = queryEncyclopedia(index, { limit: 2, page: 9 });
		assert.equal(clamped.page, 3);
		assert.deepEqual(
			clamped.results.map((item) => item.norm),
			["t4"],
		);
		assert.equal(discourseCountLabel(1), "1 discourse");
		assert.equal(discourseCountLabel(65), "65 discourses");
		assert.equal(glossLineDistinctFromLabel("desire", "desire"), false);
		assert.equal(
			glossLineDistinctFromLabel("desire", "a wholesome motivation to act"),
			true,
		);
	});
});

describe("senseGroups", () => {
	const sense = (
		label: string,
		gloss: string,
		ids: string[],
		origin: "automation" | "human" = "automation",
	): EncyclopediaItem => ({
		id: gloss,
		origin,
		source: "tooltip",
		automationKey: automationKeyForText(gloss),
		label,
		gloss,
		occurrences: ids.map((id) => ({ id, title: id })),
	});
	const entry = (items: EncyclopediaItem[]): EncyclopediaEntry => ({
		norm: "sati",
		pali: "sati",
		labels: [],
		kind: "term",
		status: "raw",
		related: [],
		dictionary: null,
		items,
	});

	it("joins heads that differ in case and counts a discourse once", () => {
		const groups = senseGroups(
			entry([
				sense("mindfulness", "presence of mind [sati]", ["mn10", "an4.29"]),
				sense("Mindfulness", "lucid recollection [sati]", ["mn10", "dn33"]),
				sense("memory", "faculty of memory [sati]", ["mn79"]),
			]),
		);
		assert.deepEqual(
			groups.map((group) => [group.head, group.occurrences.length]),
			[["mindfulness", 3], ["memory", 1]],
		);
		assert.equal(groups[0]?.definition, "presence of mind");
		assert.deepEqual(groups[0]?.variants, ["lucid recollection"]);
	});

	it("leads with a reviewed sense and names a different Pāli spelling", () => {
		const groups = senseGroups(
			entry([
				sense("mindfulness", "presence of mind [sati]", ["mn10", "an4.29"]),
				sense("Sāti", "a bhikkhu [sāti]", ["mn38"]),
				sense("awareness", "as reviewed [sati]", [], "human"),
			]),
		);
		assert.equal(groups[0]?.head, "awareness");
		assert.equal(groups[0]?.form, undefined);
		assert.equal(groups[2]?.form, "sāti");
	});

	it("groups discourses by collection in canon order", () => {
		const groups = collectionGroups(
			entry([
				sense("a", "one [sati]", ["sn2.1", "an3.2", "dn16"]),
				sense("b", "two [sati]", ["an3.2", "an3.1", "dhp273-289"]),
			]),
		);
		assert.deepEqual(
			groups.map((group) => [group.id, group.occurrences.map((o) => o.id)]),
			[["dn", ["dn16"]], ["sn", ["sn2.1"]], ["an", ["an3.1", "an3.2"]], ["dhp", ["dhp273-289"]]],
		);
	});
});

describe("glossesNamePerson", () => {
	it("keeps an ordinary word from becoming a person", () => {
		assert.equal(glossesNamePerson("citta", new Map([["mind", 9], ["householder Citta", 1]])), false);
		assert.equal(glossesNamePerson("ananda", new Map([["Ānanda", 2]])), true);
		assert.equal(glossesNamePerson("annasikondanna", new Map([["Aññāsi Koṇḍañña", 1]])), true);
		assert.equal(glossesNamePerson("canki", new Map()), true);
	});
});

describe("passages", () => {
	const source = { id: "sn1.1", title: "Test" };
	const english = [
		"### Heading",
		"First line.",
		"“|Bhikkhus,::::| the |mind::citta as such [citta]| is *luminous*^[1]^.”",
	].join("\n\n");

	it("marks the glossed word and shows the paired Pāli", () => {
		const blocks = discourseBlocks(english, "### Heading\n\nEka.\n\nCittaṁ pabhassaraṁ.");
		const block = blocks.get(2);
		assert.ok(block);
		const passage = glossPassage(block, "citta as such [citta]", source);
		assert.equal(passage?.english, "“The mind is luminous.”");
		assert.equal(passage?.english.slice(...passage.mark!), "mind");
		assert.equal(passage?.pali, "Cittaṁ pabhassaraṁ.");
		assert.equal(passage?.paragraph, 2);
		assert.equal(glossPassage(block, "another gloss [x]", source), null);
	});

	it("leaves the Pāli out when the texts do not pair up", () => {
		const blocks = discourseBlocks(english, "### Heading\n\nEka.");
		assert.equal(blocks.get(2)?.pali, null);
	});

	it("clips a long paragraph around the word, without Pāli", () => {
		const filler = "A sentence that fills the paragraph. ".repeat(20);
		const blocks = discourseBlocks(
			`${filler}The |mind::as such [citta]| is here. ${filler}`,
			"Dīghaṁ.",
		);
		const passage = glossPassage(blocks.get(0)!, "as such [citta]", source);
		assert.ok(passage && passage.english.length <= PASSAGE_MAX_CHARS + 8);
		assert.equal(passage.english.slice(...passage.mark!), "mind");
		assert.ok(passage.english.startsWith("… ") && passage.english.endsWith(" …"));
		assert.equal(passage.pali, undefined);
	});

	it("picks one passage per discourse and skips stock lines", () => {
		const make = (id: string, text: string) => ({
			id, title: id, paragraph: 1, english: text, pali: "x",
		});
		const stock = "He dwells contemplating the mind in and of itself, with continuous effort, clearly aware.";
		const picked = pickPassages(
			[make("a", stock), make("b", stock), make("a", `Another. ${stock}`), make("c", "Mind is the forerunner of all states, and they are made by mind.")],
			4,
		);
		assert.deepEqual(picked.map((passage) => passage.id), ["a", "c"]);
	});
});
