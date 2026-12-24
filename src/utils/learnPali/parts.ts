/** The questions for each sitting with a passage. */
import { getSeed, recallItems } from "../../data/learnPali";
import type { LearnPaliItem, LearnPaliSeed, Quest, RecallItem } from "../../data/learnPali/types";
import { DAY_MS, memoryForGap, newMemory } from "./memory";
import {
	mergeSeed,
	type LearnPaliProgress,
	type SeedProgress,
} from "./progress";
import { reviewItems } from "./session";

/** Questions for one step. A later part opens by recalling the one before it. */
export function learningItems(seed: LearnPaliSeed, stepId: string | null): LearnPaliItem[] {
	if (stepId === null) return seed.items;
	if (stepId === "read") return seed.newLine?.items ?? [];
	if (stepId === "own") return seed.ownWords ? [seed.ownWords] : [];
	if (stepId === "life") return seed.dailyLife ?? [];
	const index = (seed.parts ?? []).findIndex((part) => part.id === stepId);
	if (index < 0) return [];
	const warmUp = index > 0 ? [recallItems(seed)[index - 1]] : [];
	return [...warmUp, ...(seed.parts ?? [])[index].items];
}

/** Every question of a quest, in the order it asks them. */
export const questItems = ({ items, newLine }: Quest): LearnPaliItem[] => [...items, ...(newLine?.items ?? [])];

/** The same, after the questions about the tasks. */
export const allQuestItems = (quest: Quest): LearnPaliItem[] => [...quest.tasks.items, ...questItems(quest)];

/** The whole passage from memory, for reciting several in a row. */
export function wholeRecall(seed: LearnPaliSeed): RecallItem {
	return {
		// A colon, so that no question of the course has the same id.
		id: `${seed.id}:whole`,
		kind: "recall",
		skill: "production",
		prompt: `Type or say it whole, from memory: “${seed.title}”`,
		line: seed.pali,
		passage: seed.pali,
		hints: [`It begins with ${seed.pali.split(/[\s,—]+/)[0]}.`],
		explanation: seed.english,
		grammarRuleIds: [],
	};
}

/**
 * Review questions. A passage learned in parts asks for one part from memory,
 * then rotates one typed word and one question on meaning. A short passage asks
 * for a typed word the first time. Once it has been recalled, it is asked for
 * whole, or a verse at a time.
 */
export function reviewItemsFor(
	seed: LearnPaliSeed,
	saved: SeedProgress,
	mixed: boolean,
): LearnPaliItem[] {
	return withReading(seed, usualReview(seed, saved, mixed), saved.reviewCount);
}

/**
 * Puts a question about reading a whole line in place of one of the others, so that a
 * review stays as long as it was. Where there is only one other, they take turns.
 */
function withReading({ reading }: LearnPaliSeed, items: LearnPaliItem[], n: number): LearnPaliItem[] {
	const others = items.filter(({ kind }) => kind !== "cloze" && kind !== "recall");
	if (!reading?.length || !others.length) return items;
	const single = others.length === 1;
	if (single && n % 2 === 0) return items;
	const replaced = others[n % others.length];
	const asked = reading[(single ? (n - 1) / 2 : n) % reading.length];
	return items.map((item) => (item === replaced ? asked : item));
}

function usualReview(seed: LearnPaliSeed, saved: SeedProgress, mixed: boolean): LearnPaliItem[] {
	const n = saved.reviewCount;
	const recalls = recallItems(seed);
	const recall = recalls[n % recalls.length];
	if (!seed.parts || !saved.parts) {
		if (seed.parts || !saved.recalls) return reviewItems(seed.items, { mixed, reviewCount: n });
		// The recalled line has just shown the typed words.
		return [recall, ...reviewItems(seed.items.filter(({ kind }) => kind !== "cloze"), { mixed, reviewCount: n })];
	}
	const partItems = seed.parts.flatMap((part) => part.items);
	// Leave out words that the recalled line has just shown.
	const typed = partItems.filter(
		(item) => item.kind === "cloze" && !recall.line.includes(item.display),
	);
	const meaning = [...seed.items, ...partItems].filter(
		({ kind }) => kind !== "cloze" && kind !== "order" && kind !== "recall" && kind !== "own",
	);
	const other = meaning[n % meaning.length];
	return mixed ? [recall, other] : [recall, typed[n % typed.length], other];
}

/** Where the first try-out of this lesson kept its progress, in this browser. */
export const TRYOUT_KEY = "learn-pali-lesson-v1";
const TRYOUT_SEED = "craving-arising";
/** The gaps that the try-out used, in days. */
const TRYOUT_GAPS = [1, 3, 7, 14, 30, 90, 180];

/** Brings that progress into the one record. Safe to run on every visit. */
export function importTryout(
	progress: LearnPaliProgress,
	raw: string | null,
): LearnPaliProgress {
	let data: {
		version?: unknown;
		parts?: Record<string, unknown>;
		ownAt?: unknown;
		step?: unknown;
		cleanAt?: unknown;
		days?: unknown;
	} | null;
	try {
		data = JSON.parse(raw ?? "null");
	} catch {
		return progress;
	}
	const known = getSeed(TRYOUT_SEED)?.parts ?? [];
	if (data?.version !== 1 || !data.parts) return progress;
	const parts: Record<string, number> = {};
	for (const { id } of known) {
		const at = data.parts[id];
		if (typeof at === "number" && at > 0) parts[id] = at;
	}
	const times = Object.values(parts);
	if (!times.length) return progress;

	const plantedAt = Math.min(...times);
	const learned = times.length === known.length;
	const ownAt = typeof data.ownAt === "number" ? data.ownAt : null;
	const recalls =
		ownAt !== null && typeof data.step === "number"
			? Math.min(6, Math.max(0, Math.floor(data.step)))
			: 0;
	const recalledAt =
		recalls > 0 ? (typeof data.cleanAt === "number" ? data.cleanAt : ownAt) : null;
	const tryout: SeedProgress = {
		plantedAt,
		...(learned ? { learnedAt: Math.max(...times) } : {}),
		dueAt: (recalledAt ?? ownAt ?? Math.max(...times)) + TRYOUT_GAPS[recalls] * DAY_MS,
		recalls,
		countedAt: recalledAt,
		memory: recalls > 0 ? memoryForGap(TRYOUT_GAPS[recalls]) : newMemory(),
		lastReviewedAt: recalledAt,
		lastIndependentAt: recalledAt,
		reviewCount: recalls,
		independentCount: recalls,
		hintedCount: 0,
		wrongCount: 0,
		parts,
		...(ownAt === null ? {} : { steps: { own: ownAt } }),
	};
	const saved = progress.seeds[TRYOUT_SEED];
	const merged = saved ? mergeSeed(saved, tryout) : tryout;
	const days = [
		...new Set([
			...progress.days,
			...(Array.isArray(data.days) ? data.days : [])
				.filter((day): day is number => Number.isInteger(day))
				.map((day) => new Date(day * DAY_MS).toISOString().slice(0, 10)),
		]),
	].sort();
	if (
		saved &&
		days.length === progress.days.length &&
		JSON.stringify(Object.entries(saved).sort()) ===
			JSON.stringify(Object.entries(merged).sort())
	) {
		return progress;
	}
	return { ...progress, days, seeds: { ...progress.seeds, [TRYOUT_SEED]: merged } };
}
