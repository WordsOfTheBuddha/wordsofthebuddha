import assert from "node:assert/strict";
import { test } from "node:test";
import { SEEDS, allItems, getSeed, recallItems } from "../../data/learnPali";
import { compareLine, endingSlip, isItemCorrect, letterSlip } from "./normalize";
import {
	importTryout,
	learningItems,
	reviewItemsFor,
} from "./parts";
import { EVERGREEN, GROWTH, growthOf, nextStep, questLog, recallable } from "./growth";
import {
	DAY_MS,
	applyLessonOutcome,
	applyReviewOutcome,
	dueSeedIds,
	emptyLearnPaliProgress,
	isLearned,
	mergeLearnPaliProgress,
	sanitizeLearnPaliProgress,
	type LearnPaliProgress,
	type SeedSessionOutcome,
} from "./progress";
import { gapDays } from "./memory";
import { choiceOrder } from "./session";
import { localDayKey } from "../learningActivity";

const ID = "craving-arising";
const seed = getSeed(ID)!;
const NOW = new Date(2026, 0, 5, 20, 0).getTime();
const clean: SeedSessionOutcome = {
	independent: true,
	hadHint: false,
	hadWrong: false,
	itemsTotal: 4,
	itemsIndependent: 4,
};
const dayKey = "2026-01-05";
const learn = (progress: LearnPaliProgress, step: string, now: number) =>
	applyLessonOutcome(progress, ID, clean, { now, dayKey, step });
const recall = (progress: LearnPaliProgress, now: number) =>
	applyReviewOutcome(progress, ID, clean, { now, dayKey });
/** The passage with every further step, whether or not its content is in yet. */
const full = { ...seed, newLine: { items: [] } as never, ownWords: seed.ownWords, dailyLife: [] };
const step = (progress: LearnPaliProgress, now: number) => nextStep(full, progress.seeds[ID], now);
const growth = (progress: LearnPaliProgress) => GROWTH[growthOf(full, progress.seeds[ID])];
const learnedWhole = () => {
	let progress = emptyLearnPaliProgress();
	progress = learn(progress, "a", NOW);
	progress = learn(progress, "b", NOW + DAY_MS);
	return learn(progress, "c", NOW + 3 * DAY_MS);
};

test("an ordering question never opens already solved", () => {
	const item = allItems(seed).find((entry) => entry.kind === "order")!;
	const order = choiceOrder(item, () => 0.999999);
	assert.ok(!isItemCorrect(item, order));
});

test("later parts suggest a rest by calendar day, and never insist on it", () => {
	let progress = emptyLearnPaliProgress();
	assert.equal(step(progress, NOW)?.id, "a");
	progress = learn(progress, "a", NOW);
	assert.deepEqual(step(progress, NOW), { id: "b", index: 1, inDays: 1, open: true });
	// Learned at 8 in the evening, ready the next morning.
	assert.equal(step(progress, NOW + DAY_MS / 2)?.inDays, 0);
	progress = learn(progress, "b", NOW + DAY_MS);
	assert.equal(step(progress, NOW + DAY_MS)?.inDays, 2);
	assert.deepEqual(dueSeedIds(progress, NOW + 30 * DAY_MS), [], "nothing to recall until it is whole");
	assert.equal(growth(progress), "Seed");
	progress = learn(progress, "c", NOW + DAY_MS);
	assert.equal(progress.seeds[ID].learnedAt, NOW + DAY_MS);
	assert.equal(growth(progress), "Sprout");
});

test("one new step a day, each growing the tree, and evergreen on the sixth day at best", () => {
	const on = (day: number) => NOW + (day - 1) * DAY_MS;
	let progress = emptyLearnPaliProgress();
	for (const part of ["a", "b", "c"]) progress = learn(progress, part, on(1));
	assert.equal(step(progress, on(1)), null, "recall comes first");
	progress = recall(progress, on(2));
	assert.equal(growth(progress), "Young tree");
	assert.equal(step(progress, on(2))?.id, "read");
	progress = learn(progress, "read", on(2));
	assert.equal(growth(progress), "Full tree");
	assert.deepEqual(step(progress, on(2)), { id: "own", index: -1, inDays: 1, open: false });
	progress = learn(progress, "own", on(3));
	assert.equal(growth(progress), "In flower");
	progress = learn(progress, "life", on(4));
	assert.equal(growth(progress), "In fruit");
	assert.equal(step(progress, on(9)), null);
	progress = recall(recall(progress, on(4)), on(6));
	assert.equal(progress.seeds[ID].recalls, 3);
	assert.equal(growth(progress), "Evergreen");
	// A later miss never takes it back.
	const missed = applyReviewOutcome(progress, ID, { ...clean, independent: false, hadWrong: true }, { now: on(20), dayKey });
	assert.equal(growthOf(full, missed.seeds[ID]), EVERGREEN);
});

test("a passage without some steps is never credited with them", () => {
	const bare = { ...seed, newLine: undefined, ownWords: undefined, dailyLife: undefined };
	let progress = learnedWhole();
	const at = (days: number) => NOW + (3 + days) * DAY_MS;
	progress = recall(progress, at(1));
	assert.equal(GROWTH[growthOf(bare, progress.seeds[ID])], "Young tree");
	assert.equal(nextStep(bare, progress.seeds[ID], at(2)), null);
	progress = recall(recall(progress, at(3)), at(5));
	assert.equal(growthOf(bare, progress.seeds[ID]), EVERGREEN);
	assert.equal(growth(progress), "Young tree");
});

test("the quest log says what is open today, what opens next, and when to rest", () => {
	let progress = learnedWhole();
	const today = localDayKey(new Date(NOW + 3 * DAY_MS));
	progress = { ...progress, days: [today] };
	let log = questLog(progress, [full], NOW + 3 * DAY_MS);
	assert.deepEqual([log.today.length, log.done], [0, true]);
	assert.deepEqual(log.later.map((quest) => [quest.kind, quest.inDays, quest.grows]), [["recall", 1, "Young tree"]]);
	assert.deepEqual(recallable(progress, NOW + 3 * DAY_MS), []);

	const next = NOW + 4 * DAY_MS;
	log = questLog(progress, [full], next);
	assert.deepEqual(log.today.map((quest) => [quest.kind, quest.grows]), [["recall", "Young tree"]]);
	assert.equal(log.done, false);
	progress = recall(progress, next);
	log = questLog(progress, [full], next);
	assert.deepEqual(log.today.map((quest) => [quest.step?.id, quest.grows]), [["read", "Full tree"]]);
	assert.deepEqual(log.later.map((quest) => [quest.kind, quest.inDays, quest.grows]), [["recall", 3, null]]);
	assert.deepEqual(questLog(emptyLearnPaliProgress(), [full], NOW), { today: [], later: [], done: false });
});

test("a later part opens by recalling the one before", () => {
	assert.equal(learningItems(seed, "a")[0].kind, "single");
	assert.equal(learningItems(seed, "b")[0].id, `${ID}-recall-a`);
	assert.deepEqual(learningItems(seed, "own").map((item) => item.kind), ["own"]);
});

test("reviews open with recall, and rotate without giving the typed word away", () => {
	const saved = learnedWhole().seeds[ID];
	const sets = Array.from({ length: 12 }, (_, reviewCount) =>
		reviewItemsFor(seed, { ...saved, reviewCount }, false),
	);
	for (const [recall, typed] of sets) {
		assert.ok(recall.kind === "recall" && typed.kind === "cloze");
		assert.ok(!recall.line.includes(typed.display));
	}
	for (let i = 1; i < sets.length; i++) {
		assert.notDeepEqual(sets[i].map((item) => item.id), sets[i - 1].map((item) => item.id));
	}
	assert.equal(reviewItemsFor(seed, saved, true).length, 2);
});

test("a short passage is asked for whole once it has been recalled", () => {
	const saved = learnedWhole().seeds[ID];
	for (const short of SEEDS.filter(({ parts }) => !parts)) {
		const review = (recalls: number, reviewCount: number, mixed = false) =>
			reviewItemsFor(short, { ...saved, parts: undefined, recalls, reviewCount }, mixed);
		assert.ok(review(0, 0).every(({ kind }) => kind !== "recall"), short.id);
		const lines = recallItems(short);
		assert.equal(lines.map(({ line }) => line).join("\n\n"), short.pali);
		for (const [n, line] of lines.entries()) {
			const [first, ...others] = review(1, n);
			assert.equal(first.id, line.id);
			assert.ok(others.length > 0 && others.every(({ kind }) => kind !== "cloze" && kind !== "recall"), short.id);
			assert.equal(review(1, n, true).length, 2);
			assert.ok(isItemCorrect(line, line.line), line.id);
		}
	}
	assert.equal(recallItems(getSeed("three-characteristics")!).length, 3);
	assert.equal(recallItems(getSeed("safe-refuge")!).length, 2);
});

test("progress saved by earlier versions keeps its trees and its schedule", () => {
	const old = (over: object) =>
		sanitizeLearnPaliProgress({
			version: 1,
			seeds: { [ID]: { stage: 0, plantedAt: NOW, dueAt: NOW + 9 * DAY_MS, lastReviewedAt: null, lastIndependentAt: null, ...over } },
		}, NOW).seeds[ID];
	// Learned whole, before it had parts, and reviewed twice.
	const whole = old({ stage: 2, lastReviewedAt: NOW + 2 * DAY_MS, lastIndependentAt: NOW + 2 * DAY_MS });
	assert.deepEqual([whole.recalls, whole.learnedAt, whole.dueAt], [2, NOW, NOW + 9 * DAY_MS]);
	assert.equal(whole.countedAt, NOW + 2 * DAY_MS);
	assert.ok(gapDays(whole.memory) === 7);
	// Part way through its parts.
	assert.ok(!isLearned(old({ parts: { a: NOW } })));
	// Every part, and own words.
	const own = old({ parts: { a: 1, b: 2, c: 3 }, wholeAt: 4 });
	assert.deepEqual([own.learnedAt, own.steps], [3, { own: 4 }]);
	assert.ok(!("wholeAt" in own) && !("stage" in own));
	assert.equal(GROWTH[growthOf(full, own)], "In flower");
});

test("parts survive saving, and a sync keeps every part from both devices", () => {
	const a = learn(emptyLearnPaliProgress(), "a", NOW);
	const b = learn(learn(emptyLearnPaliProgress(), "a", NOW + 5), "b", NOW + DAY_MS);
	assert.deepEqual(sanitizeLearnPaliProgress(JSON.parse(JSON.stringify(b))).seeds, b.seeds);
	for (const merged of [mergeLearnPaliProgress(a, b), mergeLearnPaliProgress(b, a)]) {
		assert.deepEqual(merged.seeds[ID].parts, { a: NOW, b: NOW + DAY_MS });
		assert.ok(!("learnedAt" in merged.seeds[ID]), "Firestore refuses undefined values");
	}
	const both = mergeLearnPaliProgress(b, learnedWhole());
	assert.ok(isLearned(both.seeds[ID]));
	assert.equal(both.seeds[ID].dueAt, NOW + 4 * DAY_MS);
	const c = learn(emptyLearnPaliProgress(), "c", NOW + DAY_MS);
	assert.ok(isLearned(mergeLearnPaliProgress(b, c).seeds[ID]), "the last part came from another device");
	assert.deepEqual(
		sanitizeLearnPaliProgress({ seeds: { [ID]: { stage: 0, parts: { zz: 1, a: "x" } } } }).seeds[ID].parts,
		undefined,
	);
});

test("progress from the try-out page comes over once and never goes backwards", () => {
	const raw = JSON.stringify({
		version: 1,
		parts: { a: NOW, b: NOW + DAY_MS, c: NOW + 3 * DAY_MS },
		ownAt: NOW + 4 * DAY_MS,
		step: 2,
		cleanAt: NOW + 8 * DAY_MS,
		days: [20458, 20459],
	});
	const first = importTryout(emptyLearnPaliProgress(), raw);
	assert.equal(first.seeds[ID].recalls, 2);
	assert.equal(first.seeds[ID].dueAt, NOW + 15 * DAY_MS);
	assert.deepEqual(first.days, ["2026-01-05", "2026-01-06"]);
	const saved = sanitizeLearnPaliProgress(JSON.parse(JSON.stringify(first)));
	assert.equal(importTryout(saved, raw), saved, "a second visit changes nothing");

	const later = applyReviewOutcome(saved, ID, clean, { now: NOW + 15 * DAY_MS, dayKey: "2026-01-20" });
	assert.equal(importTryout(later, raw).seeds[ID].recalls, 3);

	const partOnly = importTryout(emptyLearnPaliProgress(), JSON.stringify({ version: 1, parts: { a: NOW }, step: 0, days: [] }));
	assert.equal(nextStep(seed, partOnly.seeds[ID], NOW + DAY_MS)?.id, "b");
	for (const bad of [null, "{", "{}", '{"version":1,"parts":{}}']) {
		const empty = emptyLearnPaliProgress();
		assert.equal(importTryout(empty, bad), empty);
	}
});

test("a typed line is judged word by word", () => {
	const seed = getSeed("craving-arising")!;
	const [first, second] = recallItems(seed);
	const marks = (typed: string, item = first) => compareLine(item.line, typed, item.passage);
	const statuses = (typed: string, item = first) => marks(typed, item).map((mark) => mark.status);
	const good = "idam kho pana bhikkhave dukkhasamudayam ariyasaccam yayam tanha ponobbhavika";

	assert.ok(isItemCorrect(first, good));

	// One letter short, then on into the next part.
	const ranOn =
		"idam kho pana bhikkhave, dukkhasamudayaṁ ariyasaccaṁ yayam tanhā ponobhāvikā nandirāgasahagatā tatratatrabhinandini";
	assert.deepEqual(statuses(ranOn), [...Array(8).fill("ok"), "near", "beyond", "beyond"]);
	assert.ok(isItemCorrect(first, ranOn));
	assert.deepEqual(letterSlip("ponobbhavikā", "ponobhāvikā"), {
		kind: "missing", at: 5, letter: "b", typed: "",
	});

	// Leaving a word out does not touch the words after it.
	const skipped = ranOn.replace("ponobhāvikā ", "");
	assert.deepEqual(statuses(skipped), [...Array(8).fill("ok"), "missed", "beyond", "beyond"]);
	assert.ok(!isItemCorrect(first, skipped));

	for (const dash of ["-", " - ", "- ", "—", " – ", "--"]) {
		assert.ok(isItemCorrect(first, good.replace("ariyasaccam ", `ariyasaccam${dash}`)), dash);
	}
	assert.ok(isItemCorrect(second, "nandi-rāga-sahagatā tatra tatrābhinandinī"));
	assert.ok(isItemCorrect(first, good.replace("kho pana", "khopana")));

	// Starting too early is as harmless as running on.
	assert.deepEqual(statuses("yāyaṁ taṇhā ponobbhavikā nandirāgasahagatā tatratatrābhinandinī", second), [
		"beyond", "beyond", "beyond", "ok", "ok",
	]);

	// A changed ending is not a slip.
	const ending = marks(good.replace("ponobbhavika", "ponobbhaviko"));
	assert.equal(ending.at(-1)?.status, "wrong");
	assert.ok(endingSlip("ponobbhavikā", "ponobbhaviko"));
	assert.equal(marks(good.replace("ariyasaccam", "ariyasacca"))[5].status, "wrong");
	assert.ok(!isItemCorrect(first, `${good} buddho`));
	assert.ok(!isItemCorrect(first, ""));
});
