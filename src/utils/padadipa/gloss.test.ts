import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EncyclopediaEntry } from "../../types/encyclopedia";
import { createEntries, type Entry, type Gloss, type Look, type PadadipaData } from "./entries";
import { pageAbout, sharedNames } from "./gathered";
import { glossSense, otherSenses, readGloss, wordsOfTerm } from "./gloss";
import { createViews, glossAlone } from "./views";
import type { WordIndex } from "./wordFiles";
import { createWords } from "./words";

const gloss = (name: string, text: string, html = text): Gloss => ({ name, text, html });

describe("a gloss on the page", () => {
	it("gives up the Pāli in the brackets at its end", () => {
		assert.deepEqual(readGloss("wanting, lit. thirst [taṇhā]", "craving,"), {
			head: "taṇhā",
			terms: ["taṇhā"],
			gloss: gloss("craving", "wanting, lit. thirst"),
		});
		assert.deepEqual(readGloss("calm and insight [samatha, vipassanā]", "both").terms, [
			"samatha",
			"vipassanā",
		]);
	});

	it("keeps its English as the headword where it names no Pāli", () => {
		const { head, terms, gloss: said } = readGloss("a unit of distance", "league");
		assert.deepEqual([head, terms, said.name], ["league", [], ""]);
	});

	it("keeps its links, and reads without them", () => {
		const html = 'see <a href="/mn10" class="tooltip-link">MN 10</a> &amp; on';
		const { gloss: said } = readGloss(`${html} [sati]`, "mindfulness");
		assert.equal(said.html, html);
		assert.equal(said.text, "see MN 10 & on");
	});

	it("can write a Pāli ending or an English plural", () => {
		assert.ok(wordsOfTerm("devas").includes("deva"));
		assert.ok(wordsOfTerm("abhiññāya").includes("abhiññā"));
		assert.deepEqual(wordsOfTerm("manasi karoti"), ["manasi karoti"]);
	});
});

const gathered = {
	from: "glosses",
	s: [
		["teaching", "doctrine, truth"],
		["mental qualities", "traits of the mind, wholesome or not"],
		["mental states", "traits of the mind"],
		["nature", "law, rule"],
	],
} as unknown as Entry;

describe("the senses of a glossed word", () => {
	it("are matched by what the gloss says, then by its name", () => {
		assert.equal(glossSense(gathered, undefined, gloss("rules", "law, rule")), 3);
		assert.equal(glossSense(gathered, undefined, gloss("Teaching", "another wording")), 0);
		assert.equal(glossSense(gathered, undefined, gloss("phenomena", "things")), -1);
	});

	it("are named beside it only when they add something", () => {
		const here = gloss("mental qualities", "traits of the mind, wholesome or not");
		assert.deepEqual(otherSenses(gathered, here, 1), ["teaching", "nature"]);
	});
});

const entry = (pali: string, related: EncyclopediaEntry["related"]) =>
	({ norm: pali, pali, related }) as EncyclopediaEntry;
const person = (slug: string, title: string) => ({ slug, title, kind: "person" as const });

describe("the page on a word", () => {
	it("is its quality or topic before a person", () => {
		const both = [person("x", "Venerable Sati"), { slug: "mindfulness", title: "Mindfulness", kind: "quality" as const }];
		assert.deepEqual(pageAbout(entry("sati", both), new Set()), ["mindfulness", "Mindfulness"]);
	});

	it("is a person's only when the word is their name, and theirs alone", () => {
		const sariputta = entry("sāriputta", [person("sariputta", "Venerable Sāriputta")]);
		const kasi = entry("kāsi", [person("kiki", "King Kikī of Kāsi")]);
		const mahanama = entry("mahānāma", [
			person("mahanama-the-licchavi", "Mahānāma the Licchavi"),
			person("mahanama-the-sakyan", "Mahānāma the Sakyan"),
		]);
		const shared = sharedNames([sariputta, kasi, mahanama]);
		assert.deepEqual(pageAbout(sariputta, shared), ["sariputta", "Venerable Sāriputta", "person"]);
		assert.equal(pageAbout(kasi, shared), undefined);
		assert.equal(pageAbout(mahanama, shared), undefined);
	});
});

describe("the word a gloss names", () => {
	const index: WordIndex = {
		version: 1,
		words: [
			["atthi", "atthi", "there is", 1, "santi"],
			["santi", "santi", "peace", 0],
			["tanhakkhaya", "taṇhākkhaya", "ending of craving", 0],
		],
	};
	it("is the word itself before a form of another", async () => {
		const words = createWords(async () => index);
		await words.load();
		assert.equal(words.glossed("santi")?.[1], "santi");
		assert.equal(words.glossed("taṇhakkhaya")?.[1], "taṇhākkhaya");
		assert.equal(words.glossed("unknown"), null);
	});
});

describe("an English word's view", () => {
	const word = {
		...gathered,
		n: 4,
		d: 3,
		at: [],
		r: [["a", "one"], ["b", "two"], ["c", "three"], ["d", "four"]],
	} as unknown as Entry;
	const data = { version: 1, passages: [], words: { dhamma: word }, names: {} } as unknown as PadadipaData;
	const views = createViews(createEntries(data));
	const look: Look = {
		id: "dhamma",
		entry: word,
		head: "dhammā",
		form: "dhamma",
		p: -1,
		i: -1,
		sense: 1,
		gloss: gloss("mental qualities", "traits of the mind, wholesome or not"),
		about: ["nature-of-things", "Nature of things"],
	} as Look;

	it("leads with the gloss, then what the entry adds", () => {
		const html = views.short(look, null);
		const order = ["dhammā", "Mental qualities", "Traits of the mind", "Other senses", "Related words", "/on/nature-of-things", 'data-pd="more"'];
		const at = order.map((x) => html.indexOf(x));
		assert.ok(at.every((x) => x >= 0), JSON.stringify(at));
		assert.deepEqual(at, [...at].sort((a, b) => a - b));
		assert.ok(!html.includes('data-pd-word="d"'), "three related words at most");
	});

	it("opens in full on the same meaning, and goes back to less", () => {
		const html = views.full(look, null);
		assert.match(html, /Meaning here/);
		assert.match(html, /Mental qualities/);
		assert.match(html, /Read about Nature of things/);
		assert.match(html, /data-pd="less"/);
	});

	it("leaves the Pāli word's own view as it was", () => {
		const html = views.short({ ...look, gloss: undefined }, null);
		assert.ok(!html.includes("pd-beside"));
	});

	it("shows the gloss alone without an entry, and no way to more", () => {
		const html = glossAlone("league", gloss("", "a <unit>", "a &lt;unit&gt;"), false);
		assert.ok(!html.includes('data-pd="more"'));
		assert.ok(!html.includes("<unit>"));
	});
});
