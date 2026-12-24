import assert from "node:assert/strict";
import { test } from "node:test";
import { PLACES } from "../../data/learnPali/places";
import { DAY_MS } from "./memory";
import { recordEarned } from "./earned";
import { UNLOCKS, groveFacts } from "./groveUnlocks";
import { emptyLearnPaliProgress, mergeLearnPaliProgress, sanitizeLearnPaliProgress, type LearnPaliProgress } from "./progress";
import { unlockState, type UnlockRules } from "./unlocks";

const NOW = Date.UTC(2026, 11, 24, 12);
const [place] = PLACES;
const seeds = Object.fromEntries(
	place.seedIds.map((id) => [id, { plantedAt: 1, learnedAt: 1, dueAt: NOW + DAY_MS, recalls: 6, steps: { teach: 1, read: 1, own: 1, life: 1 } }]),
);
const learned = (): LearnPaliProgress =>
	sanitizeLearnPaliProgress({ keepsAll: true, seeds, grove: { groundChosen: true, things: {}, quests: { [place.id]: 5 }, kept: {} } }, NOW);
/** The same items, all of them now impossible. */
const harder: UnlockRules = { ...UNLOCKS, items: UNLOCKS.items.map((item) => ({ ...item, needs: [{ count: "days", atLeast: 9999 }] })) };
const open = (progress: LearnPaliProgress, rules: UnlockRules) =>
	rules.items
		.filter(({ status, opens }) => status === "live" || (opens && status === "next"))
		.filter((item) => unlockState(rules, item, groveFacts(progress, NOW, rules), place.id).state === "open")
		.map(({ id }) => id);

test("what was earned stays earned when the rules change", () => {
	const before = learned();
	const all = open(before, UNLOCKS);
	assert.ok(["gate", "buddha", "tree-flame", "seat", "place-kesamutta", "place-gaya"].every((id) => all.includes(id)), all.join());
	assert.notDeepEqual(open(before, harder), all, "without a record it would be lost");
	const recorded = recordEarned(before, NOW);
	assert.deepEqual(open(recorded, harder), all);
	const saved = sanitizeLearnPaliProgress(JSON.parse(JSON.stringify(recorded)), NOW + DAY_MS);
	assert.deepEqual(open(saved, harder), all);
	assert.equal(recordEarned(saved, NOW + DAY_MS, harder), saved, "nothing is worked out again");
});

test("a grove's own things carry its name, and the rest are earned once", () => {
	const { kept } = recordEarned(learned(), NOW).grove;
	assert.equal(kept[`${place.id}/gate`], NOW);
	assert.equal(kept.gate, undefined);
	assert.equal(kept.seat, NOW);
	assert.equal(kept["place-kesamutta"], NOW);
	assert.ok(!Object.keys(kept).some((key) => key.startsWith("deeper-")), "plans are not written down");
});

test("the earliest date of two devices counts, and what stands was earned by then", () => {
	const at = (now: number) => recordEarned(learned(), now);
	for (const merged of [mergeLearnPaliProgress(at(NOW), at(NOW - DAY_MS), NOW), mergeLearnPaliProgress(at(NOW - DAY_MS), at(NOW), NOW)])
		assert.equal(merged.grove.kept.seat, NOW - DAY_MS);
	const base = learned();
	const placed = { ...base, grove: { ...base.grove, things: { [place.id]: { seat: { x: 700, y: 600, at: 77 } } } } };
	assert.equal(recordEarned(placed, NOW).grove.kept.seat, 77);
});

test("an image that is earned but not placed doesn't count as standing there", () => {
	const recorded = recordEarned(learned(), NOW);
	const facts = groveFacts(recorded, NOW);
	assert.deepEqual([facts.openedAt("buddha", place.id), facts.earnedAt?.("buddha", place.id)], [null, NOW]);
	assert.notEqual(unlockState(UNLOCKS, UNLOCKS.items.find(({ id }) => id === "wheel")!, facts, place.id).state, "open");
});

test("nothing is written down for someone who has not begun", () => {
	const empty = emptyLearnPaliProgress();
	assert.equal(recordEarned(empty, NOW), empty);
	const recorded = recordEarned(learned(), NOW);
	assert.equal(recordEarned(recorded, NOW + 1), recorded);
});
