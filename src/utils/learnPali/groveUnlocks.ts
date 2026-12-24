/** What the grove can still become: the rules in unlocks.json, answered from the learner's progress. */
import { GRAMMAR_GUIDES, getGrammarGuide, getSeed, grammarGuidesForSeed } from "../../data/learnPali";
import { PLACES, type LearnPaliPlace, type PlaceEvent } from "../../data/learnPali/places";
import type {
	GuideOpening,
	LearnPaliGrammarGuide,
	LearnPaliPart,
	LearnPaliSeed,
} from "../../data/learnPali/types";
import { GROUNDWORK } from "../../data/learnPali/groundwork";
import { OPENINGS } from "../../data/learnPali/openings";
import { QUESTS } from "../../data/learnPali/quests";
import rules from "../../data/learnPali/unlocks.json";
import { localDayKey } from "../learningActivity";
import { landAt, type Land } from "./groveRules";
import { CLEARINGS, TREE_KINDS, thingOf } from "./groveState";
import { EVERGREEN, growthOf } from "./growth";
import { dayNumber } from "./memory";
import { isLearned, isSeedDue, type LearnPaliProgress, type SeedProgress } from "./progress";
import {
	belongsTo,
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

export const UNLOCKS = rules as UnlockRules;

/** The passages that hold the four truths, in order. They are the core of the Deer Park. */
export const CORE_SEEDS = ["dukkha-in-brief", "craving-arising", "cessation-truth", "eightfold-path"];
const CORE: Record<string, string[]> = { "deer-park": CORE_SEEDS };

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

/** The quest used to begin with the tasks, so whoever finished it has done them. */
export const areTasksDone = ({ grove }: LearnPaliProgress, placeId: string): boolean =>
	grove.tasks[placeId] !== undefined || grove.quests[placeId] !== undefined;

export type TasksState = {
	/** The passages it asks about that are learned, and all of them. */
	learned: number;
	of: number;
	open: boolean;
	done: boolean;
};

/** Matching the truths with their tasks opens as soon as they are learned. */
export function tasksState(progress: LearnPaliProgress, placeId: string): TasksState | null {
	const quest = QUESTS[placeId];
	if (!quest) return null;
	const learned = quest.needs.filter((id) => progress.seeds[id] && isLearned(progress.seeds[id])).length;
	const done = areTasksDone(progress, placeId);
	return { learned, of: quest.needs.length, open: !done && learned === quest.needs.length, done };
}

function countFor(progress: LearnPaliProgress, need: CountNeed, here: string) {
	const { grove, seeds } = progress;
	const { count, of = "here", at = here, times = 1 } = need;
	if (count === "days") return { done: progress.days.length, of: progress.days.length };
	if (count === "guides") return { done: guidesDone(progress), of: GRAMMAR_GUIDES.length };
	if (count === "recited") {
		const places = Array.isArray(of) ? of : [at];
		const ready = places.every((id) => CORE[id]);
		return { done: places.filter((id) => grove.recited[id] !== undefined).length, of: places.length, ready };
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
				? (CORE[at] ?? [])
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
	/** The tasks come first. */
	tasksDone: boolean;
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
		tasksDone: areTasksDone(progress, placeId),
		done: progress.grove.quests[placeId] !== undefined,
	};
}

export function groveFacts(progress: LearnPaliProgress, now: number, rules: UnlockRules = UNLOCKS): LearnerFacts {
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

/** What comes before a passage: others to learn or to recall, and guides to finish. */
export type Waits = {
	learn: string[];
	recall: string[];
	read: string[];
	/** What else its rule asks for, in the rule's own words. */
	how?: string;
};

/** What a passage still waits for, or null when it can be begun. One that was begun stays open. */
export function passageWaits(progress: LearnPaliProgress, seedId: string, now: number): Waits | null {
	const { seeds, grove } = progress;
	if (seeds[seedId] || grove.trees[seedId]) return null;
	const { wordsFrom = [], guides = [] } = GROUNDWORK[seedId] ?? {};
	const unread = guides.filter((id) => !isGuideDone(progress, id));
	const waits: Waits = {
		learn: wordsFrom.filter((id) => !seeds[id] || !isLearned(seeds[id])),
		recall: [],
		read: unread.slice(0, -1),
	};
	const rule = UNLOCKS.items.find(({ status, passages }) => status !== "idea" && passages?.includes(seedId));
	const placeId = PLACES.find(({ seedIds }) => seedIds.includes(seedId))?.id;
	let open = true;
	if (rule && placeId) {
		const { state, progress: needs } = unlockState(UNLOCKS, rule, groveFacts(progress, now), placeId);
		open = state === "open";
		waits.recall = needs.flatMap(({ need, met }) =>
			!met && isCount(need) && Array.isArray(need.of) ? need.of.filter((id) => !seeds[id]?.recalls) : [],
		);
		if (!open && !waits.recall.length) waits.how = rule.how;
	}
	return open && !waits.learn.length && !waits.read.length ? null : waits;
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
		canClear: count("ground-2", "ground-3", "ground-4") > clearings,
		stream: count("stream-path", "stream-trickle", "stream-water"),
		has: (id) => open.has(id),
	};
}
