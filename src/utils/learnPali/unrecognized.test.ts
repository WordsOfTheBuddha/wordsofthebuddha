import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY_MS } from "./memory";
import {
	computeEarnedBadges,
	dueSeedIds,
	emptyLearnPaliProgress,
	mergeLearnPaliProgress,
	sanitizeLearnPaliProgress,
	type LearnPaliProgress,
} from "./progress";
import { MOST_BYTES, progressToStore } from "./progressStore";
import { MOST_EXTRA } from "./unrecognized";

const NOW = Date.UTC(2026, 11, 24, 12);
const later = { plantedAt: NOW - 9 * DAY_MS, learnedAt: NOW - 9 * DAY_MS, dueAt: NOW - DAY_MS, recalls: 3, parts: { a: 1 } };
const spot = { x: 700, y: 600, at: NOW };

/** Saved by a newer version, with something new of every kind. */
const newer = {
	version: 2,
	seeds: { "a-later-passage": later, "craving-arising": { plantedAt: NOW, parts: { a: NOW, d: NOW }, steps: { teach: NOW } } },
	badges: ["first-seed", "first-far-grove"],
	grammarGuides: { "a-later-guide": { viewed: true, finishedAt: NOW } },
	grammarRules: { "a-later-rule": { misses: 2 } },
	readings: { "a-later-reading": NOW },
	words: { "a-later-passage-own": { text: "It burns", at: NOW } },
	vocabulary: { "a-later-word": { lastAt: NOW, stones: 2 } },
	grove: {
		groundChosen: true,
		trees: { "a-later-passage": { ...spot, kind: "bodhi" }, "dukkha-in-brief": { ...spot, kind: "fig" } },
		things: { "far-grove": { "seat-bodhi": spot }, "deer-park": { seat: spot, lamp: spot, "seat#2": spot } },
		ground: { "far-grove": 1 },
		quests: { "far-grove": NOW },
		kept: { "deer-park/gate": NOW, "a-new-thing": NOW },
		weather: { "deer-park": "rain" },
	},
	visitors: { upaka: { answeredAt: NOW } },
};
const json = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

/** Everything in `part` is somewhere in the progress, as it would be put back. */
function assertKept(progress: LearnPaliProgress): void {
	const { unrecognized: aside } = progress as unknown as { unrecognized: typeof newer };
	assert.deepEqual(aside.seeds["a-later-passage"], later);
	assert.deepEqual(aside.seeds["craving-arising"], { parts: { d: NOW }, steps: { teach: NOW } });
	assert.deepEqual(aside.badges, ["first-far-grove"]);
	for (const name of ["grammarGuides", "grammarRules", "readings", "vocabulary", "visitors"] as const)
		assert.deepEqual(aside[name], newer[name], name);
	assert.deepEqual(aside.grove, {
		trees: newer.grove.trees,
		things: { "far-grove": { "seat-bodhi": spot }, "deer-park": { lamp: spot, "seat#2": spot } },
		ground: { "far-grove": 1 },
		quests: { "far-grove": NOW },
		weather: { "deer-park": "rain" },
	});
	assert.deepEqual(progress.grove.kept, newer.grove.kept);
	assert.equal(progress.words["a-later-passage-own"].text, "It burns");
}

test("what this version doesn't know survives loading, saving, merging and the server", () => {
	const loaded = sanitizeLearnPaliProgress(newer, NOW);
	assertKept(loaded);
	const saved = sanitizeLearnPaliProgress(json(loaded), NOW);
	assert.deepEqual(saved, loaded, "saving again changes nothing");
	assertKept(mergeLearnPaliProgress(emptyLearnPaliProgress(), loaded, NOW));
	assertKept(mergeLearnPaliProgress(loaded, emptyLearnPaliProgress(), NOW));
	const stored = progressToStore(json(loaded), null, NOW);
	assert.ok(stored);
	assertKept(stored);
	const again = progressToStore(emptyLearnPaliProgress(), json(stored), NOW);
	assert.ok(again);
	assertKept(sanitizeLearnPaliProgress(json(again), NOW));
});

test("nothing shows it or counts it", () => {
	const loaded = sanitizeLearnPaliProgress(newer, NOW);
	assert.deepEqual(Object.keys(loaded.seeds), ["craving-arising"]);
	assert.deepEqual(loaded.grove.trees, {});
	assert.deepEqual(Object.keys(loaded.grove.things), ["deer-park"]);
	assert.deepEqual(dueSeedIds(loaded, NOW), []);
	assert.deepEqual(computeEarnedBadges(loaded), ["first-seed"]);
	assert.ok(!("unrecognized" in sanitizeLearnPaliProgress({ seeds: { "dukkha-in-brief": later } }, NOW).seeds));
});

test("it is progress again once the course knows it", () => {
	const aside = { seeds: { "dukkha-in-brief": later }, grove: { things: { "deer-park": { wheel: spot } } } };
	const loaded = sanitizeLearnPaliProgress({ ...emptyLearnPaliProgress(), unrecognized: aside }, NOW);
	assert.equal(loaded.seeds["dukkha-in-brief"].recalls, 3);
	assert.deepEqual(loaded.grove.things["deer-park"], { wheel: spot });
	assert.deepEqual(loaded.unrecognized, { seeds: { "dukkha-in-brief": { parts: { a: 1 } } } });
	// What was learned since is not written over.
	const seeds = { "dukkha-in-brief": { ...later, recalls: 5 } };
	assert.equal(sanitizeLearnPaliProgress({ seeds, unrecognized: aside }, NOW).seeds["dukkha-in-brief"].recalls, 5);
});

test("of two devices, the record used last is right", () => {
	const at = (recalls: number, lastReviewedAt: number) => ({ seeds: { "a-later-passage": { ...later, recalls, lastReviewedAt } } });
	const [old, recent] = [at(3, NOW - DAY_MS), at(4, NOW)];
	for (const [a, b] of [[old, recent], [recent, old]]) {
		assert.deepEqual(mergeLearnPaliProgress(a, b, NOW).unrecognized, recent);
	}
});

test("what was given up on purpose stays gone", () => {
	const old = { drops: 40, hiddenBonusFound: 2, badges: ["rain-catcher"], seeds: { "dukkha-in-brief": { ...later, parts: undefined, stage: 2, wholeAt: 5 } } };
	assert.equal(sanitizeLearnPaliProgress(old, NOW).unrecognized, undefined);
	assert.equal(sanitizeLearnPaliProgress(emptyLearnPaliProgress(), NOW).unrecognized, undefined);
});

test("junk sent to the server is refused or cut down", () => {
	const deep = (n: number): unknown => (n ? { a: deep(n - 1) } : 1);
	const junk = {
		"__name__": { a: 1 },
		"__proto__x": 1,
		["k".repeat(101)]: 1,
		deep: deep(50),
		lists: [[1], [2], 3],
		nothing: undefined,
		odd: Number.NaN,
		text: "x".repeat(5000),
		many: Object.fromEntries(Array.from({ length: 9000 }, (_, i) => [`id-${i}`, { at: i, text: "y".repeat(90) }])),
	};
	const stored = progressToStore(junk, null, NOW);
	const aside = stored?.unrecognized as typeof junk;
	assert.ok(JSON.stringify(aside).length <= MOST_EXTRA + 1000);
	assert.deepEqual([aside.lists, aside.text.length], [[3], 1200]);
	assert.ok(!("__name__" in aside) && !("odd" in aside) && !("k".repeat(101) in aside));
	assert.ok(!JSON.stringify(aside).includes("undefined"));
	assert.deepEqual(progressToStore("junk", null, NOW)?.seeds, {});
	const words = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`q-${i}`, { text: "ṁ".repeat(1200), at: i }]));
	assert.equal(progressToStore({ words }, null, NOW), null, `more than ${MOST_BYTES} bytes`);
});

test("a passage learned part way isn't learned when its parts have new ids", () => {
	const half = (over: object) => ({ "dukkha-in-brief": { plantedAt: NOW, dueAt: NOW, recalls: 0, parts: { "old-a": NOW }, ...over } });
	const once = sanitizeLearnPaliProgress({ seeds: half({}) }, NOW);
	const saved = sanitizeLearnPaliProgress(json(once), NOW);
	const merged = mergeLearnPaliProgress(saved, sanitizeLearnPaliProgress({ seeds: half({ parts: { "old-b": NOW } }) }, NOW), NOW);
	const stored = progressToStore(json(merged), json(saved), NOW);
	assert.ok(stored);
	for (const progress of [once, saved, merged, stored]) {
		assert.ok(!("learnedAt" in progress.seeds["dukkha-in-brief"]));
	}
	assert.deepEqual(merged.unrecognized, { seeds: { "dukkha-in-brief": { parts: { "old-a": NOW, "old-b": NOW } } } });
	// Learned in full, it stays learned under any ids.
	assert.equal(sanitizeLearnPaliProgress({ seeds: half({ learnedAt: NOW }) }, NOW).seeds["dukkha-in-brief"].learnedAt, NOW);
	assert.equal(sanitizeLearnPaliProgress({ seeds: half({ recalls: 2 }) }, NOW).seeds["dukkha-in-brief"].learnedAt, NOW);
	// Learned whole, by a version that had no parts.
	assert.equal(sanitizeLearnPaliProgress({ seeds: half({ parts: undefined }) }, NOW).seeds["dukkha-in-brief"].learnedAt, NOW);
});

test("an older version's record doesn't have the first rules worked out a second time", () => {
	const quests = { "deer-park": NOW - DAY_MS };
	const own = { "dukkha-in-brief": { ...later, parts: undefined, steps: { own: 9 } } };
	const newRecord = sanitizeLearnPaliProgress({ keepsAll: true, seeds: own, grove: { groundChosen: true, things: {}, quests, kept: { seat: 5 } } }, NOW);
	const oldClient = { version: 1, seeds: own, grove: { groundChosen: true, things: {}, quests } };
	assert.deepEqual(progressToStore(oldClient, newRecord, NOW)?.grove.kept, { seat: 5 });
	assert.deepEqual(mergeLearnPaliProgress(newRecord, oldClient, NOW).grove.kept, { seat: 5 });
	// What was earned on the older version and is new to this record does count.
	const early = sanitizeLearnPaliProgress({ keepsAll: true, grove: { groundChosen: true, things: {}, kept: {} } }, NOW);
	assert.deepEqual(progressToStore(oldClient, early, NOW)?.grove.kept, { "tree-flame": NOW - DAY_MS, bench: 9 });
});
