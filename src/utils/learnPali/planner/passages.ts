/**
 * What a passage waits for, and which passages can be picked. The words and
 * guides come from course.json. The place, and the passages to recall first,
 * come from the unlock rules.
 */
import { isAny, isCount, type UnlockItem, type UnlockRules, type UnlockState } from "../unlocks";
import type { Passage } from "./describe";

export type Guide = { id: string; title: string; onSite: boolean };

/** One unread guide opens a lesson. More than that is too much at once. */
const UNREAD_AT_ONCE = 1;

/** The items that must be open before a passage can be picked, besides its grove. */
export const openersOf = (rules: UnlockRules, id: string): UnlockItem[] =>
	rules.items.filter(({ passages, status }) => status !== "idea" && passages?.includes(id));

/** The passages to recall before this one. */
export function buildsOn(rules: UnlockRules, id: string): string[] {
	const needs = openersOf(rules, id).flatMap((item) => item.needs.flatMap((need) => (isAny(need) ? need.any : [need])));
	return [
		...new Set(
			needs.flatMap((need) =>
				isCount(need) && need.count !== "quest" && need.count !== "recited" && Array.isArray(need.of) ? need.of : [],
			),
		),
	];
}

/** Every passage that comes before this one, directly. */
export const passagesBefore = (rules: UnlockRules, passage: Passage): string[] => [
	...new Set([...passage.wordsFrom, ...buildsOn(rules, passage.id)]),
];

/** The passages that wait for this one, directly. */
export const passagesAfter = (rules: UnlockRules, passages: readonly Passage[], id: string): string[] =>
	passages.filter((passage) => passagesBefore(rules, passage).includes(id)).map((passage) => passage.id);

export const unreadOf = (passage: Passage, read: ReadonlySet<string>) => passage.guides.filter((id) => !read.has(id));

/**
 * The order in which a learner could learn one grove, core passages first, when
 * they know every passage of the groves in `before`. What waits for a later
 * grove is left out.
 */
export function learnOrder(
	rules: UnlockRules,
	passages: readonly Passage[],
	here: string,
	before: ReadonlySet<string>,
): string[] {
	const known = passages.filter(({ place }) => before.has(place));
	const learned = new Set(known.map(({ id }) => id));
	const read = new Set(known.flatMap(({ guides }) => guides));
	const left = passages.filter(({ place }) => place === here).sort((a, b) => Number(b.core) - Number(a.core));
	const order: string[] = [];
	for (;;) {
		const next = left.findIndex(
			(passage) =>
				passagesBefore(rules, passage).every((id) => learned.has(id)) &&
				unreadOf(passage, read).length <= UNREAD_AT_ONCE,
		);
		if (next < 0) return order;
		const [passage] = left.splice(next, 1);
		order.push(passage.id);
		learned.add(passage.id);
		for (const id of passage.guides) read.add(id);
	}
}

export type PassageState = {
	/** near: practice in an open grove is all that is left. far: another grove comes first. */
	state: "learned" | "open" | "near" | "far";
	/** The grove is still closed. */
	closed: boolean;
	learn: string[];
	recall: string[];
	/** Guides to read first, when more than one is left. */
	guides: string[];
};

/** Which passages can be picked by someone who knows these passages and guides. */
export function passageStates(
	rules: UnlockRules,
	passages: readonly Passage[],
	learned: ReadonlySet<string>,
	recalled: ReadonlySet<string>,
	read: ReadonlySet<string>,
	states: ReadonlyMap<string, UnlockState>,
): Map<string, PassageState> {
	const isOpen = (place: string) => rules.items.some(({ id, opens }) => opens === place && states.get(id)?.state === "open");
	const open = new Set(rules.places.map(({ id }) => id).filter(isOpen));
	const placeOf = new Map(passages.map(({ id, place }) => [id, place]));
	return new Map(
		passages.map((passage) => {
			const waiting = openersOf(rules, passage.id).filter(({ id }) => states.get(id)?.state !== "open");
			const unread = unreadOf(passage, read);
			const learn = passage.wordsFrom.filter((id) => !learned.has(id));
			const recall = waiting.length ? buildsOn(rules, passage.id).filter((id) => !recalled.has(id)) : [];
			const guides = unread.length > UNREAD_AT_ONCE ? unread : [];
			const closed = !open.has(passage.place);
			const elsewhere = [...learn, ...recall].some((id) => !open.has(placeOf.get(id) ?? ""));
			const state = learned.has(passage.id)
				? "learned"
				: closed || elsewhere
					? "far"
					: learn.length || waiting.length || guides.length
						? "near"
						: "open";
			return [passage.id, { state, closed, learn, recall, guides }];
		}),
	);
}

/** Core passages that nobody could learn in their own grove, so its quest would never come. */
export function findStuckPassages(
	rules: UnlockRules,
	passages: readonly Passage[],
	grovesBefore: (placeId: string) => ReadonlySet<string>,
): Passage[] {
	return rules.places.flatMap(({ id }) => {
		const order = new Set(learnOrder(rules, passages, id, grovesBefore(id)));
		return passages.filter((passage) => passage.place === id && passage.core && !order.has(passage.id));
	});
}
