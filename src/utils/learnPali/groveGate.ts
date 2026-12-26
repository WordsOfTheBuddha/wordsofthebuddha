/**
 * The gate of a grove. It comes with a quest of its own once the wall is finished, and the
 * learner opens and closes it. Until then the wall has an opening where it will stand.
 */
import type { GroveState } from "./groveState";
import { isWallFinished, type VocabularyProgress } from "./vocabulary";

type Saved = { grove: GroveState; vocabulary: VocabularyProgress };

/** The main quest used to include the tasks, so whoever finished it by then has done them. */
const TASKS_APART_SINCE = Date.UTC(2026, 11, 24, 12);

export const areTasksDone = ({ grove }: Pick<Saved, "grove">, placeId: string): boolean =>
	grove.tasks[placeId] !== undefined || grove.quests[placeId] < TASKS_APART_SINCE;

/** A gate that was earned stays, also from when it did not wait for the wall. */
export const hasGate = (saved: Pick<Saved, "grove">, placeId: string): boolean =>
	areTasksDone(saved, placeId) || saved.grove.kept[`${placeId}/gate`] !== undefined;

/** Until the learner first touches the gate, it is closed if there is a finished wall for it to close. */
export function isGateClosed(saved: Saved, placeId: string): boolean {
	if (!hasGate(saved, placeId)) return false;
	const chosen = saved.grove.gates[placeId];
	return chosen ? !chosen.open : isWallFinished(saved.vocabulary, placeId);
}

/** Nobody walks in: the wall is finished, and its gate is closed. */
export const isGuarded = (saved: Saved, placeId: string): boolean =>
	isWallFinished(saved.vocabulary, placeId) && isGateClosed(saved, placeId);

export const setGate = (grove: GroveState, placeId: string, open: boolean, now: number): GroveState => ({
	...grove,
	gates: { ...grove.gates, [placeId]: { open, at: now } },
});
