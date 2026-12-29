import assert from "node:assert/strict";
import { test } from "node:test";
import course from "../../../data/learnPali/course.json";
import data from "../../../data/learnPali/unlocks.json";
import type { UnlockRules } from "../unlocks";
import { describeNeed, type Passage } from "./describe";
import { MOMENTS, NEW_LEARNER, grovesBefore, tryLearner, type Learner } from "./learner";
import { buildsOn, findStuckPassages, findTooFew, learnOrder, passagesAfter } from "./passages";

const rules = data as unknown as UnlockRules;
const passages: Passage[] = course.passages;
const names = { rules, passages: new Map(passages.map((passage) => [passage.id, passage])) };
const attempt = (learner: Partial<Learner>, here = "deer-park") =>
	tryLearner(rules, passages, course.guides, { ...NEW_LEARNER, ...learner }, here);
const opened = (learner: Partial<Learner>, here = "deer-park") => {
	return new Set([...attempt(learner, here).items].filter(([, { state }]) => state === "open").map(([id]) => id));
};

test("every passage and place in the rules is in the course", () => {
	const known = new Set([...passages, ...course.places].map(({ id }) => id));
	for (const item of rules.items) {
		for (const need of item.needs) {
			if ("count" in need && need.count !== "answered" && Array.isArray(need.of)) for (const id of need.of) assert.ok(known.has(id), `${item.id}: ${id}`);
		}
		for (const id of item.passages ?? []) assert.ok(known.has(id), `${item.id}: ${id}`);
	}
});

test("a learner further on never has less", () => {
	const [first, ...rest] = MOMENTS.map(({ learner }) => opened(learner));
	rest.reduce((before, after) => {
		for (const id of before) assert.ok(after.has(id), id);
		return after;
	}, first);
});

test("the groves before one are finished, and the others are closed", () => {
	assert.deepEqual([...grovesBefore(rules, "deer-park")], []);
	assert.ok(grovesBefore(rules, "kusinara").has("deer-park"));
	const states = opened({}, "gaya");
	assert.ok(states.has("place-gaya") && states.has("tree-flame"));
	assert.ok(!states.has("tree-bodhi") && !states.has("place-rajagaha"));
});

test("rules read as plain words", () => {
	const say = (need: Parameters<typeof describeNeed>[0]) => describeNeed(need, names);
	assert.equal(say({ count: "learned", atLeast: 3 }), "Learn 3 passages");
	assert.equal(say({ count: "recalled", of: "core", times: 2, atLeast: "all" }), "Recall every core passage twice");
	assert.equal(say({ count: "learned", of: "any", depth: 3, atLeast: 4 }), "Learn 4 deep passages in any grove");
	assert.equal(say({ count: "days", atLeast: 30 }), "Practise on 30 days");
	assert.equal(say({ count: "days", of: "here", atLeast: 3 }), "Practise on 3 days in this grove");
	assert.equal(say({ item: "buddha", daysAfter: 1 }), "A day after “The Buddha teaching”");
	assert.equal(say({ any: [{ item: "hut" }, { item: "seat" }] }), "After “The leaf hut” or “A stone seat”");
});

test("the words, guides and first passages of every passage exist", () => {
	const guides = new Set(course.guides.map(({ id }) => id));
	for (const passage of passages) {
		for (const id of [...passage.wordsFrom, ...buildsOn(rules, passage.id)]) assert.ok(names.passages.has(id), `${passage.id}: ${id}`);
		for (const id of passage.guides) assert.ok(guides.has(id), `${passage.id}: ${id}`);
	}
});

test("a passage opens once its words, first passages and guides are known", () => {
	const begun = attempt({}).passages;
	assert.equal(begun.get("dukkha-in-brief")?.state, "open");
	assert.deepEqual(begun.get("craving-arising")?.learn, ["dukkha-in-brief"]);
	assert.equal(begun.get("what-you-often-think")?.state, "near");
	assert.equal(begun.get("what-you-often-think")?.guides.length, 2);
	assert.equal(begun.get("all-ablaze")?.state, "far");

	const learned = { learned: 1, guides: 6 };
	const { passages: before } = attempt(learned);
	assert.deepEqual(before.get("aggregates-not-self")?.recall, ["dukkha-in-brief"]);
	const { passages: now } = attempt({ ...learned, recalled: 1 });
	assert.equal(now.get("dukkha-in-brief")?.state, "learned");
	assert.equal(now.get("aggregates-not-self")?.state, "open");
	assert.equal(now.get("craving-arising")?.state, "open");
	assert.equal(now.get("feeding-the-fire")?.state, "far");
	assert.ok(passagesAfter(rules, passages, "dukkha-in-brief").includes("craving-arising"));
});

test("a passage can wait for something in the grove", () => {
	const early = attempt({ learned: 6, recalled: 6, guides: 15 }).passages.get("maras-snare");
	assert.equal(early?.state, "near");
	assert.deepEqual(early?.things, ["buddha", "wheel"]);
	const later = attempt({ days: 9, learned: 6, recalled: 6, times: 2, guides: 15, quest: true });
	assert.equal(later.passages.get("maras-snare")?.state, "open");
	assert.equal(later.order.at(-1), "maras-snare");
});

test("the gate needs the wall and its tasks, and the quest brings the image without it", () => {
	assert.ok(!opened({ learned: 4, tasks: true }).has("gate"));
	const gate = opened({ learned: 4, wall: true, tasks: true });
	assert.ok(gate.has("gate") && !gate.has("buddha"));
	const quest = opened({ learned: 4, quest: true });
	assert.ok(!quest.has("gate") && quest.has("buddha"));
});

test("the flame tree comes with daily life, not with the image", () => {
	const quest = opened({ learned: 4, recalled: 4, own: 4, quest: true });
	assert.ok(quest.has("buddha") && !quest.has("tree-flame"));
	assert.ok(opened({ learned: 4, life: 4 }).has("tree-flame"));
});

test("a rule that asks for more passages than a grove has is found", () => {
	const made = (atLeast: number, places?: string[]): UnlockRules => ({
		...rules,
		items: [{ id: "a", title: "A", kind: "ground", status: "live", scope: "grove", gives: "itself", how: "Learn.", places, needs: [{ count: "learned", of: "here", atLeast }] }],
	});
	const size = passages.filter(({ place }) => place === "kusinara").length;
	const found = (given: UnlockRules) => findTooFew(given, passages).map(({ placeId }) => placeId);
	assert.deepEqual(found(made(size)), []);
	assert.ok(found(made(size + 1)).includes("kusinara"));
	assert.ok(!found(made(size + 1, ["deer-park"])).includes("kusinara"));
});

test("every core passage can be learned in its own grove", () => {
	const before = (id: string) => grovesBefore(rules, id);
	assert.deepEqual(findStuckPassages(rules, passages, before), []);
	assert.ok(!learnOrder(rules, passages, "deer-park", new Set()).includes("feeding-the-fire"));
	const early: UnlockRules = {
		...rules,
		items: rules.items.map((item) => (item.opens === "savatthi" ? { ...item, needs: [] } : item)),
	};
	const stuck = findStuckPassages(early, passages, (id) => grovesBefore(early, id));
	assert.ok(stuck.some(({ id }) => id === "how-it-arises"));
});
