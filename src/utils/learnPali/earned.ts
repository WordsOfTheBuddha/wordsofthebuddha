/**
 * What a learner has earned is written down with its date, in `grove.kept`, so that it
 * stays theirs when the rules change later. A record is never removed or worked out again.
 */
import { PLACES } from "../../data/learnPali/places";
import { UNLOCKS, groveFacts } from "./groveUnlocks";
import type { LearnPaliProgress } from "./progress";
import { belongsTo, keptAs, unlockState, type UnlockItem, type UnlockRules } from "./unlocks";

/**
 * Whether it is written down once earned: what is in the grove, and the groves that
 * open. The rules for the rest are still plans.
 */
export const isRecorded = (item: UnlockItem): boolean =>
	!item.while && (item.status === "live" || (item.opens !== undefined && item.status !== "idea"));

/** Adds what the learner has earned by now. The same progress comes back when there is nothing new. */
export function recordEarned(progress: LearnPaliProgress, now: number, rules: UnlockRules = UNLOCKS): LearnPaliProgress {
	const { seeds, grove, grammarGuides } = progress;
	const hasBegun = [seeds, grove.trees, grammarGuides].some((one) => Object.keys(one).length);
	if (!hasBegun) return progress;
	const facts = groveFacts(progress, now, rules);
	const kept = { ...grove.kept };
	for (const item of rules.items.filter(isRecorded)) {
		for (const { id: placeId } of PLACES) {
			const key = keptAs(item, placeId);
			if (kept[key] !== undefined || (item.scope === "grove" && !belongsTo(item, placeId))) continue;
			// What already stands there was earned by the time it was placed.
			if (unlockState(rules, item, facts, placeId).state === "open") kept[key] = facts.openedAt(item.id, placeId) || now;
		}
	}
	return Object.keys(kept).length === Object.keys(grove.kept).length ? progress : { ...progress, grove: { ...grove, kept } };
}
