import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { EncyclopediaEntry } from "../../types/encyclopedia";
import { discourseBlocks } from "../encyclopediaPassages";
import type { PadadipaData } from "./entries";
import { cutQuote, gatheredEntry, wordsOf } from "./gathered";
import { formsOf, splitEntries, wordFileName, type WordIndex } from "./wordFiles";
import { coversFirstMeaning, createWords, sourceOf } from "./words";

const pilot = JSON.parse(
	readFileSync(new URL("../../data/padadipa/pilot.json", import.meta.url), "utf8"),
) as PadadipaData;

const gloss = (pali: string, label: string, text: string, ids: string[]) => ({
	id: `${pali}:${label}`,
	origin: "automation" as const,
	source: "tooltip" as const,
	automationKey: `${text} [${pali}]`,
	gloss: `${text} [${pali}]`,
	label,
	occurrences: ids.map((id) => ({ id, title: `${id} title` })),
});
const entry = (over: Partial<EncyclopediaEntry>): EncyclopediaEntry => ({
	norm: "raja",
	pali: "rāja",
	labels: [],
	kind: "term",
	status: "raw",
	related: [],
	dictionary: null,
	items: [],
	...over,
});
const texts: Record<string, [string, string]> = {
	mn1: [
		"He met the |king::ruler, monarch [rāja]| by the river.\n\nHe wiped off the |dust::dirt [raja]|.",
		"So rājānaṁ nadiyā addasa.\n\nRajaṁ pamajji.",
	],
	mn2: ["The |king::ruler, monarch [rāja]| spoke.", "Atha kho seniyo etadavoca."],
};
const blocks = (id: string) => (texts[id] ? discourseBlocks(...texts[id]) : null);

describe("gathered entries", () => {
	const both = entry({
		items: [
			gloss("rāja", "king", "ruler, monarch", ["mn1", "mn2"]),
			gloss("raja", "dust", "dirt", ["mn1"]),
		],
	});

	it("keep words apart that differ only in their accents", () => {
		const words = wordsOf(both, () => true);
		assert.deepEqual(words.map((word) => word.pali), ["rāja", "raja"]);
		assert.deepEqual(words[1].items.map((item) => item.label), ["dust"]);
		// A spelling the discourses never use is a slip, not a word
		assert.equal(wordsOf(both, () => false).length, 1);
	});

	it("quote only a sentence whose Pāli has the word", () => {
		const [king] = wordsOf(both, () => true);
		const { passages, words } = gatheredEntry(king, blocks)!;
		assert.equal(passages.length, 1);
		assert.equal(passages[0].id, "mn1~1");
		const word = passages[0].k.find((w) => w[3])!;
		assert.equal(passages[0].pa.slice(word[0], word[1]), "rājānaṁ");
		assert.equal(passages[0].en.slice(word[5], word[6]), "king");
		assert.equal(words.rāja.d, 2);
		// mn2's Pāli doesn't name the king, so the meaning stands without it
		const only = entry({ items: [gloss("rāja", "king", "ruler, monarch", ["mn2"])] });
		assert.equal(gatheredEntry(only, blocks)!.passages.length, 0);
	});

	it("cut a long paragraph only where the sentence is sure", () => {
		const filler = "This goes on and on about other things that nobody asked for. ".repeat(14);
		const quote = {
			id: "mn1",
			title: "",
			paragraph: 1,
			english: `${filler}The king spoke.`,
			mark: [filler.length + 4, filler.length + 8] as [number, number],
		};
		const has = (pali: string) => /rāj/i.test(pali);
		const sure = cutQuote({ ...quote, pali: "Evaṁ me sutaṁ. Rājā avoca." }, has);
		assert.equal(sure?.english, "The king spoke.");
		assert.equal(sure?.pali, "Rājā avoca.");
		assert.equal(cutQuote({ ...quote, pali: "Rājā gato. Rājā avoca." }, has), null);
	});

	it("say where they come from, without a meaning claimed for the passage", () => {
		const [king] = wordsOf(both, () => true);
		const { views, entries } = sourceOf(gatheredEntry(king, blocks)!);
		const look = entries.lookId("rāja", "rājā")!;
		assert.match(views.full(look, null), /From the glosses/);
		assert.match(views.short(look, null), /Glossed in 2<span class="pd-in"> discourses/);
		assert.doesNotMatch(views.full(look, null), /Meaning here|Early entry|undefined/);
		assert.match(views.full(look, null), /CC0/);
	});
});

describe("a file per word", () => {
	it("holds a batch's word whole, in the shape the batch has", () => {
		const whole = sourceOf(pilot);
		for (const [id, data] of splitEntries(pilot)) {
			const alone = sourceOf(data);
			for (const back of [null, "somewhere"]) {
				assert.equal(
					alone.views.full(alone.entries.lookId(id)!, back).replace(/data-pd-at="\d+/g, ""),
					whole.views.full(whole.entries.lookId(id)!, back).replace(/data-pd-at="\d+/g, ""),
					id,
				);
			}
		}
		assert.ok(formsOf(pilot).get("dhamma")!.has("dhammaṁ"));
	});

	it("has a name every host can serve", () => {
		const taken = new Set<string>();
		assert.equal(wordFileName("pisuṇāya vācā", taken), "pisunaya-vaca");
		assert.equal(wordFileName("rāja", taken), "raja");
		assert.equal(wordFileName("raja", taken), "raja-2");
	});
});

describe("which word a lookup means", async () => {
	const file = (id: string, s: [string, string][]): PadadipaData => ({
		passages: [],
		words: { [id]: { kind: "", from: "glosses", n: 0, d: 1, s, at: [] } },
		grammar: {},
		names: {},
	});
	const index: WordIndex = {
		version: 1,
		forms: { hitāya: "hita" },
		words: [
			["santi", "santi", "peace", 0],
			["dutiya", "dutiya", "companion", 2],
			["arama", "ārāma", "monastery", 0],
			["hita", "hita", "benefit", 0],
			["anna", "aññā", "final knowledge", 0],
			["sutta", "kalyāṇamittā", "good friends", 0],
		],
	};
	const files: Record<string, PadadipaData> = {
		dutiya: file("dutiya", [["companion", "partner"]]),
		arama: file("ārāma", [["monastery", "a dwelling place"]]),
		hita: file("hita", [["benefit", "good"]]),
		anna: file("aññā", [["final knowledge", "awakening"]]),
		sutta: file("kalyāṇamittā", [["good friends", "noble friends"]]),
	};
	const words = createWords(async (url) =>
		url.endsWith("index.json") ? index : files[url.match(/([^/]+)\.json$/)![1]],
	);
	await words.load();
	const find = async (word: string, definitions: { lemma: string; meaning: string }[]) => {
		const row = words.match(word, definitions);
		return row && (await words.look(row, word, undefined, definitions))?.id;
	};

	it("leaves a form of several words to the dictionaries", async () => {
		assert.equal(
			await find("santi", [
				{ lemma: "santi 1.1", meaning: "peace" },
				{ lemma: "atthi 1.1", meaning: "is; exists" },
			]),
			null,
		);
	});
	it("opens the glosses first, whatever DPD puts first", async () => {
		assert.equal(
			await find("ārāme", [
				{ lemma: "ārāma 1", meaning: "enjoying; taking pleasure (in)" },
				{ lemma: "ārāma 4", meaning: "monastery" },
			]),
			"ārāma",
		);
	});
	it("knows a form that has been read in its places", async () => {
		const both = [
			{ lemma: "hitāya", meaning: "beneficial (for)" },
			{ lemma: "hita 2", meaning: "put; placed" },
		];
		assert.equal(await find("hitāya", both), "hita");
		assert.equal(await find("hitena", both), null);
	});
	it("lets DPD lead for the words named as glossed only in a rare meaning", async () => {
		const second = [{ lemma: "dutiya 1", meaning: "second (2nd)" }];
		assert.equal(await find("dutiyaṁ", second), null);
		assert.ok(coversFirstMeaning(files.dutiya.words.dutiya, [{ meaning: "companions" }]));
	});
	it("doesn't take one word for another that is spelled almost alike", async () => {
		const other = [{ lemma: "añña 1", meaning: "another; other" }];
		assert.equal(await find("aññassa", other), undefined);
		assert.equal(words.match("aññassa", other), null);
		assert.equal(
			await find("aññāya", [{ lemma: "aññā 1", meaning: "knowledge; understanding" }]),
			"aññā",
		);
		assert.equal(
			await find("kalyāṇamitto", [{ lemma: "kalyāṇamitta 1", meaning: "good friend" }]),
			"kalyāṇamittā",
		);
	});
	it("suggests words from Pāli without accents and from English", () => {
		assert.equal(words.starting("anna")[0][1], "aññā");
		assert.equal(words.starting("peace")[0][1], "santi");
	});
});
