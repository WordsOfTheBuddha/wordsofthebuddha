/** An imagined learner, to see what the rules would open for them. */
import {
	countsPlaces,
	itemsById,
	itemsNeeded,
	unlockState,
	type CountId,
	type CountNeed,
	type LearnerFacts,
	type UnlockRules,
	type UnlockState,
} from "../unlocks";
import { countsPassages, type Passage } from "./describe";
import { learnOrder, passageStates, type Guide, type PassageState } from "./passages";

export type Learner = Record<Exclude<CountId, "tasks" | "quest" | "recited">, number> & {
	tasks: boolean;
	quest: boolean;
	recited: boolean;
	/** How often each recalled passage was recalled. */
	times: number;
	clear: boolean;
};

export const NEW_LEARNER: Learner = {
	days: 0, learned: 0, recalled: 0, times: 1, read: 0, own: 0, life: 0, fruit: 0, evergreen: 0,
	guides: 0, answered: 0, tasks: false, quest: false, recited: false, clear: false,
};

/** About where a learner is after so many days, at 10 minutes on five days a week. */
export const MOMENTS: { name: string; learner: Learner }[] = [
	{ name: "Just begun", learner: NEW_LEARNER },
	{
		name: "Day 2",
		learner: { ...NEW_LEARNER, days: 2, learned: 1, recalled: 1, read: 1, guides: 1, clear: true },
	},
	{
		name: "Day 8",
		learner: { ...NEW_LEARNER, days: 6, learned: 3, recalled: 3, read: 2, own: 2, life: 1, fruit: 1, guides: 4, answered: 1, clear: true },
	},
	{
		name: "Day 16",
		learner: { ...NEW_LEARNER, days: 12, learned: 6, recalled: 5, read: 5, own: 4, life: 4, fruit: 4, guides: 6, answered: 2, tasks: true, quest: true, clear: true },
	},
	{
		name: "Day 46",
		learner: { ...NEW_LEARNER, days: 33, learned: 12, recalled: 12, times: 3, read: 12, own: 12, life: 12, fruit: 12, evergreen: 12, guides: 6, answered: 5, tasks: true, quest: true, recited: true, clear: true },
	},
];

/** The groves that must be finished before this one opens. */
export function grovesBefore(rules: UnlockRules, placeId: string): Set<string> {
	const byId = itemsById(rules);
	const before = new Set<string>();
	const seen = new Set<string>();
	const walk = (itemId: string) => {
		const item = byId.get(itemId);
		if (!item || seen.has(itemId)) return;
		seen.add(itemId);
		for (const first of itemsNeeded(rules, item)) {
			const { opens } = byId.get(first) ?? {};
			if (opens && opens !== placeId) before.add(opens);
			walk(first);
		}
	};
	for (const item of rules.items) if (item.opens === placeId) walk(item.id);
	return before;
}

export type Tried = {
	items: Map<string, UnlockState>;
	passages: Map<string, PassageState>;
	/** The passages they could learn in this grove so far, in the order they are taken to. */
	order: string[];
};

/** What is open for this learner, who has finished every grove before the one they are in. */
export function tryLearner(
	rules: UnlockRules,
	passages: readonly Passage[],
	guides: readonly Guide[],
	learner: Learner,
	here: string,
): Tried {
	const before = grovesBefore(rules, here);
	const order = learnOrder(rules, passages, here, before);
	const rank = new Map(order.map((id, i) => [id, i]));
	const opened = new Set<string>();
	const count = (need: CountNeed, placeId: string) => {
		const { count: id, of = "here", at = placeId } = need;
		if (countsPlaces(id)) {
			const places = Array.isArray(of) ? of : of === "any" ? rules.places.map((place) => place.id) : [at];
			const did = id === "tasks" ? learner.tasks || learner.quest : learner[id as "quest" | "recited"];
			const done = places.filter((place) => before.has(place) || (place === here && did));
			return { done: done.length, of: places.length };
		}
		if (id === "answered" && Array.isArray(of)) {
			const done = learner.answered ? of.filter((visitor) => opened.has(visitor)) : [];
			return { done: done.length, of: of.length };
		}
		if (!countsPassages(id)) {
			const done = learner[id as "days" | "guides" | "answered"];
			return { done, of: need.atLeast === "all" ? done : need.atLeast };
		}
		const wanted = passages.filter(
			(passage) =>
				(Array.isArray(of)
					? of.includes(passage.id)
					: of === "any" || (passage.place === at && (of === "here" || passage.core))) &&
				(!need.dhamma || passage.kind === need.dhamma) &&
				(!need.depth || passage.depth === need.depth),
		);
		const reached = learner[id as "learned"];
		const done = wanted.filter(({ id: passage, place }) => {
			if (before.has(place)) return true;
			const enough = id !== "recalled" || learner.times >= (need.times ?? 1);
			return enough && (rank.get(passage) ?? Infinity) < reached;
		});
		return { done: done.length, of: wanted.length };
	};
	const facts: LearnerFacts = {
		now: 0,
		count,
		openedAt: (id) => (opened.has(id) ? 0 : null),
		isClear: () => learner.clear,
		// Whatever was opened was opened long enough ago.
		daysBetween: () => Infinity,
	};
	// Each round opens what the round before made possible.
	for (let before = -1; before < opened.size; ) {
		before = opened.size;
		for (const item of rules.items) {
			if (!opened.has(item.id) && unlockState(rules, item, facts, here).state === "open") opened.add(item.id);
		}
	}
	const items = new Map(rules.items.map((item) => [item.id, unlockState(rules, item, facts, here)]));
	const known = (reached: number) =>
		new Set([...passages.filter(({ place }) => before.has(place)).map(({ id }) => id), ...order.slice(0, reached)]);
	const learned = known(learner.learned);
	// Learning a passage takes its guides along. Any others are read in the course's order.
	const read = new Set(passages.filter(({ id }) => learned.has(id)).flatMap((passage) => passage.guides));
	for (const { id } of guides) if (read.size < learner.guides) read.add(id);
	return { items, passages: passageStates(rules, passages, learned, known(learner.recalled), read, items), order };
}

