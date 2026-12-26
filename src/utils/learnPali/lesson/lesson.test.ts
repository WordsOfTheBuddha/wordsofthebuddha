import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { OWN_WORDS, PARTS, REVIEW_MEANING, REVIEW_RECALL, REVIEW_TYPE } from "../../../data/learnPali/secondTruth";
import { compareLine, endingSlip, isCorrect } from "./grade";
import { emptyRecord, finishOwnWords, finishPart, finishReview, noteAttempt, parseRecord, type LearningRecord } from "./record";
import { nextStep, streamLevel, treeState } from "./rules";
import { buildSteps } from "./session";
import { DEFAULT_SETTINGS as S } from "./settings";

const DAY = 86_400_000;
const start = new Date(2027, 0, 1, 9).getTime();
const on = (day: number) => start + (day - 1) * DAY;

/** Follows the course plan: parts on days 1, 2 and 4, own words on day 5. */
function learned(): LearningRecord {
	let r = emptyRecord();
	for (const [part, day] of [["a", 1], ["b", 2], ["c", 4]] as const) r = finishPart(noteAttempt(r, on(day)), part, on(day));
	return finishOwnWords(noteAttempt(r, on(5)), on(5));
}
const review = (r: LearningRecord, day: number, clean = true) =>
	finishReview(noteAttempt(r, on(day)), clean, on(day), S);
/** Clean reviews on days 6, 9, 16, 30 and 60. */
const fruiting = () => [6, 9, 16, 30, 60].reduce((r, day) => review(r, day), learned());

test("the three parts are the discourse's own words", () => {
	const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
	const source = readFileSync(path.join(root, "src/content/pli/sn/sn56.11.md"), "utf8");
	assert.ok(source.includes(PARTS.map((part) => part.pali).join(" ")));
});

test("every exercise accepts its own answer", () => {
	const all = [...PARTS.flatMap((p) => [...p.meet, ...p.words, ...p.shape]), OWN_WORDS, ...REVIEW_MEANING, ...REVIEW_TYPE, ...REVIEW_RECALL];
	for (const e of all) {
		const answer = e.kind === "choose" || e.kind === "fill" || e.kind === "type" ? e.answer
			: e.kind === "multi" ? e.answers : e.kind === "order" ? e.chunks
			: e.kind === "match" ? e.pairs.map((pair) => pair[1]) : e.kind === "recall" ? e.line : "";
		assert.ok(isCorrect(e, answer), e.id);
		if (e.kind === "choose") assert.ok(e.options.includes(e.answer), e.id);
		if (e.kind === "fill") assert.ok(e.bank?.includes(e.answer), e.id);
	}
});

test("recall marks a skipped word without failing the rest", () => {
	const marks = compareLine(PARTS[2].pali, "seyyathidam kamatanha vibhavatanha");
	assert.deepEqual(marks.map((m) => m.status), ["ok", "ok", "missed", "ok"]);
	const plain = compareLine(PARTS[2].pali, "seyyathidaṁ kamatanha bhavatanha vibhavatanha");
	assert.ok(plain.every((m) => m.status === "ok"));
});

test("an ending slip is noticed", () => {
	assert.ok(endingSlip("ponobbhavikā", "ponobbhaviko"));
	assert.ok(!endingSlip("ponobbhavikā", "nandi"));
});

test("parts follow the schedule", () => {
	const r = finishPart(emptyRecord(), "a", on(1));
	assert.deepEqual(nextStep(r, on(1), S), { kind: "part", part: "b", index: 1, inDays: 1 });
	assert.equal(nextStep(r, on(2), S).inDays, 0);
});

test("reviews land on days 6, 9, 16, 30, 60 and then the tree fruits", () => {
	let r = learned();
	for (const day of [6, 9, 16, 30, 60]) {
		assert.equal(nextStep(r, on(day - 1), S).inDays, 1, `day ${day}`);
		assert.equal(treeState(r, on(day), S).fruit, "bloom");
		r = review(r, day);
	}
	assert.equal(treeState(r, on(60), S).fruit, "fruit");
	assert.equal(treeState(r, on(60), S).evergreen, false);
});

test("a missed answer keeps the tree and leaves the review due", () => {
	const before = fruiting();
	const after = review(before, 150, false);
	assert.equal(after.step, before.step);
	assert.equal(after.cleanAt, before.cleanAt);
	assert.equal(treeState(after, on(150), S).fruit, "fruit");
	assert.equal(nextStep(after, on(150), S).inDays, 0);
	// Seeing the answer and retyping it at once does not count.
	assert.equal(finishReview(after, true, on(150) + 60_000, S).step, before.step);
});

test("practising early changes nothing", () => {
	const r = learned();
	assert.equal(finishReview(r, true, on(5), S).step, 0);
});

test("elephants wait until long overdue, then eat fruit, then break a branch", () => {
	const r = fruiting(); // 90-day gap from day 60: due day 150, long overdue 45 days later
	assert.equal(treeState(r, on(149), S).atRisk, false);
	assert.deepEqual([treeState(r, on(150), S).atRisk, treeState(r, on(150), S).fruit], [true, "fruit"]);
	assert.equal(treeState(r, on(195), S).fruit, "eaten");
	assert.equal(treeState(r, on(195), S).branchBroken, false);
	assert.equal(treeState(r, on(209), S).branchBroken, true);
	const back = review(r, 209);
	assert.equal(treeState(back, on(209), S).fruit, "fruit");
	assert.equal(treeState(back, on(209), S).branchBroken, false);
});

test("any attempt holds the elephants off for two days", () => {
	const r = review(fruiting(), 194, false);
	assert.equal(treeState(r, on(195), S).fruit, "fruit");
	assert.equal(treeState(r, on(196), S).fruit, "eaten");
});

test("a wrong answer after a visit does not bring the fruit back", () => {
	const r = review(fruiting(), 200, false);
	assert.equal(treeState(r, on(200), S).fruit, "eaten");
});

test("young trees are left alone", () => {
	assert.equal(treeState(learned(), on(400), S).fruit, "bloom");
});

test("practice days shape the stream", () => {
	assert.equal(streamLevel(emptyRecord(), S), 0);
	assert.equal(streamLevel(learned(), S), 1);
	assert.equal(streamLevel(fruiting(), S), 2);
});

test("sessions cover each stage, and damaged saves start fresh", () => {
	const stages = buildSteps(nextStep(emptyRecord(), start, S), emptyRecord()).map((s) => s.stage);
	assert.deepEqual([...new Set(stages)], ["meet", "words", "shape"]);
	assert.deepEqual(parseRecord("{not json"), emptyRecord());
});
