/**
 * What a passage waits for, and which passages can be picked. The words and
 * guides come from course.json. The place, and the passages to recall first,
 * come from the unlock rules.
 */
import { belongsTo, countsPlaces, isAny, isCount, isItem, type CountNeed, type Need, type UnlockItem, type UnlockRules, type UnlockState } from "../unlocks";
import { countsPassages, type Passage } from "./describe";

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
				isCount(need) && !countsPlaces(need.count) && Array.isArray(need.of) ? need.of : [],
			),
		),
	];
}

/** The things to have before this one, such as the Dhamma wheel. Groves are not among them. */
export function thingsBefore(rules: UnlockRules, id: string): string[] {
	const groves = new Set(rules.items.filter(({ opens }) => opens).map((item) => item.id));
	const needs = openersOf(rules, id).flatMap((item) => item.needs.flatMap((need) => (isAny(need) ? need.any : [need])));
	return [...new Set(needs.flatMap((need) => (isItem(need) && !groves.has(need.item) ? need.item : [])))];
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
 * they know every passage of the groves in `before`. What waits for something in
 * the grove comes last, and what waits for a later grove is left out.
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
	const turn = ({ core, id }: Passage) => (core ? 0 : thingsBefore(rules, id).length ? 2 : 1);
	const left = passages.filter(({ place }) => place === here).sort((a, b) => turn(a) - turn(b));
	const order: string[] = [];
	for (;;) {
		const ready = left.filter((passage) => passagesBefore(rules, passage).every((id) => learned.has(id)));
		// With too many guides unread everywhere, they read some on their own first.
		const next = ready.find((passage) => unreadOf(passage, read).length <= UNREAD_AT_ONCE) ?? ready[0];
		if (!next) return order;
		left.splice(left.indexOf(next), 1);
		order.push(next.id);
		learned.add(next.id);
		for (const id of next.guides) read.add(id);
	}
}

export type PassageState = {
	/** near: practice in an open grove is all that is left. far: another grove comes first. */
	state: "learned" | "open" | "near" | "far";
	/** The grove is still closed. */
	closed: boolean;
	learn: string[];
	recall: string[];
	/** The items to have first. */
	things: string[];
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
			const things = waiting.length ? thingsBefore(rules, passage.id).filter((id) => states.get(id)?.state !== "open") : [];
			const elsewhere = [...learn, ...recall].some((id) => !open.has(placeOf.get(id) ?? ""));
			const state = learned.has(passage.id)
				? "learned"
				: closed || elsewhere
					? "far"
					: learn.length || waiting.length || guides.length
						? "near"
						: "open";
			return [passage.id, { state, closed, learn, recall, things, guides }];
		}),
	);
}

/** How many passages a rule counts in one grove, or null when it counts something else. */
function countedIn({ count, of = "here", at, dhamma, depth }: CountNeed, passages: readonly Passage[], placeId: string): number | null {
	if (!countsPassages(count) || Array.isArray(of)) return null;
	return passages.filter(
		(passage) =>
			(of === "any" || passage.place === (at ?? placeId)) &&
			(of !== "core" || passage.core) &&
			(!dhamma || passage.kind === dhamma) &&
			(!depth || passage.depth === depth),
	).length;
}

export type TooFew = { item: UnlockItem; placeId: string; wanted: number; found: number };

/** Items that ask for more passages than a grove has, so nobody could earn them there. */
export function findTooFew(rules: UnlockRules, passages: readonly Passage[]): TooFew[] {
	const short = (need: Need, placeId: string): Pick<TooFew, "wanted" | "found"> | null => {
		if (isAny(need)) {
			const all = need.any.map((one) => short(one, placeId));
			return all.every(Boolean) ? (all[0] ?? null) : null;
		}
		if (!isCount(need) || need.atLeast === "all") return null;
		const found = countedIn(need, passages, placeId);
		return found !== null && found < need.atLeast ? { wanted: need.atLeast, found } : null;
	};
	return rules.items.flatMap((item) =>
		rules.places
			.filter(({ id }) => belongsTo(item, id))
			.flatMap(({ id }) => {
				const missing = item.needs.map((need) => short(need, id)).find(Boolean);
				return missing ? [{ item, placeId: id, ...missing }] : [];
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
