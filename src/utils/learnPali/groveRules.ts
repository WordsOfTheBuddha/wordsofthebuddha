/** What each tree looks like, worked out from what was learned. Never stored. */
import type { LearnPaliPlace } from "../../data/learnPali/places";
import { getSeed } from "../../data/learnPali";
import type { LearnPaliSeed } from "../../data/learnPali/types";
import { EVERGREEN, growthOf } from "./growth";
import { DAY_MS, dayNumber } from "./memory";
import { isLearned, isSeedDue, type LearnPaliProgress, type SeedProgress } from "./progress";
import { isGuarded } from "./groveGate";
import { knockStones, type VocabularyProgress } from "./vocabulary";
import {
	CLEARINGS,
	FIELD,
	PLANTING,
	WILD_MOST,
	emptyGrove,
	isCleared,
	isWithin,
	keepOldGround,
	nextKey,
	thingOf,
	type GroveState,
	type Placed,
	type PlantedTree,
	type ThingId,
	type TreeKind,
} from "./groveState";

/** Centre and half-widths of a piece of ground, in field units. */
export type Land = LearnPaliPlace["land"];

/** Every number the grove uses, in days unless named otherwise. */
export const GROVE_SETTINGS = {
	/** How much bigger a full tree is for each part of its passage after the first. */
	partScale: 0.1,
	/**
	 * The chance that elephants come on the first, second and later days in a row
	 * that nobody looks in, so mostly after three or four. A day with a visit or practice starts the count again.
	 */
	visitChance: [0, 0, 0.5, 0.6, 0.7],
	/** The same for each tree outside the grove, on any such day. */
	wildVisitChance: 1 / 3,
	/** From this many days away, they set a tree back two stages, not one. */
	hungryAfterDays: 5,
	/** Seconds until an elephant may steal a look while someone is there, first and later. It touches nothing. */
	sneakAfter: [25, 70],
	sneakAgainAfter: [100, 260],
	/** How fast it walks, as a share of its usual pace: ambling, or stepping out. */
	elephantPace: [0.75, 1.35],
	/** How often it is the tusker alone, a mother alone, a mother with her calf, or the two grown ones together. */
	elephantParties: { tusker: 0.5, mother: 0.18, calf: 0.22, both: 0.1 },
	/** Seconds that it looks before it moves on, and how often it may try another spot. */
	sneakLook: [4, 9],
	sneakSpots: 3,
	/** Seconds until its footprints are gone. */
	printsLast: 150,
	/** The chance that the next one comes to drink, once there is water, and that it throws some up at a lift of its trunk. */
	drinkChance: 0.7,
	/** The chance that it drinks at the river, where there is one. */
	riverChance: 0.5,
	sprayChance: 0.45,
	/** The chance that the next one comes to eat from a plant outside the clearing. */
	feedChance: 0.5,
	/** Seconds until a butterfly or a bird comes to a wildflower while someone is there, first and later. */
	visitorAfter: [15, 80],
	visitorAgainAfter: [70, 200],
	/** The chance that one comes at once to a flower that has only just opened, and how new that is, in minutes. */
	freshVisitChance: 1 / 3,
	freshFor: 20,
	/** The most deer that come, and how many seconds they graze before there is water to stay for. */
	deerMost: 7,
	deerGraze: [35, 70],
	/** The chance that one passes through a grove where deer are rare, on a day with practice. */
	passingDeerChance: 1 / 7,
	/** The most cattle that graze in a village grove, and for how many seconds. */
	cattleMost: 3,
	cattleGraze: [90, 240],
	/** Seconds until each heron comes, how long it stays, and until it comes again. */
	heronAfter: [3, 28],
	heronStays: [60, 150],
	heronAgainAfter: [40, 120],
	/** The chance that one comes to the grove's stream, once that runs, and seconds until it wades on. */
	heronStreamChance: 0.6,
	heronWades: [5, 14],
	/** Seconds until a squirrel comes down for fallen fruit, first and later, and how long it eats one. */
	squirrelAfter: [8, 30],
	squirrelAgainAfter: [45, 140],
	squirrelEats: [5.5, 9],
	/** The chance that a second one comes down the other side, and that one takes another fruit home. */
	squirrelPairChance: 0.4,
	squirrelTakesChance: 0.5,
	/** How many fruits lie under a tree in a day. */
	fallenFruit: 4,
	/** How many well-recalled passages bring one more. */
	tendedPerDeer: 3,
};

export type TreeState = {
	/** 0 a seed in the ground, 1 sprout, 2 young, 3 grown. Branches begin at 2. */
	size: 0 | 1 | 2 | 3;
	/** A longer passage makes a bigger full tree. */
	scale: number;
	fruit: "none" | "bloom" | "fruit";
	/** How far it has come towards its next stage, by how much it was practised: from 0 to FULLEST. */
	full: number;
	broken: boolean;
	evergreen: boolean;
	due: boolean;
	/** Elephants could come for it if nobody looks in for some days. */
	atRisk: boolean;
	wild: boolean;
};

/** The ground that is cleared after this many clearings. */
export function landAt({ land: [x, y, rx, ry] }: LearnPaliPlace, step: number): Land {
	const part = CLEARINGS[Math.min(step, CLEARINGS.length - 1)];
	if (part <= 1) return [x, y, rx * part, ry * part];
	// The last clearing reaches as far back as the one before. It grows to the sides, and most of all to the front.
	const tall = ry * 1.2;
	return [x, y + tall - ry, rx * part, tall];
}

/** Where the gate stands on the edge of that ground, on the road east. */
export function gateAt([x, y, rx, ry]: Land): { x: number; y: number } {
	return { x: x + rx * 0.952, y: y + ry * 0.28 };
}

/** Things farther up the field are farther away. */
export const depth = (y: number) => 0.62 + 0.36 * Math.min(1.3, (y - 250) / 600);

/** How big a tree is drawn there, for each unit of its picture. */
export const treeSize = (y: number) => 0.62 * depth(y);

/** How big the gate is drawn there. */
export const gateSize = (gate: { y: number }) => 0.78 * depth(gate.y);

/** The middle of the road at a given `x` from the gate on: straight out of the turned gate, then level, east. */
export function roadY(gate: { x: number; y: number }, x: number): number {
	const far = x - gate.x;
	const turn = Math.min(1, far / 260);
	return gate.y + 62 * (1 - (1 - turn) ** 2) + Math.sin(Math.max(0, far - 260) / 90) * 7;
}

/** The middle of the stream at a given height. Its course is there from the start. */
export const streamX = (y: number) => 700 + Math.sin(y / 95) * 46;

/** Once the wall is finished, the stream runs on this far under it, to a small pool where elephants drink. */
export const poolAt = ([, cy, , ry]: Land): { x: number; y: number } => {
	const y = cy + ry + 74;
	return { x: streamX(y), y };
};

/** The ground kept for the stream, whether it runs there yet or not. A well stands wherever the learner puts it. */
const isWater = (place: LearnPaliPlace, x: number, y: number, room: number): boolean =>
	place.water !== "well" && Math.abs(x - streamX(y)) < 62 + room && y < poolAt(place.land).y + 40;

export type Blocked = "edge" | "water" | "taken" | "wild";

/** How far from its middle each thing keeps others away. */
const THING_ROOM: Record<ThingId, number> = {
	seat: 105,
	bench: 105,
	buddha: 170,
	stupa: 185,
	wheel: 100,
	hut: 150,
	hall: 140,
	well: 140,
	"seat-wayside": 120,
	"seat-bodhi": 115,
	"flower-jasmine": 70,
	"flower-flax": 70,
	"flower-noon": 70,
	"flower-tagara": 70,
	"flower-champa": 70,
};

const TREE_ROOM = 120;

/** What the learner is choosing a spot for. */
export type Coming = { seedId: string; kind: TreeKind } | { thing: ThingId };

/**
 * Low seats may stand in the shade of a tree, as long as they don't cut through its trunk: half their width,
 * and how far their drawing reaches up from its spot. The wayside seat keeps its distance, because its roof
 * would stand in the branches.
 */
const SHADED: Partial<Record<ThingId, { wide: number; tall: number }>> = {
	seat: { wide: 52, tall: 28 },
	bench: { wide: 58, tall: 40 },
	"seat-bodhi": { wide: 72, tall: 44 },
};

export const isLowSeat = (id: string): boolean => Object.hasOwn(SHADED, id);

/**
 * Half the width of a full-grown tree where it meets the ground, in units of its picture. The banyan's
 * hanging roots become trunks as well, and bamboo is a clump of canes.
 */
const TRUNK: Record<TreeKind, number> = {
	mango: 30,
	jambu: 23,
	flame: 25,
	bodhi: 38,
	sal: 25,
	bamboo: 80,
	karira: 23,
	banyan: 162,
	simsapa: 21,
	palm: 30,
};

/** Whether this seat stands beside the tree, in front of its foot, or well behind it, also once the tree is full-grown. */
function isClearOf(
	{ wide, tall }: { wide: number; tall: number },
	seat: { x: number; y: number },
	{ seedId, kind, x, y }: { seedId: string; kind: TreeKind; x: number; y: number },
): boolean {
	const trunk = TRUNK[kind] * treeSize(y) * fullScale(getSeed(seedId));
	const down = seat.y - y;
	return Math.abs(seat.x - x) > wide + trunk + 6 || down > tall + 8 || down < -TREE_ROOM / 1.6;
}

/** Why nothing can be placed here, or null when the ground is open. Wide things need more room. */
export function blockedAt(
	place: LearnPaliPlace,
	grove: GroveState,
	x: number,
	y: number,
	coming?: Coming,
): Blocked | null {
	const thing = coming && "thing" in coming ? coming.thing : undefined;
	const room = thing === "buddha" || thing === "stupa" ? 80 : 0;
	const seat = thing && SHADED[thing];
	if (x < PLANTING.left + 60 || x > PLANTING.right - 60 || y < 225 || y > FIELD.height - 50) {
		return "edge";
	}
	if (isWater(place, x, y, room)) return "water";
	const near = (other: { x: number; y: number }, gap: number) =>
		Math.hypot(other.x - x, (other.y - y) * 1.6) < gap + room;
	const taken =
		place.seedIds.some((seedId) => {
			const tree = grove.trees[seedId];
			if (!tree) return false;
			return seat ? !isClearOf(seat, { x, y }, { ...tree, seedId }) : near(tree, TREE_ROOM);
		}) ||
		Object.entries(grove.things[place.id] ?? {}).some(([key, at]) => {
			const id = thingOf(key) as ThingId;
			const shaded = SHADED[id];
			// A new tree may give its shade to a seat that is already there.
			return shaded && coming && "kind" in coming
				? !isClearOf(shaded, at, { ...coming, x, y })
				: near(at, THING_ROOM[id]);
		}) ||
		CLEARINGS.some((_, step) => near(gateAt(landAt(place, step)), 90));
	return taken ? "taken" : null;
}

/** The same for a thing, which keeps to the clearing. A tree may stand in the wild, at some risk. */
export function thingBlockedAt(
	place: LearnPaliPlace,
	grove: GroveState,
	land: Land,
	thing: ThingId,
	x: number,
	y: number,
): Blocked | null {
	const found = blockedAt(place, grove, x, y, { thing });
	return found ?? (isCleared(land, x, y) ? null : "wild");
}

/** Whether the clearing has an open spot for this thing, or for one more tree. */
export function hasRoom(place: LearnPaliPlace, grove: GroveState, land: Land, thing?: ThingId): boolean {
	const [cx, cy, rx, ry] = land;
	const step = 16;
	for (let y = cy - ry; y <= cy + ry; y += step) {
		for (let x = cx - rx; x <= cx + rx; x += step) {
			const open = thing
				? !thingBlockedAt(place, grove, land, thing, x, y)
				: isCleared(land, x, y) && !blockedAt(place, grove, x, y);
			if (open) return true;
		}
	}
	return false;
}

/** The lowest spot for a wildflower: below it the ground is shown twice on tall screens. */
const WILD_LOWEST = 935;

/** An open spot among the bushes round the clearing, or null when none is left. */
export function wildSpot(
	place: LearnPaliPlace,
	grove: GroveState,
	[cx, cy, rx, ry]: Land,
	random: () => number = Math.random,
): { x: number; y: number } | null {
	const gate = gateAt([cx, cy, rx, ry]);
	for (let i = 0; i < 80; i++) {
		const turn = random() * Math.PI * 2;
		const out = 1.08 + random() * 0.42;
		const x = Math.round(cx + Math.cos(turn) * rx * out);
		// The ground has a thick edge on the near side.
		const y = Math.round(cy + Math.sin(turn) * ry * out + (Math.sin(turn) > 0 ? 34 : 0));
		const onRoad = x > gate.x - 45 && Math.abs(y - roadY(gate, x)) < 48;
		const close = (grove.wild[place.id] ?? []).some((flower) => Math.hypot(flower.x - x, flower.y - y) < 24);
		if (y > 275 && y < WILD_LOWEST && !onRoad && !close && !blockedAt(place, grove, x, y)) return { x, y };
	}
	return null;
}

/** One more small flower in the wild ground. Where there is no room or there are enough, nothing changes. */
export function growWildflower(
	progress: LearnPaliProgress,
	place: LearnPaliPlace,
	land: Land,
	now: number,
	random?: () => number,
): LearnPaliProgress {
	const { grove } = progress;
	const flowers = grove.wild[place.id] ?? [];
	const spot = flowers.length < WILD_MOST ? wildSpot(place, grove, land, random) : null;
	if (!spot) return progress;
	return {
		...progress,
		grove: { ...grove, wild: { ...grove.wild, [place.id]: [...flowers, { ...spot, at: now }] } },
		pendingSync: true,
	};
}

const sizeOf = (growth: number): TreeState["size"] => (growth >= 3 ? 3 : growth === 2 ? 2 : 1);

/** Later learning, or a clear recall, makes up for any setback. */
function lastTended(saved: SeedProgress): number {
	return Math.max(
		saved.lastIndependentAt ?? 0,
		...Object.values(saved.steps ?? {}),
		...Object.values(saved.parts ?? {}),
	);
}

const FULLEST = 0.8;

/**
 * A longer passage and every recall make a tree fuller within its stage. This only ever adds up, and a short
 * passage gets there too, with more recalls.
 */
export function fullnessOf(seed: LearnPaliSeed, saved: SeedProgress): number {
	const words = seed.pali.split(/\s+/).filter(Boolean).length;
	const tended = words / 25 + (saved.reviewCount + saved.independentCount) * 0.3;
	return Math.round(FULLEST * (1 - 0.5 ** tended) * 10) / 10;
}

const isHurt = (tree: PlantedTree, saved: SeedProgress) => (tree.hurt?.at ?? 0) > lastTended(saved);

/** Elephants want branches, and leave an evergreen tree inside the grove alone. */
const isTempting = (growth: number, wild: boolean) => growth >= 2 && (wild || growth < EVERGREEN);

/** How much bigger the full tree of a longer passage is. */
const fullScale = (seed: LearnPaliSeed | undefined): number =>
	1 + GROVE_SETTINGS.partScale * ((seed?.parts?.length ?? 1) - 1);

/** A setback changes only how the tree looks. What was learned stays as it is. */
export function treeState(
	land: Land,
	seed: LearnPaliSeed,
	tree: PlantedTree,
	saved: SeedProgress | undefined,
	now: number,
): TreeState {
	const wild = !isWithin(land, tree.x, tree.y);
	if (!saved || !isLearned(saved)) {
		return {
			size: 0,
			scale: 1,
			fruit: "none",
			full: 0,
			broken: false,
			evergreen: false,
			due: false,
			atRisk: false,
			wild,
		};
	}
	const learned = growthOf(seed, saved);
	const hurt = isHurt(tree, saved);
	const growth = hurt ? Math.max(1, learned - (tree.hurt?.by ?? 1)) : learned;
	const size = sizeOf(growth);
	const due = isSeedDue(saved, now);
	return {
		size,
		scale: size === 3 ? fullScale(seed) : 1,
		fruit: hurt ? "none" : growth >= 5 ? "fruit" : growth === 4 ? "bloom" : "none",
		// Elephants take the flowers and fruit.
		full: growth === 4 ? fullnessOf(seed, saved) / 2 : hurt && size === 3 ? 0 : fullnessOf(seed, saved),
		broken: hurt && size > 1,
		evergreen: !wild && !hurt && growth === EVERGREEN,
		due,
		atRisk: !hurt && isTempting(learned, wild) && (due || wild),
		wild,
	};
}

/** The same day and tree always give the same answer, so reloading changes nothing. */
function chanceFor(seedId: string, day: number): number {
	let hash = day;
	for (const letter of seedId) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) | 0;
	hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
	hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39);
	return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32;
}

export type DeerVisit = {
	count: number;
	/** They have water here, so they don't go away again. */
	stay: boolean;
	/** Left out, they are deer. */
	kind?: "deer" | "cattle";
};

/** How many passages were practised today. */
const practisedToday = (progress: LearnPaliProgress, now: number): number =>
	Object.values(progress.seeds).filter((saved) =>
		[
			saved.lastReviewedAt,
			saved.learnedAt,
			...Object.values(saved.parts ?? {}),
			...Object.values(saved.steps ?? {}),
		].some((at) => typeof at === "number" && dayNumber(at) === dayNumber(now)),
	).length;

/** Outside the Deer Park, on a few of the days with practice, a single deer passes through. */
export function passingDeer(progress: LearnPaliProgress, place: LearnPaliPlace, now: number): DeerVisit {
	const comes =
		place.deer === "rare" &&
		chanceFor(`${place.id} deer`, dayNumber(now)) < GROVE_SETTINGS.passingDeerChance &&
		practisedToday(progress, now) > 0;
	return { count: comes ? 1 : 0, stay: false };
}

/**
 * Cattle of the village graze where something was learned. They come along the road, and in where the
 * wall leaves them room. A wall two stones high or more keeps them out, and so does a closed gate:
 * then they graze outside it.
 */
export function cattleVisit(progress: LearnPaliProgress, place: LearnPaliPlace): DeerVisit {
	const learned = place.seedIds.filter((id) => progress.seeds[id] && isLearned(progress.seeds[id])).length;
	return {
		kind: "cattle",
		count: learned ? Math.min(GROVE_SETTINGS.cattleMost, 1 + Math.floor(learned / 3)) : 0,
		stay: false,
	};
}

/** What the learner is told of those that come to a neglected grove. */
export const intrudersOf = ({ cattle }: LearnPaliPlace) =>
	cattle
		? { many: "stray cattle", first: "Stray cattle", prints: "hoofprints" }
		: { many: "elephants", first: "Elephants", prints: "footprints" };

/**
 * Deer come while someone practises: one for each passage practised today, up to as many as
 * the grove draws. One comes to any grove. Each further one takes passages that are well
 * recalled and not overdue, so fewer come while the grove needs care. Once the stream runs, they stay.
 */
export function deerVisit(
	progress: LearnPaliProgress,
	open: boolean,
	water: boolean,
	now: number,
): DeerVisit {
	if (!open) return { count: 0, stay: false };
	const seeds = Object.values(progress.seeds);
	const today = practisedToday(progress, now);
	const tended = seeds.filter((saved) => saved.recalls >= 2 && !isSeedDue(saved, now)).length;
	const herd = Math.min(GROVE_SETTINGS.deerMost, 1 + Math.floor(tended / GROVE_SETTINGS.tendedPerDeer));
	const some = seeds.some(isLearned);
	return { count: some ? (water ? herd : Math.min(herd, today)) : 0, stay: water };
}

/**
 * Looking in on the grove. Elephants, or a stray ox near a village, may have come on days when nobody did.
 * Inside, they go for a passage that was waiting to be recalled; outside, for
 * any tree with branches. One that is already set back is left alone. The last
 * visit inside also knocks stones off the wall, for words that are overdue.
 * Nothing comes in once the wall is finished.
 */
export function lookIn(
	progress: LearnPaliProgress,
	place: LearnPaliPlace,
	land: Land,
	now: number,
): { grove: GroveState; vocabulary: VocabularyProgress; knocked: string[] } {
	const { grove, vocabulary } = progress;
	const settings = GROVE_SETTINGS;
	const today = dayNumber(now);
	const last = dayNumber(grove.seenAt);
	if (grove.seenAt && last >= today) return { grove, vocabulary, knocked: [] };
	const trees = { ...grove.trees };
	const isClosed = isGuarded(progress, place.id);
	let lastVisit = 0;
	if (grove.seenAt) {
		const practised = new Set(progress.days.map((day) => Date.parse(`${day}T00:00:00Z`) / DAY_MS));
		const tempting = place.seedIds.filter((id) => {
			const seed = getSeed(id);
			const saved = progress.seeds[id];
			const tree = trees[id];
			return (
				seed &&
				saved &&
				tree &&
				!isHurt(tree, saved) &&
				isTempting(growthOf(seed, saved), !isWithin(land, tree.x, tree.y))
			);
		});
		const left = new Set(tempting);
		let away = 0;
		for (let day = Math.max(last + 1, today - 60); day < today; day++) {
			away = practised.has(day) ? 0 : away + 1;
			if (!away) continue;
			const hurt = {
				at: now - (today - day) * DAY_MS,
				by: away >= settings.hungryAfterDays ? 2 : 1,
			} as const;
			const take = (id: string) => {
				trees[id] = { ...trees[id], hurt };
				left.delete(id);
			};
			const inside: string[] = [];
			for (const id of left) {
				if (isWithin(land, trees[id].x, trees[id].y)) {
					if (dayNumber(progress.seeds[id].dueAt) <= day) inside.push(id);
				} else if (chanceFor(id, day) < settings.wildVisitChance) take(id);
			}
			const chance = settings.visitChance[Math.min(away, settings.visitChance.length) - 1];
			const came = !isClosed && chanceFor(place.id, day) < chance;
			if (came) lastVisit = now - (today - day) * DAY_MS;
			if (came && inside.length) {
				take(inside[Math.floor(chanceFor(`${place.id} tree`, day) * inside.length)]);
			}
		}
	}
	const wall = lastVisit ? knockStones(vocabulary, place.id, lastVisit) : { saved: vocabulary, knocked: [] };
	return { grove: { ...grove, trees, seenAt: now }, vocabulary: wall.saved, knocked: wall.knocked };
}

export function plant(
	grove: GroveState,
	seedId: string,
	tree: { kind: TreeKind; x: number; y: number },
	now: number,
): GroveState {
	if (grove.trees[seedId]) return grove;
	const { kind, x, y } = tree;
	return {
		...grove,
		trees: { ...grove.trees, [seedId]: { kind, x: Math.round(x), y: Math.round(y), at: now } },
	};
}

/** From here on a new grove starts wild. Those with trees from before keep the road they had. */
const WILD_SINCE = Date.UTC(2026, 11, 23, 12, 41);

/** Whether any ground is cleared here, and whether the grove is from before groves began wild. */
export function beginning(
	{ trees, ground }: GroveState,
	{ id, seedIds }: LearnPaliPlace,
): { begun: boolean; before: boolean } {
	const planted = seedIds.flatMap((seedId) => trees[seedId]?.at ?? []);
	return {
		begun: planted.length > 0 || ground[id] !== undefined,
		before: planted.some((at) => at < WILD_SINCE),
	};
}

/** The first clearing, before there is anything else to do. */
export const beginGrove = (grove: GroveState, placeId: string): GroveState => ({
	...grove,
	ground: { ...grove.ground, [placeId]: grove.ground[placeId] ?? 0 },
});

/** Clears the next stretch of ground, when the learner chooses to. */
export function clearGround(grove: GroveState, placeId: string): GroveState {
	const step = (grove.ground[placeId] ?? 0) + 1;
	return CLEARINGS[step] ? { ...grove, ground: { ...grove.ground, [placeId]: step } } : grove;
}

export function placeThing(
	grove: GroveState,
	placeId: string,
	id: ThingId,
	{ x, y }: Pick<Placed, "x" | "y">,
	now: number,
): GroveState {
	const things = grove.things[placeId] ?? {};
	const key = nextKey(id, things);
	if (!key) return grove;
	const thing = { x: Math.round(x), y: Math.round(y), at: now };
	return { ...grove, things: { ...grove.things, [placeId]: { ...things, [key]: thing } } };
}

/** Where the first try-out kept its one tree, in this browser. */
export const TRYOUT_GROVE_KEY = "learn-pali-grove-v1";
const TRYOUT_SPOTS = [
	[430, 430],
	[980, 520],
	[540, 660],
];

/** Brings that tree over once. It was planted at one of three fixed spots. */
export function importTryoutGrove(progress: LearnPaliProgress, raw: string | null): GroveState {
	const seedId = "craving-arising";
	const grove = progress.grove ?? emptyGrove();
	const saved = progress.seeds[seedId];
	let data: { version?: unknown; tree?: unknown; spot?: unknown; sit?: unknown } | null;
	try {
		data = JSON.parse(raw ?? "null");
	} catch {
		return grove;
	}
	if (data?.version !== 1 || !saved || grove.trees[seedId]) return grove;
	const kind = data.tree;
	if (kind !== "bodhi" && kind !== "mango" && kind !== "sal") return grove;
	const [x, y] = TRYOUT_SPOTS[Number(data.spot)] ?? TRYOUT_SPOTS[1];
	const next = keepOldGround(plant(grove, seedId, { kind, x, y }, saved.plantedAt));
	return data.sit === "sala" || data.sit === "seat"
		? placeThing(
				next,
				"deer-park",
				data.sit === "sala" ? "hall" : "seat",
				{ x: 1010, y: 720 },
				saved.steps?.own ?? saved.plantedAt,
			)
		: next;
}
