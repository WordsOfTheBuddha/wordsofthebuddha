/** The learning record: what was studied and when. It knows nothing about the grove. */
import type { PartId } from "../../../data/learnPali/secondTruth";
import type { Settings } from "./settings";

export type LearningRecord = {
	version: 1;
	/** When each part was finished. */
	parts: Partial<Record<PartId, number>>;
	ownAt?: number;
	/** Index of the review gap now running. */
	step: number;
	/** Start of the running gap. */
	cleanAt?: number;
	/** Longest gap that has held. */
	heldDays: number;
	missAt?: number;
	/** Recent attempt times, used to hold elephants off. */
	attemptTimes: number[];
	/** Local day numbers with any practice. */
	days: number[];
};

export type Attempt = { at: number; exercise: string; ok: boolean; answer: string };

export const ATTEMPT_LOG_LIMIT = 500;

export const emptyRecord = (): LearningRecord => ({
	version: 1,
	parts: {},
	step: 0,
	heldDays: 0,
	attemptTimes: [],
	days: [],
});

/** Calendar day in the learner's own time zone. */
export function dayOf(at: number): number {
	const d = new Date(at);
	return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

export function noteAttempt(record: LearningRecord, at: number): LearningRecord {
	const day = dayOf(at);
	return {
		...record,
		attemptTimes: [...record.attemptTimes, at].slice(-60),
		days: record.days.includes(day) ? record.days : [...record.days, day].slice(-400),
	};
}

export function finishPart(record: LearningRecord, part: PartId, at: number): LearningRecord {
	return { ...record, parts: { ...record.parts, [part]: record.parts[part] ?? at } };
}

export function finishOwnWords(record: LearningRecord, at: number): LearningRecord {
	if (record.ownAt) return record;
	return { ...record, ownAt: at, cleanAt: at, step: 0 };
}

export function reviewGap(record: LearningRecord, settings: Settings): number {
	const gaps = settings.reviewGapDays;
	return gaps[Math.min(record.step, gaps.length - 1)];
}

/**
 * A missed answer keeps everything as it is and leaves the review clock running.
 * Practising before the review is due changes nothing either.
 */
export function finishReview(
	record: LearningRecord,
	clean: boolean,
	at: number,
	settings: Settings,
): LearningRecord {
	if (!record.ownAt || record.cleanAt === undefined) return record;
	if (!clean) return { ...record, missAt: at };
	const gap = reviewGap(record, settings);
	const due = dayOf(at) >= dayOf(record.cleanAt) + gap;
	const tooSoon =
		record.missAt !== undefined && at - record.missAt < settings.retryHours * 3_600_000;
	if (!due || tooSoon) return record;
	return {
		...record,
		heldDays: Math.max(record.heldDays, gap),
		step: Math.min(record.step + 1, settings.reviewGapDays.length - 1),
		cleanAt: at,
	};
}

/** Accept only well-formed saved data; anything else starts fresh. */
export function parseRecord(raw: string | null): LearningRecord {
	try {
		const data = JSON.parse(raw ?? "null");
		if (data?.version !== 1) return emptyRecord();
		return { ...emptyRecord(), ...data };
	} catch {
		return emptyRecord();
	}
}
