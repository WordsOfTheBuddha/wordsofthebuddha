/** What the grove can still become: the rules in unlocks.json, answered from the learner's progress. */
import { GRAMMAR_GUIDES, getGrammarGuide, getSeed, grammarGuidesForSeed } from "../../data/learnPali";
import { PLACES, WRITTEN_PLACES, calledOf, placeOfSeed, type LearnPaliPlace, type PlaceEvent } from "../../data/learnPali/places";
import type {
	GuideOpening,
	LearnPaliGrammarGuide,
	LearnPaliPart,
	LearnPaliSeed,
} from "../../data/learnPali/types";
import { GROUNDWORK } from "../../data/learnPali/groundwork";
import { OPENINGS } from "../../data/learnPali/openings";
import { QUESTS } from "../../data/learnPali/quests";
import { ROAD_MEETINGS } from "../../data/learnPali/roadMeetings";
import rules from "../../data/learnPali/unlocks.json";
import { localDayKey } from "../learningActivity";
import { areTasksDone } from "./groveGate";
import { beginning, landAt, type Land } from "./groveRules";
import { CLEARINGS, TREE_KINDS, thingOf, type GroveState } from "./groveState";
import { EVERGREEN, growthOf } from "./growth";
import { dayNumber } from "./memory";
import { isLearned, isSeedDue, type LearnPaliProgress, type SeedProgress } from "./progress";
import {
	belongsTo,
	isAny,
	isCount,
	itemsById,
	keptAs,
	unlockState,
	type CountId,
	type CountNeed,
	type LearnerFacts,
	type UnlockItem,
	type UnlockRules,
	type UnlockState,
} from "./unlocks";
import { isWallFinished } from "./vocabulary";

export const UNLOCKS = rules as UnlockRules;

/** The core passages of a place, in order. Its quest connects them. */
export const coreOf = (placeId: string): string[] => QUESTS[placeId]?.needs ?? [];

type SeedTest = {
	done: (seed: LearnPaliSeed, saved: SeedProgress, times: number) => boolean;
	/** Whether the passage has what this asks for. Every passage can be learned and recalled. */
	written?: (seed: LearnPaliSeed) => boolean;
};

const SEED_TESTS: Partial<Record<CountId, SeedTest>> = {
	learned: { done: (_, saved) => isLearned(saved) },
	recalled: { done: (_, saved, times) => saved.recalls >= times },
	read: { done: (_, saved) => saved.steps?.read !== undefined, written: (seed) => Boolean(seed.newLine) },
	own: { done: (_, saved) => saved.steps?.own !== undefined, written: (seed) => Boolean(seed.ownWords) },
	life: { done: (_, saved) => saved.steps?.life !== undefined, written: (seed) => Boolean(seed.dailyLife) },
	fruit: { done: (seed, saved) => growthOf(seed, saved) >= 5 },
	evergreen: { done: (seed, saved) => growthOf(seed, saved) === EVERGREEN },
};

/** A guide is finished once all its questions were right in one round. */
export const isGuideDone = (progress: LearnPaliProgress, id: string): boolean =>
	Boolean(progress.grammarGuides[id]?.finishedAt);
export const guidesDone = (progress: LearnPaliProgress): number =>
	GRAMMAR_GUIDES.filter(({ id }) => isGuideDone(progress, id)).length;

/** After a miss, a guide's questions rest until the next day. */
export function isGuideResting(progress: LearnPaliProgress, id: string, now: number): boolean {
	const guide = progress.grammarGuides[id];
	if (!guide?.missedAt || guide.finishedAt) return false;
	return localDayKey(new Date(guide.missedAt)) === localDayKey(new Date(now));
}

export type LessonGrammar = {
	guide: LearnPaliGrammarGuide;
	/** The passage's own way into the guide. */
	opening: GuideOpening;
	/** Nobody has seen the guide yet, so all of it is shown. */
	isNew: boolean;
};

/**
 * The grammar that opens a lesson: a guide the learner has never seen, or else the one
 * they saw longest ago. A part with a guide of its own opens with that.
 */
export function lessonGrammar(
	progress: LearnPaliProgress,
	seedId: string,
	part?: LearnPaliPart,
): LessonGrammar | undefined {
	const listed = GROUNDWORK[seedId]?.guides ?? grammarGuidesForSeed(seedId).map(({ id }) => id);
	const seen = (id: string) => progress.grammarGuides[id]?.lastViewedAt ?? 0;
	const [first] = (part?.guide ? [part.guide] : [...listed])
		.sort((a, b) => seen(a) - seen(b))
		.flatMap((id) => {
			const guide = getGrammarGuide(id);
			const opening = OPENINGS[seedId]?.find((entry) => entry.guide === id);
			return guide && opening ? [{ guide, opening, isNew: !progress.grammarGuides[id]?.viewed }] : [];
		});
	return first;
}

/** A line cut where its lit words begin and end. Only whole words are lit. */
export function litWords({
	line,
	focus,
}: Pick<GuideOpening, "line" | "focus">): { text: string; lit: boolean }[] {
	const words = [...focus]
		.sort((a, b) => b.length - a.length)
		.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
	const pattern = new RegExp(`(?<![\\p{L}\\p{M}])(${words.join("|")})(?![\\p{L}\\p{M}])`, "gu");
	return line
		.split(pattern)
		.map((text, i) => ({ text, lit: i % 2 === 1 }))
		.filter(({ text }) => text);
}

export type TasksState = {
	/** The passages it asks about that are learned, and all of them. */
	learned: number;
	of: number;
	open: boolean;
	done: boolean;
};

/** The quest for the gate opens once the truths are learned and the wall is finished. */
export function tasksState(progress: LearnPaliProgress, placeId: string): TasksState | null {
	const quest = QUESTS[placeId];
	if (!quest) return null;
	const learned = quest.needs.filter((id) => progress.seeds[id] && isLearned(progress.seeds[id])).length;
	const done = areTasksDone(progress, placeId);
	return {
		learned,
		of: quest.needs.length,
		open: !done && learned === quest.needs.length && isWallFinished(progress.vocabulary, placeId),
		done,
	};
}

/** Days of practice since something was first planted at a place. For the first grove, all of them. */
function daysAt({ days, grove }: LearnPaliProgress, placeId: string): number {
	if (!openerOf(placeId)?.needs.length) return days.length;
	const planted = PLACES.find(({ id }) => id === placeId)?.seedIds.flatMap((id) => grove.trees[id]?.at ?? []);
	if (!planted?.length) return 0;
	const first = localDayKey(new Date(Math.min(...planted)));
	return days.filter((day) => day >= first).length;
}

function countFor(progress: LearnPaliProgress, need: CountNeed, here: string) {
	const { grove, seeds } = progress;
	const { count, of = "here", at = here, times = 1 } = need;
	if (count === "days") {
		const days = need.of === "here" ? daysAt(progress, at) : progress.days.length;
		return { done: days, of: days };
	}
	if (count === "guides") return { done: guidesDone(progress), of: GRAMMAR_GUIDES.length };
	if (count === "recited") {
		const places = Array.isArray(of) ? of : [at];
		const ready = places.every((id) => coreOf(id).length);
		return { done: places.filter((id) => grove.recited[id] !== undefined).length, of: places.length, ready };
	}
	if (count === "wall") {
		const places = Array.isArray(of) ? of : [at];
		return {
			// Whoever has the gate already does not have to finish the wall for it.
			done: places.filter((id) => isWallFinished(progress.vocabulary, id) || areTasksDone(progress, id))
				.length,
			of: places.length,
		};
	}
	if (count === "tasks") {
		const places = Array.isArray(of) ? of : [at];
		return {
			done: places.filter((id) => areTasksDone(progress, id)).length,
			of: places.length,
			ready: places.every((id) => QUESTS[id]),
		};
	}
	if (count === "quest") {
		const places = Array.isArray(of) ? of : [at];
		const written = places.filter((id) => QUESTS[id]).length;
		return {
			done: places.filter((id) => grove.quests[id] !== undefined).length,
			of: places.length,
			ready: written >= (need.atLeast === "all" ? places.length : need.atLeast),
		};
	}
	const test = SEED_TESTS[count];
	// Visitors' questions are not written yet.
	if (!test) return { done: 0, of: 1, ready: false };
	const inPlace = PLACES.find(({ id }) => id === at)?.seedIds ?? [];
	const ids = Array.isArray(of)
		? of
		: of === "any"
			? PLACES.flatMap(({ seedIds }) => seedIds)
			: of === "core"
				? coreOf(at)
				: inPlace;
	const found = ids.flatMap((id) => getSeed(id) ?? []);
	const wanted = need.atLeast === "all" ? ids.length : need.atLeast;
	return {
		done: found.filter((seed) => seeds[seed.id] && test.done(seed, seeds[seed.id], times)).length,
		of: ids.length,
		ready: found.filter(test.written ?? (() => true)).length >= wanted,
	};
}

export type QuestState = {
	/** The passages it connects that are in the learner's own words, and all of them. */
	own: number;
	of: number;
	/** Days until it opens, or null while a passage is still missing. */
	inDays: number | null;
	done: boolean;
};

/** A quest opens the day after the last of its passages is in the learner's own words. */
export function questState(progress: LearnPaliProgress, placeId: string, now: number): QuestState | null {
	const quest = QUESTS[placeId];
	if (!quest) return null;
	const times = quest.needs.flatMap((id) => progress.seeds[id]?.steps?.own ?? []);
	return {
		own: times.length,
		of: quest.needs.length,
		inDays:
			times.length < quest.needs.length
				? null
				: Math.max(0, dayNumber(Math.max(...times)) + 1 - dayNumber(now)),
		done: progress.grove.quests[placeId] !== undefined,
	};
}

export function groveFacts(
	progress: LearnPaliProgress,
	now: number,
	rules: UnlockRules = UNLOCKS,
): LearnerFacts {
	const byId = itemsById(rules);
	const { trees, things, kept } = progress.grove;
	/** Items being worked out, so that none can wait for itself. */
	const asked = new Set<string>();
	const facts: LearnerFacts = {
		now,
		count: (need, placeId) => countFor(progress, need, placeId),
		openedAt: (id, placeId) => {
			const item = byId.get(id);
			if (!item) return null;
			const stands = Object.entries(things)
				.filter(([place]) => item.scope === "all" || place === placeId)
				.flatMap(([, placed]) => Object.entries(placed).filter(([key]) => thingOf(key) === id))
				.map(([, { at }]) => at);
			const planted = Object.values(trees).filter(({ kind }) => id === `tree-${kind}`);
			const times = [...stands, ...planted.map(({ at }) => at)];
			if (times.length) return Math.min(...times);
			// What the learner places is theirs once it stands. The rest is there as soon as it is earned.
			if (item.gives === "place") return null;
			const earned = kept[keptAs(item, placeId)];
			if (earned !== undefined) return earned;
			if (asked.has(id)) return null;
			asked.add(id);
			const { state } = unlockState(rules, item, facts, placeId);
			asked.delete(id);
			return state === "open" ? 0 : null;
		},
		earnedAt: (id, placeId) => {
			const item = byId.get(id);
			return (item && kept[keptAs(item, placeId)]) ?? null;
		},
		isClear: () => !Object.values(progress.seeds).some((saved) => isSeedDue(saved, now)),
		daysBetween: (from, to) => dayNumber(to) - dayNumber(from),
	};
	return facts;
}

export type GroveItem = UnlockState & {
	item: UnlockItem;
	/** How many of it stand in this grove. */
	placed: number;
};

/** Everything that can come to a place, in the order of the rules. */
export function groveItems(progress: LearnPaliProgress, place: LearnPaliPlace, now: number): GroveItem[] {
	const facts = groveFacts(progress, now);
	const placed = Object.keys(progress.grove.things[place.id] ?? {}).map(thingOf);
	return UNLOCKS.items
		.filter((item) => item.status !== "idea" && (item.scope === "all" || belongsTo(item, place.id)))
		.map((item) => ({
			...unlockState(UNLOCKS, item, facts, place.id),
			item,
			placed: placed.filter((id) => id === item.id).length,
		}));
}

const openerOf = (placeId: string) => UNLOCKS.items.find(({ opens }) => opens === placeId);

/**
 * Whether the learner chose this grove. Before the choice was written down, whoever planted there or
 * heard the story on the road to it had been there, and keeps it.
 */
function hasTaken({ grove }: LearnPaliProgress, place: LearnPaliPlace): boolean {
	return (
		grove.roads[place.id] !== undefined ||
		beginning(grove, place).begun ||
		ROAD_MEETINGS.some(({ id, main, road }) => main && road?.includes(place.id) && grove.met[id] !== undefined)
	);
}

/** The other groves that the same quest opens. */
function besides({ id }: LearnPaliPlace): LearnPaliPlace[] {
	const before = questBefore(id);
	return before ? PLACES.filter((other) => other.id !== id && questBefore(other.id) === before) : [];
}

/**
 * Where a road divides, the learner takes one way at a time. This is the grove they chose, while
 * another still waits for its quest to be done.
 */
export function waitsBehind(progress: LearnPaliProgress, place: LearnPaliPlace): LearnPaliPlace | undefined {
	if (hasTaken(progress, place)) return undefined;
	return besides(place).find((other) => hasTaken(progress, other) && progress.grove.quests[other.id] === undefined);
}

/** The grove whose quest let this one open, where the learner had chosen another one first. */
export function openedAfter(progress: LearnPaliProgress, place: LearnPaliPlace): LearnPaliPlace | undefined {
	return besides(place).find((other) => hasTaken(progress, other) && progress.grove.quests[other.id] !== undefined);
}

/** The groves that close for now once the learner sets out for this one. */
export function closedBy(progress: LearnPaliProgress, place: LearnPaliPlace, now: number): LearnPaliPlace[] {
	if (hasTaken(progress, place) || progress.grove.quests[place.id] !== undefined) return [];
	return besides(place).filter((other) => !hasTaken(progress, other) && isPlaceOpen(progress, other, now));
}

/** Writes down that the learner set out for a grove. The first time counts. */
export const takeRoadTo = (grove: GroveState, placeId: string, now: number): GroveState =>
	grove.roads[placeId] !== undefined || !openerOf(placeId)?.needs.length
		? grove
		: { ...grove, roads: { ...grove.roads, [placeId]: now } };

/** Whether the learner can go to a place. One where they have begun stays open. */
export function isPlaceOpen(progress: LearnPaliProgress, place: LearnPaliPlace, now: number): boolean {
	const rule = openerOf(place.id);
	return (
		!rule ||
		beginning(progress.grove, place).begun ||
		(!waitsBehind(progress, place) && unlockState(UNLOCKS, rule, groveFacts(progress, now), place.id).state === "open")
	);
}

/** What opens a place, in the rule's own words. */
export const howToOpen = (placeId: string): string => openerOf(placeId)?.how ?? "";

/** The one place whose quest opens this one, if a single quest does. */
export function questBefore(placeId: string): string | undefined {
	const [need, ...more] = openerOf(placeId)?.needs ?? [];
	if (!need || more.length || isAny(need) || !isCount(need) || need.count !== "quest") return undefined;
	return Array.isArray(need.of) && need.of.length === 1 ? need.of[0] : undefined;
}

/** The places that are open and not begun yet: where the road can lead now. */
export const roadsFrom = (progress: LearnPaliProgress, now: number): LearnPaliPlace[] =>
	PLACES.filter((place) => !beginning(progress.grove, place).begun && isPlaceOpen(progress, place, now));

/** Written places that this one's quest will open, and that no learner can go to yet. */
export const roadsToCome = (placeId: string): LearnPaliPlace[] =>
	WRITTEN_PLACES.filter((place) => !PLACES.includes(place) && questBefore(place.id) === placeId);

/** What comes before a passage: others to learn or to recall. Its grammar guides never hold it up. */
export type Waits = {
	learn: string[];
	recall: string[];
	/** What else its rule asks for, in the rule's own words. */
	how?: string;
};

/** What a passage still waits for, or null when it can be begun. One that was begun stays open. */
export function passageWaits(progress: LearnPaliProgress, seedId: string, now: number): Waits | null {
	const { seeds, grove } = progress;
	if (seeds[seedId] || grove.trees[seedId]) return null;
	const { wordsFrom = [] } = GROUNDWORK[seedId] ?? {};
	const waits: Waits = {
		learn: wordsFrom.filter((id) => !seeds[id] || !isLearned(seeds[id])),
		recall: [],
	};
	const rule = UNLOCKS.items.find(({ status, passages }) => status !== "idea" && passages?.includes(seedId));
	const place = placeOfSeed(seedId);
	const placeId = place?.id;
	if (place && !isPlaceOpen(progress, place, now)) {
		const first = waitsBehind(progress, place);
		return { ...waits, learn: [], how: first ? `Finish the quest of ${calledOf(first)}.` : howToOpen(place.id) };
	}
	let open = true;
	if (rule && placeId) {
		const { state, progress: needs } = unlockState(UNLOCKS, rule, groveFacts(progress, now), placeId);
		open = state === "open";
		waits.recall = needs.flatMap(({ need, met }) =>
			!met && isCount(need) && Array.isArray(need.of) ? need.of.filter((id) => !seeds[id]?.recalls) : [],
		);
		if (!open && !waits.recall.length) waits.how = rule.how;
	}
	return open && !waits.learn.length ? null : waits;
}

/** A discourse that the Buddha's image makes room for, once it can be learned and until it is planted. */
export function buddhaTeaches(
	progress: LearnPaliProgress,
	place: LearnPaliPlace,
	now: number,
): string | undefined {
	const taught = UNLOCKS.items
		.filter(
			({ status, needs }) =>
				status !== "idea" && needs.some((need) => "item" in need && need.item === "buddha"),
		)
		.flatMap(({ passages = [] }) => passages);
	return taught.find(
		(id) =>
			place.seedIds.includes(id) &&
			getSeed(id) &&
			!progress.seeds[id] &&
			!progress.grove.trees[id] &&
			!passageWaits(progress, id, now),
	);
}

/** Whether this part of a place's story has opened. It opens with what is learned there. */
export function isTold(progress: LearnPaliProgress, place: LearnPaliPlace, event: PlaceEvent): boolean {
	const learned = place.seedIds.filter((id) => progress.seeds[id] && isLearned(progress.seeds[id]));
	const { opensAfter = 0 } = event;
	return typeof opensAfter === "number"
		? learned.length >= opensAfter
		: opensAfter.every((id) => learned.includes(id));
}

export type Unlocked = {
	/** The kinds of tree the learner may plant. */
	kinds: (typeof TREE_KINDS)[number][];
	/** The cleared ground, and how many clearings made it. */
	land: Land;
	clearings: number;
	/** Enough was learned to clear more, whenever the learner likes. */
	canClear: boolean;
	/** 0 dry bed, 1 path, 2 trickle, 3 stream. */
	stream: number;
	/** 0 none stands here, 1 it is being dug, 2 it has its wall, 3 water. */
	well: number;
	has: (id: string) => boolean;
};

/** What those items mean for the grove today. */
export function unlocked(progress: LearnPaliProgress, place: LearnPaliPlace, items: GroveItem[]): Unlocked {
	const open = new Set(items.filter(({ state }) => state === "open").map(({ item }) => item.id));
	const count = (...ids: string[]) => ids.filter((id) => open.has(id)).length;
	const clearings = Math.min(CLEARINGS.length - 1, progress.grove.ground[place.id] ?? 0);
	return {
		kinds: TREE_KINDS.filter(({ id }) => open.has(`tree-${id}`)),
		land: landAt(place, clearings),
		clearings,
		canClear: count("ground-2", "ground-3", "ground-4", "ground-5") > clearings,
		stream: count("stream-path", "stream-trickle", "stream-water"),
		well: progress.grove.things[place.id]?.well ? 1 + count("well-wall", "well-water") : 0,
		has: (id) => open.has(id),
	};
}
