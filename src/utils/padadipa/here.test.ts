import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";
import type { EncyclopediaEntry } from "../../types/encyclopedia";
import type { Entry } from "./entries";
import { createHere, pageWords, paragraphKey, pickForm, readPick, writePicks } from "./here";
import { senseOfGloss } from "./gloss";
import { createPicks } from "./picks";

describe("a paragraph's key", () => {
	it("goes by its letters alone", () => {
		const key = paragraphKey(
			"Evaṁ me sutaṁ – ekaṁ samayaṁ bhagavā sāvatthiyaṁ viharati jetavane anāthapiṇḍikassa ārāme.",
		);
		// The same value as in the script that makes picks.json
		assert.equal(key, "838f2e0999a4");
		assert.equal(
			paragraphKey("evaṃ me sutaṃ ekaṃ samayaṃ “bhagavā” sāvatthiyaṃ viharati, jetavane anāthapiṇḍikassa ārāme"),
			key,
		);
		assert.notEqual(paragraphKey("evaṁ me sutaṁ"), key);
	});
	it("reads the words as the page wraps them", () => {
		assert.deepEqual(pageWords("Ayaṁ dhammo”ti; diṭṭheva—dhamme.").map(pickForm), [
			"ayaṁ",
			"dhammo",
			"diṭṭheva",
			"dhamme",
		]);
	});
});

describe("a line of picks", () => {
	it("writes one pick when all uses agree, and each one when they don't", () => {
		const line = writePicks(
			new Map([
				["dhammaṁ", ["0.0", "0.0"]],
				["dhammā", ["0.4", null, "0.1"]],
				["dhammo", [null]],
			]),
		);
		assert.equal(line, "dhammaṁ 0.0;dhammā 0.4,-,0.1");
		assert.deepEqual(readPick(line, "dhammaṁ", 1), [0, 0, false]);
		assert.deepEqual(readPick(line, "dhammā", 2), [0, 1, false]);
		assert.deepEqual(readPick("dhammā 3.1~", "dhammā", 0), [3, 1, true]);
		assert.equal(readPick(line, "dhammā", 1), null);
		assert.equal(readPick(line, "dhammo", 0), null);
	});
	it("is found for the word tapped, and fetched once", async () => {
		const words = ["Dhammā,", "ca", "dhammā"];
		const key = paragraphKey(words.join(""));
		const asked: string[] = [];
		const here = createHere(async (url) => {
			asked.push(url);
			return { version: 1, words: ["dhamma"], picks: { [key]: "dhammā 0.4,0.1" } };
		});
		assert.deepEqual(await here.at(words, 0), { word: "dhamma", sense: 4, nearby: false });
		assert.deepEqual(await here.at(words, 2), { word: "dhamma", sense: 1, nearby: false });
		assert.equal(await here.at(words, 1), null);
		assert.equal(await here.at([], -1), null);
		assert.deepEqual(asked, [`/padadipa/v1/here/${key.slice(0, 2)}.json`]);
	});
});

describe("picks from the glosses", () => {
	const entry = (pali: string, items: [label: string, gloss: string, at: [string, number][]][]) =>
		({
			norm: pali.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
			pali,
			labels: items.map(([label]) => label),
			kind: "term",
			status: "raw",
			related: [],
			dictionary: null,
			items: items.map(([label, gloss, at]) => ({
				id: gloss,
				origin: "automation",
				source: "tooltip",
				automationKey: gloss,
				gloss,
				label,
				occurrences: at.map(([id, n]) => ({ id, title: id, paragraphs: [n] })),
			})),
		}) as unknown as EncyclopediaEntry;
	const texts: Record<string, [string, string][]> = {
		mn1: [
			["the |good::welfare [attha]| of many", "bahuno janassa atthāya"],
			["|good::welfare [attha]| and |goal::end [attha]|", "atthañca atthañca"],
			["the |Dhamma::teaching [dhamma]|", "diṭṭheva dhamme dhammaṁ deseti"],
			["the |Dhamma::teaching [dhamma]| here and now", "dhammavinaye diṭṭheva dhamme"],
			["the |Dhamma::teaching [dhamma]| he taught", "dhammaṁ deseti"],
		],
	};
	const blocks = (id: string) =>
		new Map(
			(texts[id] ?? []).map(([english, pali], i) => [i, { english, pali, paragraph: i + 1 }]),
		);
	const pickIn = (picks: ReturnType<typeof createPicks>, n: number, form: string, nth = 0) => {
		const { words, picks: lines } = picks.lines();
		const found = readPick(lines.get(paragraphKey(texts.mn1[n - 1][1])) ?? "", form, nth);
		return found && [words[found[0]], found[1]];
	};
	const attha = entry("attha", [
		["good", "welfare [attha]", [["mn1", 1], ["mn1", 2]]],
		["goal", "end [attha]", [["mn1", 2]]],
	]);
	const dhamma = entry("dhamma", [
		["Dhamma", "teaching [dhamma]", [["mn1", 3], ["mn1", 4], ["mn1", 5]]],
	]);
	const own = { s: [["The teaching", ""], ["Here and now", ""]] } as unknown as Entry;
	const plain = { words: { dhamma: [["The teaching", "dhamma"]] } } as Parameters<
		ReturnType<typeof createPicks>["addWritten"]
	>[3];

	it("gives a gathered word the meaning glossed there", () => {
		const picks = createPicks(blocks);
		picks.addGathered(attha, "attha");
		assert.deepEqual(pickIn(picks, 1, "atthāya"), ["attha", 0]);
		assert.deepEqual(pickIn(picks, 2, "atthañca", 0), ["attha", 0]);
		assert.deepEqual(pickIn(picks, 2, "atthañca", 1), ["attha", 1]);
	});
	it("lets a set phrase settle a look-alike before a gloss or a rule does", () => {
		const picks = createPicks(blocks);
		const sati = { s: [["Mindfulness", ""], ["When there is", ""]] } as unknown as Entry;
		const pali = "aññā, sati vā upādisese anāgāmitā. Sati paccupaṭṭhitā.";
		const phrase: [string, string, string][] = [["sati", "When there is", "sati vā upādisese"]];
		picks.addPhrases(phrase, new Map([["sati", sati]]), [pali]);
		picks.addRules(
			{ version: 1, words: [["sati", ["Mindfulness"]]], picks: { [paragraphKey(pali)]: "sati 0.0" } },
			new Map([["sati", sati]]),
		);
		const line = picks.lines().picks.get(paragraphKey(pali)) ?? "";
		assert.deepEqual([readPick(line, "sati", 0)?.[1], readPick(line, "sati", 1)?.[1]], [1, 0]);
		assert.throws(() => picks.addPhrases(phrase, new Map(), []), /no such sense/);
	});
	it("carries a meaning glossed once through its discourse", () => {
		const sutta = {
			mn2: [
				["the |goal::end [attha]|", "atthaṁ passati"],
				["for that goal", "tassa atthassa"],
				["and so on", "atthaṁ ca"],
			],
			mn3: [["and so on", "atthaṁ ca"]],
		} as Record<string, [string, string][]>;
		const where = (key: string) =>
			new Set(Object.keys(sutta).filter((id) => sutta[id].some(([, p]) => paragraphKey(p) === key)));
		const picks = createPicks(
			(id) =>
				new Map((sutta[id] ?? []).map(([english, pali], i) => [i, { english, pali, paragraph: i + 1 }])),
			where,
		);
		picks.addGathered(
			entry("attha", [
				["good", "welfare [attha]", [["mn9", 1]]],
				["goal", "end [attha]", [["mn2", 1]]],
			]),
			"attha",
		);
		const { picks: lines } = picks.lines();
		const line = (p: string) => lines.get(paragraphKey(p));
		assert.match(line("atthaṁ passati") ?? "", /^atthaṁ 0\.\d$/);
		assert.match(line("tassa atthassa") ?? "", /^atthassa 0\.\d~$/);
		// This one also stands in a discourse that doesn't gloss it.
		assert.equal(line("atthaṁ ca"), undefined);
	});
	it("leaves a written word alone where the gloss may be for another use", () => {
		const picks = createPicks(blocks);
		picks.addWritten(dhamma, "dhamma", own, plain);
		assert.equal(pickIn(picks, 3, "dhamme"), null);
		assert.equal(pickIn(picks, 4, "dhamme"), null);
		assert.deepEqual(pickIn(picks, 5, "dhammaṁ"), ["dhamma", 0]);
	});
	it("puts a gloss before the rules, and tells where they differ", () => {
		const picks = createPicks(blocks);
		const key = (n: number) => paragraphKey(texts.mn1[n - 1][1]);
		const lost = picks.addRules(
			{
				version: 1,
				words: [["dhamma", ["Here and now", "The teaching", "Gone"]]],
				picks: { [key(5)]: "dhammaṁ 0.0", [key(3)]: "dhamme 0.0;dhammaṁ 0.1" },
			},
			new Map([["dhamma", own]]),
		);
		assert.deepEqual(lost, ["dhamma: Gone"]);
		picks.addWritten(dhamma, "dhamma", own, plain);
		assert.deepEqual(pickIn(picks, 5, "dhammaṁ"), ["dhamma", 0]);
		assert.deepEqual(pickIn(picks, 3, "dhamme"), ["dhamma", 1]);
		assert.deepEqual(pickIn(picks, 3, "dhammaṁ"), ["dhamma", 0]);
		assert.deepEqual(
			picks.disagreements.map(({ where, form, gloss, rules }) => [where, form, gloss, rules])[0],
			["mn1#5", "dhammaṁ", 0, 1],
		);
	});
	it("takes a gloss for a sense only where a rule says so", () => {
		assert.equal(senseOfGloss(own, plain.words.dhamma, "Dhamma", "x"), 0);
		assert.equal(senseOfGloss(own, plain.words.dhamma, "phenomena", "x"), -1);
		assert.equal(senseOfGloss(own, undefined, "Dhamma", "x"), -1);
	});
	it("names only senses the written entries have", () => {
		const dir = new URL("../../data/padadipa/", import.meta.url);
		const read = (name: string) => JSON.parse(readFileSync(new URL(name, dir), "utf8"));
		const words: Record<string, Entry> = Object.assign(
			{},
			...readdirSync(dir)
				.filter((name) => /^(?:pilot|batch-.+)\.json$/.test(name))
				.map((name) => read(name).words),
		);
		const named = [
			...Object.entries(read("gloss-senses.json").words as typeof plain.words).flatMap(
				([word, rules]) => rules.map(([sense]) => [word, sense]),
			),
			...(read("picks.json").words as [string, string[]][]).flatMap(([word, senses]) =>
				senses.map((sense) => [word, sense]),
			),
		];
		for (const [word, sense] of named)
			assert.ok(words[word]?.s?.some(([name]) => name === sense), `${word}: ${sense}`);
	});
});
