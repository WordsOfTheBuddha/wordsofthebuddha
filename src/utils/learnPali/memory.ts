/**
 * When to bring a passage back. This is FSRS-6 with its published default
 * weights, a memory model fitted to millions of real reviews:
 * https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm
 */
export const DAY_MS = 24 * 60 * 60 * 1000;

/** A passage comes back while it is still this likely to be remembered. */
const KEEP = 0.95;

export type Memory = {
	/** Days until the chance of recall falls to 90%. */
	stability: number;
	/** 1 easy to 10 hard. */
	difficulty: number;
};

export type Recall = "clear" | "hint" | "missed";

const W = [
	0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666,
	0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658,
	0.1542,
];
const GRADE: Record<Recall, number> = { missed: 1, hint: 2, clear: 3 };
const DECAY = -W[20];
const FACTOR = 0.9 ** (1 / DECAY) - 1;
/** Days to wait for each day of stability. */
const WAIT = (KEEP ** (1 / DECAY) - 1) / FACTOR;

const clamp = (value: number, low: number, high: number) =>
	Math.min(high, Math.max(low, value));
const firstDifficulty = (grade: number) => W[4] - Math.exp((grade - 1) * W[5]) + 1;

/** Just learned, with the text at hand. */
export function newMemory(): Memory {
	return { stability: W[2], difficulty: firstDifficulty(3) };
}

/** For a passage saved before this model, from the gap it had reached. */
export function memoryForGap(days: number): Memory {
	return { ...newMemory(), stability: Math.max(W[2], days / WAIT) };
}

export function chanceOfRecall({ stability }: Memory, days: number): number {
	return (1 + (FACTOR * days) / stability) ** DECAY;
}

export function afterRecall(memory: Memory, days: number, recall: Recall): Memory {
	const { stability: s, difficulty: d } = memory;
	const forgotten = 1 - chanceOfRecall(memory, days);
	const stability =
		recall === "missed"
			? Math.min(
					s,
					W[11] * d ** -W[12] * ((s + 1) ** W[13] - 1) * Math.exp(forgotten * W[14]),
				)
			: s *
				(1 +
					Math.exp(W[8]) *
						(11 - d) *
						s ** -W[9] *
						(Math.exp(forgotten * W[10]) - 1) *
						(recall === "hint" ? W[15] : 1));
	const shift = (-W[6] * (GRADE[recall] - 3) * (10 - d)) / 9;
	return {
		stability: clamp(stability, 0.001, 36500),
		difficulty: clamp(W[7] * firstDifficulty(4) + (1 - W[7]) * (d + shift), 1, 10),
	};
}

export function gapDays({ stability }: Memory): number {
	return Math.max(1, Math.round(stability * WAIT));
}

/** Calendar day in the learner's own time zone. */
export function dayNumber(at: number): number {
	const date = new Date(at);
	return Math.round(
		Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS,
	);
}
