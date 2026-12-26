/** Every gap the lesson and grove use, in days unless named otherwise. Change them here. */
export type Settings = {
	/** Wait before part b and part c. */
	partGapDays: number[];
	/** Wait after the last part before "own words". */
	ownGapDays: number;
	/** Spaced reviews, each counted from the last review with nothing missed. */
	reviewGapDays: number[];
	/** A miss means a clean review only counts this many hours later. */
	retryHours: number;
	/** The tree fruits once a gap this long has held. */
	fruitGapDays: number;
	/** The tree turns evergreen once a gap this long has held. */
	evergreenGapDays: number;
	/** A review is long overdue after this many days, or half its gap if longer. */
	overdueDays: number;
	/** Any attempt, right or wrong, keeps elephants away at least this long. */
	holdOffDays: number;
	/** After eating fruit, a branch breaks if neglect goes on this long. */
	branchAfterDays: number;
	/** Practice days needed for path, trickle, stream and flowers. */
	streamDays: number[];
};

export const DEFAULT_SETTINGS: Settings = {
	partGapDays: [1, 2],
	ownGapDays: 1,
	reviewGapDays: [1, 3, 7, 14, 30, 90, 180],
	retryHours: 4,
	fruitGapDays: 30,
	evergreenGapDays: 90,
	overdueDays: 3,
	holdOffDays: 2,
	branchAfterDays: 14,
	streamDays: [3, 6, 12, 24],
};
