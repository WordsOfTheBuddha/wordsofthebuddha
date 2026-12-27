import assert from "node:assert/strict";
import { test } from "node:test";
import { SEEDS, getSeed, recallItems } from "../../data/learnPali";
import { SEEDS as WRITTEN_SEEDS } from "../../data/learnPali/seeds";
import { hear, soundsOf, toRoman } from "./recite";
import { LEARNERS, VISITORS, VISITOR_PASSAGE, leftOf } from "./reciteLimit";

const PATH =
	"Ayameva ariyo aṭṭhaṅgiko maggo, seyyathidaṁ— sammādiṭṭhi sammāsaṅkappo sammāvācā sammākammanto sammāājīvo sammāvāyāmo sammāsati sammāsamādhi.";
const missing = (heard: string, passage = PATH) =>
	hear(passage, heard).words.filter(({ status }) => status === "unheard").map(({ word }) => word);

test("Devanagari and Sinhala are read as Roman letters", () => {
	assert.equal(toRoman("सम्मादिट्ठि"), "sammaditthi");
	assert.equal(toRoman("අනිච්චා"), "anicca");
	assert.equal(soundsOf("सब्बे धम्मा अनत्ता"), soundsOf("Sabbe dhammā anattā"));
	assert.equal(soundsOf("සබ්බේ ධම්මා අනත්තා"), soundsOf("Sabbe dhammā anattā"));
});

test("the passage itself is heard whole", () => {
	assert.equal(hear(PATH, PATH).verdict, "whole");
});

test("rough spelling and words run together are not faults", () => {
	const rough =
		"aya meva ariyo atangiko mago seyatidam samaditi samasankapo samavacha samakamanto sama ajivo samavayamo samasati samasamadi";
	assert.deepEqual(missing(rough), []);
	assert.equal(hear(PATH, rough).verdict, "whole");
});

test("a word left out is named, and only that word", () => {
	assert.deepEqual(missing(PATH.replace("sammāvācā ", "")), ["sammāvācā"]);
	assert.deepEqual(missing(PATH.replace("sammāsati ", "")), ["sammāsati"]);
});

test("starting again is not a fault", () => {
	assert.deepEqual(missing(`ayameva ariyo ayameva ariyo ${PATH}`), []);
	assert.deepEqual(missing(PATH.replace("sammāvācā", "sammāvācā sammā sammāvācā")), []);
});

test("noise says nothing about single words", () => {
	assert.equal(hear(PATH, "hello hello is this thing on").verdict, "unclear");
	assert.equal(hear(PATH, "").verdict, "unclear");
});

test("stopping early is told apart from a recording that can't be followed", () => {
	const early = hear(PATH, "ayameva ariyo aṭṭhaṅgiko maggo");
	assert.equal(early.verdict, "gaps");
	assert.deepEqual(early.words.map(({ status }) => status === "heard"), [...Array(4).fill(true), ...Array(9).fill(false)]);
	assert.deepEqual(missing("saṅkhittena dukkhā", "saṅkhittena pañcupādānakkhandhā dukkhā."), ["pañcupādānakkhandhā"]);
	assert.equal(hear("saṅkhittena pañcupādānakkhandhā dukkhā.", "saṅkhittena dukkhā").verdict, "gaps");
	assert.equal(hear(PATH, "appamādo amatapadaṁ pamādo maccuno padaṁ").verdict, "unclear");
});

test("another passage of the course is never taken for this one", () => {
	for (const seed of SEEDS) {
		for (const other of SEEDS) {
			if (seed === other) continue;
			assert.notEqual(hear(seed.pali, other.pali).verdict, "whole", `${other.id} said for ${seed.id}`);
		}
	}
	assert.equal(hear(getSeed("desire-the-root")!.pali, PATH).verdict, "unclear");
});

test("another word in its place is named, with what was heard", () => {
	const said = (from: string, to: string) =>
		hear(PATH, PATH.replace(from, to)).words.filter(({ status }) => status === "other").map(({ word, instead }) => [word, instead]);
	assert.deepEqual(said("sammāvācā", "sammāñāṇaṁ"), [["sammāvācā", "sammāñāṇaṁ"]]);
	assert.deepEqual(said("ariyo", "dukkho"), [["ariyo", "dukkho"]]);
	assert.deepEqual(said("sammāvācā", "samavacha"), []);
});

test("a small change is not let through", () => {
	const line = "saṅkhittena pañcupādānakkhandhā dukkhā.";
	const told = (heard: string) => hear(line, heard).words.map(({ status, instead }) => instead ?? status);
	// Two of these passed as the line itself when it was first tried, and the third was called unclear.
	assert.deepEqual(told("saṅkhittena pañcupādānakkhandhā sukhā"), ["heard", "heard", "sukhā"]);
	assert.deepEqual(told("saṅkhitte pañcupādānakkhandhā dukkhā"), ["saṅkhitte", "heard", "heard"]);
	assert.deepEqual(told("saṅkhi pañcupā dukkhā"), ["saṅkhi", "pañcupā", "heard"]);
	assert.deepEqual(told("dukkhā"), ["unheard", "unheard", "heard"]);
	assert.equal(hear(line, "saṅkhi pañcupā dukkhā").verdict, "gaps");
	for (const other of ["dukkhaṁ", "dukkho", "rukkhā"]) assert.deepEqual(told(`saṅkhittena pañcupādānakkhandhā ${other}`), ["heard", "heard", other]);
	assert.deepEqual(told("saṅkhittena pañca upādāna khandhā dukkhā"), ["heard", "heard", "heard"]);
});

test("checks stop at a person's limit, and at the limit for everyone", () => {
	for (const limits of [LEARNERS, VISITORS]) {
		assert.equal(leftOf({ own: 0, all: 0 }, limits), limits.own);
		assert.equal(leftOf({ own: limits.own, all: limits.own }, limits), 0);
		assert.equal(leftOf({ own: 0, all: limits.all - 1 }, limits), 1);
		assert.equal(leftOf({ own: 0, all: limits.all + 1 }, limits), 0);
	}
	assert.ok(getSeed(VISITOR_PASSAGE));
});

// Drafts too, so that a grove's passages are tried before it opens.
test("every line the course asks for can be told apart from its passage", () => {
	for (const seed of WRITTEN_SEEDS) {
		for (const { line, passage } of [{ line: seed.pali, passage: seed.pali }, ...recallItems(seed)]) {
			assert.equal(hear(line, line, passage).verdict, "whole", seed.id);
			assert.equal(hear(line, seed.pali, passage).verdict, "whole", `${seed.id}: the whole passage said for a part`);
		}
	}
});

/** A part of a passage, and what is marked in it when the passage is said with one change. */
const partOf = (seedId: string, partId: string) => {
	const seed = WRITTEN_SEEDS.find(({ id }) => id === seedId)!;
	const { line, passage } = recallItems(seed).find(({ id }) => id.endsWith(`-recall-${partId}`))!;
	return (from = "", to = "") => {
		assert.ok(passage.includes(from), from);
		return hear(line, passage.replace(from, to), passage).words.filter(({ status }) => status !== "heard").map(({ word, status, instead }) => [word, instead ?? status]);
	};
};

test("a short word of the next part is not taken for the end of a long one", () => {
	for (const part of ["a", "b", "c"]) assert.deepEqual(partOf("what-not-to-go-by", part)(), []);
	for (const part of ["a", "b"]) assert.deepEqual(partOf("know-for-yourselves", part)(), []);
});

test("a gap in the part is still a gap when the whole passage is said", () => {
	const reasoned = partOf("what-not-to-go-by", "b");
	assert.deepEqual(reasoned("mā nayahetu, "), [["mā", "unheard"], ["nayahetu,", "unheard"]]);
	assert.deepEqual(reasoned("nayahetu", "gacchāmi"), [["nayahetu,", "gacchāmi"]]);
	// The “mā” of another part does not stand in for the one that was left out here.
	assert.deepEqual(reasoned("mā takkahetu", "takkahetu"), [["mā", "unheard"]]);
	assert.deepEqual(partOf("know-for-yourselves", "a")("viññuppasatthā", "viññuppasattho"), [["viññuppasatthā,", "viññuppasattho"]]);
	// A gap elsewhere in the passage is not a gap in the part that was asked for.
	assert.deepEqual(reasoned("mā itikirāya, "), []);
});

test("one part said alone is marked by the line alone", () => {
	for (const seed of WRITTEN_SEEDS) {
		for (const { line, passage } of recallItems(seed)) {
			const words = line.split(/\s+/);
			for (const said of [words.slice(1), words.slice(0, -1), [...words.slice(0, 2), ...words.slice(1)]]) {
				assert.deepEqual(hear(line, said.join(" "), passage), hear(line, said.join(" ")), `${seed.id}: ${said.join(" ")}`);
			}
		}
	}
});
