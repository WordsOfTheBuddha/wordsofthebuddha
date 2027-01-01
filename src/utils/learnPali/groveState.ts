/** What the learner has chosen to put in the grove. It holds no learning. */
import { PLACES } from "../../data/learnPali/places";
import type { Shape } from "./unrecognized";

export const TREE_KINDS = [
	{ id: "mango", name: "Mango" },
	{ id: "jambu", name: "Rose apple" },
	{ id: "flame", name: "Flame of the forest" },
	{ id: "bodhi", name: "Bodhi" },
	{ id: "sal", name: "Sal" },
	{ id: "bamboo", name: "Bamboo" },
	{ id: "karira", name: "Karira" },
	{ id: "banyan", name: "Banyan" },
	{ id: "simsapa", name: "Rosewood" },
	{ id: "palm", name: "Palmyra palm" },
] as const;
export type TreeKind = (typeof TREE_KINDS)[number]["id"];

/** Things the learner chooses a spot for, and how many of each a grove can hold. */
export const THINGS = {
	seat: 1,
	bench: 1,
	buddha: 1,
	stupa: 1,
	wheel: 1,
	hut: 1,
	hall: 1,
	well: 1,
	"seat-wayside": 1,
	"seat-bodhi": 1,
	"flower-jasmine": 4,
	"flower-flax": 4,
	"flower-noon": 4,
	"flower-tagara": 4,
	"flower-champa": 4,
} as const;
export type ThingId = keyof typeof THINGS;
export const isThing = (id: string): id is ThingId => Object.hasOwn(THINGS, id);

/** A second patch of jasmine is saved as "flower-jasmine#2". */
export const thingOf = (key: string): string => key.split("#")[0];

/** The key for one more of a thing, or null when the grove has them all. */
export function nextKey(id: ThingId, things: Things = {}): string | null {
	const key = Array.from({ length: THINGS[id] }, (_, i) => (i ? `${id}#${i + 1}` : id)).find(
		(name) => !things[name],
	);
	return key ?? null;
}

export type Placed = { x: number; y: number; at: number };

export type Hurt = { at: number; by: 1 | 2 };

export type PlantedTree = Placed & {
	kind: TreeKind;
	/** The last visit by elephants, and how many stages it set the tree back. */
	hurt?: Hurt;
};

/** By thing id, with a number after it from the second one on. */
export type Things = Record<string, Placed>;

export type GateChoice = { open: boolean; at: number };

export type GroveState = {
	/** By passage id. A planted tree never moves, and may stand there before its passage is learned. */
	trees: Record<string, PlantedTree>;
	/** By place id. */
	things: Record<string, Things>;
	/** By place id: how many times the learner cleared more ground. */
	ground: Record<string, number>;
	/** Clearing is the learner's choice. In groves saved without this, the ground grew by itself. */
	groundChosen: true;
	/** By place id: when its passages were first recited in one sitting. */
	recited: Record<string, number>;
	/** By place id: when a recital last went wrong. The lines were shown, so that day no recital counts. */
	slipped: Record<string, number>;
	/** By place id: when its truths were first matched with their tasks. */
	tasks: Record<string, number>;
	/** By place id: when its quest was first done. */
	quests: Record<string, number>;
	/**
	 * When each thing was earned, by item id, or by place and item for what each grove earns
	 * again, such as "deer-park/gate". It stays the learner's when the rules change. What was
	 * earned under the first rules is worked out once, for a grove saved without this.
	 */
	kept: Record<string, number>;
	/** By place id: whether the learner left the gate open, and since when. */
	gates: Record<string, GateChoice>;
	/** By place id: small flowers that came up in the wild ground. They are only there to be seen. */
	wild: Record<string, Placed[]>;
	/** By meeting id: when the learner met them on the road between two groves. */
	met: Record<string, number>;
	/** By meeting id: when a question asked there was last answered wrongly. It is asked again on a later walk. */
	missed: Record<string, number>;
	/** By place id: when the learner first set out for it. Where a road divides, one grove opens at a time. */
	roads: Record<string, number>;
	/** When the learner last looked in on the grove. */
	seenAt: number;
};

/** An item, or an item of one grove, such as "deer-park/gate". */
const KEPT_NAME = /^[a-z0-9-]{1,60}(\/[a-z0-9-]{1,60})?$/;
const KEPT_MOST = 3000;
/** Meetings that this version doesn’t know stay saved. */
const MET_NAME = /^[a-z0-9-]{1,60}$/;
const MET_MOST = 500;

/** The most small flowers kept for one place. */
export const WILD_MOST = 400;

/** The field is wider than any screen; positions are saved in its own units. */
export const FIELD = { left: -800, right: 2200, height: 1250 };
/** Trees and things stand between these. Beyond them is only wild land, for the animals. */
export const PLANTING = { left: -400, right: 1800 };

export const emptyGrove = (): GroveState => ({
	trees: {},
	things: {},
	ground: {},
	groundChosen: true,
	recited: {},
	slipped: {},
	tasks: {},
	quests: {},
	kept: {},
	gates: {},
	wild: {},
	met: {},
	missed: {},
	roads: {},
	seenAt: 0,
});

/** How much of a place's ground is cleared at first, and after each clearing. */
export const CLEARINGS = [0.5, 0.66, 0.83, 1, 1.13];
/** The last clearing there was when ground still came by itself. Older groves get no more than this. */
const OLD_LAST = 3;

/** Whether a spot is on cleared ground, with some distance to the wall. */
export function isCleared([cx, cy, rx, ry]: readonly number[], x: number, y: number): boolean {
	return isWithin([cx, cy, rx * 0.93, ry * 0.93], x, y);
}

/** Whether a spot is inside the wall, up to its edge. A tree there stands in the grove, however it got there. */
export function isWithin([cx, cy, rx, ry]: readonly number[], x: number, y: number): boolean {
	return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
}

const isTime = (value: unknown): value is number =>
	typeof value === "number" && Number.isFinite(value) && value >= 0;

function sanitizePlaced(value: unknown): Placed | null {
	if (!value || typeof value !== "object") return null;
	const { x, y, at } = value as Record<string, unknown>;
	if (typeof x !== "number" || typeof y !== "number" || !isTime(at)) return null;
	if (!(x >= PLANTING.left && x <= PLANTING.right && y >= 0 && y <= FIELD.height)) return null;
	return { x: Math.round(x), y: Math.round(y), at };
}

/** Before setbacks had stages, only the time of a broken branch was saved. */
function sanitizeHurt({ hurt, brokenAt }: Record<string, unknown>): Hurt | undefined {
	const { at, by } = (hurt ?? { at: brokenAt, by: 1 }) as Record<string, unknown>;
	return isTime(at) && at > 0 ? { at, by: by === 2 ? 2 : 1 } : undefined;
}

const entriesOf = (value: unknown): [string, unknown][] =>
	value && typeof value === "object" ? Object.entries(value) : [];

/** The Deer Park's ground when all of it was clear from the start. */
const OLD_GROUND = ["deer-park", [700, 545, 640, 300]] as const;

/** Trees that stood on cleared ground then must not find themselves in the wild now. */
export function keepOldGround(grove: GroveState): GroveState {
	const [placeId, old] = OLD_GROUND;
	const place = PLACES.find(({ id }) => id === placeId);
	if (!place) return grove;
	const [cx, cy, rx, ry] = place.land;
	const stood = [
		...place.seedIds.flatMap((id) => grove.trees[id] ?? []),
		...Object.values(grove.things[placeId] ?? {}),
	].filter(({ x, y }) => isCleared(old, x, y));
	const found = CLEARINGS.slice(0, OLD_LAST + 1).findIndex((part) =>
		stood.every(({ x, y }) => isCleared([cx, cy, rx * part, ry * part], x, y)),
	);
	const step = found < 0 ? OLD_LAST : found;
	return step > (grove.ground[placeId] ?? 0)
		? { ...grove, ground: { ...grove.ground, [placeId]: step } }
		: grove;
}

/** Passages learned for each clearing, when the ground still grew by itself. */
const LEARNED_PER_CLEARING = 3;

/** A grove from then keeps the ground it had. */
function keepGrownGround(grove: GroveState, learnedIn: (placeId: string) => number): GroveState {
	const grown = PLACES.flatMap(({ id }) => {
		const step = Math.min(OLD_LAST, Math.floor(learnedIn(id) / LEARNED_PER_CLEARING));
		return step ? [[id, step]] : [];
	});
	return { ...grove, ground: mergeWith(grove.ground, Object.fromEntries(grown), Math.max) };
}

/** The flame of the forest came with the quest of the Deer Park, and the bench with the seat. */
function earnedBefore(quests: GroveState["quests"], saidAt: number | undefined): GroveState["kept"] {
	const flame = quests["deer-park"];
	return {
		...(flame === undefined ? {} : { "tree-flame": flame }),
		...(saidAt === undefined ? {} : { bench: saidAt }),
	};
}

/** Whether a saved name is a thing a grove can hold, and not one too many. */
function isThingKey(key: string): boolean {
	const id = thingOf(key);
	const number = Number(key.split("#")[1] ?? 1);
	return isThing(id) && number >= 1 && number <= THINGS[id];
}

/** What this version knows of a saved grove. The rest is set aside in `unrecognized`. */
export function GROVE_SHAPE(known: { seed: (id: string) => boolean; place: (id: string) => boolean }): Shape {
	const spot: Shape = { fields: { x: null, y: null, at: null, look: null } };
	const byPlace = (shape: Shape | null = null): Shape => ({ entries: (id) => (known.place(id) ? shape : undefined) });
	const isKind = (value: unknown) => TREE_KINDS.some(({ id }) => id === (value as Partial<PlantedTree> | null)?.kind);
	return {
		fields: {
			...Object.fromEntries(Object.keys(emptyGrove()).map((name) => [name, null])),
			// Where seats, images and wheels were kept before `things`.
			...{ seats: null, buddhas: null, wheels: null },
			trees: {
				entries: (id, value) =>
					known.seed(id) && isKind(value) ? { fields: { x: null, y: null, at: null, kind: null, hurt: null, brokenAt: null } } : undefined,
			},
			things: byPlace({ entries: (key) => (isThingKey(key) ? spot : undefined) }),
			ground: byPlace(),
			recited: byPlace(),
			slipped: byPlace(),
			tasks: byPlace(),
			quests: byPlace(),
			gates: byPlace({ fields: { open: null, at: null } }),
			wild: byPlace(),
			roads: byPlace(),
		},
	};
}

/** Keeps only well-formed entries, so damaged saved data can't break the page. */
export function sanitizeGrove(
	raw: unknown,
	known: {
		seed: (id: string) => boolean;
		place: (id: string) => boolean;
		/** How many passages of a place are learned. */
		learnedIn: (placeId: string) => number;
		/** When a passage was first said in the learner's own words. */
		saidAt: number | undefined;
	},
): GroveState {
	const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
	const grove = emptyGrove();
	for (const [id, value] of entriesOf(data.trees)) {
		const placed = sanitizePlaced(value);
		const { kind } = (value ?? {}) as Partial<PlantedTree>;
		if (!placed || !known.seed(id) || !TREE_KINDS.some((entry) => entry.id === kind)) continue;
		const hurt = sanitizeHurt(value as Record<string, unknown>);
		grove.trees[id] = { ...placed, kind: kind as TreeKind, ...(hurt ? { hurt } : {}) };
	}
	const place = (placeId: string, key: string, value: unknown) => {
		const placed = sanitizePlaced(value);
		if (!placed || !known.place(placeId)) return;
		// The wooden bench used to be one of two looks of the seat.
		const id = key === "seat" && (value as { look?: unknown }).look === "wood" ? "bench" : key;
		grove.things[placeId] = mergeEarliest(grove.things[placeId] ?? {}, { [id]: placed });
	};
	for (const [placeId, things] of entriesOf(data.things)) {
		for (const [key, value] of entriesOf(things)) {
			if (isThingKey(key)) place(placeId, key, value);
		}
	}
	for (const [placeId, step] of entriesOf(data.ground)) {
		if (known.place(placeId) && CLEARINGS[Number(step)]) grove.ground[placeId] = Number(step);
	}
	for (const [placeId, at] of entriesOf(data.recited)) {
		if (known.place(placeId) && isTime(at)) grove.recited[placeId] = at;
	}
	for (const [placeId, at] of entriesOf(data.slipped)) {
		if (known.place(placeId) && isTime(at)) grove.slipped[placeId] = at;
	}
	for (const [placeId, at] of entriesOf(data.tasks)) {
		if (known.place(placeId) && isTime(at)) grove.tasks[placeId] = at;
	}
	for (const [placeId, at] of entriesOf(data.quests)) {
		if (known.place(placeId) && isTime(at)) grove.quests[placeId] = at;
	}
	for (const [placeId, value] of entriesOf(data.gates)) {
		const { open, at } = (value ?? {}) as Partial<GateChoice>;
		if (known.place(placeId) && typeof open === "boolean" && isTime(at)) grove.gates[placeId] = { open, at };
	}
	grove.kept = data.kept
		? Object.fromEntries(
				entriesOf(data.kept)
					.filter((entry): entry is [string, number] => KEPT_NAME.test(entry[0]) && isTime(entry[1]))
					.slice(0, KEPT_MOST),
			)
		: earnedBefore(grove.quests, known.saidAt);
	for (const [placeId, flowers] of entriesOf(data.wild)) {
		if (!known.place(placeId) || !Array.isArray(flowers)) continue;
		const kept = flowers.flatMap((flower) => sanitizePlaced(flower) ?? []);
		if (kept.length) grove.wild[placeId] = mergeWild(kept);
	}
	for (const name of ["met", "missed"] as const) {
		for (const [id, at] of entriesOf(data[name]).slice(0, MET_MOST)) if (MET_NAME.test(id) && isTime(at)) grove[name][id] = at;
	}
	for (const [placeId, at] of entriesOf(data.roads)) if (known.place(placeId) && isTime(at)) grove.roads[placeId] = at;
	if (!data.things) {
		// Before groves had more in them, seats, images and wheels were kept apart.
		for (const [placeId, seat] of entriesOf(data.seats)) {
			const hall = (seat as { kind?: unknown } | null)?.kind === "sala";
			place(placeId, hall ? "hall" : "seat", seat);
		}
		for (const [placeId, value] of entriesOf(data.buddhas)) place(placeId, "buddha", value);
		for (const [placeId, value] of entriesOf(data.wheels)) place(placeId, "wheel", value);
	}
	if (isTime(data.seenAt)) grove.seenAt = data.seenAt;
	const kept = data.things ? grove : keepOldGround(grove);
	return data.groundChosen === true ? kept : keepGrownGround(kept, known.learnedIn);
}

function mergeEarliest<T extends Placed>(a: Record<string, T>, b: Record<string, T>): Record<string, T> {
	const out = { ...a };
	for (const [id, entry] of Object.entries(b)) {
		if (!out[id] || entry.at < out[id].at) out[id] = entry;
	}
	return out;
}

/** Every flower of both lists, oldest first. No two came up at the same moment. */
function mergeWild(...lists: Placed[][]): Placed[] {
	const byTime = new Map(lists.flat().map((flower) => [flower.at, flower]));
	return [...byTime.values()].sort((a, b) => a.at - b.at).slice(0, WILD_MOST);
}

/** Joins two records, and picks one value where both have it. */
export function mergeWith(
	a: Record<string, number>,
	b: Record<string, number>,
	pick: (one: number, two: number) => number,
): Record<string, number> {
	const out = { ...a };
	for (const [id, value] of Object.entries(b)) out[id] = id in out ? pick(out[id], value) : value;
	return out;
}

/** The last choice counts, whichever device it was made on. */
function mergeGates(a: GroveState["gates"], b: GroveState["gates"]): GroveState["gates"] {
	const out = { ...a };
	for (const [id, choice] of Object.entries(b)) if (!out[id] || choice.at > out[id].at) out[id] = choice;
	return out;
}

/** Whatever was planted first stays where it is, on every device. */
export function mergeGroves(a: GroveState, b: GroveState): GroveState {
	const trees = mergeEarliest(a.trees, b.trees);
	for (const id of Object.keys(trees)) {
		const [last] = [a.trees[id]?.hurt, b.trees[id]?.hurt]
			.filter((hurt): hurt is Hurt => Boolean(hurt))
			.sort((one, two) => two.at - one.at);
		if (last) trees[id] = { ...trees[id], hurt: last };
	}
	return {
		trees,
		things: Object.fromEntries(
			[...new Set([...Object.keys(a.things), ...Object.keys(b.things)])].map((id) => [
				id,
				mergeEarliest(a.things[id] ?? {}, b.things[id] ?? {}),
			]),
		),
		ground: mergeWith(a.ground, b.ground, Math.max),
		groundChosen: true,
		recited: mergeWith(a.recited, b.recited, Math.min),
		slipped: mergeWith(a.slipped, b.slipped, Math.max),
		tasks: mergeWith(a.tasks, b.tasks, Math.min),
		quests: mergeWith(a.quests, b.quests, Math.min),
		kept: mergeWith(a.kept, b.kept, Math.min),
		met: mergeWith(a.met, b.met, Math.min),
		missed: mergeWith(a.missed, b.missed, Math.max),
		roads: mergeWith(a.roads, b.roads, Math.min),
		gates: mergeGates(a.gates, b.gates),
		wild: Object.fromEntries(
			[...new Set([...Object.keys(a.wild), ...Object.keys(b.wild)])].map((id) => [
				id,
				mergeWild(a.wild[id] ?? [], b.wild[id] ?? []),
			]),
		),
		seenAt: Math.max(a.seenAt, b.seenAt),
	};
}
