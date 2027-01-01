import assert from "node:assert/strict";
import { test } from "node:test";
import { GRAMMAR_GUIDES, SEEDS, getGrammarGuide, getSeed, grammarGuidesForSeed } from "../../data/learnPali";
import course from "../../data/learnPali/course.json";
import { GROUNDWORK } from "../../data/learnPali/groundwork";
import { SEEDS as WRITTEN_SEEDS } from "../../data/learnPali/seeds";
import { OPENINGS } from "../../data/learnPali/openings";
import { COMING_PLACES, PLACES, WRITTEN_PLACES } from "../../data/learnPali/places";
import { isGateClosed, setGate } from "./groveGate";
import { onMap } from "./groveMap";
import { atStage } from "./groveStages";
import { trialFrom } from "./groveTrial";
import { beginGrove, beginning, placeThing, plant } from "./groveRules";
import { THINGS, TREE_KINDS, emptyGrove, mergeGroves, sanitizeGrove, type GroveState } from "./groveState";
import {
	coreOf,
	UNLOCKS,
	groveItems,
	buddhaTeaches,
	howToOpen,
	isGuideResting,
	isPlaceOpen,
	isTold,
	lessonGrammar,
	litWords,
	passageWaits,
	questState,
	roadsFrom,
	closedBy,
	openedAfter,
	takeRoadTo,
	waitsBehind,
	roadsToCome,
	tasksState,
	unlocked,
} from "./groveUnlocks";
import { DAY_MS, newMemory } from "./memory";
import {
	applyQuestOutcome,
	applyTasksOutcome,
	emptyLearnPaliProgress,
	keepWords,
	mergeLearnPaliProgress,
	sanitizeLearnPaliProgress,
	recordGrammarGuideMiss,
	recordGrammarGuideViewed,
	type LearnPaliProgress,
	type SeedProgress,
} from "./progress";
import { isItem } from "./unlocks";
import { wallOf } from "./vocabulary";

const place = PLACES[0];
const CORE_SEEDS = coreOf(place.id);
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
				missedAt: null,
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
	for (const { id } of half.kinds)
		assert.ok(
			all.kinds.some((kind) => kind.id === id),
			id,
		);
});

test("learning earns more ground, and the learner clears it", () => {
	const at = (learned: number, step: number) => {
		const ground = { [place.id]: step };
		const progress = { ...knowing(place.seedIds.slice(0, learned)), grove: { ...emptyGrove(), ground } };
		const { clearings, canClear } = today(progress);
		return [clearings, canClear];
	};
	assert.deepEqual(at(2, 0), [0, false]);
	assert.deepEqual(at(3, 0), [0, true]);
	assert.deepEqual(at(3, 1), [1, false]);
	assert.deepEqual(at(4, 1), [1, true]);
	assert.deepEqual(at(7, 3), [3, false]);
	assert.deepEqual(at(8, 3), [3, true], "the largest clearing is there before the ninth passage");
	assert.deepEqual(at(9, 4), [4, false]);
	assert.deepEqual(at(0, 2), [2, false], "cleared ground stays");
});

test("a new grove begins wild, and those from before keep what they had", () => {
	const wild = emptyGrove();
	assert.deepEqual(beginning(wild, place), { begun: false, before: false });
	const cleared = beginGrove(wild, place.id);
	assert.deepEqual(beginning(cleared, place), { begun: true, before: false });
	assert.equal(beginGrove({ ...wild, ground: { [place.id]: 2 } }, place.id).ground[place.id], 2);
	const saved = sanitizeLearnPaliProgress(JSON.parse(JSON.stringify({ ...base, grove: cleared })));
	assert.deepEqual(beginning(saved.grove, place), { begun: true, before: false });
	const tree = { kind: "mango" as const, x: 500, y: 560 };
	const planted = (at: number) => beginning(plant(wild, CORE_SEEDS[0], tree, at), place);
	assert.deepEqual(planted(Date.UTC(2026, 11, 20)), { begun: true, before: true });
	assert.deepEqual(
		planted(Date.UTC(2026, 11, 23, 12, 50)),
		{ begun: true, before: false },
		"the first wild groves",
	);
	assert.deepEqual(planted(Date.UTC(2027, 0, 5)), { begun: true, before: false });
});

test("the hut comes from reciting, and shows once it stands", () => {
	const hut = (progress: LearnPaliProgress) => items(progress).find(({ item }) => item.id === "hut")!;
	assert.notEqual(hut(base).state, "open");
	const recited = { ...base, grove: { ...emptyGrove(), recited: { [place.id]: 5 } } };
	assert.deepEqual([hut(recited).state, hut(recited).placed], ["open", 0]);
	const built = { ...recited, grove: placeThing(recited.grove, place.id, "hut", { x: 500, y: 600 }, NOW) };
	assert.deepEqual([hut(built).state, hut(built).placed], ["open", 1]);
});

test("the quest opens the day after the last truth is in the learner's own words", () => {
	const saying = (ids: string[], own: number) =>
		knowing(ids, { recalls: 1, steps: { read: own - DAY_MS, own } });
	const state = (progress: LearnPaliProgress) => questState(progress, place.id, NOW)!;
	assert.deepEqual([state(base).own, state(base).of, state(base).inDays], [0, 4, null]);
	assert.equal(state(saying(CORE_SEEDS.slice(1), NOW - DAY_MS)).inDays, null);
	assert.equal(state(saying(CORE_SEEDS, NOW)).inDays, 1);
	assert.equal(state(saying(CORE_SEEDS, NOW - DAY_MS)).inDays, 0);
});

test("reading, own words and the quest bring what was waiting for them", () => {
	const stateOf = (progress: LearnPaliProgress, id: string) =>
		items(progress).find(({ item }) => item.id === id)!.state;
	const start = knowing(CORE_SEEDS, { recalls: 1 });
	for (const id of ["path", "seat"]) assert.equal(stateOf(start, id), "near", id);
	const read = knowing(CORE_SEEDS, { recalls: 1, steps: { read: 1 } });
	assert.deepEqual([stateOf(read, "path"), stateOf(read, "seat")], ["open", "near"]);
	const said = knowing(CORE_SEEDS, { recalls: 1, steps: { read: 1, own: 2 } });
	assert.equal(stateOf(said, "seat"), "open");

	for (const id of ["buddha", "tree-flame", "bench"]) assert.equal(stateOf(said, id), "near", id);
	const done = applyQuestOutcome(said, place.id, { now: NOW - DAY_MS, dayKey: "2026-12-21" });
	for (const id of ["buddha", "gate"]) assert.equal(stateOf(done, id), "open", id);
	const hasFlame = (progress: LearnPaliProgress) =>
		unlocked(progress, place, items(progress)).kinds.some(({ id }) => id === "flame");
	assert.equal(hasFlame(done), false);
	assert.ok(hasFlame(knowing(CORE_SEEDS, { recalls: 1, steps: { read: 1, own: 2, life: 3 } })));
	assert.equal(stateOf(knowing(["good-friends"]), "bench"), "open");
	// Both came with something else before, and whoever had them keeps them.
	const { kept: _, ...old } = done.grove;
	const before = sanitizeLearnPaliProgress(JSON.parse(JSON.stringify({ ...done, grove: old })));
	assert.ok(hasFlame(before));
	assert.equal(stateOf(before, "bench"), "open");

	// The wheel waits for a later day than the image, and a second recall of each truth.
	assert.notEqual(stateOf(done, "wheel"), "open");
	const twice = {
		...done,
		seeds: knowing(CORE_SEEDS, { recalls: 2, steps: { read: 1, own: 2 } }).seeds,
		grove: placeThing(done.grove, place.id, "buddha", { x: 500, y: 600 }, NOW - DAY_MS),
	};
	assert.equal(stateOf(twice, "wheel"), "open");
});

test("the gate comes with its tasks once the wall is finished, and the quest does not wait for it", () => {
	const gate = (progress: LearnPaliProgress) => items(progress).find(({ item }) => item.id === "gate")!.state;
	const vocabulary = Object.fromEntries(
		wallOf(place.id).map(({ wordId }) => [
			wordId,
			{ memory: newMemory(), dueAt: NOW, lastAt: NOW - DAY_MS, asked: 3, stones: 3 },
		]),
	);
	assert.equal(tasksState({ ...base, vocabulary }, place.id)!.open, false, "nothing is learned");
	const start = knowing(CORE_SEEDS, { recalls: 1, steps: { read: 1, own: 2 } });
	assert.equal(tasksState(start, place.id)!.open, false, "the wall is not finished");
	assert.equal(questState(start, place.id, NOW)!.inDays, 0);
	const walled = { ...start, vocabulary };
	assert.equal(tasksState(walled, place.id)!.open, true);
	assert.notEqual(gate(walled), "open");
	const matched = applyTasksOutcome(walled, place.id, { now: NOW, dayKey: "2026-12-22" });
	assert.equal(gate(matched), "open");
	assert.deepEqual([tasksState(matched, place.id)!.open, matched.grove.quests], [false, {}]);
	const saved = sanitizeLearnPaliProgress(JSON.parse(JSON.stringify(matched)));
	assert.equal(saved.grove.tasks[place.id], NOW);
	assert.equal(mergeLearnPaliProgress(saved, base, NOW).grove.tasks[place.id], NOW);

	// The quest alone brings no gate, except from when it had the tasks in it.
	const later = Date.UTC(2027, 0, 5);
	const quest = (now: number) => applyQuestOutcome(start, place.id, { now, dayKey: "2026-12-22" });
	assert.notEqual(gate(quest(later)), "open");
	assert.equal(gate(quest(NOW)), "open");
	assert.equal(tasksState(quest(NOW), place.id)!.open, false);
	// Whoever matched the tasks before the wall had to be finished keeps the gate, and it stays open.
	const early = applyTasksOutcome(start, place.id, { now: NOW, dayKey: "2026-12-22" });
	assert.equal(gate(early), "open");
	assert.equal(isGateClosed(early, place.id), false);
});

test("the learner opens and closes the gate, and the last choice counts on every device", () => {
	const at = (open: boolean, now: number) => ({ ...base, grove: setGate(base.grove, place.id, open, now) });
	const [open, closed] = [at(true, 5), at(false, 9)];
	for (const both of [mergeLearnPaliProgress(open, closed, NOW), mergeLearnPaliProgress(closed, open, NOW)]) {
		assert.deepEqual(both.grove.gates, { [place.id]: { open: false, at: 9 } });
	}
	const saved = JSON.parse(JSON.stringify(closed));
	saved.grove.gates["deer-park-two"] = { open: true, at: 3 };
	assert.deepEqual(sanitizeLearnPaliProgress(saved).grove.gates, closed.grove.gates);
});

test("quests and own words survive saving and syncing", () => {
	const here = keepWords(
		applyQuestOutcome(base, place.id, { now: 5, dayKey: "2026-12-21" }),
		"a-own",
		" First ",
		5,
	);
	const there = keepWords(
		applyQuestOutcome(base, place.id, { now: 9, dayKey: "2026-12-22" }),
		"a-own",
		"Second",
		9,
	);
	const merged = mergeLearnPaliProgress(here, JSON.parse(JSON.stringify(there)), NOW);
	assert.equal(merged.grove.quests[place.id], 5);
	assert.deepEqual(merged.words, { "a-own": { text: "Second", at: 9 } });
	const damaged = sanitizeLearnPaliProgress(
		{
			words: {
				ok: { text: "x", at: 1 },
				bad: 3,
				__proto__x: { text: "x", at: 1 },
				empty: { text: " ", at: 1 },
				long: { text: "y".repeat(9999), at: 2 },
			},
		},
		NOW,
	);
	assert.deepEqual(Object.keys(damaged.words).sort(), ["long", "ok"]);
	assert.equal(damaged.words.long.text.length, 1200);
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
	assert.equal(waits(base, "eightfold-path"), null, "a guide never holds a passage up");
	assert.deepEqual(waits(base, "craving-arising")?.learn, ["dukkha-in-brief"]);
	const first = knowing(["dukkha-in-brief"]);
	assert.equal(waits(first, "craving-arising"), null);
	assert.deepEqual(waits(first, "cessation-truth")?.learn, ["craving-arising"]);
	assert.deepEqual(waits(first, "aggregates-not-self"), {
		learn: [],
		recall: ["dukkha-in-brief"],
	});
	const recalled = knowing(["dukkha-in-brief"], { recalls: 1 });
	assert.equal(waits(recalled, "aggregates-not-self"), null);
	// Begun or planted before this rule.
	assert.equal(waits(knowing(["cessation-truth"]), "cessation-truth"), null);
	const planted = {
		...base,
		grove: plant(emptyGrove(), "cessation-truth", { kind: "mango", x: 500, y: 600 }, 1),
	};
	assert.equal(waits(planted, "cessation-truth"), null);
});

test("someone can always go on without finishing a guide, and every passage opens but those that wait for another grove", () => {
	const elsewhere = UNLOCKS.items.flatMap(({ passages = [], needs }) => (needs.some(isItem) ? passages : []));
	let progress = base;
	const left = new Set(place.seedIds.filter((id) => !elsewhere.includes(id)));
	assert.ok(left.size >= place.seedIds.length - 2);
	while (left.size) {
		const next = [...left].find((id) => !passageWaits(progress, id, NOW));
		assert.ok(next, `stuck before ${[...left].join(", ")}`);
		left.delete(next);
		progress = {
			...progress,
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

test("a missed guide rests until the next day, unless it is already finished", () => {
	const missed = recordGrammarGuideMiss(base, "verbs-moods", NOW);
	assert.equal(isGuideResting(missed, "verbs-moods", NOW + 1), true);
	assert.equal(isGuideResting(missed, "gender-nominative", NOW), false);
	assert.equal(isGuideResting(missed, "verbs-moods", NOW + DAY_MS), false);
	const finished = reading(base, "verbs-moods");
	assert.equal(recordGrammarGuideMiss(finished, "verbs-moods", NOW), finished);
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

test("every guide that opens a lesson has an opening, in the passage's own words", () => {
	for (const seed of SEEDS) {
		const own = GROUNDWORK[seed.id]?.guides ?? grammarGuidesForSeed(seed.id).map(({ id }) => id);
		const wanted = new Set([...own, ...(seed.parts ?? []).flatMap(({ guide }) => guide ?? [])]);
		const openings = OPENINGS[seed.id] ?? [];
		assert.deepEqual(new Set(openings.map(({ guide }) => guide)), wanted, seed.id);
		for (const opening of openings) {
			const { ask, guide, line, focus } = opening;
			assert.equal(ask.id, `${seed.id}:opening:${guide}`);
			assert.notEqual(ask.kind, "own");
			const text = [seed.pali, ...(seed.parts ?? []).map((part) => part.pali)].join(" ").replace(/\s+/g, " ");
			for (const piece of line.split(" … "))
				assert.ok(text.includes(piece.replace(/\s+/g, " ")), `${ask.id}: ${piece}`);
			const rules = getGrammarGuide(guide)?.rules.map(({ id }) => id) ?? [];
			for (const id of ask.grammarRuleIds) assert.ok(rules.includes(id), `${ask.id}: ${id}`);
			const cut = litWords(opening);
			assert.equal(cut.map((part) => part.text).join(""), line);
			for (const word of focus)
				assert.ok(
					cut.some((part) => part.lit && part.text === word),
					`${ask.id}: ${word}`,
				);
		}
	}
});

test("a lesson opens with a guide nobody has seen, or the one seen longest ago", () => {
	const seen = (times: Record<string, number>): LearnPaliProgress =>
		Object.entries(times).reduce(
			(progress, [id, now]) => recordGrammarGuideViewed(progress, id, { now }),
			emptyLearnPaliProgress(),
		);
	const first = lessonGrammar(seen({ "gender-nominative": 5 }), "eightfold-path");
	assert.deepEqual([first?.guide.id, first?.isNew], ["agreement-plurals", true]);
	const later = lessonGrammar(seen({ "gender-nominative": 5, "agreement-plurals": 9 }), "eightfold-path");
	assert.deepEqual([later?.guide.id, later?.isNew], ["gender-nominative", false]);
	const snare = getSeed("maras-snare");
	const guides = snare?.parts?.map(
		(part) => lessonGrammar(seen({ "from-because": 5 }), "maras-snare", part)?.guide.id,
	);
	assert.deepEqual(guides, ["from-because", "from-because", "done-to"]);
});

test("the Buddha's image teaches Māra's snare once the wheel stands", () => {
	const at = { x: 500, y: 500, at: 1 };
	const having = (...things: string[]): LearnPaliProgress => ({
		...emptyLearnPaliProgress(),
		grove: { ...emptyGrove(), things: { [place.id]: Object.fromEntries(things.map((id) => [id, at])) } },
	});
	assert.equal(buddhaTeaches(having("buddha"), place, NOW), undefined);
	assert.match(passageWaits(having("buddha"), "maras-snare", NOW)?.how ?? "", /wheel/);
	assert.equal(buddhaTeaches(having("buddha", "wheel"), place, NOW), "maras-snare");
	const planted = having("buddha", "wheel");
	planted.grove.trees["maras-snare"] = { ...at, kind: "mango" };
	assert.equal(buddhaTeaches(planted, place, NOW), undefined);
});

test("a grove still being written stays out of the course", () => {
	for (const draft of WRITTEN_PLACES.filter(({ draft }) => draft)) {
		assert.ok(!PLACES.includes(draft));
		assert.ok(COMING_PLACES.some(({ name }) => name === draft.name));
		assert.ok(!SEEDS.some(({ id }) => draft.seedIds.includes(id)));
	}
});

test("the next groves open with the quest of the Deer Park, and stay open", () => {
	const quest = { ...knowing(CORE_SEEDS), grove: { ...emptyGrove(), quests: { "deer-park": NOW - DAY_MS } } };
	assert.ok(isPlaceOpen(base, place, NOW));
	for (const next of WRITTEN_PLACES.slice(1)) {
		assert.ok(!isPlaceOpen(base, next, NOW), next.id);
		assert.ok(isPlaceOpen(quest, next, NOW), next.id);
		assert.ok(howToOpen(next.id), next.id);
		assert.ok(next.road, next.id);
	}
	for (const next of roadsFrom(quest, NOW)) assert.ok(!next.draft);
});

test("where the road divides, the learner takes one way, and the other opens with the quest there", () => {
	const [kesamutta, gaya] = ["kesamutta", "gaya"].map((id) => WRITTEN_PLACES.find((entry) => entry.id === id) as (typeof WRITTEN_PLACES)[number]);
	const withGrove = (grove: Partial<GroveState>): LearnPaliProgress => ({
		...knowing(CORE_SEEDS),
		grove: { ...emptyGrove(), quests: { "deer-park": NOW - DAY_MS }, ...grove },
	});
	const open = (progress: LearnPaliProgress) => [kesamutta, gaya].filter((entry) => isPlaceOpen(progress, entry, NOW)).map(({ id }) => id);
	const before = withGrove({});
	assert.deepEqual(open(before), ["kesamutta", "gaya"]);
	assert.deepEqual(closedBy(before, kesamutta, NOW).map(({ id }) => id), ["gaya"], "said before the choice");
	assert.deepEqual(closedBy(base, kesamutta, NOW), [], "nothing is open yet");

	const chosen = { ...before, grove: takeRoadTo(before.grove, "kesamutta", NOW) };
	assert.deepEqual(open(chosen), ["kesamutta"]);
	assert.equal(waitsBehind(chosen, gaya)?.id, "kesamutta");
	assert.deepEqual(closedBy(chosen, kesamutta, NOW), [], "the choice is made only once");
	assert.match(passageWaits(chosen, gaya.seedIds[0], NOW)?.how ?? "", /Kesamutta/);
	assert.ok(isPlaceOpen(chosen, place, NOW), "the Deer Park is always open");

	const done = { ...chosen, grove: { ...chosen.grove, quests: { ...chosen.grove.quests, kesamutta: NOW } } };
	assert.deepEqual(open(done), ["kesamutta", "gaya"]);
	assert.equal(openedAfter(done, gaya)?.id, "kesamutta");
	assert.deepEqual(closedBy(done, gaya, NOW), []);

	// Whoever was in both before there was a choice keeps both.
	const tree = (id: string) => ({ [id]: { x: 1, y: 1, at: NOW, kind: "mango" as const } });
	const both = { ...tree(kesamutta.seedIds[0]), ...tree(gaya.seedIds[0]) };
	assert.deepEqual(open(withGrove({ trees: both })), ["kesamutta", "gaya"]);
	assert.deepEqual(open(withGrove({ met: { "ox-and-dog": 1, "thirty-friends": 1 } })), ["kesamutta", "gaya"]);
	assert.deepEqual(open(withGrove({ trees: tree(gaya.seedIds[0]) })), ["gaya"]);
	assert.deepEqual(open(withGrove({ trees: both, roads: { kesamutta: 1 } })), ["kesamutta", "gaya"], "what was begun never closes");

	assert.equal(takeRoadTo(chosen.grove, "kesamutta", NOW + 5), chosen.grove);
	assert.equal(takeRoadTo(before.grove, "deer-park", NOW), before.grove);
	const known = { seed: () => true, place: (id: string) => id !== "nowhere", learnedIn: () => 0, saidAt: undefined };
	assert.deepEqual(sanitizeGrove({ ...emptyGrove(), roads: { kesamutta: 5, nowhere: 5, gaya: "x" } }, known).roads, { kesamutta: 5 });
	assert.deepEqual(mergeGroves(chosen.grove, { ...emptyGrove(), roads: { kesamutta: 3 } }).roads, { kesamutta: 3 });
});

test("a part with a guide of its own opens with it, and falls back to nothing when there is none", () => {
	for (const seed of WRITTEN_SEEDS) {
		for (const part of seed.parts ?? []) {
			if (part.guide)
				assert.ok(
					OPENINGS[seed.id]?.some(({ guide }) => guide === part.guide),
					`${seed.id} ${part.id}`,
				);
		}
	}
});

test("only Kesamutta has rice that ripens, the day after its stupa stands", () => {
	const kesamutta = WRITTEN_PLACES.find(({ id }) => id === "kesamutta");
	assert.ok(kesamutta);
	for (const id of ["harvest", "stupa"])
		assert.deepEqual(UNLOCKS.items.find((item) => item.id === id)?.places, ["kesamutta"], id);
	assert.ok(!today(knowing(CORE_SEEDS)).has("harvest"));
	const stateAt = (grove: LearnPaliProgress["grove"], id: string) =>
		groveItems({ ...base, grove }, kesamutta, NOW).find(({ item }) => item.id === id)?.state;
	const quests = { "deer-park": NOW - 9 * DAY_MS, kesamutta: NOW - 2 * DAY_MS };
	const done = { ...emptyGrove(), quests };
	assert.notEqual(stateAt({ ...done, quests: { "deer-park": quests["deer-park"] } }, "stupa"), "open");
	assert.equal(stateAt(done, "stupa"), "open");
	assert.notEqual(stateAt(done, "harvest"), "open", "it waits for the stupa");
	const placed = (at: number) => placeThing(done, kesamutta.id, "stupa", { x: 700, y: 600 }, at);
	assert.notEqual(stateAt(placed(NOW), "harvest"), "open", "on the same day");
	assert.equal(stateAt(placed(NOW - DAY_MS), "harvest"), "open", "the day after");
});

test("every grove has water, from a stream or a well but never both", () => {
	for (const { id } of UNLOCKS.places) {
		const has = (itemId: string) => {
			const item = UNLOCKS.items.find((one) => one.id === itemId);
			return !item?.places || item.places.includes(id);
		};
		assert.notEqual(has("stream-water"), has("well-water"), id);
		assert.equal(has("lotus"), has("stream-water"), id);
		assert.equal(has("well-jars"), has("well-water"), id);
	}
});

test("while the next groves are being written, the quest of the Deer Park says where its road will lead", () => {
	assert.deepEqual(roadsToCome("deer-park").map(({ id }) => id), WRITTEN_PLACES.filter(({ draft }) => draft).map(({ id }) => id));
	assert.deepEqual(roadsToCome("kesamutta"), []);
	const done = { ...knowing(CORE_SEEDS), grove: { ...emptyGrove(), quests: { "deer-park": NOW - DAY_MS } } };
	for (const next of WRITTEN_PLACES.slice(1)) assert.equal(isPlaceOpen(done, { ...next, draft: undefined }, NOW), true);
});

test("a trial of the open quest leaves the other groves closed", () => {
	const trial = atStage(trialFrom(base, NOW), "quest", NOW);
	assert.equal(questState(trial, "deer-park", NOW)?.inDays, 0);
	assert.ok(!questState(trial, "deer-park", NOW)?.done);
	for (const next of WRITTEN_PLACES.slice(1)) assert.ok(!isPlaceOpen(trial, next, NOW));
});
