import assert from "node:assert/strict";
import {
	mkdtempSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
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
	manualPassagesFromDocument,
	mergeHumanOverlay,
	overlayItemsFromDocument,
	mapDiscourseGroups,
	mapDiscoursesAttachToNorm,
	paliTextHasLemma,
	personDiscourseGroups,
	personDiscoursesAttachToNorm,
	queryEncyclopedia,
	resolveEncyclopediaNorm,
	senseGroups,
} from "./encyclopedia";
import {
	COLLECTION_REPEAT_PENALTY,
	PASSAGE_MAX_CHARS,
	combinePassages,
	countTermMentions,
	discourseBlocks,
	glossPassage,
	definitionalSignalsForTarget,
	hasPaliDefinition,
	isDefinitionalPassage,
	isQuestionEnding,
	passageRelevanceScore,
	pickPassages,
	rangePassage,
	termPassage,
} from "./encyclopediaPassages";
import type { PassageCandidate } from "./encyclopediaPassages";
import { loadEncyclopediaPassageOverlay } from "./encyclopediaIndex";
import { normalizeEncyclopediaPathname } from "./encyclopediaPath";
import { encyclopediaVariants, separateWords } from "../data/encyclopediaVariants";
import {
	headwordNorms,
	joinedKey,
	listedHeadword,
	possibleDoubles,
} from "./encyclopediaHeadwords";
import { matchGlosses, searchGlosses, type GlossRow } from "./glossIndex";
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

	it("joins grammatical prefixes only to attested heads, counting overlapping ids once", () => {
		const groups = senseGroups(entry([
			sense("of suffering", "a [sati]", ["mn1", "mn2"]),
			sense("suffering", "b [sati]", ["mn1"]),
			sense("by the pain", "c [sati]", ["mn3"]),
			sense("pain", "d [sati]", ["mn4"]),
			sense("are unsatisfactory", "e [sati]", ["mn5"]),
			sense("unsatisfactory", "f [sati]", ["mn6"]),
			sense("in brief", "g [sati]", ["mn7"]),
		]));
		assert.deepEqual(groups.map((group) => [group.head, group.occurrences.length]), [
			["suffering", 2], ["pain", 2], ["unsatisfactory", 2], ["in brief", 1],
		]);
	});

	it("omits a variant already included in the main definition", () => {
		const groups = senseGroups(
			entry([
				sense(
					"dispassion",
					"fading of desire, absence of lust [virāga]",
					["an1.394-574", "mn101"],
				),
				sense(
					"dispassion",
					"fading of desire [virāga]",
					["sn55.3"],
				),
				sense(
					"dispassion",
					"fading of desire, disenchantment [virāga]",
					["an4.34"],
				),
			]),
		);
		assert.equal(groups[0]?.definition, "fading of desire, absence of lust");
		assert.deepEqual(groups[0]?.variants, [
			"fading of desire, disenchantment",
		]);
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

	it("allows numbered Pāli headings and closing ordinals but not stray prose", () => {
		const pali = "1. Ekaka\n\nEka.\n\nDve.\n\nSattamaṁ.";
		assert.equal(discourseBlocks(english, pali).get(2)?.pali, "Dve.");
		assert.equal(discourseBlocks(english, pali.replace("Sattamaṁ.", "Tīṇi.")).get(2)?.pali, null);
	});

	it("pairs only matching clauses anchored to the marked term", () => {
		const en = "A long introductory clause; ".repeat(20) +
			"The |mind::as such [citta]| is here; " + "A following clause; ".repeat(20);
		const pi = "Pubbe; ".repeat(20) + "Cittaṁ; " + "Pacchā; ".repeat(20);
		const clip = (pali: string) => glossPassage(
			discourseBlocks(en, pali).get(0)!, "as such [citta]", source,
			(text) => text.includes("Cittaṁ"),
		);
		const passage = clip(pi)!;
		assert.match(passage.pali!, /^… Cittaṁ; (Pacchā; )+…$/);
		assert.equal(passage.pali!.split(";").length, passage.english.split(";").length);
		assert.equal(clip(pi.replace("Cittaṁ; Pacchā;", "Pacchā; Cittaṁ;"))?.pali, undefined);
		assert.equal(clip(pi.replace("Pubbe;", "Pubbe."))?.pali, undefined);
	});

	it("omits Pāli when it cannot align a clipped English paragraph", () => {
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
		assert.equal(passage.clipped, true);
	});

	it("clips a long definitional paragraph around its definition", () => {
		const filler = "Another sentence fills the paragraph before the definition. ".repeat(12);
		const english = `Nibbāna appears at the start. ${filler}Feeling, perception, intention, contact, and attention—this is called Nibbāna. ${filler}`;
		const blocks = discourseBlocks(english, null);
		const passage = termPassage(
			blocks.get(0)!,
			{
				labels: ["Nibbāna"],
				pali: "nibbāna",
				paliHasTerm: (text) => text.toLowerCase().includes("nibbāna"),
			},
			source,
		);
		assert.ok(passage);
		assert.match(passage.english, /this is called Nibbāna/);
		assert.ok(passage.english.length <= PASSAGE_MAX_CHARS + 8);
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


describe("manual passage overrides", () => {
	it("reads id, paragraph and optional valid end", () => {
		const parsed = manualPassagesFromDocument(
			{
				norm: "nibbana",
				passages: [
					{ id: "sn38.1", paragraph: 3 },
					{ id: "an3.55", paragraph: 2, end: 3 },
					{ id: "sn38.1", paragraph: 0 },
					{ id: "an3.55", paragraph: 4, end: 2 },
					{ paragraph: 1 },
				],
			},
			"fallback",
		);
		assert.ok(parsed);
		assert.equal(parsed.norm, "nibbana");
		assert.deepEqual(parsed.passages, [
			{ id: "sn38.1", paragraph: 3 },
			{ id: "an3.55", paragraph: 2, end: 3 },
			{ id: "an3.55", paragraph: 4 },
		]);
	});

	it("resolves a paragraph range without tooltip markup", () => {
		const english = [
			"Intro paragraph.",
			"Plain Nibbāna is directly visible.",
			"It is cool and peaceful.",
		].join("\n\n");
		const pali = "Intro.\n\nNibbāna sandiṭṭhikaṁ.\n\nSītaṁ hoti.";
		const blocks = discourseBlocks(english, pali);
		const passage = rangePassage(
			blocks,
			2,
			3,
			{
				labels: ["Nibbāna"],
				pali: "nibbāna",
				paliHasTerm: (text) => text.toLowerCase().includes("nibbāna"),
			},
			{ id: "sn38.1", title: "Nibbāna" },
			{ clip: false, requireTerm: true, markAll: true },
		);
		assert.ok(passage);
		assert.equal(passage.paragraph, 2);
		assert.equal(passage.endParagraph, 3);
		assert.equal(passage.english, "Plain Nibbāna is directly visible.\n\nIt is cool and peaceful.");
		assert.equal(passage.english.slice(...passage.mark!), "Nibbāna");
		assert.match(passage.pali ?? "", /Nibbāna/);
	});
});

describe("question and answer passages", () => {
	it("combines a question with its answer and keeps both marks", () => {
		const question = {
			id: "sn38.1",
			title: "Nibbāna",
			paragraph: 2,
			english: "What is Nibbāna?",
			mark: [8, 15] as [number, number],
			pali: "Katamaṁ nibbānaṁ?",
		};
		const answer = {
			id: "sn38.1",
			title: "Nibbāna",
			paragraph: 3,
			english: "This is called Nibbāna.",
			mark: [15, 22] as [number, number],
			pali: "Idaṁ vuccati nibbānaṁ.",
		};
		assert.equal(isQuestionEnding(question.english), true);
		const combined = combinePassages(question, answer);
		assert.equal(combined.paragraph, 2);
		assert.equal(combined.endParagraph, 3);
		assert.equal(combined.english, "What is Nibbāna?\n\nThis is called Nibbāna.");
		assert.deepEqual(
			combined.marks?.map((range) => combined.english.slice(...range)),
			["Nibbāna", "Nibbāna"],
		);
		assert.equal((combined.pali ?? "").match(/nibbānaṁ/g)?.length, 2);
		assert.equal(isQuestionEnding(combined.english), false);
	});

	it("marks an answer paragraph for a plain term", () => {
		const blocks = discourseBlocks(
			"Question one?\n\nFriend, the wearing away of passion is called Nibbāna.",
			"Pañho?\n\nRāgakkhayo nibbānan'ti vuccati.",
		);
		const answer = termPassage(
			blocks.get(1)!,
			{
				labels: ["Nibbāna"],
				pali: "nibbāna",
				paliHasTerm: (text) => text.toLowerCase().includes("nibbāna"),
			},
			{ id: "sn38.1", title: "Nibbāna" },
		);
		assert.ok(answer);
		assert.equal(answer.paragraph, 2);
		assert.equal(answer.english.slice(...answer.mark!), "Nibbāna");
		assert.match(answer.pali ?? "", /nibbāna/);
	});
});

describe("passage ranking", () => {
	const texts = [
		"A clean paragraph of suitable length about the term and its meaning in practice.",
		"Generosity and ethical restraint support a peaceful mind for lay practitioners.",
		"Breath awareness steadies attention while bodily sensations come and go.",
		"Loving kindness dissolves ill will and brings patience toward difficult people.",
	];
	const source = (id: string, text = texts[0]!) => ({
		id,
		title: id,
		paragraph: 1,
		english: text,
		pali: "Pāli",
	});
	const candidate = (
		id: string,
		options: Partial<PassageCandidate> = {},
		text?: string,
	): PassageCandidate => ({
		passage: source(id, text),
		relevance: 0,
		...options,
	});

	it("uses priority only as a tiebreaker after relevance and quality", () => {
		const byPriority = pickPassages(
			[
				candidate("sn1.1", { priority: 1 }, texts[1]),
				candidate("an1.1", { priority: 2 }, texts[1]),
			],
			1,
		);
		assert.equal(byPriority[0]?.id, "an1.1");

		const byRelevance = pickPassages(
			[
				candidate("an1.1", { priority: 9, relevance: 100 }, texts[1]),
				candidate("sn1.1", { priority: 1, relevance: 200 }, texts[1]),
			],
			1,
		);
		assert.equal(byRelevance[0]?.id, "sn1.1");

		const byQuality = pickPassages(
			[
				{
					passage: { ...source("an1.1", "Too short.") },
					priority: 9,
					relevance: 0,
				},
				candidate("sn1.1", { priority: 1 }, texts[1]),
			],
			1,
		);
		assert.equal(byQuality[0]?.id, "sn1.1");
	});

	it("is deterministic and independent of candidate input order", () => {
		const input = [
			candidate("ud1.1", {}, texts[0]),
			candidate("an1.1", {}, texts[1]),
			candidate("sn1.1", {}, texts[2]),
			candidate("mn1.1", {}, texts[3]),
		];
		const forward = pickPassages(input, 2).map((passage) => passage.id);
		const backward = pickPassages([...input].reverse(), 2).map(
			(passage) => passage.id,
		);
		assert.deepEqual(forward, backward);
		// Canonical collection order is the final tiebreak, not the file order.
		assert.deepEqual(forward, ["mn1.1", "sn1.1"]);
	});

	it("softly prefers not repeating a collection on later picks", () => {
		const picked = pickPassages(
			[
				candidate("sn1.1", {}, texts[0]),
				candidate("sn1.2", {}, texts[1]),
				candidate("ud1.1", {}, texts[2]),
			],
			2,
		);
		assert.deepEqual(picked.map((passage) => passage.id), ["sn1.1", "ud1.1"]);

		// Stronger term relevance can still outweigh the repeat penalty.
		const betterRepeat = pickPassages(
			[
				candidate(
					"sn1.2",
					{ relevance: COLLECTION_REPEAT_PENALTY + 150 },
					texts[1],
				),
				candidate("ud1.1", { relevance: 100 }, texts[2]),
			],
			1,
			[source("sn1.1")],
		);
		assert.equal(betterRepeat[0]?.id, "sn1.2");

		// A modest relevance difference gives way to collection variety.
		const varied = pickPassages(
			[
				candidate(
					"sn1.2",
					{ relevance: COLLECTION_REPEAT_PENALTY + 20 },
					texts[1],
				),
				candidate("ud1.1", { relevance: 100 }, texts[2]),
			],
			1,
			[source("sn1.1")],
		);
		assert.equal(varied[0]?.id, "ud1.1");
		assert.ok(COLLECTION_REPEAT_PENALTY > 0);

		// Curated picks are not penalized for repeat collections.
		const curatedRepeat = pickPassages(
			[
				{ ...candidate("mn1.2", {}, texts[0]), curated: true },
				{ ...candidate("sn1.1", {}, texts[1]), relevance: 0 },
			],
			1,
			[source("mn1.1", texts[2])],
		);
		assert.equal(curatedRepeat[0]?.id, "mn1.2");
	});

	it("drops unresolved question passages when an alternative exists", () => {
		const question = candidate(
			"sn38.1",
			{ relevance: 500 },
			"What is Nibbāna?",
		);
		const answer = candidate("sn38.2", { relevance: 0 }, texts[1]);
		assert.deepEqual(
			pickPassages([question, answer], 1).map((passage) => passage.id),
			["sn38.2"],
		);
		assert.deepEqual(
			pickPassages([question], 1).map((passage) => passage.id),
			["sn38.1"],
		);
	});
});


describe("passage relevance", () => {
	it("scores term-specific signals and keeps priority out", () => {
		const base = passageRelevanceScore({ containsTerm: true });
		const title = passageRelevanceScore({ containsTerm: true, title: true });
		const tagged = passageRelevanceScore({ containsTerm: true, tagged: true });
		const directDefinitional = passageRelevanceScore({
			containsTerm: true,
			definitional: true,
			directDefinitional: true,
		});
		const questionDefinitional = passageRelevanceScore({
			containsTerm: true,
			definitional: true,
		});
		const qa = passageRelevanceScore({ containsTerm: true, qa: true });
		const curated = passageRelevanceScore({ containsTerm: true, curated: true });
		assert.ok(
			directDefinitional > curated &&
				curated > qa &&
				qa >= questionDefinitional &&
				questionDefinitional > title &&
				title > tagged &&
				tagged > base,
		);
		const contextDependent = passageRelevanceScore({
			containsTerm: true,
			contextDependent: true,
		});
		assert.ok(base > contextDependent);
		const dense = passageRelevanceScore({
			containsTerm: true,
			termHits: 3,
			wordCount: 20,
		});
		const sparse = passageRelevanceScore({
			containsTerm: true,
			termHits: 1,
			wordCount: 200,
		});
		assert.ok(dense > sparse);
		assert.equal(passageRelevanceScore({}), 0);
	});

	it("recognises definitional passages and counts bounded term mentions", () => {
		assert.equal(isDefinitionalPassage("This is called Nibbāna."), true);
		assert.equal(isDefinitionalPassage("What is Nibbāna?"), true);
		assert.equal(
			isDefinitionalPassage("And what, friends, are intentional constructs?"),
			true,
		);
		assert.equal(
			isDefinitionalPassage(
				"This, bhikkhus, is the noble truth of suffering.",
			),
			true,
		);
		assert.equal(
			isDefinitionalPassage(
				"Its cessation is called ‘cessation.’",
				"Tassa nirodho ‘nirodho’ti vuccati.",
			),
			true,
		);
		assert.equal(
			isDefinitionalPassage(
				"A plain sentence with no English cue.",
				"Idaṁ vuccati, bhikkhave, nāmaṁ.",
			),
			true,
		);
		assert.equal(
			hasPaliDefinition(
				"Idaṁ kho pana, bhikkhave, dukkhaṁ ariyasaccaṁ— jātipi dukkhā.",
			),
			true,
		);
		assert.equal(
			isDefinitionalPassage(
				"A plain sentence with no English cue.",
				"Idaṁ kho pana, bhikkhave, dukkhaṁ ariyasaccaṁ.",
			),
			true,
		);
		assert.equal(isDefinitionalPassage("The monk walked to the village."), false);
		assert.equal(
			countTermMentions("Nibbāna and nibbāna, not nibbānas.", {
				labels: ["Nibbāna"],
			}),
			2,
		);
	});

	it("matches definitional cues to the target term, including idaṁ kho pana", () => {
		const nameTarget = { labels: ["name"], paliHasTerm: (text: string) => text.includes("nāma") };
		const nirodhaTarget = { labels: ["cessation"], paliHasTerm: (text: string) => text.includes("nirodha") };
		const dukkhaTarget = { labels: ["suffering"], paliHasTerm: (text: string) => text.includes("dukkha") };
		const otherTarget = { labels: ["perception"], paliHasTerm: (text: string) => text.includes("saññā") };

		assert.deepEqual(
			definitionalSignalsForTarget(
				"Feeling, perception, intention, contact, and attention—this, friends, is called name.",
				null,
				nameTarget,
			),
			{ definitional: true, directDefinitional: true },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"And what is perception? This is called perception.",
				null,
				nameTarget,
			),
			{ definitional: false, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"Its cessation is called ‘cessation.’",
				"Tassa nirodho ‘nirodho’ti vuccati.",
				nirodhaTarget,
			),
			{ definitional: true, directDefinitional: true },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"It is the remainderless fading away and cessation of that same craving.",
				"Idaṁ kho pana, bhikkhave, dukkhaṁ ariyasaccaṁ— jātipi dukkhā.",
				dukkhaTarget,
			),
			{ definitional: true, directDefinitional: true },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"Ayaṁ vuccati, bhikkhave, saññā.",
				"Ayaṁ vuccati, bhikkhave, saññā.",
				nirodhaTarget,
			),
			{ definitional: false, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"And what are the four? Form, feeling, perception, and intention.",
				null,
				otherTarget,
			),
			{ definitional: false, directDefinitional: false },
		);
	});

	it("rejects appellations and Pāli definitions of a sub-phrase", () => {
		const nameTarget = {
			labels: ["Name", "name"],
			paliHasTerm: (text: string) => text.includes("nāma"),
			paliHasStandaloneTerm: (text: string) => text.includes("nāma"),
		};
		const dukkhaTarget = {
			labels: ["suffering", "pain"],
			paliHasTerm: (text: string) => text.includes("dukkha"),
			paliHasStandaloneTerm: (text: string) =>
				/\bdukkh(?:a|o|ā|aṁ)\b/u.test(text),
		};
		assert.deepEqual(
			definitionalSignalsForTarget(
				"And what is the name of this bhikkhu?",
				"Katamo ca so, bhante, bhikkhuno nāmaṁ?",
				nameTarget,
			),
			{ definitional: false, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget("And what is name and form?", null, nameTarget),
			{ definitional: true, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"This, bhikkhus, is called association with the disliked that is suffering.",
				"Ayaṁ vuccati, bhikkhave, appiyehi sampayogo dukkho.",
				dukkhaTarget,
			),
			{ definitional: false, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"This, bhikkhus, is called the noble truth of suffering.",
				"Idaṁ vuccati, bhikkhave, dukkhaṁ ariyasaccaṁ.",
				dukkhaTarget,
			),
			{ definitional: true, directDefinitional: true },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"This is called a mind that is fixated internally.",
				null,
				{ labels: ["mind"] },
			),
			{ definitional: false, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"With the wearing away of delight and passion, the mind is liberated and is said to be well liberated.",
				"Nandirāgakkhayā cittaṁ vimuttaṁ suvimuttanti vuccatī.",
				{ labels: ["mind"], paliHasTerm: (text: string) => text.includes("citta") },
			),
			{ definitional: false, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"“By the abandoning of what, is ‘Nibbāna’ spoken of?”",
				"Kissassa vippahānena, nibbānaṁ iti vuccati.",
				{ labels: ["Nibbāna"], paliHasTerm: (text: string) => text.includes("nibbāna") },
			),
			{ definitional: false, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"The cessation of which things is called ‘cessation’?",
				null,
				{ labels: ["cessation"] },
			),
			{ definitional: true, directDefinitional: false },
		);
		assert.deepEqual(
			definitionalSignalsForTarget(
				"He uplifts the mind and strives.",
				"cittaṁ paggaṇhāti padahati, ayaṁ vuccati sammāvāyāmo.",
				{ labels: ["mind"], paliHasTerm: (text: string) => text.includes("citta") },
			),
			{ definitional: false, directDefinitional: false },
		);
	});
});

describe("manual passage overlay loader", () => {
	it("loads passages from YAML files keyed by norm", () => {
		const root = mkdtempSync(path.join(tmpdir(), "encyclopedia-overlay-"));
		try {
			const dir = path.join(root, "src", "data", "encyclopedia");
			mkdirSync(dir, { recursive: true });
			writeFileSync(
				path.join(dir, "nibbana.yaml"),
				"norm: nibbana\npassages:\n  - id: sn38.1\n    paragraph: 2\n    end: 3\n",
			);
			const overlay = loadEncyclopediaPassageOverlay(root);
			assert.deepEqual(overlay.get("nibbana"), [
				{ id: "sn38.1", paragraph: 2, end: 3 },
			]);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});

function headword(pali: string, labels: string[], forms?: string[]): EncyclopediaEntry {
	return {
		norm: automationKeyForText(pali),
		pali,
		...(forms ? { forms } : {}),
		labels,
		kind: "term",
		status: "raw",
		related: [],
		dictionary: null,
		items: [],
	};
}

const PATH = "ariyo aṭṭhaṅgiko maggo";
const pathEntry = headword(PATH, ["noble eightfold path"], [
	"ariya + aṭṭhaṅgika + magga",
]);
const entries = Object.fromEntries(
	[pathEntry, headword("kāyagatāsati", ["mindfulness of the body"])].map((item) => [
		item.norm,
		item,
	]),
);

describe("encyclopediaVariants", () => {
	it("files every written form under one headword", () => {
		const owner = new Map<string, string>();
		for (const [headword, forms] of Object.entries(encyclopediaVariants)) {
			for (const form of [headword, ...forms]) {
				const key = joinedKey(form);
				assert.equal(owner.get(key), undefined, `${form} is listed twice`);
				owner.set(key, headword);
			}
		}
	});

	it("never joins two words listed as separate", () => {
		for (const group of separateWords) {
			const heads = group.map((form) => listedHeadword(form) ?? form).map(joinedKey);
			assert.equal(new Set(heads).size, group.length, group.join(", "));
		}
	});
});

describe("headwordNorms", () => {
	it("joins listed forms and spacing, and leaves other words alone", () => {
		const filed = headwordNorms(
			new Map([
				["ariya + atthangika + magga", 6],
				["ariyo atthangiko maggo", 3],
				["ariya atthangika magga", 1],
				["kayagata + sati", 9],
				["kayagatasati", 5],
				["na + padalola", 2],
				["sata", 38],
				["sati", 83],
			]),
		);
		const path = automationKeyForText(PATH);
		assert.equal(filed.get("ariya + atthangika + magga"), path);
		assert.equal(filed.get("ariya atthangika magga"), path);
		assert.equal(filed.get(path), path);
		assert.equal(filed.get("kayagata + sati"), "kayagatasati");
		assert.equal(filed.get("na + padalola"), "na + padalola");
		assert.equal(filed.get("sata"), "sata");
		assert.equal(filed.get("sati"), "sati");
	});
});

describe("old addresses and searches", () => {
	it("open the entry that holds the form", () => {
		const path = automationKeyForText(PATH);
		for (const old of [
			"ariya + atthangika + magga",
			"ariya%20%2B%20atthangika%20%2B%20magga",
			"ariya atthangika magga",
			"ariya aṭṭhaṅgika magga",
		]) {
			assert.equal(resolveEncyclopediaNorm(old, entries), path);
		}
		assert.equal(resolveEncyclopediaNorm("kayagata + sati", entries), "kayagatasati");
		assert.equal(resolveEncyclopediaNorm("kāyagata", entries), null);
		assert.equal(resolveEncyclopediaNorm("constructor", entries), null);
	});

	it("find an entry by another written form", () => {
		assert.equal(
			queryEncyclopedia({ version: 1, entries }, { q: "ariya + aṭṭhaṅgika" }).total,
			1,
		);
		const rows: GlossRow[] = [
			[pathEntry.norm, PATH, "noble eightfold path", 10, "", "ariya + aṭṭhaṅgika + magga"],
		];
		assert.equal(matchGlosses("ariya aṭṭhaṅgika magga", rows).exact.length, 1);
		assert.equal(matchGlosses("ariya", rows).longer.length, 1);
		assert.equal(searchGlosses("aṭṭhaṅgika", rows).length, 1);
	});
});

describe("senses of joined forms", () => {
	it("share one row under the same English head", () => {
		const sense = (label: string, gloss: string, ids: string[]): EncyclopediaItem => ({
			id: gloss,
			origin: "automation",
			source: "tooltip",
			automationKey: automationKeyForText(gloss),
			label,
			gloss,
			occurrences: ids.map((id) => ({ id, title: id })),
		});
		const rows = senseGroups({
			...headword("dhamma", ["mental objects"], ["dhamme"]),
			items: [
				sense("mental objects", "thoughts, ideas [dhammā]", ["sn1.1", "sn1.2"]),
				sense("Mental objects", "thoughts [dhamme]", ["sn1.3"]),
				sense("doctrine", "tradition [dhammesu]", ["sn1.4"]),
			],
		});
		assert.deepEqual(
			rows.map((row) => [row.head, row.form, row.occurrences.length]),
			[
				["mental objects", "dhammā", 3],
				["doctrine", undefined, 1],
			],
		);
	});
});

describe("possibleDoubles", () => {
	const names = (list: EncyclopediaEntry[]) =>
		possibleDoubles(list).map((pair) => pair.join(" | "));

	it("names a new case ending, and a spelling with the same English word", () => {
		assert.deepEqual(
			names([headword("vitakka", ["thought"]), headword("vitakkānaṁ", ["of ideas"])]),
			["vitakka | vitakkānaṁ"],
		);
		assert.deepEqual(
			names([headword("ujjota", ["glow"]), headword("ujota", ["Glows"])]),
			["ujjota | ujota"],
		);
	});

	it("passes over look-alikes with another meaning, and listed ones", () => {
		assert.deepEqual(
			names([headword("sata", ["mindful"]), headword("sati", ["mindfulness"])]),
			[],
		);
		assert.deepEqual(
			names([headword("kaṅkhā", ["doubt"]), headword("kaṅkhati", ["doubt"])]),
			[],
		);
	});
});
