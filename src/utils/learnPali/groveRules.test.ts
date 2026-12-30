import assert from "node:assert/strict";
import { test } from "node:test";
import { getSeed } from "../../data/learnPali";
import { PLACES, WRITTEN_PLACES, placeOfSeed } from "../../data/learnPali/places";
import { hourOf, moonlight, orbAt } from "./groveGround";
import { SPRITE, drawMoment, rng, type Ctx } from "./groveTrees";
import { SHAPES, momentOf } from "./groveGrowing";
import { newMemory } from "./memory";
import { wallOf } from "./vocabulary";
import { bushesAround } from "./groveGround";
import { BITES } from "./groveItems";
import { WET_MS, dampAt, fullAt, puddlesUnder } from "./groveRain";
import { Raid, SneakingElephant } from "./groveAnimals";
import { Ways } from "./groveWays";
import {
	blockedAt,
	cattleVisit,
	intrudersOf,
	importTryoutGrove,
	deerVisit,
	passingDeer,
	fullnessOf,
	gateAt,
	roadY,
	growWildflower,
	landAt,
	lookIn,
	placeThing,
	clearGround,
	hasRoom,
	plant,
	streamX,
	thingBlockedAt,
	treeSize,
	treeState,
} from "./groveRules";
import {
	CLEARINGS,
	TREE_KINDS,
	emptyGrove,
	isCleared,
	isWithin,
	mergeGroves,
	nextKey,
	sanitizeGrove,
	type Hurt,
	type ThingId,
	type TreeKind,
} from "./groveState";
import {
	DAY_MS,
	emptyLearnPaliProgress,
	mergeLearnPaliProgress,
	sanitizeLearnPaliProgress,
	type SeedProgress,
} from "./progress";

const place = PLACES[0];
const land = landAt(place, CLEARINGS.length - 1);
const NOW = new Date(2026, 11, 22, 12).getTime();
const INSIDE = { x: 430, y: 450 };
const OUTSIDE = { x: 1700, y: 600 };
const tree = (at: { x: number; y: number }, hurt?: Hurt) => ({
	kind: "mango" as const,
	...at,
	at: 1,
	...(hurt ? { hurt } : {}),
});
/** Saved progress with this many clear recalls, the last at `reviewed`. */
const saved = (recalls: number, reviewed: number, extra: Partial<SeedProgress> = {}): SeedProgress => ({
	plantedAt: 1,
	learnedAt: 1,
	dueAt: reviewed + 10 * DAY_MS,
	recalls,
	countedAt: reviewed,
	memory: newMemory(),
	lastReviewedAt: reviewed,
	lastIndependentAt: reviewed,
	reviewCount: recalls,
	independentCount: recalls,
	hintedCount: 0,
	wrongCount: 0,
	...extra,
});
/** A passage with every further step, learned in three parts. */
const seed = { ...getSeed("craving-arising")!, newLine: { items: [] } as never, dailyLife: [] };
const DONE = { read: 2, own: 3, life: 4 };
const look = (value: SeedProgress, at = INSIDE, now = NOW, hurt?: Hurt) =>
	treeState(land, seed, tree(at, hurt), value, now);

test("places list real passages, each in one place", () => {
	const ids = PLACES.flatMap((entry) => entry.seedIds);
	assert.equal(new Set(ids).size, ids.length);
	for (const id of ids) assert.ok(getSeed(id), id);
	assert.equal(placeOfSeed("craving-arising")?.id, "deer-park");
});

test("a tree shows what the learner can do", () => {
	const { learnedAt: _, ...unlearned } = saved(0, NOW, { parts: { a: 1, b: 2 }, lastReviewedAt: null });
	const shape = (value: SeedProgress, at = INSIDE) => {
		const { size, fruit, evergreen } = look(value, at);
		return [size, fruit, evergreen];
	};
	assert.deepEqual(shape(unlearned), [0, "none", false], "a seed in the ground");
	assert.equal(treeState(land, seed, tree(INSIDE), undefined, NOW).size, 0);
	assert.deepEqual(shape(saved(0, NOW)), [1, "none", false]);
	assert.deepEqual(shape(saved(1, NOW)), [2, "none", false]);
	assert.deepEqual(shape(saved(1, NOW, { steps: { read: 2 } })), [3, "none", false]);
	assert.deepEqual(shape(saved(1, NOW, { steps: { read: 2, own: 3 } })), [3, "bloom", false]);
	assert.deepEqual(shape(saved(2, NOW, { steps: DONE })), [3, "fruit", false]);
	assert.deepEqual(shape(saved(3, NOW, { steps: DONE })), [3, "fruit", true]);
	assert.deepEqual(shape(saved(3, NOW, { steps: DONE }), OUTSIDE), [3, "fruit", false]);
	assert.deepEqual(shape(saved(9, NOW)), [2, "none", false], "recall alone is not enough");
	assert.ok(look(saved(3, NOW, { steps: DONE })).scale > 1, "three parts make a bigger tree");
	assert.equal(look(saved(1, NOW)).scale, 1);
});

const base = emptyLearnPaliProgress();
/** What elephants did to the tree of one passage in this many days away. */
const visit = (away: number, value: SeedProgress, at = INSIDE, days: string[] = [], now = NOW) =>
	lookIn(
		{
			...base,
			days,
			seeds: { "craving-arising": value },
			grove: { ...emptyGrove(), trees: { "craving-arising": tree(at) }, seenAt: now - away * DAY_MS },
		},
		place,
		land,
		now,
	).grove.trees["craving-arising"].hurt;
/** The share of many different days on which they came. */
const share = (away: number, make: (now: number) => SeedProgress, at = INSIDE) =>
	Array.from({ length: 400 }, (_, i) => NOW + i * DAY_MS).filter((now) => visit(away, make(now), at, [], now))
		.length / 400;

test("elephants never come to a grove that is visited daily", () => {
	assert.equal(
		share(1, (now) => saved(2, now - 40 * DAY_MS)),
		0,
	);
	assert.equal(
		share(1, (now) => saved(2, now - 40 * DAY_MS), OUTSIDE),
		0,
	);
	const everyDay = Array.from({ length: 40 }, (_, i) =>
		new Date(Date.UTC(2026, 11, 22) - i * DAY_MS).toISOString().slice(0, 10),
	);
	for (const at of [INSIDE, OUTSIDE]) {
		assert.equal(visit(30, saved(2, NOW - 40 * DAY_MS), at, everyDay), undefined);
	}
});

test("the longer nobody looks in, the likelier they are, by chance", () => {
	const late = (now: number) => saved(2, now - 40 * DAY_MS);
	// Back on the third day, two were missed.
	const [two, three, four, thirty] = [2, 3, 4, 30].map((missed) => share(missed + 1, late));
	assert.equal(two, 0);
	assert.ok(three > 0.4 && three < 0.6, String(three));
	assert.ok(four > 0.72 && four < 0.88, String(four));
	assert.ok(thirty > 0.99, String(thirty));
	const once = saved(2, NOW - 40 * DAY_MS);
	assert.deepEqual(visit(30, once), visit(30, once), "looking again changes nothing");
});

/** A wall where every word has this many stones and is overdue. */
const wallWith = (stones: number) =>
	Object.fromEntries(
		wallOf(place.id).map(({ wordId }) => [
			wordId,
			{ memory: newMemory(), dueAt: NOW - 50 * DAY_MS, lastAt: NOW - 60 * DAY_MS, asked: stones, stones },
		]),
	);
const away30 = (stones: number, gate: Partial<GroveState> = {}) =>
	lookIn(
		{
			...base,
			vocabulary: wallWith(stones),
			seeds: { "craving-arising": saved(2, NOW - 40 * DAY_MS) },
			grove: {
				...emptyGrove(),
				trees: { "craving-arising": tree(INSIDE) },
				seenAt: NOW - 30 * DAY_MS,
				...gate,
			},
		},
		place,
		land,
		NOW,
	);

test("elephants knock stones loose once after a long time away, and stay outside a finished wall with a closed gate", () => {
	const open = away30(2);
	const words = wallOf(place.id).length;
	assert.equal(open.knocked.length, Math.ceil(words / 2));
	assert.ok(open.knocked.every((id) => open.vocabulary[id].stones === 1));
	assert.ok(open.grove.trees["craving-arising"].hurt);
	const isHurtWith = (stones: number, gate?: Partial<GroveState>) => {
		const { grove, knocked } = away30(stones, gate);
		if (stones === 3) assert.deepEqual(knocked, [], "the stones of a finished wall stay");
		return grove.trees["craving-arising"].hurt !== undefined;
	};
	const tasks = { [place.id]: NOW - 40 * DAY_MS };
	const gates = (open: boolean) => ({ [place.id]: { open, at: NOW - 35 * DAY_MS } });
	assert.ok(isHurtWith(3), "there is an opening where the gate will stand");
	assert.ok(!isHurtWith(3, { tasks }), "a gate is closed at first");
	assert.ok(!isHurtWith(3, { kept: { [`${place.id}/gate`]: NOW } }), "a gate from before");
	assert.ok(!isHurtWith(3, { tasks, gates: gates(false) }));
	assert.ok(isHurtWith(3, { tasks, gates: gates(true) }), "the learner left it open");
	assert.ok(isHurtWith(2, { tasks, gates: gates(false) }), "the wall is not finished");
});

test("they want branches, and inside the grove only what was waiting", () => {
	const longAgo = NOW - 40 * DAY_MS;
	assert.equal(visit(30, saved(0, longAgo)), undefined, "a sprout is safe");
	assert.equal(visit(30, saved(2, longAgo, { dueAt: NOW + DAY_MS })), undefined);
	assert.ok(visit(30, saved(2, longAgo, { dueAt: NOW + DAY_MS }), OUTSIDE));
});

test("a setback is a stage or two of the tree, and a clear recall undoes it", () => {
	const at = NOW - DAY_MS;
	const full = saved(2, NOW - 9 * DAY_MS, { steps: DONE });
	const shape = (value: SeedProgress, hurt?: Hurt) => {
		const { size, fruit, broken } = look(value, INSIDE, NOW, hurt);
		return [size, fruit, broken];
	};
	assert.deepEqual(shape(full), [3, "fruit", false]);
	assert.deepEqual(shape(full, { at, by: 1 }), [3, "none", true]);
	assert.deepEqual(shape(saved(1, NOW - 9 * DAY_MS, { steps: { read: 2 } }), { at, by: 1 }), [
		2,
		"none",
		true,
	]);
	assert.deepEqual(
		shape(saved(1, NOW - 9 * DAY_MS), { at, by: 2 }),
		[1, "none", false],
		"never less than a sprout",
	);
	assert.deepEqual(shape(saved(3, NOW, { steps: DONE }), { at, by: 2 }), [3, "fruit", false]);
	assert.equal(look(saved(2, NOW - 40 * DAY_MS)).atRisk, true, "footprints when a recall is waiting");
	assert.equal(look(saved(2, NOW)).atRisk, false);
	assert.equal(look(saved(3, NOW - 40 * DAY_MS, { steps: DONE })).atRisk, false, "evergreen is safe");
});

test("open ground, and nothing moves once placed", () => {
	const grove = plant(emptyGrove(), "craving-arising", { kind: "sal", ...INSIDE }, NOW);
	assert.equal(blockedAt(place, emptyGrove(), INSIDE.x, INSIDE.y), null);
	assert.equal(blockedAt(place, emptyGrove(), OUTSIDE.x, OUTSIDE.y), null);
	assert.ok(!isCleared(land, OUTSIDE.x, OUTSIDE.y));
	assert.equal(blockedAt(place, grove, INSIDE.x + 20, INSIDE.y), "taken");
	assert.equal(blockedAt(place, grove, streamX(600), 600), "water");
	assert.equal(blockedAt(place, grove, 700, 100), "edge");
	assert.equal(plant(grove, "craving-arising", { kind: "bodhi", ...OUTSIDE }, NOW), grove);
	for (const [step] of CLEARINGS.entries()) {
		const gate = gateAt(landAt(place, step));
		assert.equal(blockedAt(place, emptyGrove(), gate.x, gate.y), "taken", "the gate moves here later");
	}
	const seated = placeThing(grove, place.id, "buddha", { x: 300, y: 600 }, NOW);
	assert.equal(blockedAt(place, seated, 340, 600), "taken");
	assert.equal(placeThing(seated, place.id, "buddha", INSIDE, NOW), seated, "one image in a grove");
	assert.deepEqual(
		sanitizeLearnPaliProgress(JSON.parse(JSON.stringify({ ...base, grove: seated })), NOW).grove,
		seated,
	);
});

test("a grove holds a few patches of each flower", () => {
	let grove = emptyGrove();
	for (let i = 0; i < 6; i++)
		grove = placeThing(grove, place.id, "flower-jasmine", { x: i * 100, y: 600 }, i);
	assert.deepEqual(Object.keys(grove.things[place.id]), [
		"flower-jasmine",
		...[2, 3, 4].map((n) => `flower-jasmine#${n}`),
	]);
	assert.equal(nextKey("flower-jasmine", grove.things[place.id]), null);
	const raw = {
		...base,
		grove: {
			...grove,
			things: {
				[place.id]: {
					...grove.things[place.id],
					"flower-jasmine#9": { x: 1, y: 1, at: 1 },
					fridge: { x: 1, y: 1, at: 1 },
				},
			},
		},
	};
	assert.deepEqual(sanitizeLearnPaliProgress(raw, NOW).grove.things, grove.things);
});

test("more deer come to a grove that is well looked after, and stay once there is water", () => {
	const learned = (count: number, at: number) =>
		Object.fromEntries(
			PLACES.flatMap(({ seedIds }) => seedIds)
				.slice(0, count)
				.map((id) => [id, saved(1, at, { learnedAt: at })]),
		);
	const herd = (count: number, at: number, water = false, more = {}) => {
		const seeds = Object.fromEntries(
			Object.entries(learned(count, at)).map(([id, seed]) => [id, { ...seed, ...more }]),
		);
		return deerVisit({ ...base, seeds }, true, water, NOW).count;
	};
	const well = { recalls: 2, dueAt: NOW + 5 * DAY_MS };
	const before = NOW - 3 * DAY_MS;
	assert.equal(deerVisit({ ...base, seeds: learned(4, NOW) }, false, false, NOW).count, 0);
	assert.equal(herd(4, before), 0, "nobody practised today");
	assert.equal(herd(6, NOW), 1, "a young grove");
	assert.equal(herd(6, NOW, false, well), 3);
	assert.equal(herd(6, before, true, well), 3, "they stay by the water");
	assert.equal(herd(6, before, true, { recalls: 2, dueAt: before }), 1, "fewer while it needs care");
});

test("a grove from before clearings keeps its ground, seats and images", () => {
	const old = {
		trees: { "craving-arising": tree({ x: 200, y: 545 }) },
		seats: { "deer-park": { kind: "sala", x: 1000, y: 600, at: 3 } },
		buddhas: { "deer-park": { x: 500, y: 650, at: 4 } },
	};
	const { grove } = sanitizeLearnPaliProgress({ ...base, grove: old }, NOW);
	assert.deepEqual(Object.keys(grove.things["deer-park"]).sort(), ["buddha", "hall"]);
	assert.ok(isCleared(landAt(place, grove.ground["deer-park"]), 200, 545));
	assert.deepEqual(sanitizeLearnPaliProgress({ ...base, grove }, NOW).grove, grove, "and only once");
});

test("a wooden seat from before becomes the bench, and leaves the stone seat free", () => {
	const known = { seed: () => true, place: () => true, learnedIn: () => 0, saidAt: undefined };
	const spot = { x: 700, y: 600, at: 5 };
	const wooden = { ...emptyGrove(), things: { [place.id]: { seat: { ...spot, look: "wood" } } } };
	const moved = sanitizeGrove(wooden, known);
	assert.deepEqual(moved.things[place.id], { bench: spot });
	assert.equal(nextKey("seat", moved.things[place.id]), "seat");
	const both = placeThing(moved, place.id, "seat", { x: 900, y: 600 }, 9);
	const synced = mergeGroves(sanitizeGrove(wooden, known), sanitizeGrove(both, known));
	assert.deepEqual(synced.things, both.things, "another device still has the old record");
	const stone = { ...emptyGrove(), things: { [place.id]: { seat: { ...spot, look: "stone" } } } };
	assert.deepEqual(sanitizeGrove(stone, known).things[place.id], { seat: spot });
});

test("what was earned under an older rule is kept, and only from before", () => {
	const known = { seed: () => true, place: () => true, learnedIn: () => 0, saidAt: 7 };
	const { kept: _, ...before } = { ...emptyGrove(), quests: { [place.id]: 9 } };
	assert.deepEqual(sanitizeGrove(before, known).kept, { "tree-flame": 9, bench: 7 });
	const since = { ...emptyGrove(), quests: { [place.id]: 9 } };
	assert.deepEqual(sanitizeGrove(since, known).kept, {}, "earned since, by the new rules");
	const merged = mergeGroves(sanitizeGrove(before, known), sanitizeGrove(since, known));
	assert.deepEqual(merged.kept, { "tree-flame": 9, bench: 7 });
});

test("ground that grew by itself stays, and from then on the learner chooses", () => {
	const known = { seed: () => true, place: () => true, learnedIn: () => 7, saidAt: undefined };
	const { groundChosen: _, ...before } = emptyGrove();
	assert.equal(sanitizeGrove(before, known).ground[place.id], 2);
	assert.equal(sanitizeGrove({ ...before, ground: { [place.id]: 3 } }, known).ground[place.id], 3);
	assert.deepEqual(sanitizeGrove(emptyGrove(), known).ground, {}, "a grove by choice waits");
	let grove = emptyGrove();
	for (let i = 0; i < 9; i++) grove = clearGround(grove, place.id);
	assert.equal(grove.ground[place.id], CLEARINGS.length - 1, "and no more than there is");
	assert.equal(mergeGroves(grove, emptyGrove()).ground[place.id], CLEARINGS.length - 1);
});

/** A passage of this place that has parts, and so a bigger tree, or one that hasn’t. */
const seedWith = (parts: boolean) => place.seedIds.find((id) => Boolean(getSeed(id)?.parts) === parts) as string;

/** How far its wood reaches to either side where a full-grown tree meets the ground, in units of its picture. */
function footOf(kind: TreeKind): number {
	let far = 0;
	for (let shape = 0; shape < SHAPES; shape++) {
		let [scale, dx, dy] = [1, -SPRITE.footX, -SPRITE.footY];
		const kept: [number, number, number][] = [];
		const mark = (x: number, y: number, r = 0) => {
			// Up to the height of a seat beside it.
			if (y * scale + dy > -40) far = Math.max(far, Math.abs(x * scale + dx) + r * scale);
		};
		const context = {
			save: () => kept.push([scale, dx, dy]),
			restore: () => ([scale, dx, dy] = kept.pop() ?? [1, 0, 0]),
			translate: (x: number, y: number) => ([dx, dy] = [dx + x * scale, dy + y * scale]),
			scale: (by: number) => (scale *= by),
			moveTo: mark,
			lineTo: mark,
			quadraticCurveTo: (_x: number, _y: number, x: number, y: number) => mark(x, y),
			arc: mark,
		} as Partial<Ctx>;
		const g = new Proxy(context, { get: (own, name) => Reflect.get(own, name) ?? (() => {}) });
		drawMoment({ getContext: () => g } as unknown as HTMLCanvasElement, kind, { ...momentOf(3), shape }, 1);
	}
	return far;
}

test("a low seat may stand in a tree’s shade, and never cuts through its trunk", () => {
	const seedId = seedWith(false);
	const [x, y] = [430, 560];
	const halves = { seat: 52, bench: 58, "seat-bodhi": 72 } as const;
	const at = (kind: TreeKind) => ({ ...emptyGrove(), trees: { [seedId]: { kind, x, y, at: 1 } } });
	for (const { id: kind } of TREE_KINDS) {
		const grove = at(kind);
		const why = (thing: ThingId, dx: number, dy: number) =>
			thingBlockedAt(place, grove, land, thing, x + dx, y + dy);
		const foot = footOf(kind) * treeSize(y);
		assert.ok(foot > 8 && foot < 100, `${kind} ${foot}`);
		for (const [thing, half] of Object.entries(halves) as [keyof typeof halves, number][]) {
			for (const side of [-1, 1]) {
				const near = Array.from({ length: 200 }, (_, dx) => dx).find((dx) => !why(thing, dx * side, 0));
				assert.ok(near && near >= half + foot, `${thing} is clear of the ${kind}: ${near}, ${foot}`);
				assert.ok(near < half + foot + 18, `and in its shade: ${near}, ${foot}`);
			}
			assert.equal(why(thing, 0, 0), "taken");
			assert.equal(why(thing, 0, 54), null, `${thing} before the ${kind}`);
			assert.equal(why(thing, 0, -60), "taken", "the trunk would stand before it");
			assert.equal(why(thing, 0, -80), null);
		}
	}
	for (const thing of ["wheel", "hut", "hall", "well", "seat-wayside", "flower-flax"] as const) {
		assert.equal(thingBlockedAt(place, at("mango"), land, thing, x - 90, y), "taken", `${thing} keeps its distance`);
	}
});

test("a tree may give its shade to a seat that is there already, and a longer passage’s tree needs more room", () => {
	const [short, long] = [false, true].map((parts) => seedWith(parts));
	const seat = { x: 430, y: 560 };
	const grove = placeThing(emptyGrove(), place.id, "seat", seat, NOW);
	const why = (dx: number, seedId = short, kind: TreeKind = "mango") =>
		blockedAt(place, grove, seat.x + dx, seat.y, { seedId, kind });
	assert.equal(why(75), null);
	assert.equal(why(75, long), "taken");
	assert.equal(why(84, long), null);
	assert.equal(why(75, short, "banyan"), "taken", "its hanging roots reach the ground");
	assert.equal(why(40), "taken");
	assert.equal(blockedAt(place, grove, seat.x + 76, seat.y), "taken", "animals keep off");
	const hut = placeThing(emptyGrove(), place.id, "hut", seat, NOW);
	assert.equal(blockedAt(place, hut, seat.x + 120, seat.y, { seedId: short, kind: "mango" }), "taken");
	// Whatever stands closer from before stays where it is.
	const close = { ...grove, trees: { [short]: tree({ x: seat.x + 30, y: seat.y }) } };
	const kept = sanitizeLearnPaliProgress(JSON.parse(JSON.stringify({ ...emptyLearnPaliProgress(), grove: close })), NOW);
	assert.deepEqual(kept.grove.things[place.id].seat, close.things[place.id].seat);
	assert.deepEqual(kept.grove.trees[short], close.trees[short]);
});

test("an elephant that comes for a tree doesn’t stand on the seat beside it", () => {
	const [x, y] = [350, 560];
	const seat = { x: x + 90, y: y + 4 };
	const solids = [
		{ x, y, room: 35 },
		{ ...seat, room: 50 },
	];
	const ways = new Ways({ land, stones: [], closed: false, posts: false, road: true, solids, bushes: [] });
	for (const by of ["elephant", "cattle"] as const) {
		const raid = new Raid({ id: "", x, y }, by, 1, ways, () => true, 0);
		let now = 0;
		while (!raid.isLeaving(now + 100)) now += 100;
		const { y: stands } = raid.actor(now);
		assert.ok(stands > seat.y + 40, `${by} ${stands}`);
	}
});

test("a full clearing has no room until more ground is cleared", () => {
	const [small, wider] = [landAt(place, 0), landAt(place, 1)];
	assert.ok(hasRoom(place, emptyGrove(), small) && hasRoom(place, emptyGrove(), small, "buddha"));
	const flowers: Record<string, { x: number; y: number; at: number }> = {};
	for (let y = 380; y < 800; y += 40) {
		for (let x = 240; x < 1160; x += 60) {
			if (isCleared(small, x, y)) flowers[`flower-flax#${x}${y}`] = { x, y, at: 1 };
		}
	}
	const full = { ...emptyGrove(), things: { [place.id]: flowers } };
	assert.ok(!hasRoom(place, full, small) && !hasRoom(place, full, small, "wheel"));
	assert.ok(hasRoom(place, full, wider) && hasRoom(place, full, wider, "wheel"));
});

test("the grove is saved, cleaned and merged with the rest", () => {
	const first = plant(emptyGrove(), "craving-arising", { kind: "sal", ...INSIDE }, 10);
	const second = plant(emptyGrove(), "craving-arising", { kind: "bodhi", ...OUTSIDE }, 20);
	assert.deepEqual(mergeGroves(first, second).trees, first.trees);
	assert.deepEqual(mergeGroves(second, first).trees, first.trees);
	const progress = { ...emptyLearnPaliProgress(), grove: first };
	const again = sanitizeLearnPaliProgress(JSON.parse(JSON.stringify(progress)), NOW);
	assert.deepEqual(again.grove, first);
	assert.deepEqual(mergeLearnPaliProgress(emptyLearnPaliProgress(), progress, NOW).grove, first);
	// Before setbacks had stages.
	const broken = { trees: { "craving-arising": { ...tree(INSIDE), brokenAt: 50 } } };
	assert.deepEqual(
		sanitizeLearnPaliProgress({ ...progress, grove: broken }, NOW).grove.trees["craving-arising"].hurt,
		{ at: 50, by: 1 },
	);
	// Saved before the grove existed, or damaged.
	const { grove: _, ...older } = progress;
	assert.deepEqual(sanitizeLearnPaliProgress(older, NOW).grove, emptyGrove());
	const bad = {
		trees: { "craving-arising": { kind: "oak", x: 1, y: 1, at: 1 }, nope: tree(INSIDE) },
		things: { "deer-park": { hall: { x: "1", y: 2, at: 3 } } },
	};
	assert.deepEqual(sanitizeLearnPaliProgress({ ...older, grove: bad }, NOW).grove, emptyGrove());
	assert.ok(!JSON.stringify(again).includes("undefined"));
});

test("the try-out's tree comes over once", () => {
	const progress = {
		...emptyLearnPaliProgress(),
		seeds: { "craving-arising": saved(0, NOW, { parts: { a: 5 } }) },
	};
	const raw = JSON.stringify({ version: 1, tree: "mango", spot: 2, sit: "sala" });
	const grove = importTryoutGrove(progress, raw);
	assert.equal(grove.trees["craving-arising"].kind, "mango");
	assert.ok(grove.things["deer-park"].hall);
	for (const spot of [0, 1, 2]) {
		const { x, y } = importTryoutGrove(progress, JSON.stringify({ version: 1, tree: "sal", spot })).trees[
			"craving-arising"
		];
		assert.equal(blockedAt(place, emptyGrove(), x, y), null);
		assert.ok(isCleared(land, x, y));
	}
	const { x, y } = grove.things["deer-park"].hall;
	assert.equal(blockedAt(place, { ...grove, things: {} }, x, y), null);
	assert.equal(importTryoutGrove({ ...progress, grove }, raw), grove);
	assert.equal(importTryoutGrove(progress, "{"), progress.grove);
	assert.equal(importTryoutGrove(progress, null), progress.grove);
});

test("elephants drink at the stream, and only outside a finished wall", () => {
	for (const step of CLEARINGS.keys()) {
		const land = landAt(place, step);
		const [cx, cy, rx, ry] = land;
		const elephant = new SneakingElephant();
		const ways = new Ways({ land, stones: [], closed: false, posts: false, road: true, solids: [], bushes: [] });
		const see = { ways, inSight: () => true };
		let drinks = 0;
		for (let i = 0; i < 60; i++) {
			elephant.come(land, "inside", [], { ...see, open: () => true }, 0);
			if (elephant.comesTo === "drink") drinks += 1;
		}
		assert.ok(drinks > 20 && drinks < 60, `${drinks} of 60 came to drink`);
		for (let i = 0; i < 20; i++) {
			elephant.come(land, "outside", [], { ...see, open: () => true }, 0);
			assert.equal(elephant.comesTo, "drink");
			const at = elephant.at(25_000) as { x: number; y: number };
			assert.ok(((at.x - cx) / rx) ** 2 + ((at.y - cy) / ry) ** 2 > 1, "inside the wall");
		}
		elephant.come(land, "none", [], { ...see, open: () => true }, 0);
		assert.equal(elephant.comesTo, null, "there is no water yet");
		elephant.come(land, "inside", [], { ...see, open: () => false }, 0);
		assert.equal(elephant.comesTo, null, "no room at the water");
	}
});

test("elephants eat only from plants outside the clearing, three mouthfuls at a time", () => {
	const land = landAt(place, 0);
	const [cx, cy, rx, ry] = land;
	const plants = bushesAround(land, false, false, false);
	const elephant = new SneakingElephant();
	const ways = new Ways({ land, stones: [], closed: false, posts: false, road: true, solids: [], bushes: plants });
	const see = { ways, inSight: () => true, open: () => true };
	let meals = 0;
	for (let i = 0; i < 60; i++) {
		elephant.come(land, "none", plants, see, 0);
		if (elephant.comesTo !== "eat") continue;
		meals += 1;
		assert.equal(elephant.meal(0), null, "it has not arrived");
		const { plant, bites } = elephant.meal(10 * 60_000) as { plant: { x: number; y: number }; bites: number };
		assert.equal(bites, BITES);
		assert.ok(((plant.x - cx) / rx) ** 2 + ((plant.y - cy) / ry) ** 2 > 1, "in the clearing");
	}
	assert.ok(meals > 10 && meals < 50, `${meals} of 60 came to eat`);
});

test("wildflowers come up on wild ground, clear of everything, and are never lost", () => {
	const random = rng(3);
	const small = landAt(place, 0);
	let progress = emptyLearnPaliProgress();
	for (let i = 0; i < 120; i++) progress = growWildflower(progress, place, small, NOW + i, random);
	const flowers = progress.grove.wild[place.id];
	assert.ok(flowers.length > 100);
	const gate = gateAt(small);
	for (const { x, y } of flowers) {
		assert.ok(!isCleared(small, x, y), `${x}, ${y} is in the clearing`);
		assert.equal(blockedAt(place, progress.grove, x, y), null);
		assert.ok(x <= gate.x - 45 || Math.abs(y - roadY(gate, x)) >= 48, "on the road");
	}
	const known = { seed: () => true, place: () => true, learnedIn: () => 0, saidAt: undefined };
	const saved = sanitizeGrove(JSON.parse(JSON.stringify(progress.grove)), known);
	assert.deepEqual(saved.wild, progress.grove.wild);
	const [one, two] = [flowers.slice(0, 60), flowers.slice(40)].map((some) => ({
		...emptyGrove(),
		wild: { [place.id]: some },
	}));
	assert.deepEqual(mergeGroves(one, two).wild[place.id], flowers);
	assert.deepEqual(mergeGroves(two, one).wild[place.id], flowers);
	assert.deepEqual(sanitizeGrove({ wild: { [place.id]: [{ x: 1e9, y: 3, at: 1 }, null] } }, known).wild, {});
});

test("the moon gives the light of its phase", () => {
	// A full moon on 24 December 2026, and a new one on 9 December.
	assert.ok(moonlight(Date.UTC(2026, 11, 24, 2)) > 0.97);
	assert.ok(moonlight(Date.UTC(2026, 11, 9, 1)) < 0.03);
	assert.ok(Math.abs(moonlight(Date.UTC(2026, 11, 17)) - 0.5) < 0.15);
});

test("the sun climbs from the east, is highest near midday, and the moon follows it", () => {
	const at = (hour: number, minute = 0) => orbAt(new Date(2026, 11, 23, hour, minute).getTime());
	const [morning, noon, evening] = [at(8), at(12, 15), at(17)];
	assert.ok(morning[0] > noon[0] && noon[0] > evening[0]);
	assert.ok(noon[1] < morning[1] && noon[1] < evening[1]);
	assert.deepEqual(noon, [700, 70]);
	assert.ok(at(19)[0] > 1200, "the moon rises where the sun rose");
	assert.ok(at(0, 15)[1] < at(21)[1]);
	assert.equal(hourOf(new Date(2026, 11, 23, 12, 48).getTime()), "day");
});

test("recalls and longer passages make a tree fuller, and nothing takes that away", () => {
	const words = (count: number) => ({ ...seed, pali: Array(count).fill("dhamma").join(" ") });
	const tended = (reviewCount: number) => saved(1, NOW, { reviewCount, independentCount: reviewCount });
	assert.ok(fullnessOf(words(40), tended(0)) > fullnessOf(words(6), tended(0)));
	let last = 0;
	for (let recalls = 0; recalls < 12; recalls++) {
		const full = fullnessOf(words(6), tended(recalls));
		assert.ok(full >= last && full < 1);
		last = full;
	}
	assert.equal(last, fullnessOf(words(200), tended(12)), "a short passage gets there too");
});

test("Kesamutta has a well and no deer, and one deer passes through Gayā on a few days", () => {
	const at = (id: string) => WRITTEN_PLACES.find((one) => one.id === id) as (typeof WRITTEN_PLACES)[number];
	const [kesamutta, gaya] = [at("kesamutta"), at("gaya")];
	const [x, y] = kesamutta.land;
	assert.equal(blockedAt(kesamutta, emptyGrove(), x, y), null, "no ground is kept for the well");
	const withWell = { ...emptyGrove(), things: { kesamutta: { well: { x, y, at: 1 } } } };
	assert.equal(blockedAt(kesamutta, withWell, x + 60, y), "taken");
	assert.equal(blockedAt(kesamutta, emptyGrove(), streamX(850), 850), null, "no stream runs here");
	assert.equal(blockedAt(gaya, emptyGrove(), streamX(850), 850), "water");
	const days = Array.from({ length: 210 }, (_, i) => NOW + i * DAY_MS);
	const deer = (place: typeof gaya, practises: boolean) =>
		days.reduce((sum, now) => {
			const seeds = practises ? { "right-to-doubt": saved(1, now) } : {};
			return sum + passingDeer({ ...emptyLearnPaliProgress(), seeds }, place, now).count;
		}, 0);
	assert.equal(deer(kesamutta, true), 0);
	assert.equal(deer(place, true), 0, "the Deer Park has its own");
	assert.equal(deer(gaya, false), 0);
	assert.ok(deer(gaya, true) > 12 && deer(gaya, true) < 55, String(deer(gaya, true)));
});

test("cattle graze only at Kesamutta, more of them as more is learned", () => {
	const at = (id: string) => WRITTEN_PLACES.find((one) => one.id === id) as (typeof WRITTEN_PLACES)[number];
	const kesamutta = at("kesamutta");
	const knowing = (count: number) => ({
		...emptyLearnPaliProgress(),
		seeds: Object.fromEntries(kesamutta.seedIds.slice(0, count).map((id) => [id, saved(1, NOW)])),
	});
	const count = (learned: number) => cattleVisit(knowing(learned), kesamutta).count;
	assert.equal(count(0), 0);
	assert.equal(count(1), 1);
	assert.equal(count(8), 3);
	assert.deepEqual(
		WRITTEN_PLACES.filter(({ cattle }) => cattle).map(({ id }) => id),
		["kesamutta"],
	);
	assert.match(intrudersOf(kesamutta).many, /cattle/);
	assert.match(intrudersOf(at("gaya")).many, /elephants/);
});

test("the last clearing keeps its back edge and holds all of the ground before it", () => {
	for (const each of PLACES) {
		const [before, last] = [landAt(each, 3), landAt(each, 4)];
		assert.ok(Math.abs(before[1] - before[3] - (last[1] - last[3])) < 0.01);
		for (let turn = 0; turn < 6.28; turn += 0.05) {
			const spot = [before[0] + Math.cos(turn) * before[2] * 0.995, before[1] + Math.sin(turn) * before[3] * 0.995];
			assert.ok(isWithin(last, spot[0], spot[1]));
		}
	}
});

test("a tree the wall has reached stands in the grove, right up to the wall", () => {
	const land = landAt(place, 3);
	const seed = getSeed(place.seedIds[0]);
	assert.ok(seed);
	const at = (part: number) => treeState(land, seed, { kind: "mango", x: land[0] - land[2] * part, y: land[1], at: 0 }, undefined, 0).wild;
	assert.equal(at(0.95), false);
	assert.equal(at(0.99), false);
	assert.equal(at(1.03), true);
});

test("the ground gets damp and the stream fuller, without a jump, and both end as they were", () => {
	for (const wet of [dampAt, fullAt]) {
		assert.equal(wet(0), 0);
		assert.equal(wet(WET_MS), 0);
		let most = 0;
		for (let at = 16; at <= WET_MS; at += 16) {
			assert.ok(Math.abs(wet(at) - wet(at - 16)) < 0.02);
			most = Math.max(most, wet(at));
		}
		assert.equal(most, 1);
	}
});

test("puddles stay under their tree, off the stream and its bank, at the same spots every time", () => {
	for (let y = 330; y <= 1000; y += 35) {
		for (let x = -300; x <= 1700; x += 41) {
			if (Math.abs(x - streamX(y)) < 62) continue;
			const puddles = puddlesUnder({ x, y });
			assert.ok(puddles.length > 0, `nothing gathers at ${x}, ${y}`);
			assert.deepEqual(puddles, puddlesUnder({ x, y }));
			for (const puddle of puddles) {
				assert.ok(Math.abs(puddle.x - x) + puddle.wide < 100 && puddle.y > y && puddle.y - y < 45);
				assert.ok(Math.abs(puddle.x - streamX(puddle.y)) - puddle.wide > 26, "water on the bank");
				assert.ok(puddle.after + 1700 < WET_MS / 2);
			}
		}
	}
});
