/** What a learner can do with a passage, and what comes next. */
import type { LearnPaliSeed, NextSteps } from "../../data/learnPali/types";
import { DAY_MS, dayNumber } from "./memory";
import {
	NEXT_STEP_IDS,
	RECALL_SPACING_DAYS,
	canRecall,
	dueInDays,
	isLearned,
	isSeedDue,
	type LearnPaliProgress,
	type NextStepId,
	type SeedProgress,
} from "./progress";
import { localDayKey } from "../learningActivity";

/** A tree grows with what the learner can do, never with time alone. */
export const GROWTH = [
	"Seed",
	"Sprout",
	"Young tree",
	"Full tree",
	"In flower",
	"In fruit",
	"Evergreen",
] as const;
export const EVERGREEN = GROWTH.length - 1;
/** Clear recalls on separate days before a tree is evergreen. */
export const EVERGREEN_RECALLS = 3;

/** Days of rest suggested before each later part. The learner may go on sooner. */
export const PART_REST_DAYS = [1, 2];

const CONTENT: Record<NextStepId, keyof NextSteps> = {
	read: "newLine",
	own: "ownWords",
	life: "dailyLife",
};

/** Further steps this passage has that are still to do, in order. */
export function stepsLeft(seed: LearnPaliSeed, saved: SeedProgress | undefined): NextStepId[] {
	return NEXT_STEP_IDS.filter((id) => seed[CONTENT[id]] && saved?.steps?.[id] === undefined);
}

/** An index into GROWTH. A step the passage does not have is never credited. */
export function growthOf(seed: LearnPaliSeed, saved: SeedProgress): number {
	const { steps = {}, recalls } = saved;
	if (recalls >= EVERGREEN_RECALLS && !stepsLeft(seed, saved).length) return EVERGREEN;
	if (steps.life !== undefined) return 5;
	if (steps.own !== undefined) return 4;
	if (steps.read !== undefined) return 3;
	if (recalls > 0) return 2;
	return isLearned(saved) ? 1 : 0;
}

export type LearningStep = {
	/** A part, a further step, or null for a whole passage. */
	id: string | null;
	/** Which part, or -1. */
	index: number;
	/** Days until it opens, or for a part, until the rest suggested is over. */
	inDays: number;
	/** Whether it can be started today. */
	open: boolean;
};

/**
 * The next thing to learn, apart from recall. A passage opens one further step
 * a day, and the first one waits until it has been recalled.
 */
export function nextStep(
	seed: LearnPaliSeed,
	saved: SeedProgress | undefined,
	now: number,
): LearningStep | null {
	const today = dayNumber(now);
	if (!saved || !isLearned(saved)) {
		const { parts } = seed;
		if (!parts) return { id: null, index: -1, inDays: 0, open: true };
		const done = saved?.parts ?? {};
		const index = Math.max(0, parts.findIndex((part) => done[part.id] === undefined));
		const before = index > 0 ? done[parts[index - 1].id] : undefined;
		const rest = PART_REST_DAYS[index - 1] ?? 0;
		return {
			id: parts[index].id,
			index,
			inDays: before === undefined ? 0 : Math.max(0, dayNumber(before) + rest - today),
			open: true,
		};
	}
	const [id] = stepsLeft(seed, saved);
	if (!id || !saved.recalls) return null;
	const last = Math.max(saved.learnedAt ?? 0, ...Object.values(saved.steps ?? {}));
	const inDays = Math.max(0, dayNumber(last) + 1 - today);
	return { id, index: -1, inDays, open: inDays === 0 };
}

export type Quest = {
	kind: "recall" | "learn";
	seeds: LearnPaliSeed[];
	step: LearningStep | null;
	inDays: number;
	/** What the tree becomes when this is done, if it changes. */
	grows: string | null;
};

export type QuestLog = {
	today: Quest[];
	/** What opens on later days, soonest first. */
	later: Quest[];
	/** Something was practised today and nothing else is waiting. */
	done: boolean;
};

/** What the tree becomes after a clear recall or a step. */
function growsTo(
	seed: LearnPaliSeed,
	saved: SeedProgress,
	step: LearningStep | null,
	now: number,
): string | null {
	const spaced =
		saved.countedAt === null ||
		dayNumber(now) - dayNumber(saved.countedAt) >= RECALL_SPACING_DAYS;
	const after: SeedProgress = !step
		? { ...saved, recalls: saved.recalls + (spaced ? 1 : 0) }
		: NEXT_STEP_IDS.includes(step.id as NextStepId)
			? { ...saved, steps: { ...saved.steps, [step.id as NextStepId]: now } }
			: step.index === (seed.parts?.length ?? 0) - 1
				? { ...saved, learnedAt: now }
				: saved;
	const growth = growthOf(seed, after);
	return growth > growthOf(seed, saved) ? GROWTH[growth] : null;
}

/** Everything under way, sorted into today and later. New passages are extra. */
export function questLog(
	progress: LearnPaliProgress,
	seeds: readonly LearnPaliSeed[],
	now: number,
): QuestLog {
	const today: Quest[] = [];
	const later: Quest[] = [];
	const due: LearnPaliSeed[] = [];
	for (const seed of seeds) {
		const saved = progress.seeds[seed.id];
		if (!saved) continue;
		const step = nextStep(seed, saved, now);
		if (step) {
			const { inDays } = step;
			const quest: Quest = {
				kind: "learn",
				seeds: [seed],
				step,
				inDays,
				grows: growsTo(seed, saved, step, now + inDays * DAY_MS),
			};
			(inDays ? later : today).push(quest);
		}
		if (isSeedDue(saved, now)) {
			due.push(seed);
		} else if (isLearned(saved)) {
			const inDays = dueInDays(saved, now);
			later.push({
				kind: "recall",
				seeds: [seed],
				step: null,
				inDays,
				grows: growsTo(seed, saved, null, now + inDays * DAY_MS),
			});
		}
	}
	if (due.length) {
		due.sort((a, b) => progress.seeds[a.id].dueAt - progress.seeds[b.id].dueAt);
		today.unshift({
			kind: "recall",
			seeds: due,
			step: null,
			inDays: 0,
			grows: due.length === 1 ? growsTo(due[0], progress.seeds[due[0].id], null, now) : null,
		});
	}
	later.sort((a, b) => a.inDays - b.inDays);
	return {
		today,
		later,
		done: !today.length && progress.days.includes(localDayKey(new Date(now))),
	};
}

/** Passages that can be recalled now, ahead of time or not. */
export function recallable(progress: LearnPaliProgress, now: number): string[] {
	return Object.entries(progress.seeds)
		.filter(([, saved]) => canRecall(saved, now))
		.map(([id]) => id);
}
