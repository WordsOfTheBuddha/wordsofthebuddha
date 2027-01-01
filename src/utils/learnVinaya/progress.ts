import { clampFontSizeStep } from "../learnPali/fontSize";
import { MIXED, SECTIONS } from "../../data/learnVinaya/lessons";
import type { Lesson, LookBack, MixedQuestion, Step } from "../../data/learnVinaya/types";

export const PROGRESS_KEY = "learn-vinaya-progress-v1";

/** Days until the next case, after one, two and three good answers. After that a ruling rests. */
const GAPS = [1, 3, 7];

export type VinayaProgress = {
	version: 1;
	/** Finished lessons and look-backs, with when. */
	done: Record<string, number>;
	skipped: Record<string, number>;
	/** When each ruling comes back, how often it has, and how many times in all it was judged well. */
	reviews: Record<string, { due: number; level: number; seen: number }>;
	mixed: Record<string, { at: number; right: boolean }>;
	/** Answers in the learner's own words. */
	own: Record<string, string>;
	current: { id: string; step: number; missed: number[] } | null;
	pali: boolean;
	/** Size of the passages, as a step of Learn by Heart's text sizes. */
	size: number;
};

export type Playable = Lesson | LookBack;

export const LESSONS: Lesson[] = SECTIONS.flatMap(({ lessons }) => lessons);
export const FLOW: Playable[] = SECTIONS.flatMap(({ lessons, lookBack }) => [...lessons, lookBack]);

export const isLesson = (part: Playable): part is Lesson => "rule" in part;

export const newProgress = (): VinayaProgress => ({
	version: 1,
	done: {},
	skipped: {},
	reviews: {},
	mixed: {},
	own: {},
	current: null,
	pali: false,
	size: 0,
});

/** For testing: every part before this one counts as finished, and nothing waits. */
export function progressBefore(id: string): VinayaProgress {
	const before = FLOW.slice(0, FLOW.findIndex((part) => part.id === id));
	return { ...newProgress(), done: Object.fromEntries(before.map((part) => [part.id, 1])) };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** What was saved, with anything unreadable left out. */
export function readProgress(text: string | null): VinayaProgress {
	const fresh = newProgress();
	if (!text) return fresh;
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return fresh;
	}
	if (!isObject(raw)) return fresh;
	const keep = <T>(value: unknown, good: (item: unknown) => boolean): Record<string, T> =>
		isObject(value) ? (Object.fromEntries(Object.entries(value).filter(([, item]) => good(item))) as Record<string, T>) : {};
	const number = (item: unknown) => typeof item === "number" && Number.isFinite(item);
	const { current } = raw;
	return {
		version: 1,
		done: keep(raw.done, number),
		skipped: keep(raw.skipped, number),
		reviews: keep(raw.reviews, (item) => isObject(item) && number(item.due) && number(item.level) && number(item.seen)),
		mixed: keep(raw.mixed, (item) => isObject(item) && number(item.at) && typeof item.right === "boolean"),
		own: keep(raw.own, (item) => typeof item === "string"),
		current:
			isObject(current) && typeof current.id === "string" && number(current.step) && Array.isArray(current.missed) && current.missed.every(number)
				? (current as VinayaProgress["current"])
				: null,
		pali: raw.pali === true,
		size: clampFontSizeStep(raw.size),
	};
}

/** Midnight, `days` after `time`, where the learner is. */
export function dayAfter(time: number, days: number): number {
	const date = new Date(time);
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
}

export const isPassed = (progress: VinayaProgress, id: string): boolean =>
	Boolean(progress.done[id] || progress.skipped[id]);

/** Remembered on a later day. */
export const isHeld = (progress: VinayaProgress, id: string): boolean => (progress.reviews[id]?.level ?? 0) > 0;

export const nextPart = (progress: VinayaProgress): Playable | undefined =>
	FLOW.find(({ id }) => !isPassed(progress, id));

export const dueLessons = (progress: VinayaProgress, now: number): Lesson[] =>
	LESSONS.filter(({ id }) => {
		const due = progress.reviews[id]?.due;
		return Boolean(due) && due <= now;
	});

export function finishPart(progress: VinayaProgress, part: Playable, now: number): void {
	progress.current = null;
	if (progress.done[part.id]) return;
	progress.done[part.id] = now;
	delete progress.skipped[part.id];
	if (isLesson(part)) progress.reviews[part.id] = { level: 0, seen: 0, due: dayAfter(now, 1) };
}

export function answerReview(progress: VinayaProgress, id: string, right: boolean, now: number): void {
	const { level, seen } = progress.reviews[id];
	const next = right ? level + 1 : level;
	const due = next >= GAPS.length ? 0 : dayAfter(now, right ? GAPS[next] : 1);
	progress.reviews[id] = { level: next, seen: seen + 1, due };
}

/** Mixed questions whose lessons are all finished. */
export const readyMixed = (progress: VinayaProgress): MixedQuestion[] =>
	MIXED.filter(({ needs }) => needs.every((id) => progress.done[id]));

export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
	return items
		.map((item) => ({ item, at: random() }))
		.sort((a, b) => a.at - b.at)
		.map(({ item }) => item);
}

/** The ones missed last time first, then new ones, then those that were asked longest ago. */
export function pickMixed(progress: VinayaProgress, count: number, random?: () => number): MixedQuestion[] {
	const rank = ({ id }: MixedQuestion): number => {
		const last = progress.mixed[id];
		return !last ? 1 : last.right ? 1 + last.at : 0;
	};
	return shuffled(readyMixed(progress), random)
		.sort((a, b) => rank(a) - rank(b))
		.slice(0, count);
}

/** A question that leans on a skipped lesson is asked without it. */
export function stepFor(progress: VinayaProgress, step: Step): Step {
	const { without } = step;
	if (!without || progress.done[without.lesson] || !progress.skipped[without.lesson]) return step;
	const { lesson: _, ...changes } = without;
	return { ...step, ...changes } as Step;
}
