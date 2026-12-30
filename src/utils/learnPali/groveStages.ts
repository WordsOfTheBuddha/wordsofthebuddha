/**
 * What the groves look like later on, for looking at them in development. Nothing here
 * is saved: a stage is made up anew each time the page opens.
 */
import { getSeed } from "../../data/learnPali";
import { PLACES, type LearnPaliPlace } from "../../data/learnPali/places";
import { localDayKey } from "../learningActivity";
import { DAY_MS, newMemory } from "./memory";
import { UNLOCKS } from "./groveUnlocks";
import { belongsTo } from "./unlocks";
import { blockedAt, landAt, thingBlockedAt, wildSpot } from "./groveRules";
import { isCleared, type GroveState, type ThingId, type TreeKind } from "./groveState";
import type { LearnPaliProgress, NextStepId, SeedProgress } from "./progress";
import { STONE_RULES, wallOf } from "./vocabulary";

export const STAGES = [
	{ id: "quest", name: "Quest open" },
	{ id: "week", name: "After a week" },
	{ id: "half", name: "Half grown" },
	{ id: "wall", name: "Wall finished" },
	{ id: "full", name: "Fully grown" },
] as const;
export type StageId = (typeof STAGES)[number]["id"];

type Stage = {
	days: number;
	/** The part of the passages that is learned. */
	learned: number;
	recalls: number;
	steps: NextStepId[];
	clearings: number;
	quest: boolean;
	recited: boolean;
	gate: boolean;
	kinds: TreeKind[];
	things: ThingId[];
	/** Stones that each word has, from the first ones learned on. */
	stones: number;
	wild: number;
	/** Only the first grove has been begun, and its quest waits to be done. */
	first?: true;
};

const AT: Record<StageId, Stage> = {
	quest: {
		days: 9,
		learned: 0.35,
		recalls: 2,
		steps: ["read", "own"],
		clearings: 1,
		quest: false,
		recited: false,
		gate: false,
		kinds: ["mango", "jambu"],
		things: ["seat"],
		stones: 1,
		wild: 2,
		first: true,
	},
	week: {
		days: 7,
		learned: 0.35,
		recalls: 0,
		steps: [],
		clearings: 0,
		quest: false,
		recited: false,
		gate: false,
		kinds: ["mango", "jambu"],
		things: ["well"],
		stones: 1,
		wild: 1,
	},
	half: {
		days: 14,
		learned: 0.7,
		recalls: 2,
		steps: ["read", "own"],
		clearings: 1,
		quest: true,
		recited: false,
		gate: false,
		kinds: ["mango", "jambu", "flame"],
		things: ["buddha", "stupa", "well", "seat"],
		stones: 2,
		wild: 5,
	},
	wall: {
		days: 30,
		learned: 1,
		recalls: 3,
		steps: ["read", "own"],
		clearings: 2,
		quest: true,
		recited: false,
		gate: false,
		kinds: ["mango", "jambu", "flame"],
		things: ["buddha", "stupa", "well", "seat", "bench", "seat-wayside", "seat-bodhi"],
		stones: STONE_RULES.finished,
		wild: 8,
	},
	full: {
		days: 40,
		learned: 1,
		recalls: 5,
		steps: ["read", "own", "life"],
		clearings: 4,
		quest: true,
		recited: true,
		gate: true,
		kinds: ["mango", "jambu", "flame", "bodhi"],
		things: [
			"buddha",
			"stupa",
			"well",
			"seat",
			"bench",
			"seat-wayside",
			"seat-bodhi",
			"hut",
			"hall",
			"flower-jasmine",
			"flower-flax",
		],
		stones: STONE_RULES.finished,
		wild: 12,
	},
};

const isFrom = (thing: ThingId, placeId: string) =>
	UNLOCKS.items.some((item) => item.id === thing && belongsTo(item, placeId));

/** The first open spot, going round from the middle outward. */
function openSpot(
	place: LearnPaliPlace,
	step: number,
	isOpen: (x: number, y: number) => boolean,
	from: number,
): { x: number; y: number } | null {
	const land = landAt(place, step);
	const [cx, cy, rx, ry] = land;
	for (let i = from; i < from + 400; i++) {
		const turn = i * 2.4;
		const out = 0.9 * Math.sqrt(((i * 7) % 60) / 60);
		const x = Math.round(cx + Math.cos(turn) * rx * out);
		const y = Math.round(cy + Math.sin(turn) * ry * out);
		if (isCleared(land, x, y) && isOpen(x, y)) return { x, y };
	}
	return null;
}

/** `base` with every grove as it looks at this stage. */
export function atStage(base: LearnPaliProgress, id: StageId, now: number): LearnPaliProgress {
	const stage = AT[id];
	const first = now - stage.days * DAY_MS;
	const seeds: Record<string, SeedProgress> = { ...base.seeds };
	const vocabulary = { ...base.vocabulary };
	const grove: GroveState = structuredClone(base.grove);
	let random = 7;
	const next = () => (random = (random * 16807) % 2147483647) / 2147483647;
	for (const place of stage.first ? PLACES.slice(0, 1) : PLACES) {
		if (stage.first) delete grove.quests[place.id];
		const learned = place.seedIds.slice(0, Math.ceil(place.seedIds.length * stage.learned));
		grove.ground[place.id] = stage.clearings;
		grove.trees = Object.fromEntries(
			Object.entries(grove.trees).filter(([key]) => !place.seedIds.includes(key)),
		);
		grove.things[place.id] = {};
		grove.wild[place.id] = [];
		delete grove.tasks[place.id];
		delete grove.kept[`${place.id}/gate`];
		delete grove.gates[place.id];
		if (stage.quest) grove.quests[place.id] = now - DAY_MS;
		if (stage.gate) grove.tasks[place.id] = now - DAY_MS;
		if (stage.recited) grove.recited[place.id] = now - DAY_MS;
		for (const thing of stage.things.filter((one) => isFrom(one, place.id))) {
			const spot = openSpot(
				place,
				stage.clearings,
				(x, y) => !thingBlockedAt(place, grove, landAt(place, stage.clearings), thing, x, y),
				9,
			);
			if (spot) grove.things[place.id][thing] = { ...spot, at: first };
		}
		learned.forEach((seedId, i) => {
			const parts = getSeed(seedId)?.parts ?? [];
			seeds[seedId] = {
				plantedAt: first,
				learnedAt: first,
				dueAt: now + (3 + i) * DAY_MS,
				recalls: Math.max(0, stage.recalls - (i % 3)),
				countedAt: now - DAY_MS,
				memory: newMemory(),
				lastReviewedAt: now - DAY_MS,
				lastIndependentAt: now - DAY_MS,
				reviewCount: stage.recalls,
				independentCount: stage.recalls,
				hintedCount: 0,
				wrongCount: 0,
				parts: Object.fromEntries(parts.map((part) => [part.id, first])),
				steps: Object.fromEntries(stage.steps.map((step) => [step, first])),
			};
			const isOpen = (x: number, y: number) => !blockedAt(place, grove, x, y);
			const isAiry = (x: number, y: number) =>
				isOpen(x, y) &&
				place.seedIds.every((id) => {
					const tree = grove.trees[id];
					return !tree || Math.hypot(tree.x - x, (tree.y - y) * 1.6) > 230;
				});
			const spot =
				openSpot(place, stage.clearings, isAiry, i * 3) ?? openSpot(place, stage.clearings, isOpen, i * 3);
			if (spot) grove.trees[seedId] = { ...spot, kind: stage.kinds[i % stage.kinds.length], at: first };
		});
		wallOf(place.id)
			.filter(({ passageId }) => learned.includes(passageId))
			.forEach(({ wordId }, i) => {
				vocabulary[wordId] = {
					memory: newMemory(),
					dueAt: now + 9 * DAY_MS,
					lastAt: now - DAY_MS,
					asked: stage.stones,
					stones: stage.stones,
					laidAt: first + i,
				};
			});
		for (let i = 0; i < stage.wild; i++) {
			const spot = wildSpot(place, grove, landAt(place, stage.clearings), next);
			if (spot) grove.wild[place.id].push({ ...spot, at: first });
		}
	}
	grove.seenAt = now;
	const days = Array.from({ length: stage.days }, (_, i) =>
		localDayKey(new Date(now - i * DAY_MS)),
	).reverse();
	return { ...base, seeds, vocabulary, grove, days: [...new Set([...base.days, ...days])].sort() };
}
