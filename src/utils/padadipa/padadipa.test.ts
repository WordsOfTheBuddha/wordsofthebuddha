import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";
import { createEntries, formKey, type PadadipaData } from "./entries";
import {
	padadipaNoteBody,
	padadipaNoteTitle,
	parsePadadipaNote,
} from "./note";
import { createSearch } from "./search";
import { createViews, esc } from "./views";

const data = JSON.parse(
	readFileSync(
		new URL("../../data/padadipa/pilot.json", import.meta.url),
		"utf8",
	),
) as PadadipaData;
const entries = createEntries(data);
const views = createViews(entries);
const search = createSearch(entries);

/** A tap on the `n`th word of a line of Pāli. */
function tap(line: string, word: string) {
	// The site gives a dash its own span, so it parts two words
	const row = line.split(/[\s—–]+/);
	const at = row.findIndex((w) => formKey(w) === formKey(word));
	assert.ok(at >= 0, `${word} is in the line`);
	return entries.find(row[at], row, at);
}

/** A quoted passage can also hold words from the batch files. */
const dir = new URL("../../data/padadipa/", import.meta.url);
const written: PadadipaData["words"] = Object.assign(
	{},
	...readdirSync(dir)
		.filter((name) => /^(?:pilot|batch-.+)\.json$/.test(name))
		.map((name) => JSON.parse(readFileSync(new URL(name, dir), "utf8")).words),
);

describe("the entries", () => {
	it("place every word where the passage has it", () => {
		for (const P of data.passages) {
			for (const [start, end, clause, id, sense] of P.k) {
				assert.match(P.pa.slice(start, end), /^\p{L}[\p{L}\p{M}’'-]*$/u, P.id);
				assert.ok(P.c[clause], `${P.id} has clause ${clause}`);
				if (!id) continue;
				assert.ok(written[id], `${id} has an entry`);
				if (sense >= 0 && written[id].s) {
					assert.ok(written[id].s![sense], `${id} has sense ${sense}`);
				}
			}
		}
	});

	it("can all be drawn, short and full, at every place they are used", () => {
		for (const [p, P] of data.passages.entries()) {
			for (const i of P.k.keys()) {
				const look = entries.lookAt(p, i);
				if (!look) continue;
				const drawn =
					views.short(look, null) +
					(look.entry.one ? "" : views.full(look, "sati"));
				assert.doesNotMatch(drawn, /undefined|null|NaN|\[object/, P.id);
			}
		}
		for (const id of Object.keys(data.words)) {
			const look = entries.lookId(id);
			if (look) assert.doesNotMatch(views.short(look, null), /undefined|NaN/);
		}
	});

	it("give the meaning that fits the passage", () => {
		const phrase =
			"diṭṭheva dhamme dukkhassantakaro bhavissatīti—netaṁ ṭhānaṁ vijjati.";
		const here = tap(phrase, "dhamme");
		assert.equal(here?.id, "dhamma");
		assert.equal(here?.entry.s?.[here.sense][0], "Here and now");
	});

	it("see through a closing quote inside a word", () => {
		const here = tap("ānando diṭṭheva dhamme parinibbāyissatī”ti.", "dhamme");
		assert.equal(here?.entry.s?.[here.sense][0], "Here and now");
		assert.equal(entries.find("dhammo”ti")?.id, "dhamma");
	});

	it("say so when the phrase shown is from another discourse", () => {
		const near = tap("yathāhaṁ bhagavatā dhammaṁ desitaṁ ājānāmi yatheva", "dhammaṁ");
		assert.equal(near?.entry.s?.[near.sense][0], "The Buddha’s teaching");
		assert.equal(near?.elsewhere, true);
		const short = views.short(near!, null);
		assert.match(short, /For example, in <a href="\/[^"]+">[^<]+<\/a>:<\/p><p class="pd-pali"/);
		assert.match(short, /Meaning here, by the words around it/);
		const P = data.passages[0];
		assert.equal(tap(P.pa, P.pa.slice(P.k[0][0], P.k[0][1]))?.elsewhere ?? false, false);
	});

	it("name the source before each quote, and keep the label with its sense", () => {
		const alone = { ...entries.find("dhammo")!, sense: 0 };
		const full = views.full(alone, null);
		assert.match(full, /teaching<\/strong> <span class="pd-here">Meaning here<\/span><\/span>/);
		assert.equal(full.match(/pd-here/g)?.length, 1);
		// Every quote among the senses follows a line that says where it's from.
		const senses = full.split('class="pd-sense"').slice(1);
		for (const sense of senses)
			for (const before of sense.split('<p class="pd-pali"').slice(0, -1))
				assert.match(before, /For example, in <a href="\/[^"]+">[^<]+<\/a>:<\/p>$/);
		const there = createViews(entries, () => data.passages[alone.entry.s![0][2]![0]].id.split("~")[0]);
		assert.match(there.full(alone, null), /For example, in this discourse, <a/);
		assert.match(views.full({ ...alone, usual: true }, null), />Usual meaning</);
		const open = views.full({ ...alone, sense: -1, open: true }, null);
		assert.match(open, /don’t settle which one is the meaning here/);
		assert.doesNotMatch(open, /pd-here/);
	});

	it("give the overall meaning when no passage is recognized", () => {
		const alone = entries.find("dhammo");
		assert.equal(alone?.id, "dhamma");
		assert.equal(alone?.sense, -1);
	});

	it("leave other words to the dictionaries", () => {
		assert.equal(entries.find("jhānaṁ"), null);
		assert.equal(entries.find("aggaḷa"), null, "left to DPD on purpose");
	});

	it("follow DPD to a headword only when it names a single one", () => {
		assert.equal(
			entries.findByLemma("dhammesupi", [
				{ lemma: "dhamma 1.01" },
				{ lemma: "dhamma 2" },
			])?.id,
			"dhamma",
		);
		assert.equal(
			entries.findByLemma("sate", [{ lemma: "sati 1" }, { lemma: "santa 2" }]),
			null,
		);
	});
});

describe("the word search", () => {
	const first = (typed: string) => search(typed).hits[0]?.id;
	it("needs no accents and takes any form or common spelling", () => {
		assert.equal(first("sankhara"), "saṅkhāra");
		assert.equal(first("samkhara"), "saṅkhāra");
		assert.equal(first("dharma"), "dhamma");
		assert.equal(first("bhikkhave"), "bhikkhu");
		assert.equal(first("dhammesu"), "dhamma");
	});
	it("finds a word by its English meaning", () => {
		assert.ok(search("mindfulness").hits.some((h) => h.id === "sati"));
	});
	it("says when it only has something close, or nothing", () => {
		assert.deepEqual(search("zzzz"), { hits: [], exact: false, near: false });
		assert.equal(search("  ").hits.length, 0);
		assert.doesNotThrow(() => search("(a[b*"));
	});
});

describe("a reader's note", () => {
	const report = { type: "report", word: "dhammo", about: "sense" };
	it("can be ticks alone, with no agreement", () => {
		const note = parsePadadipaNote({ ...report, ticked: ["Thing, SN 1.1"] });
		assert.ok(note.ok);
		assert.match(
			padadipaNoteBody(note.value, "https://www.wordsofthebuddha.org/mn22"),
			/no agreement was needed/,
		);
	});
	it("needs something to go on", () => {
		assert.equal(parsePadadipaNote(report).ok, false);
		assert.equal(parsePadadipaNote({ type: "word", word: " " }).ok, false);
		assert.equal(parsePadadipaNote(null).ok, false);
	});
	it("needs the agreement for the reader's own wording", () => {
		const own = { ...report, text: "It can also mean nature." };
		assert.equal(parsePadadipaNote(own).ok, false);
		assert.equal(parsePadadipaNote({ ...own, agreed: "yes" }).ok, false);
		const note = parsePadadipaNote({ ...own, agreed: true, name: "Mettā" });
		assert.ok(note.ok);
		const body = padadipaNoteBody(note.value, "https://x.test/mn22");
		assert.match(body, /agreed to publish it under \[CC BY 4\.0\]/);
		assert.match(body, /may be used for credit/);
		assert.equal(
			padadipaNoteTitle(note.value),
			"Padadīpa: dhammo (a missing meaning)",
		);
	});
	it("asks for a missing word, with or without a suggestion", () => {
		const ask = parsePadadipaNote({ type: "word", word: "jhāna", where: "MN 39" });
		assert.ok(ask.ok);
		assert.equal(padadipaNoteTitle(ask.value), "Padadīpa: please add jhāna");
		const own = { type: "word", word: "jhāna", meaning: "deep stillness" };
		assert.equal(parsePadadipaNote(own).ok, false);
		assert.equal(parsePadadipaNote({ ...own, agreed: true }).ok, true);
	});
	it("takes no links, and can't mention or format anything on GitHub", () => {
		assert.equal(
			parsePadadipaNote({
				...report,
				text: "see https://spam.example",
				agreed: true,
			}).ok,
			false,
		);
		const note = parsePadadipaNote({
			type: "word",
			word: "@someone #1",
			where: "``` @someone",
		});
		assert.ok(note.ok);
		assert.doesNotMatch(padadipaNoteTitle(note.value), /[@#]/);
		const body = padadipaNoteBody(note.value, "https://x.test/");
		assert.equal(body.split("```").length % 2, 1, "every fence is closed");
	});
	it("is escaped where the drawer shows it", () => {
		assert.equal(esc(`<img src=x>"`), "&#60;img src=x&#62;&#34;");
	});
});
