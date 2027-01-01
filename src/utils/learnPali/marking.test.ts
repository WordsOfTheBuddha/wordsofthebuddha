import assert from "node:assert/strict";
import { test } from "node:test";
import { SEEDS, recallItems } from "../../data/learnPali";
import { READING_QUESTIONS } from "../../data/learnPali/readingQuestions";
import type { LearnPaliItem } from "../../data/learnPali/types";
import { compareLine, endingChange, isItemCorrect, isNotWord, isSmallWord, judgeLine, turningPiece } from "./normalize";
import { wholeRecall } from "./parts";
import { answerLine, isNearlyAll } from "./question";

const allRecall = SEEDS.flatMap(recallItems);
const line = (id: string) => allRecall.find((item) => item.id === id)!;
const fill = (answer: string, before = "", after = "") =>
	({ id: "x", kind: "cloze", skill: "form", prompt: "?", hints: [], explanation: "!", grammarRuleIds: [], before, after, answers: [answer], display: answer }) as LearnPaliItem;

const PATH = "ayameva ariyo atthangiko maggo, seyyathidam sammaditthi sammasankappo sammavaca sammakammanto sammaajivo sammavayamo sammasati sammasamadhi";

test("a small word too many is shown and never counts against a line", () => {
	const path = line("eightfold-path-recall-1");
	const typed = "Ayameva kho ariyo aṭṭhangiko maggo, seyyathidam, sammādiṭṭhi, sammāsaṅkappo, sammāvācā, sammākammanto sammāājīvo sammāvāyāmo sammāsati sammāsamādhi";
	assert.ok(isItemCorrect(path, typed));
	assert.ok(!isNearlyAll(path, typed), "nothing to put straight");
	assert.match(answerLine(path, typed), /You added <span lang="pi">kho<\/span>/);
	// In a short line too, where any other word too many is one in ten or more.
	const root = line("desire-the-root-recall-1");
	assert.ok(isItemCorrect(root, "chando kho hi mulam dukkhassa"));
	assert.ok(!isItemCorrect(root, "chando eva hi mulam dukkhassa"));
	assert.ok(!isItemCorrect(root, "chando mulam dukkhassa"), "the line has hi, so leaving it out is a slip");
});

test("more than nine words in ten right is enough, and what is off is still shown", () => {
	const path = line("eightfold-path-recall-1");
	assert.ok(isItemCorrect(path, PATH) && !isNearlyAll(path, PATH));
	for (const [typed, shown] of [
		[PATH.replace("maggo", "maggam"), /Yours, -aṁ, is for what the action reaches/],
		[`${PATH} buddho`, /Not in this line: <span lang="pi">buddho/],
	] as const) {
		assert.ok(isItemCorrect(path, typed), typed);
		assert.ok(isNearlyAll(path, typed), typed);
		assert.match(answerLine(path, typed), shown);
	}
	// Two of thirteen are too many, and half a line is no line.
	assert.ok(!isItemCorrect(path, PATH.replace("maggo", "maggam").replace("ariyo", "ariyam")));
	assert.ok(!isItemCorrect(path, "ayameva kho ariyo atthangiko maggo seyyathidam sammaditthi sammasankappo sammavaca"));
	// Ten words with one off is nine in ten, not more.
	const ten = PATH.split(" ").slice(0, 10).join(" ");
	assert.ok(!judgeLine(compareLine(ten, ten.replace("maggo", "maggam"))).right);
});

test("a line isn’t right without each of its main words, however long it is", () => {
	const path = line("eightfold-path-recall-1");
	assert.ok(!isItemCorrect(path, PATH.replace("sammavaca ", "")));
	assert.match(answerLine(path, PATH.replace("sammavaca ", "")), /one of the line’s main words/);
	// Every main word of every line and of every whole passage.
	for (const item of [...allRecall, ...SEEDS.map(wholeRecall)]) {
		const words = item.line.split(/[\s—]+/).filter((word) => /\p{L}/u.test(word));
		words.forEach((word, at) => {
			const without = words.filter((_, index) => index !== at).join(" ");
			if (!isSmallWord(word)) assert.ok(!isItemCorrect(item, without), `${item.id} without ${word}`);
		});
	}
});

test("a small word left out of a long line is a slip", () => {
	const truth = line("cessation-truth-recall-1");
	for (const word of ["kho ", "pana, ", "bhikkhave, "]) {
		const typed = truth.line.replace(word, "");
		assert.ok(isItemCorrect(truth, typed) && isNearlyAll(truth, typed), word);
	}
	assert.ok(!isItemCorrect(truth, truth.line.replace("kho pana, bhikkhave, ", "")), "three are too many");
	assert.ok(!isItemCorrect(line("desire-the-root-recall-1"), "chando mulam dukkhassa"), "and a short line has no room for one");
});

test("another word of the course is never a slip of one letter", () => {
	for (const [answer, typed] of [["soko", "loko"], ["cāgo", "rāgo"], ["jāyatī", "jānāti"], ["maggaṁ", "saggaṁ"], ["taṇhā", "tathā"], ["saññā", "paññā"]])
		assert.ok(!isItemCorrect(fill(answer), typed), `${answer} ${typed}`);
	assert.ok(isItemCorrect(fill("dukkhaṁ"), "dukhaṁ"), "the same word, as a verse has it");
	const seen = line("only-the-seen-recall-1");
	assert.ok(!isItemCorrect(seen, seen.line.replace("sutamattaṁ", "mutamattaṁ")));
	const fire = line("all-ablaze-recall-a");
	assert.ok(fire.line.split(/\s+/).length > 10);
	assert.ok(!isItemCorrect(fire, fire.line.replace("rūpā", "vedanā")));
});

test("a “not” that comes or goes is never made up for by the rest", () => {
	const fourth = line("fourth-assurance-recall-1");
	assert.ok(isItemCorrect(fourth, fourth.line));
	const without = fourth.line.replace(" na ", " ");
	assert.ok(judgeLine(compareLine(fourth.line, without)).lost && !isItemCorrect(fourth, without));
	assert.match(answerLine(fourth, without), /isn’t right without it/);
	const path = line("eightfold-path-recall-1");
	assert.ok(!isItemCorrect(path, PATH.replace("ariyo", "na ariyo")));

	// Every one of them, in every line of the course.
	for (const item of allRecall) {
		const words = item.line.split(/\s+/);
		words.forEach((word, at) => {
			if (!isNotWord(word) || (isNotWord(words[at - 1] ?? "") && words[at - 1] === word)) return;
			assert.ok(!isItemCorrect(item, words.filter((_, index) => index !== at).join(" ")), `${item.id} without ${word}`);
		});
		for (let at = 1; at < words.length; at++) {
			const more = [...words.slice(0, at), "na", ...words.slice(at)].join(" ");
			// Atthi with na before it is natthi, and that is what some lines have.
			if (/^natthi/i.test(words[at] ?? "")) continue;
			assert.ok(!isItemCorrect(item, more), `${item.id} with one more na: ${more}`);
		}
	}
});

test("a word turned into its opposite is not a slip of one letter", () => {
	for (const [one, other] of [
		["natthi", "atthi"], ["kusalā", "akusalā"], ["hitāya", "ahitāya"], ["appamādo", "pamādo"], ["anattā", "attā"],
		["sukhaṁ", "dukkhaṁ"], ["sugatiṁ", "duggatiṁ"], ["sampayogo", "vippayogo"], ["sāvajjā", "anavajjā"], ["sammādiṭṭhi", "micchādiṭṭhi"],
	]) {
		assert.ok(turningPiece(one, other) && turningPiece(other, one), `${one} ${other}`);
		assert.ok(!isItemCorrect(fill(one), other) && !isItemCorrect(fill(other), one), `${one} ${other}`);
	}
	const assurance = line("first-assurance-recall-a");
	assert.ok(!isItemCorrect(assurance, assurance.line.replace("atthi", "natthi")));
	const second = line("second-assurance-recall-1");
	assert.ok(!isItemCorrect(second, second.line.replace("natthi", "atthi")));
	const parted = line("dukkha-truth-recall-b");
	assert.ok(!isItemCorrect(parted, parted.line.replace("vippayogo", "sampayogo")));
	// A first letter left out of a word that has no “not” in it stays a slip.
	for (const [answer, typed] of [["ariyo", "riyo"], ["ādittaṁ", "dittam"], ["anussavena", "nussavena"], ["adhigato", "dhigato"]])
		assert.ok(isItemCorrect(fill(answer), typed), typed);
});

test("another word in place of the right one is not made up for either", () => {
	const second = line("second-assurance-recall-1");
	assert.ok(second.line.split(/\s+/).length > 20);
	assert.ok(!isItemCorrect(second, second.line.replace("loko", "buddho")));
	assert.ok(!isItemCorrect(second, second.line.replace("phalaṁ", "saraṇaṁ")));
	assert.ok(isItemCorrect(second, second.line.replace("loko", "lokaṁ")), "the same word with another ending is");
});

test("a wrong ending is told apart from the one the line needs", () => {
	const doubt = fill("kaṅkhituṁ", "Alañhi vo, kālāmā, ", " alaṁ vicikicchituṁ.");
	assert.ok(!isItemCorrect(doubt, "kankhanīya"));
	assert.match(
		answerLine(doubt, "kankhanīya"),
		/Only the ending differs\. Yours, -anīya, says “to be done, should be done”\. This line needs -tuṁ, which says “to do”\./,
	);
	const shown = (answer: string, typed: string) => {
		const change = endingChange(answer, typed);
		return change && `${change.answer.shown} ${change.typed.shown}`;
	};
	for (const [answer, typed, both] of [
		["kaṅkhituṁ", "kankhati", "-tuṁ -ti"],
		["viditvā", "viditum", "-tvā -tuṁ"],
		["desemi", "desema", "-mi -ma"],
		["bhāvaye", "bhaveti", "-e -ti"],
		["maggo", "maggaṁ", "-o -aṁ"],
		["dukkhassa", "dukkhanam", "-assa -ānaṁ"],
		["ponobbhavikā", "ponobbhaviko", "-ā -o"],
		// The letters -ānaṁ end both, but only one of them says “of several”.
		["nibbānaṁ", "nibbanassa", "-aṁ -assa"],
		// A noun in -ti says nothing of who does it.
		["vimutti", "vimuttim", "-i -iṁ"],
	]) assert.equal(shown(answer, typed), both, `${answer} ${typed}`);
	// Where the letters would mislead, nothing is said of the endings.
	for (const [answer, typed] of [
		["cakkhunā", "cakkhuno"], ["cetasā", "cetaso"], ["attanā", "attano"], ["bhaṇati", "bhavanti"], ["samuṭṭhāya", "samutthena"], ["passato", "passati"], ["dukkhassa", "maggo"],
	]) assert.equal(endingChange(answer, typed), null, `${answer} ${typed}`);
});

test("a question with several answers does not open by asking for one", () => {
	const all = [...SEEDS.flatMap(({ items }) => items), ...Object.values(READING_QUESTIONS).flat()];
	for (const item of all) {
		if (!(item.kind === "tap" || item.kind === "multi") || item.correct.length < 2) continue;
		assert.doesNotMatch(item.prompt.replace(/“[^”]*”/g, ""), /\?\s+\S/, `${item.id}: ${item.prompt}`);
	}
});
