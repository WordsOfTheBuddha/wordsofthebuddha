/** What the record has earned. Computed every time, never stored. */
import { PARTS, type PartId } from "../../../data/learnPali/secondTruth";
import { dayOf, reviewGap, type LearningRecord } from "./record";
import type { Settings } from "./settings";

const DAY = 86_400_000;

export type Next =
	| { kind: "part"; part: PartId; index: number; inDays: number }
	| { kind: "own"; inDays: number }
	| { kind: "review"; inDays: number };

/** The next thing to do, and how many days until the schedule suggests it. */
export function nextStep(record: LearningRecord, now: number, settings: Settings): Next {
	const today = dayOf(now);
	const wait = (from: number | undefined, gap: number) =>
		from === undefined ? 0 : Math.max(0, dayOf(from) + gap - today);
	const index = PARTS.findIndex((part) => !record.parts[part.id]);
	if (index >= 0) {
		const before = index > 0 ? record.parts[PARTS[index - 1].id] : undefined;
		return {
			kind: "part",
			part: PARTS[index].id,
			index,
			inDays: wait(before, settings.partGapDays[index - 1] ?? 0),
		};
	}
	if (!record.ownAt) {
		return {
			kind: "own",
			inDays: wait(record.parts[PARTS[PARTS.length - 1].id], settings.ownGapDays),
		};
	}
	return { kind: "review", inDays: wait(record.cleanAt, reviewGap(record, settings)) };
}

export type TreeState = {
	/** 0 nothing yet, 1 sprout, 2 young, 3 grown. */
	size: 0 | 1 | 2 | 3;
	fruit: "none" | "bloom" | "fruit" | "eaten";
	branchBroken: boolean;
	evergreen: boolean;
	/** A fruiting tree whose review is waiting: show the warning signs. */
	atRisk: boolean;
	/** Set once elephants have come; identifies this one visit. */
	visitAt?: number;
};

/**
 * When the elephants arrive: once the review is long overdue. Each attempt made
 * before then pushes the visit back by the hold-off.
 */
function elephantTime(record: LearningRecord, settings: Settings): number {
	const gap = reviewGap(record, settings);
	const late = Math.max(settings.overdueDays, Math.ceil(gap / 2));
	const cleanAt = record.cleanAt ?? 0;
	let arrives = cleanAt + (gap + late) * DAY;
	for (const at of record.attemptTimes) {
		if (at <= cleanAt) continue;
		if (at >= arrives) break;
		arrives = Math.max(arrives, at + settings.holdOffDays * DAY);
	}
	return arrives;
}

export function treeState(record: LearningRecord, now: number, settings: Settings): TreeState {
	const learned = PARTS.filter((part) => record.parts[part.id]).length;
	const state: TreeState = {
		size: Math.min(learned, 3) as TreeState["size"],
		fruit: record.ownAt ? "bloom" : "none",
		branchBroken: false,
		evergreen: record.heldDays >= settings.evergreenGapDays,
		atRisk: false,
	};
	if (record.heldDays < settings.fruitGapDays) return state;
	state.fruit = "fruit";
	const next = nextStep(record, now, settings);
	const arrives = elephantTime(record, settings);
	if (now >= arrives) {
		state.fruit = "eaten";
		state.visitAt = arrives;
		state.branchBroken = now >= arrives + settings.branchAfterDays * DAY;
	} else if (next.inDays === 0) {
		state.atRisk = true;
	}
	return state;
}

/** 0 bare ground, 1 path, 2 trickle, 3 stream, 4 flowers along the banks. */
export function streamLevel(record: LearningRecord, settings: Settings): number {
	return settings.streamDays.filter((days) => record.days.length >= days).length;
}
