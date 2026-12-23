export const DROPS_PER_ITEM = 10;
export const HIDDEN_BONUS_MULTIPLIER = 2;

export type AttemptScoring = {
	correct: boolean;
	firstAttempt: boolean;
	hintsUsed: number;
	hiddenBonus: boolean;
};

export type AttemptScore = {
	drops: number;
	/** True only for a first-try, hint-free correct answer. */
	independent: boolean;
	/** True only when the hidden rain tile doubles this attempt's drops. */
	bonusTriggered: boolean;
};

/**
 * Drops are a gentle signal, never a loss:
 * - first-try correct with no hint: full drops (doubled on the hidden rain tile)
 * - first-try correct after a hint: reduced drops, no growth, no rain bonus
 * - wrong or retry after a wrong answer: no drops
 */
export function scoreAttempt(input: AttemptScoring): AttemptScore {
	const hintsUsed = Math.max(0, Math.floor(input.hintsUsed));
	if (!input.correct || !input.firstAttempt) {
		return { drops: 0, independent: false, bonusTriggered: false };
	}
	if (hintsUsed === 0) {
		const bonusTriggered = Boolean(input.hiddenBonus);
		return {
			drops:
				DROPS_PER_ITEM * (bonusTriggered ? HIDDEN_BONUS_MULTIPLIER : 1),
			independent: true,
			bonusTriggered,
		};
	}
	const reduced =
		hintsUsed === 1
			? Math.round(DROPS_PER_ITEM * 0.5)
			: Math.max(2, Math.round(DROPS_PER_ITEM * 0.25));
	return { drops: reduced, independent: false, bonusTriggered: false };
}

/** Choose which question in a session hides the rain tile. */
export function chooseBonusIndex(randomValue: number, itemCount: number): number {
	if (!Number.isFinite(itemCount) || itemCount <= 0) return -1;
	const clamped = Math.min(0.9999999, Math.max(0, Number(randomValue) || 0));
	return Math.floor(clamped * itemCount);
}
