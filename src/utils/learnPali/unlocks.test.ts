import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "../../data/learnPali/unlocks.json";
import {
	findProblems,
	findSharedQuests,
	isUnlockRules,
	itemsNeeded,
	unlockState,
	type Count,
	type LearnerFacts,
	type Need,
	type UnlockItem,
	type UnlockRules,
} from "./unlocks";

const item = (id: string, needs: Need[] = [], extra: Partial<UnlockItem> = {}): UnlockItem => ({
	id, title: id, kind: "tree", status: "live", scope: "grove", gives: "place", needs, how: "Do it.", ...extra,
});
const rulesOf = (...items: UnlockItem[]): UnlockRules => ({
	version: 1,
	places: [{ id: "one", name: "One" }, { id: "two", name: "Two" }],
	items: [
		item("place-one", [], { opens: "one", scope: "all" }),
		item("place-two", [{ count: "quest", of: ["one"], atLeast: 1 }], { opens: "two", scope: "all" }),
		...items,
	],
});
const learner = (
	opened: Record<string, number> = {},
	counts: Partial<Record<string, Count>> = {},
	clear = false,
): LearnerFacts => ({
	now: 10,
	count: (need, placeId) => counts[`${need.count} ${placeId}`] ?? counts[need.count] ?? { done: 0, of: 4 },
	openedAt: (id) => opened[id] ?? (id === "place-one" ? 0 : null),
	isClear: () => clear,
	daysBetween: (from, to) => to - from,
});
const stateOf = (made: UnlockItem, facts: LearnerFacts, here = "one") =>
	unlockState(rulesOf(made), made, facts, here).state;

test("the rules of the course make sense", () => {
	assert.ok(isUnlockRules(rules));
	assert.deepEqual(findProblems(rules), []);
});

test("an item opens when every need is met", () => {
	const made = item("a", [{ count: "learned", atLeast: 3 }, { item: "b", daysAfter: 1 }]);
	assert.equal(stateOf(made, learner({}, { learned: { done: 3, of: 4 } })), "far", "b comes first");
	assert.equal(stateOf(made, learner({ b: 10 }, { learned: { done: 3, of: 4 } })), "near", "a day must pass");
	assert.equal(stateOf(made, learner({ b: 9 }, { learned: { done: 2, of: 4 } })), "near");
	assert.equal(stateOf(made, learner({ b: 9 }, { learned: { done: 3, of: 4 } })), "open");
});

test("what a learner has stays open, unless it only lasts while its needs hold", () => {
	const needs: Need[] = [{ clear: true }];
	assert.equal(stateOf(item("a", needs), learner({ a: 5 })), "open");
	assert.equal(stateOf(item("a", needs, { while: true }), learner({ a: 5 })), "near");
	assert.equal(stateOf(item("a", needs, { while: true }), learner({}, {}, true)), "open");
});

test("one of several is enough", () => {
	const made = item("a", [{ any: [{ item: "b" }, { count: "days", atLeast: 6 }] }]);
	assert.equal(stateOf(made, learner({ b: 1 })), "open");
	assert.equal(stateOf(made, learner({}, { days: { done: 2, of: 6 } })), "near");
});

test("“all” of nothing is never met, and unwritten lessons make it soon", () => {
	const made = item("a", [{ count: "own", atLeast: "all" }]);
	assert.equal(stateOf(made, learner({}, { own: { done: 0, of: 0 } })), "near");
	assert.equal(stateOf(made, learner({}, { own: { done: 0, of: 4, ready: false } })), "soon");
});

test("what another grove gives is counted there, and waits for that grove", () => {
	const made = item("a", [{ count: "quest", atLeast: 1 }], { places: ["two"], scope: "all" });
	const done = { "quest two": { done: 1, of: 1 } };
	assert.deepEqual(itemsNeeded(rulesOf(made), made), ["place-two"]);
	assert.equal(stateOf(made, learner()), "far");
	assert.equal(stateOf(made, learner({}, done)), "far", "the grove itself is still closed");
	assert.equal(stateOf(made, learner({ "place-two": 1 })), "near");
	assert.equal(stateOf(made, learner({ "place-two": 1 }, done)), "open");
});

test("a passage that something else opens comes after it", () => {
	const first = item("deeper", [{ count: "recalled", of: ["x"], atLeast: 1 }], { passages: ["y"] });
	const made = item("a", [{ count: "recalled", of: ["y"], atLeast: 1 }]);
	assert.deepEqual(itemsNeeded(rulesOf(first, made), made), ["deeper"]);
});

test("helping one visitor can lead to something else", () => {
	const visitor = item("old", [], { kind: "visitor" });
	const made = item("a", [{ count: "answered", of: ["old"], atLeast: 1 }]);
	assert.deepEqual(itemsNeeded(rulesOf(visitor, made), made), ["old"]);
	assert.equal(stateOf(made, learner()), "far");
	assert.equal(stateOf(made, learner({ old: 1 })), "near");
	assert.equal(stateOf(made, learner({ old: 1 }, { answered: { done: 1, of: 1 } })), "open");
	assert.match(findProblems(rulesOf(made))[0].text, /doesn’t exist/);
});

test("rules nobody could finish are found", () => {
	const texts = (...items: UnlockItem[]) => findProblems(rulesOf(...items)).map(({ text }) => text).join(" ");
	assert.match(texts(item("a", [{ item: "b" }]), item("b", [{ item: "a" }])), /wait for each other: a → b → a/);
	assert.match(texts(item("a", [{ item: "gone" }])), /doesn’t exist/);
	assert.match(texts(item("a", [{ item: "b" }]), item("b", [], { status: "idea" })), /only an idea/);
	assert.match(texts(item("a"), item("a")), /same id/);
	assert.match(texts(item("a", [{ count: "learned", of: ["x"], atLeast: 2 }])), /2 from a list of 1/);
	assert.match(texts(item("a", [{ count: "quest", of: ["nowhere"], atLeast: 1 }])), /no place “nowhere”/);
});

test("things in one grove with the same quest are found", () => {
	const quest: Need[] = [{ count: "quest", atLeast: 1 }];
	const shared = (...items: UnlockItem[]) => findSharedQuests(rulesOf(...items)).map((found) => found.map(({ id }) => id));
	assert.deepEqual(shared(item("a", quest), item("b", [{ atLeast: 1, of: "here", count: "quest" }]), item("c")), [["a", "b"]]);
	assert.deepEqual(shared(item("a", quest, { places: ["one"] }), item("b", quest, { places: ["two"] })), []);
	assert.deepEqual(shared(item("a", quest), item("b", quest, { opens: "two" })), []);
	assert.deepEqual(findSharedQuests(rules as unknown as UnlockRules), []);
});

test("data that isn’t rules is refused", () => {
	assert.ok(isUnlockRules(rulesOf()));
	assert.equal(isUnlockRules(null), false);
	assert.equal(isUnlockRules({ version: 1, places: [], items: [{ id: "a" }] }), false);
	assert.equal(isUnlockRules(rulesOf(item("a", [{ count: "toString", atLeast: 1 } as unknown as Need]))), false);
});
