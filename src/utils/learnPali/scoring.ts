export type AttemptScoring = {
	correct: boolean;
	firstAttempt: boolean;
	hintsUsed: number;
};

/** Right on the first try, with no hint. Only this counts as remembering. */
export function isIndependent({ correct, firstAttempt, hintsUsed }: AttemptScoring): boolean {
	return correct && firstAttempt && hintsUsed <= 0;
}

/** What a bonus question can bring. */
export type Bonus = "wildflower";

/** Which question of a sitting is the bonus question, or -1 when there are none. */
export function pickBonus(randomValue: number, itemCount: number): number {
	if (!Number.isFinite(itemCount) || itemCount <= 0) return -1;
	const clamped = Math.min(0.9999999, Math.max(0, Number(randomValue) || 0));
	return Math.floor(clamped * itemCount);
}
