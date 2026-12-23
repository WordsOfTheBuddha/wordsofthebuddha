import assert from "node:assert/strict";
import { test } from "node:test";
import { GRAMMAR_GUIDES, getSeed } from "../../data/learnPali";
import course from "../../data/learnPali/course.json";
import { GROUNDWORK } from "../../data/learnPali/groundwork";
import { COMING_PLACES, PLACES } from "../../data/learnPali/places";
import { onMap } from "./groveMap";
import { placeThing, plant } from "./groveRules";
import { CLEARINGS, THINGS, TREE_KINDS, emptyGrove } from "./groveState";
import { CORE_SEEDS, UNLOCKS, groveItems, guideFor, isTold, passageWaits, unlocked } from "./groveUnlocks";
import { DAY_MS, newMemory } from "./memory";
import { emptyLearnPaliProgress, type LearnPaliProgress, type SeedProgress } from "./progress";

const place = PLACES[0];
const NOW = new Date(2026, 11, 22, 12).getTime();
const base = emptyLearnPaliProgress();
const learned = (extra: Partial<SeedProgress> = {}): SeedProgress => ({
	plantedAt: 1,
	learnedAt: 1,
	dueAt: NOW + DAY_MS,
	recalls: 0,
	countedAt: null,
	memory: newMemory(),
	lastReviewedAt: null,
	lastIndependentAt: null,
	reviewCount: 0,
	independentCount: 0,
	hintedCount: 0,
	wrongCount: 0,
	dropsEarned: 0,
	...extra,
});
const knowing = (ids: string[], extra: Partial<SeedProgress> = {}): LearnPaliProgress => ({
	...base,
	seeds: Object.fromEntries(ids.map((id) => [id, learned(extra)])),
});
const reading = (progress: LearnPaliProgress, ...ids: string[]): LearnPaliProgress => ({
	...progress,
	grammarGuides: Object.fromEntries(
		ids.map((id) => [
			id,
			{
				viewed: true,
				quickCheckAttempts: 1,
				quickCheckCorrect: 1,
				lastViewedAt: 1,
				lastPracticedAt: 1,
				finishedAt: 1,
			},
		]),
	),
});
const items = (progress: LearnPaliProgress, now = NOW) => groveItems(progress, place, now);
const today = (progress: LearnPaliProgress, now = NOW) => unlocked(progress, place, items(progress, now));

test("someone new begins with two kinds of tree and a small clearing", () => {
	const { kinds, clearings, stream, has } = today(base);
	assert.deepEqual(
		kinds.map(({ id }) => id),
		["mango", "jambu"],
	);
	assert.deepEqual([clearings, stream], [0, 0]);
	assert.ok(!has("deer") && !has("buddha"));
});

test("everything live that the learner places can be drawn", () => {
	const drawn = new Set<string>([...Object.keys(THINGS), ...TREE_KINDS.map(({ id }) => `tree-${id}`)]);
	for (const item of UNLOCKS.items.filter(({ status }) => status === "live")) {
		if (item.gives === "place" || item.gives === "kind") assert.ok(drawn.has(item.id), item.id);
	}
});

test("what was earned is never lost by learning more", () => {
	const half = today(knowing(CORE_SEEDS.slice(0, 2)));
	const all = today(knowing([...CORE_SEEDS, "aggregates-not-self"], { recalls: 5 }));
	assert.ok(all.clearings >= half.clearings);
	assert.ok(all.clearings < CLEARINGS.length);
	for (const { id } of half.kinds)
		assert.ok(
			all.kinds.some((kind) => kind.id === id),
			id,
		);
	assert.ok(today({ ...base, grove: { ...emptyGrove(), ground: { [place.id]: 2 } } }).clearings === 2);
});

test("the hut comes from reciting, and shows once it stands", () => {
	const hut = (progress: LearnPaliProgress) => items(progress).find(({ item }) => item.id === "hut")!;
	assert.notEqual(hut(base).state, "open");
	const recited = { ...base, grove: { ...emptyGrove(), recited: { [place.id]: 5 } } };
	assert.deepEqual([hut(recited).state, hut(recited).placed], ["open", 0]);
	const built = { ...recited, grove: placeThing(recited.grove, place.id, "hut", { x: 500, y: 600 }, NOW) };
	assert.deepEqual([hut(built).state, hut(built).placed], ["open", 1]);
});

test("groundwork is the same as in the course", () => {
	for (const id of PLACES.flatMap(({ seedIds }) => seedIds)) {
		const planned = course.passages.find((passage) => passage.id === id);
		assert.ok(planned && GROUNDWORK[id], id);
		assert.deepEqual(GROUNDWORK[id].guides, planned.guides, id);
		assert.deepEqual(GROUNDWORK[id].wordsFrom ?? [], planned.wordsFrom, id);
		for (const guide of planned.guides)
			assert.ok(
				GRAMMAR_GUIDES.some((entry) => entry.id === guide),
				guide,
			);
	}
});

test("a passage can be planted once its groundwork is learned", () => {
	const waits = (progress: LearnPaliProgress, id: string) => passageWaits(progress, id, NOW);
	assert.equal(waits(base, "dukkha-in-brief"), null);
	assert.deepEqual(waits(base, "eightfold-path"), { learn: [], recall: [], read: ["gender-nominative"] });
	assert.deepEqual(waits(base, "craving-arising")?.learn, ["dukkha-in-brief"]);
	const first = reading(knowing(["dukkha-in-brief"]), "gender-nominative");
	assert.equal(waits(first, "craving-arising"), null);
	assert.equal(waits(first, "eightfold-path"), null);
	assert.deepEqual(waits(first, "cessation-truth")?.learn, ["craving-arising"]);
	assert.deepEqual(waits(first, "aggregates-not-self"), {
		learn: [],
		recall: ["dukkha-in-brief"],
		read: ["verbs-moods"],
	});
	const recalled = reading(knowing(["dukkha-in-brief"], { recalls: 1 }), "gender-nominative", "verbs-moods");
	assert.equal(waits(recalled, "aggregates-not-self"), null);
	// Begun or planted before this rule.
	assert.equal(waits(knowing(["cessation-truth"]), "cessation-truth"), null);
	const planted = {
		...base,
		grove: plant(emptyGrove(), "cessation-truth", { kind: "mango", x: 500, y: 600 }, 1),
	};
	assert.equal(waits(planted, "cessation-truth"), null);
});

test("someone can always go on, and every passage opens in the end", () => {
	let progress = base;
	const left = new Set(place.seedIds);
	while (left.size) {
		const next = [...left].find((id) => !passageWaits(progress, id, NOW));
		assert.ok(next, `stuck before ${[...left].join(", ")}`);
		left.delete(next);
		progress = {
			...reading(progress, ...GRAMMAR_GUIDES.map(({ id }) => id)),
			seeds: { ...progress.seeds, [next]: learned({ recalls: 1 }) },
		};
	}
});

test("the story opens bit by bit, and all of it in the end", () => {
	const told = (progress: LearnPaliProgress) =>
		place.events.filter((event) => isTold(progress, place, event)).length;
	const steps = [[], ...place.seedIds.map((_, i) => place.seedIds.slice(0, i + 1))].map((ids) =>
		told(knowing(ids)),
	);
	assert.equal(steps[0], 1);
	assert.deepEqual(
		steps,
		[...steps].sort((a, b) => a - b),
	);
	assert.equal(steps.at(-1), place.events.length);
	for (const { opensAfter } of place.events) {
		if (Array.isArray(opensAfter)) for (const id of opensAfter) assert.ok(place.seedIds.includes(id), id);
	}
});

test("a lesson opens with one guide, the first that is not finished", () => {
	assert.equal(guideFor(base, "aggregates-not-self")?.id, "gender-nominative");
	const one = reading(base, "gender-nominative");
	assert.equal(guideFor(one, "aggregates-not-self")?.id, "verbs-moods");
	assert.equal(guideFor(one, "dukkha-in-brief"), undefined);
	const read = {
		...one,
		grammarGuides: { "gender-nominative": { ...one.grammarGuides["gender-nominative"], finishedAt: null } },
	};
	assert.equal(
		guideFor(read, "dukkha-in-brief")?.id,
		"gender-nominative",
		"reading alone does not finish it",
	);
});

test("each place says how many passages the course plans for it", () => {
	for (const { id, planned } of PLACES)
		assert.equal(course.places.find((entry) => entry.id === id)?.passages, planned);
});

test("the four truths are real passages", () => {
	for (const id of CORE_SEEDS) assert.ok(getSeed(id) && place.seedIds.includes(id), id);
	for (const event of place.events) for (const id of event.seedIds ?? []) assert.ok(getSeed(id), id);
});

test("every place is on the map", () => {
	for (const { at } of [...PLACES, ...COMING_PLACES]) {
		const [x, y] = onMap(at);
		assert.ok(x > 60 && x < 940 && y > 90 && y < 520, `${x}, ${y}`);
	}
});
