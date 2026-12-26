import { savedAs } from "../../data/learnPali/places";

/**
 * Where the learner is in the course, so that a reload brings them back there.
 * It is kept for this tab only, and not for long, so that nothing old opens by surprise.
 */
const KEY = savedAs("place-v1");

/** After this long away, the grove opens as usual. */
export const PLACE_KEPT_MS = 3 * 60 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Null forgets the place. The store is asked for here because it can be blocked. */
export function keepPlace(store: () => Store, place: object | null, now: number): void {
	try {
		if (place) store().setItem(KEY, JSON.stringify({ at: now, place }));
		else store().removeItem(KEY);
	} catch {
		/* Without storage, a reload opens the grove. */
	}
}

export function keptPlace<Place extends object>(store: () => Store, now: number): Place | null {
	try {
		const { at, place } = JSON.parse(store().getItem(KEY) ?? "{}");
		return place && now >= at && now - at < PLACE_KEPT_MS ? place : null;
	} catch {
		return null;
	}
}
