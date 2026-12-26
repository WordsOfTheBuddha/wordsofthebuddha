import {
	BADGES,
	FIELD_DUKKHA,
	GRAMMAR_GUIDES,
	SEEDS,
	getGrammarGuide,
	getGrammarRule,
	getSeed,
	getTheme,
	grammarGuidanceForSeed,
	seedsForTheme,
} from "../../data/learnPali";
import type {
	GrammarRule,
	LearnPaliBadge,
	LearnPaliGrammarGuide,
} from "../../data/learnPali/types";
import { PLACES } from "../../data/learnPali/places";
import { sanitizeDayKey } from "../learningActivity";
import { READINGS } from "../../data/learnPali/readings";
import { withPresentIds } from "./renamedIds";
import { fillIn, isPlain, mergeExtra, setAside, type Extra, type Shape } from "./unrecognized";
import { getWord, mergeVocabulary, sanitizeVocabulary, type VocabularyProgress } from "./vocabulary";
import { GROVE_SHAPE, emptyGrove, mergeGroves, mergeWith, sanitizeGrove, type GroveState } from "./groveState";
import {
	DAY_MS,
	afterRecall,
	dayNumber,
	gapDays,
	memoryForGap,
	newMemory,
	type Memory,
} from "./memory";

export const PROGRESS_VERSION = 1 as const;
export { DAY_MS } from "./memory";
/** Clear recalls count towards evergreen when they are this many days apart. */
export const RECALL_SPACING_DAYS = 2;

/** Text-size steps from 100% (smallest/default) to 120% in 10% increments. */
export const FONT_SIZE_SCALES = [1, 1.1, 1.2] as const;
export const DEFAULT_FONT_SIZE_STEP = 0;
export const MAX_FONT_SIZE_STEP = FONT_SIZE_SCALES.length - 1;

export function clampFontSizeStep(value: unknown): number {
	if (typeof value !== "number" || !Number.isFinite(value)) {
		return DEFAULT_FONT_SIZE_STEP;
	}
	return Math.min(
		MAX_FONT_SIZE_STEP,
		Math.max(DEFAULT_FONT_SIZE_STEP, Math.round(value)),
	);
}

export function fontSizeScale(step: unknown): number {
	return FONT_SIZE_SCALES[clampFontSizeStep(step)];
}

export function fontSizePercent(step: unknown): number {
	return Math.round(fontSizeScale(step) * 100);
}

/** What a learner can go on to do with a passage they know. */
export type NextStepId = "read" | "own" | "life";
export const NEXT_STEP_IDS: NextStepId[] = ["read", "own", "life"];

export type SeedProgress = {
	plantedAt: number;
	/** When every part was learned. Until then there is nothing to recall. */
	learnedAt?: number;
	dueAt: number;
	/** Clear recalls from memory, on days at least RECALL_SPACING_DAYS apart. */
	recalls: number;
	/** The last recall that counted towards `recalls`. */
	countedAt: number | null;
	memory: Memory;
	lastReviewedAt: number | null;
	lastIndependentAt: number | null;
	reviewCount: number;
	independentCount: number;
	hintedCount: number;
	wrongCount: number;
	/** For a passage learned in parts: when each part was finished. */
	parts?: Record<string, number>;
	/** When each further step was first done. */
	steps?: Partial<Record<NextStepId, number>>;
};

export type GrammarGuideProgress = {
	viewed: boolean;
	quickCheckAttempts: number;
	quickCheckCorrect: number;
	lastViewedAt: number | null;
	lastPracticedAt: number | null;
	/** When all its questions were first answered right in one round. */
	finishedAt: number | null;
	/** When a question was last missed before that. The questions rest until the next day. */
	missedAt: number | null;
};

export type GrammarRuleProgress = {
	misses: number;
	independentCorrect: number;
	needsReview: boolean;
	lastMissedAt: number | null;
	/** Used to merge a cleared suggestion against an older miss from another device. */
	lastClearedAt: number | null;
};

/** One answer in the learner's own words. */
export type OwnWords = { text: string; at: number };
/** The most letters kept of one answer, and the most answers kept. */
export const MAX_WORDS = 1200;
const MAX_ANSWERS = 300;

export type LearnPaliProgress = {
	version: typeof PROGRESS_VERSION;
	seeds: Record<string, SeedProgress>;
	days: string[];
	badges: string[];
	activeView: "path" | "themes";
	activeThemeId: string | null;
	reviewThemeOnly: boolean;
	/** 0 = 100% (default/smallest), up to 2 = 120%. */
	fontSizeStep: number;
	lessonsCompleted: number;
	reviewsCompleted: number;
	grammarGuides: Record<string, GrammarGuideProgress>;
	grammarRules: Record<string, GrammarRuleProgress>;
	/** By id: when each longer reading was first read to its end. */
	readings: Record<string, number>;
	/** What the learner wrote, by question id. The newest answer to each is kept. */
	words: Record<string, OwnWords>;
	/** By dictionary form: how well each Pāli word is known outside its passage. */
	vocabulary: VocabularyProgress;
	/** Trees and seats the learner has placed. */
	grove: GroveState;
	/** Local changes waiting for an optional signed-in sync. */
	pendingSync: boolean;
	lastSyncedAt: number | null;
	/**
	 * Written by a version that keeps everything, also what it doesn't know. The versions
	 * before it drop this mark when they save, and so show that they were here.
	 */
	keepsAll: true;
	/** What this version doesn't know. Nothing shows it or counts it. */
	unrecognized?: Extra;
};

export type SeedSessionOutcome = {
	/** Every question answered correctly on the first try with no hints. */
	independent: boolean;
	hadHint: boolean;
	hadWrong: boolean;
	itemsTotal: number;
	itemsIndependent: number;
};

export function emptyLearnPaliProgress(): LearnPaliProgress {
	return {
		version: PROGRESS_VERSION,
		seeds: {},
		days: [],
		badges: [],
		activeView: "path",
		activeThemeId: null,
		reviewThemeOnly: false,
		fontSizeStep: DEFAULT_FONT_SIZE_STEP,
		lessonsCompleted: 0,
		reviewsCompleted: 0,
		grammarGuides: {},
		grammarRules: {},
		readings: {},
		words: {},
		vocabulary: {},
		grove: emptyGrove(),
		pendingSync: false,
		lastSyncedAt: null,
		keepsAll: true,
	};
}

function safeNonNegativeInt(value: unknown, fallback = 0): number {
	return typeof value === "number" && Number.isFinite(value) && value >= 0
		? Math.floor(value)
		: fallback;
}

function safeTimestamp(value: unknown): number | null {
	return typeof value === "number" && Number.isFinite(value) && value >= 0
		? Math.floor(value)
		: null;
}

/** Recall begins the day after the whole passage is learned. */
export function isLearned(seed: SeedProgress): boolean {
	return seed.learnedAt !== undefined;
}

const sameDay = (a: number | null | undefined, b: number) =>
	typeof a === "number" && dayNumber(a) === dayNumber(b);

/** A passage can be recalled once a day, from the day after it is learned. */
export function canRecall(seed: SeedProgress, now: number): boolean {
	return (
		isLearned(seed) && !sameDay(seed.learnedAt, now) && !sameDay(seed.lastReviewedAt, now)
	);
}

export function isSeedDue(seed: SeedProgress, now: number): boolean {
	return canRecall(seed, now) && dayNumber(seed.dueAt) <= dayNumber(now);
}

/** Days until the next recall: 0 when it is due. */
export function dueInDays(seed: SeedProgress, now: number): number {
	const wait = dayNumber(seed.dueAt) - dayNumber(now);
	return Math.max(canRecall(seed, now) ? 0 : 1, wait);
}

function sanitizeTimes<K extends string>(raw: unknown, ids: readonly K[]) {
	const out: Partial<Record<K, number>> = {};
	if (!raw || typeof raw !== "object") return out;
	for (const id of ids) {
		const at = safeTimestamp((raw as Record<string, unknown>)[id]);
		if (at !== null) out[id] = at;
	}
	return out;
}

function sanitizeMemory(raw: unknown): Memory | null {
	const { stability, difficulty } = (raw ?? {}) as Partial<Memory>;
	const ok = (value: unknown, low: number, high: number) =>
		typeof value === "number" && value >= low && value <= high;
	return ok(stability, 0.001, 36500) && ok(difficulty, 1, 10)
		? { stability: stability as number, difficulty: difficulty as number }
		: null;
}

/** `exact`: a version that always notes when a passage was learned wrote it, so no note means not learned. */
function sanitizeSeedProgress(seedId: string, raw: unknown, now: number, exact: boolean): SeedProgress | null {
	if (!raw || typeof raw !== "object") return null;
	const record = raw as Record<string, unknown>;
	const plantedAt = safeTimestamp(record.plantedAt) ?? now;
	const lastReviewedAt = safeTimestamp(record.lastReviewedAt);
	const lastIndependentAt = safeTimestamp(record.lastIndependentAt);
	// Earlier versions counted spaced recalls as `stage`, up to 6.
	const recalls = safeNonNegativeInt(record.recalls, Math.min(6, safeNonNegativeInt(record.stage)));

	const partIds = (getSeed(seedId)?.parts ?? []).map((part) => part.id);
	const parts = sanitizeTimes(record.parts, partIds);
	const partTimes = Object.values(parts) as number[];
	const steps = sanitizeTimes(record.steps, NEXT_STEP_IDS);
	// Earlier versions kept own words in `wholeAt`.
	const wholeAt = safeTimestamp(record.wholeAt);
	if (wholeAt !== null) steps.own ??= wholeAt;

	let learnedAt = safeTimestamp(record.learnedAt);
	if (learnedAt === null) {
		if (partTimes.length && partTimes.length === partIds.length) learnedAt = Math.max(...partTimes);
		// Learned whole, or before it was split into parts. Parts with ids this version
		// doesn't know are parts too, so the passage was learned only part way.
		else if (recalls > 0 || (!exact && !Object.keys(record.parts ?? {}).length)) learnedAt = plantedAt;
	}
	const dueAt = safeTimestamp(record.dueAt) ?? (learnedAt ?? plantedAt) + DAY_MS;
	const gap = (dueAt - (lastReviewedAt ?? learnedAt ?? plantedAt)) / DAY_MS;
	// Absent rather than undefined: Firestore refuses undefined values.
	return {
		plantedAt,
		...(learnedAt === null ? {} : { learnedAt }),
		dueAt,
		recalls,
		countedAt: safeTimestamp(record.countedAt) ?? (recalls > 0 ? lastIndependentAt : null),
		memory: sanitizeMemory(record.memory) ?? (recalls > 0 ? memoryForGap(gap) : newMemory()),
		lastReviewedAt,
		lastIndependentAt,
		reviewCount: safeNonNegativeInt(record.reviewCount),
		independentCount: safeNonNegativeInt(record.independentCount),
		hintedCount: safeNonNegativeInt(record.hintedCount),
		wrongCount: safeNonNegativeInt(record.wrongCount),
		...(partTimes.length ? { parts: parts as Record<string, number> } : {}),
		...(Object.keys(steps).length ? { steps } : {}),
	};
}

function sanitizeGrammarGuideProgress(
	raw: unknown,
): GrammarGuideProgress | null {
	if (!raw || typeof raw !== "object") return null;
	const record = raw as Record<string, unknown>;
	const quickCheckAttempts = safeNonNegativeInt(record.quickCheckAttempts);
	const quickCheckCorrect = Math.min(
		quickCheckAttempts,
		safeNonNegativeInt(record.quickCheckCorrect),
	);
	const lastViewedAt = safeTimestamp(record.lastViewedAt);
	return {
		viewed: record.viewed === true || lastViewedAt !== null,
		quickCheckAttempts,
		quickCheckCorrect,
		lastViewedAt,
		lastPracticedAt: safeTimestamp(record.lastPracticedAt),
		finishedAt: safeTimestamp(record.finishedAt),
		missedAt: safeTimestamp(record.missedAt),
	};
}

function sanitizeGrammarRuleProgress(raw: unknown): GrammarRuleProgress | null {
	if (!raw || typeof raw !== "object") return null;
	const record = raw as Record<string, unknown>;
	const lastMissedAt = safeTimestamp(record.lastMissedAt);
	const lastClearedAt = safeTimestamp(record.lastClearedAt);
	let needsReview: boolean;
	if (lastMissedAt !== null || lastClearedAt !== null) {
		needsReview =
			lastMissedAt !== null &&
			(lastClearedAt === null || lastMissedAt > lastClearedAt);
	} else {
		needsReview = record.needsReview === true;
	}
	return {
		misses: safeNonNegativeInt(record.misses),
		independentCorrect: safeNonNegativeInt(record.independentCorrect),
		needsReview,
		lastMissedAt,
		lastClearedAt,
	};
}

/** Newest first, so that the oldest answers go when there are too many. */
function newestWords(entries: [string, OwnWords][]): Record<string, OwnWords> {
	return Object.fromEntries(entries.sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_ANSWERS));
}

/** Answers stay even if their question is gone from the course: they are the learner's. */
function sanitizeWords(raw: unknown): Record<string, OwnWords> {
	if (!raw || typeof raw !== "object") return {};
	return newestWords(
		Object.entries(raw).flatMap(([id, value]): [string, OwnWords][] => {
			const { text, at } = (value ?? {}) as Record<string, unknown>;
			const time = safeTimestamp(at);
			return /^[a-z][a-z0-9-]{0,99}$/.test(id) && typeof text === "string" && text.trim() && time !== null
				? [[id, { text: text.slice(0, MAX_WORDS), at: time }]]
				: [];
		}),
	);
}

function mergeWords(a: Record<string, OwnWords>, b: Record<string, OwnWords>): Record<string, OwnWords> {
	const out = { ...a };
	for (const [id, words] of Object.entries(b)) {
		if (!out[id] || words.at > out[id].at) out[id] = words;
	}
	return newestWords(Object.entries(out));
}

export function keepWords(
	progress: LearnPaliProgress,
	itemId: string,
	text: string,
	now: number,
): LearnPaliProgress {
	if (!text.trim()) return progress;
	const words = { ...progress.words, [itemId]: { text: text.trim().slice(0, MAX_WORDS), at: now } };
	return { ...progress, words, pendingSync: true };
}

export function applyReading(progress: LearnPaliProgress, id: string, { now, dayKey }: StudyOptions): LearnPaliProgress {
	const { days, readings } = progress;
	return {
		...progress,
		days: days.includes(dayKey) ? days : [...days, dayKey].sort(),
		readings: { ...readings, [id]: readings[id] ?? now },
		pendingSync: true,
	};
}

/** A quest counts from the first time it is done. */
export function applyQuestOutcome(
	progress: LearnPaliProgress,
	placeId: string,
	{ now, dayKey }: StudyOptions,
): LearnPaliProgress {
	const { grove, days } = progress;
	return {
		...progress,
		days: days.includes(dayKey) ? days : [...days, dayKey].sort(),
		grove: { ...grove, quests: { ...grove.quests, [placeId]: grove.quests[placeId] ?? now } },
		pendingSync: true,
	};
}

/** The same for matching the truths with their tasks. */
export function applyTasksOutcome(
	progress: LearnPaliProgress,
	placeId: string,
	{ now, dayKey }: StudyOptions,
): LearnPaliProgress {
	const { grove, days } = progress;
	return {
		...progress,
		days: days.includes(dayKey) ? days : [...days, dayKey].sort(),
		grove: { ...grove, tasks: { ...grove.tasks, [placeId]: grove.tasks[placeId] ?? now } },
		pendingSync: true,
	};
}

export function computeEarnedBadges(progress: LearnPaliProgress): string[] {
	const planted = Object.values(progress.seeds);
	const plantedIds = Object.keys(progress.seeds);
	const earned = new Set<string>();
	if (planted.length >= 1) earned.add("first-seed");
	if (planted.some((seed) => seed.recalls >= 1)) earned.add("first-sprout");
	if (FIELD_DUKKHA.seedIds.every((id) => plantedIds.includes(id))) {
		earned.add("field-tender");
	}
	if (planted.filter((seed) => seed.recalls >= 2).length >= 3) {
		earned.add("steady-growth");
	}
	return BADGES.map((badge) => badge.id).filter((id) => earned.has(id));
}

function withSyncedBadges(progress: LearnPaliProgress): LearnPaliProgress {
	const known = new Set(BADGES.map((badge) => badge.id));
	const existing = progress.badges.filter((id) => known.has(id));
	const computed = computeEarnedBadges(progress);
	const merged = new Set([...existing, ...computed]);
	const badges = BADGES.map((badge) => badge.id).filter((id) =>
		merged.has(id),
	);
	return { ...progress, badges };
}

const known = (...names: string[]): Record<string, null> => Object.fromEntries(names.map((name) => [name, null]));

/** A record of a kind this version knows. A field it doesn't know is set aside. `gone` were given up on purpose. */
const recordOf = (names: string[], gone: string[] = []): Shape => ({ fields: known(...names, ...gone) });

const seedShape = (seedId: string): Shape => ({
	fields: {
		...known("plantedAt", "learnedAt", "dueAt", "recalls", "countedAt", "memory", "lastReviewedAt", "lastIndependentAt"),
		...known("reviewCount", "independentCount", "hintedCount", "wrongCount"),
		// Earlier versions of `recalls` and `steps.own`.
		...known("stage", "wholeAt"),
		parts: { entries: (id) => (getSeed(seedId)?.parts?.some((part) => part.id === id) ? null : undefined) },
		steps: { entries: (id) => (NEXT_STEP_IDS.includes(id as NextStepId) ? null : undefined) },
	},
});
const byId = (isKnown: (id: string) => unknown, shape: Shape | null = null): Shape => ({
	entries: (id) => (isKnown(id) ? shape : undefined),
});

/** Everything this version knows. Whatever else is saved is kept in `unrecognized`. */
const PROGRESS_SHAPE: Shape = {
	fields: {
		...known(...Object.keys(emptyLearnPaliProgress()), "unrecognized"),
		// Raindrops were given up, on purpose.
		...known("drops", "hiddenBonusFound"),
		seeds: { entries: (id) => (getSeed(id) ? seedShape(id) : undefined) },
		grammarGuides: byId(getGrammarGuide, recordOf(Object.keys(defaultGrammarGuideProgress()))),
		grammarRules: byId(getGrammarRule, recordOf(Object.keys(defaultGrammarRuleProgress()))),
		readings: byId((id) => READINGS.some((reading) => reading.id === id)),
		vocabulary: byId(getWord, recordOf(["memory", "dueAt", "lastAt", "asked", "stones", "laidAt", "knockedAt", "firm"])),
		grove: GROVE_SHAPE({
			seed: (id) => Boolean(getSeed(id)),
			place: (id) => PLACES.some((place) => place.id === id),
		}),
	},
};

/** Badges are a list, so the shape can't tell them apart. */
const unknownBadges = (badges: unknown): string[] =>
	(Array.isArray(badges) ? badges : []).filter(
		(id): id is string =>
			typeof id === "string" && /^[a-z0-9-]{1,60}$/.test(id) && id !== "rain-catcher" && !BADGES.some((badge) => badge.id === id),
	);

export function sanitizeLearnPaliProgress(
	raw: unknown,
	now: number = Date.now(),
): LearnPaliProgress {
	const base = emptyLearnPaliProgress();
	if (!isPlain(raw)) return base;
	const record = withPresentIds(fillIn(raw, raw.unrecognized) as Extra);
	const badgesAside = unknownBadges(record.badges);
	const unrecognized = mergeExtra(
		setAside(record, PROGRESS_SHAPE),
		badgesAside.length ? { badges: badgesAside.slice(0, 100) } : undefined,
	);

	const seeds: Record<string, SeedProgress> = {};
	if (record.seeds && typeof record.seeds === "object") {
		for (const [seedId, value] of Object.entries(
			record.seeds as Record<string, unknown>,
		)) {
			if (!getSeed(seedId)) continue;
			const seed = sanitizeSeedProgress(seedId, value, now, record.keepsAll === true);
			if (seed) seeds[seedId] = seed;
		}
	}

	const daySet = new Set<string>();
	if (Array.isArray(record.days)) {
		for (const item of record.days) {
			const day = sanitizeDayKey(item);
			if (day) daySet.add(day);
		}
	}
	const days = [...daySet].sort();

	const activeThemeId =
		typeof record.activeThemeId === "string" &&
		getTheme(record.activeThemeId)
			? record.activeThemeId
			: null;

	const knownBadges = new Set(BADGES.map((badge) => badge.id));
	const badges = Array.isArray(record.badges)
		? record.badges.filter(
				(id): id is string => typeof id === "string" && knownBadges.has(id),
			)
		: [];

	const grammarGuides: Record<string, GrammarGuideProgress> = {};
	if (record.grammarGuides && typeof record.grammarGuides === "object") {
		for (const [guideId, value] of Object.entries(
			record.grammarGuides as Record<string, unknown>,
		)) {
			if (!getGrammarGuide(guideId)) continue;
			const cleaned = sanitizeGrammarGuideProgress(value);
			if (cleaned) grammarGuides[guideId] = cleaned;
		}
	}

	const grammarRules: Record<string, GrammarRuleProgress> = {};
	if (record.grammarRules && typeof record.grammarRules === "object") {
		for (const [ruleId, value] of Object.entries(
			record.grammarRules as Record<string, unknown>,
		)) {
			if (!getGrammarRule(ruleId)) continue;
			const cleaned = sanitizeGrammarRuleProgress(value);
			if (cleaned) grammarRules[ruleId] = cleaned;
		}
	}

	const next: LearnPaliProgress = {
		version: PROGRESS_VERSION,
		seeds,
		days,
		badges: [...new Set(badges)],
		// Legacy "grammar" views now return to the grove path; grammar guides
		// open as a focused reader without a third top-level view.
		activeView: record.activeView === "themes" ? "themes" : "path",
		activeThemeId,
		reviewThemeOnly: record.reviewThemeOnly === true,
		fontSizeStep: clampFontSizeStep(record.fontSizeStep),
		lessonsCompleted: safeNonNegativeInt(record.lessonsCompleted),
		reviewsCompleted: safeNonNegativeInt(record.reviewsCompleted),
		grammarGuides,
		grammarRules,
		readings: sanitizeTimes(record.readings, READINGS.map(({ id }) => id)) as Record<string, number>,
		words: sanitizeWords(record.words),
		vocabulary: sanitizeVocabulary(record.vocabulary),
		grove: sanitizeGrove(record.grove, {
			seed: (id) => Boolean(getSeed(id)),
			place: (id) => PLACES.some((place) => place.id === id),
			learnedIn: (id) =>
				PLACES.find((place) => place.id === id)?.seedIds.filter((seedId) => seeds[seedId] && isLearned(seeds[seedId]))
					.length ?? 0,
			saidAt: Object.values(seeds)
				.flatMap(({ steps }) => steps?.own ?? [])
				.sort((a, b) => a - b)[0],
		}),
		pendingSync: record.pendingSync === true,
		lastSyncedAt: safeTimestamp(record.lastSyncedAt),
		keepsAll: true,
		// Absent rather than undefined: Firestore refuses undefined values.
		...(unrecognized ? { unrecognized } : {}),
	};
	return withSyncedBadges(next);
}

export type SeedItemAttempt = {
	/** First-try correct with no hints. */
	independent: boolean;
	hinted: boolean;
	wrong: boolean;
};

/** Combine per-question results into one seed outcome for lesson/review. */
export function summarizeSeedOutcome(
	items: SeedItemAttempt[],
): SeedSessionOutcome {
	return {
		independent: items.length > 0 && items.every((item) => item.independent),
		hadHint: items.some((item) => item.hinted),
		hadWrong: items.some((item) => item.wrong),
		itemsTotal: items.length,
		itemsIndependent: items.filter((item) => item.independent).length,
	};
}

export type StudyOptions = { now: number; dayKey: string };

/** What every finished sitting adds, whatever it was. */
function withSitting(
	progress: LearnPaliProgress,
	seedId: string,
	seed: SeedProgress,
	outcome: SeedSessionOutcome,
	{ dayKey }: StudyOptions,
): LearnPaliProgress {
	const day = sanitizeDayKey(dayKey);
	return {
		...progress,
		seeds: {
			...progress.seeds,
			[seedId]: {
				...seed,
				hintedCount: seed.hintedCount + (outcome.hadHint ? 1 : 0),
				wrongCount: seed.wrongCount + (outcome.hadWrong ? 1 : 0),
			},
		},
		days:
			day && !progress.days.includes(day)
				? [...progress.days, day].sort()
				: progress.days,
		pendingSync: true,
	};
}

/**
 * A lesson: one part, a further step, or with no step the whole passage.
 * Doing it again never takes anything back or moves the next recall.
 */
export function applyLessonOutcome(
	progress: LearnPaliProgress,
	seedId: string,
	outcome: SeedSessionOutcome,
	options: StudyOptions & { step?: string | null },
): LearnPaliProgress {
	const content = getSeed(seedId);
	if (!content) return progress;
	const { now, step } = options;
	const seed: SeedProgress = {
		...(progress.seeds[seedId] ?? {
			plantedAt: now,
			dueAt: now + DAY_MS,
			recalls: 0,
			countedAt: null,
			memory: newMemory(),
			lastReviewedAt: null,
			lastIndependentAt: null,
			reviewCount: 0,
			independentCount: 0,
			hintedCount: 0,
			wrongCount: 0,
		}),
	};
	let learned = !step;
	if (NEXT_STEP_IDS.includes(step as NextStepId)) {
		const id = step as NextStepId;
		seed.steps = { ...seed.steps, [id]: seed.steps?.[id] ?? now };
	} else if (step) {
		const parts = { ...seed.parts, [step]: seed.parts?.[step] ?? now };
		seed.parts = parts;
		learned = (content.parts ?? []).every((part) => parts[part.id] !== undefined);
	}
	if (learned && !isLearned(seed)) {
		seed.learnedAt = now;
		seed.dueAt = now + DAY_MS;
	}
	const next = withSitting(progress, seedId, seed, outcome, options);
	return withSyncedBadges({ ...next, lessonsCompleted: progress.lessonsCompleted + 1 });
}

/**
 * A recall from memory. The next one comes after a gap worked out from how
 * this one went; a miss brings the passage back tomorrow and takes nothing
 * away. A second recall on the same day changes nothing.
 */
export function applyReviewOutcome(
	progress: LearnPaliProgress,
	seedId: string,
	outcome: SeedSessionOutcome,
	options: StudyOptions,
): LearnPaliProgress {
	const existing = progress.seeds[seedId];
	const { now } = options;
	if (!existing || !getSeed(seedId) || !canRecall(existing, now)) return progress;
	const today = dayNumber(now);
	const since = dayNumber(existing.lastReviewedAt ?? existing.learnedAt ?? existing.plantedAt);
	const memory = afterRecall(
		existing.memory,
		Math.max(1, today - since),
		outcome.independent ? "clear" : outcome.hadWrong ? "missed" : "hint",
	);
	const counts =
		outcome.independent &&
		(existing.countedAt === null ||
			today - dayNumber(existing.countedAt) >= RECALL_SPACING_DAYS);
	const seed: SeedProgress = {
		...existing,
		memory,
		dueAt: now + (outcome.independent ? gapDays(memory) : 1) * DAY_MS,
		recalls: existing.recalls + (counts ? 1 : 0),
		countedAt: counts ? now : existing.countedAt,
		lastReviewedAt: now,
		lastIndependentAt: outcome.independent ? now : existing.lastIndependentAt,
		reviewCount: existing.reviewCount + 1,
		independentCount: existing.independentCount + (outcome.independent ? 1 : 0),
	};
	const next = withSitting(progress, seedId, seed, outcome, options);
	return withSyncedBadges({ ...next, reviewsCompleted: progress.reviewsCompleted + 1 });
}

export function updatePreferences(
	progress: LearnPaliProgress,
	patch: Partial<
		Pick<
			LearnPaliProgress,
			"activeView" | "activeThemeId" | "reviewThemeOnly" | "fontSizeStep"
		>
	>,
): LearnPaliProgress {
	const activeThemeId =
		patch.activeThemeId === undefined
			? progress.activeThemeId
			: patch.activeThemeId && seedsForTheme(patch.activeThemeId).length > 0
				? patch.activeThemeId
				: null;
	return {
		...progress,
		activeView: patch.activeView ?? progress.activeView,
		activeThemeId,
		reviewThemeOnly: patch.reviewThemeOnly ?? progress.reviewThemeOnly,
		fontSizeStep:
			patch.fontSizeStep === undefined
				? progress.fontSizeStep
				: clampFontSizeStep(patch.fontSizeStep),
		pendingSync: true,
	};
}

export function newBadges(
	previous: LearnPaliProgress,
	next: LearnPaliProgress,
): LearnPaliBadge[] {
	const before = new Set(previous.badges);
	return BADGES.filter(
		(badge) => next.badges.includes(badge.id) && !before.has(badge.id),
	);
}

/** Due seeds, oldest first. Review is mixed unless a theme filter is chosen. */
export function dueSeedIds(
	progress: LearnPaliProgress,
	now: number,
	options: { themeId?: string | null; themeOnly?: boolean } = {},
): string[] {
	const allowedTheme =
		options.themeOnly && options.themeId
			? new Set(seedsForTheme(options.themeId).map((seed) => seed.id))
			: null;
	return Object.entries(progress.seeds)
		.filter(([seedId, seed]) => {
			if (!getSeed(seedId)) return false;
			if (!isSeedDue(seed, now)) return false;
			if (allowedTheme && !allowedTheme.has(seedId)) return false;
			return true;
		})
		.sort((a, b) => a[1].dueAt - b[1].dueAt)
		.map(([seedId]) => seedId);
}

type GrammarTimestampOptions = { now?: number };

function maxTimestamp(a: number | null, b: number | null): number | null {
	if (a === null) return b;
	if (b === null) return a;
	return Math.max(a, b);
}

function defaultGrammarGuideProgress(): GrammarGuideProgress {
	return {
		viewed: false,
		quickCheckAttempts: 0,
		quickCheckCorrect: 0,
		lastViewedAt: null,
		lastPracticedAt: null,
		finishedAt: null,
		missedAt: null,
	};
}

function defaultGrammarRuleProgress(): GrammarRuleProgress {
	return {
		misses: 0,
		independentCorrect: 0,
		needsReview: false,
		lastMissedAt: null,
		lastClearedAt: null,
	};
}

export function recordGrammarGuideViewed(
	progress: LearnPaliProgress,
	guideId: string,
	options: GrammarTimestampOptions = {},
): LearnPaliProgress {
	if (!getGrammarGuide(guideId)) return progress;
	const now = options.now ?? Date.now();
	const existing =
		progress.grammarGuides[guideId] ?? defaultGrammarGuideProgress();
	const nextGuide: GrammarGuideProgress = {
		...existing,
		viewed: true,
		lastViewedAt:
			existing.lastViewedAt !== null
				? Math.max(existing.lastViewedAt, now)
				: now,
	};
	return {
		...progress,
		grammarGuides: { ...progress.grammarGuides, [guideId]: nextGuide },
		pendingSync: true,
	};
}

export function recordGrammarRuleMiss(
	progress: LearnPaliProgress,
	ruleId: string,
	options: GrammarTimestampOptions = {},
): LearnPaliProgress {
	if (!getGrammarRule(ruleId)) return progress;
	const now = options.now ?? Date.now();
	const existing = progress.grammarRules[ruleId] ?? defaultGrammarRuleProgress();
	const missAt =
		existing.lastClearedAt !== null
			? Math.max(now, existing.lastClearedAt + 1)
			: now;
	const nextRule: GrammarRuleProgress = {
		...existing,
		misses: existing.misses + 1,
		needsReview: true,
		lastMissedAt: missAt,
	};
	return {
		...progress,
		grammarRules: { ...progress.grammarRules, [ruleId]: nextRule },
		pendingSync: true,
	};
}

export function recordGrammarRuleIndependentCorrect(
	progress: LearnPaliProgress,
	ruleId: string,
	options: GrammarTimestampOptions = {},
): LearnPaliProgress {
	if (!getGrammarRule(ruleId)) return progress;
	const now = options.now ?? Date.now();
	const existing = progress.grammarRules[ruleId] ?? defaultGrammarRuleProgress();
	const clearedAt =
		existing.lastMissedAt !== null
			? Math.max(now, existing.lastMissedAt + 1)
			: now;
	const nextRule: GrammarRuleProgress = {
		...existing,
		independentCorrect: existing.independentCorrect + 1,
		needsReview: false,
		lastClearedAt: clearedAt,
	};
	return {
		...progress,
		grammarRules: { ...progress.grammarRules, [ruleId]: nextRule },
		pendingSync: true,
	};
}

export type GrammarGuideCheckResult = {
	progress: LearnPaliProgress;
	clearedRuleIds: string[];
};

/** Notes a missed question at once, so that leaving halfway does not start the round again. */
export function recordGrammarGuideMiss(
	progress: LearnPaliProgress,
	guideId: string,
	now = Date.now(),
): LearnPaliProgress {
	const existing =
		progress.grammarGuides[guideId] ?? defaultGrammarGuideProgress();
	if (!getGrammarGuide(guideId) || existing.finishedAt !== null) return progress;
	return {
		...progress,
		grammarGuides: {
			...progress.grammarGuides,
			[guideId]: { ...existing, missedAt: now },
		},
		pendingSync: true,
	};
}

/** One round of a guide's questions. Only a round without a mistake finishes the guide. */
export function recordGrammarGuideRound(
	progress: LearnPaliProgress,
	guideId: string,
	input: { asked: number; right: number; now?: number },
): GrammarGuideCheckResult {
	const guide = getGrammarGuide(guideId);
	if (!guide) return { progress, clearedRuleIds: [] };
	const now = input.now ?? Date.now();
	const existing =
		progress.grammarGuides[guideId] ?? defaultGrammarGuideProgress();
	const clean = input.asked > 0 && input.right === input.asked;
	const nextGuide: GrammarGuideProgress = {
		...existing,
		viewed: true,
		lastViewedAt:
			existing.lastViewedAt !== null
				? Math.max(existing.lastViewedAt, now)
				: now,
		quickCheckAttempts: existing.quickCheckAttempts + input.asked,
		quickCheckCorrect:
			existing.quickCheckCorrect + input.right,
		lastPracticedAt: now,
		finishedAt: existing.finishedAt ?? (clean ? now : null),
	};
	let next: LearnPaliProgress = {
		...progress,
		grammarGuides: { ...progress.grammarGuides, [guideId]: nextGuide },
		pendingSync: true,
	};
	const clearedRuleIds: string[] = [];
	if (clean) {
		const nextRules = { ...next.grammarRules };
		for (const rule of guide.rules) {
			const ruleProgress = nextRules[rule.id] ?? defaultGrammarRuleProgress();
			const clearedAt =
				ruleProgress.lastMissedAt !== null
					? Math.max(now, ruleProgress.lastMissedAt + 1)
					: now;
			if (ruleProgress.needsReview) clearedRuleIds.push(rule.id);
			nextRules[rule.id] = {
				...ruleProgress,
				needsReview: false,
				lastClearedAt: clearedAt,
			};
		}
		next = {
			...next,
			grammarRules: nextRules,
			pendingSync: true,
		};
	}
	return { progress: next, clearedRuleIds };
}

export function recordGrammarGuideViewedForAll(
	progress: LearnPaliProgress,
	options: GrammarTimestampOptions = {},
): LearnPaliProgress {
	let next = progress;
	for (const guide of GRAMMAR_GUIDES) {
		next = recordGrammarGuideViewed(next, guide.id, options);
	}
	return next;
}

export type SuggestedGrammarReview = {
	guide: LearnPaliGrammarGuide;
	rules: GrammarRule[];
	lastMissedAt: number | null;
};

/**
 * Guides with at least one rule marked for review after a wrong first attempt.
 * Each waits a day after the miss, and after the guide was last open.
 */
export function suggestedGrammarGuides(
	progress: LearnPaliProgress,
	now = Date.now(),
): SuggestedGrammarReview[] {
	const suggestions: SuggestedGrammarReview[] = [];
	for (const guide of GRAMMAR_GUIDES) {
		const rules = guide.rules.filter(
			(rule) => progress.grammarRules[rule.id]?.needsReview,
		);
		if (!rules.length) continue;
		const missedTimes = rules
			.map((rule) => progress.grammarRules[rule.id]?.lastMissedAt ?? 0)
			.filter((time) => time > 0);
		const lastMissedAt = missedTimes.length ? Math.max(...missedTimes) : null;
		const saved = progress.grammarGuides[guide.id];
		const lastMetAt = Math.max(lastMissedAt ?? 0, saved?.lastViewedAt ?? 0, saved?.lastPracticedAt ?? 0);
		if (now - lastMetAt < DAY_MS) continue;
		suggestions.push({ guide, rules, lastMissedAt });
	}
	return suggestions.sort((a, b) => {
		const recency = (b.lastMissedAt ?? 0) - (a.lastMissedAt ?? 0);
		return recency !== 0 ? recency : a.guide.order - b.guide.order;
	});
}

/** One-line grammar refresh for a due seed whose pattern was previously missed. */
export function grammarRefreshForSeed(
	progress: LearnPaliProgress,
	seedId: string,
): { guide: LearnPaliGrammarGuide; rule: GrammarRule } | null {
	const missed = grammarGuidanceForSeed(seedId)
		.filter(({ rule }) => progress.grammarRules[rule.id]?.needsReview)
		.sort(
			(a, b) =>
				(progress.grammarRules[b.rule.id]?.lastMissedAt ?? 0) -
				(progress.grammarRules[a.rule.id]?.lastMissedAt ?? 0),
		);
	return missed[0] ?? null;
}

type Times = Record<string, number>;

function earliest(a: Times = {}, b: Times = {}): Times {
	const out = { ...a };
	for (const [id, at] of Object.entries(b)) out[id] = Math.min(at, out[id] ?? at);
	return out;
}

/** The device that has recalled more knows the schedule; nothing learned is lost. */
export function mergeSeed(a: SeedProgress, b: SeedProgress): SeedProgress {
	const rank = (seed: SeedProgress) => [
		seed.recalls,
		isLearned(seed) ? 1 : 0,
		seed.lastReviewedAt ?? 0,
		seed.independentCount,
	];
	const [ra, rb] = [rank(a), rank(b)];
	const differ = ra.findIndex((value, index) => value !== rb[index]);
	const ahead = differ >= 0 && rb[differ] > ra[differ] ? b : a;
	const parts = earliest(a.parts, b.parts);
	const steps = earliest(a.steps as Times, b.steps as Times);
	const learned = [a.learnedAt, b.learnedAt].filter((at): at is number => at !== undefined);
	return {
		...ahead,
		plantedAt: Math.min(a.plantedAt, b.plantedAt),
		...(learned.length ? { learnedAt: Math.min(...learned) } : {}),
		...(Object.keys(parts).length ? { parts } : {}),
		...(Object.keys(steps).length ? { steps } : {}),
	};
}

/**
 * Deterministic merge for optional signed-in sync.
 * Never loses a recall or a step, never removes days or badges, and keeps the most
 * advanced record for each shared seed.
 */
/**
 * An older version keeps no record of what was earned, so for what it saved the first
 * rules are worked out. Not a second time, though: where the other record is newer, it
 * has already settled whatever it could tell from its own progress.
 */
function withoutSettled(progress: LearnPaliProgress, raw: unknown, other: unknown, now: number): LearnPaliProgress {
	const groveIn = (value: unknown) => (isPlain(value) && isPlain(value.grove) ? value.grove : {});
	if (groveIn(raw).kept || !groveIn(other).kept) return progress;
	const settled = sanitizeLearnPaliProgress({ ...(other as Extra), grove: { ...groveIn(other), kept: undefined } }, now).grove.kept;
	const kept = Object.fromEntries(Object.entries(progress.grove.kept).filter(([id]) => settled[id] === undefined));
	return { ...progress, grove: { ...progress.grove, kept } };
}

export function mergeLearnPaliProgress(
	localRaw: unknown,
	remoteRaw: unknown,
	now: number = Date.now(),
): LearnPaliProgress {
	const local = withoutSettled(sanitizeLearnPaliProgress(localRaw, now), localRaw, remoteRaw, now);
	const remote = withoutSettled(sanitizeLearnPaliProgress(remoteRaw, now), remoteRaw, localRaw, now);
	const seeds: Record<string, SeedProgress> = { ...remote.seeds };
	for (const [seedId, localSeed] of Object.entries(local.seeds)) {
		const remoteSeed = remote.seeds[seedId];
		// Cleaned again: two devices may have finished different parts of one passage.
		seeds[seedId] = remoteSeed
			? (sanitizeSeedProgress(seedId, mergeSeed(localSeed, remoteSeed), now, true) ?? localSeed)
			: localSeed;
	}
	const days = [...new Set([...local.days, ...remote.days])].sort();

	const grammarGuides: Record<string, GrammarGuideProgress> = {};
	const guideIds = new Set([
		...Object.keys(local.grammarGuides),
		...Object.keys(remote.grammarGuides),
	]);
	for (const guideId of guideIds) {
		const l = local.grammarGuides[guideId];
		const r = remote.grammarGuides[guideId];
		if (!l && !r) continue;
		const quickCheckAttempts = Math.max(
			l?.quickCheckAttempts ?? 0,
			r?.quickCheckAttempts ?? 0,
		);
		grammarGuides[guideId] = {
			viewed: Boolean(l?.viewed || r?.viewed),
			quickCheckAttempts,
			quickCheckCorrect: Math.min(
				quickCheckAttempts,
				Math.max(l?.quickCheckCorrect ?? 0, r?.quickCheckCorrect ?? 0),
			),
			lastViewedAt: maxTimestamp(l?.lastViewedAt ?? null, r?.lastViewedAt ?? null),
			lastPracticedAt: maxTimestamp(
				l?.lastPracticedAt ?? null,
				r?.lastPracticedAt ?? null,
			),
			finishedAt:
				l?.finishedAt && r?.finishedAt
					? Math.min(l.finishedAt, r.finishedAt)
					: (l?.finishedAt ?? r?.finishedAt ?? null),
			missedAt: maxTimestamp(l?.missedAt ?? null, r?.missedAt ?? null),
		};
	}

	const grammarRules: Record<string, GrammarRuleProgress> = {};
	const ruleIds = new Set([
		...Object.keys(local.grammarRules),
		...Object.keys(remote.grammarRules),
	]);
	for (const ruleId of ruleIds) {
		const l = local.grammarRules[ruleId];
		const r = remote.grammarRules[ruleId];
		if (!l && !r) continue;
		const lastMissedAt = maxTimestamp(
			l?.lastMissedAt ?? null,
			r?.lastMissedAt ?? null,
		);
		const lastClearedAt = maxTimestamp(
			l?.lastClearedAt ?? null,
			r?.lastClearedAt ?? null,
		);
		let needsReview: boolean;
		if (lastMissedAt !== null || lastClearedAt !== null) {
			if (lastMissedAt === null) needsReview = false;
			else if (lastClearedAt === null) needsReview = true;
			else if (lastMissedAt !== lastClearedAt) {
				needsReview = lastMissedAt > lastClearedAt;
			} else {
				needsReview = Boolean(l?.needsReview || r?.needsReview);
			}
		} else {
			needsReview = Boolean(l?.needsReview || r?.needsReview);
		}
		grammarRules[ruleId] = {
			misses: Math.max(l?.misses ?? 0, r?.misses ?? 0),
			independentCorrect: Math.max(
				l?.independentCorrect ?? 0,
				r?.independentCorrect ?? 0,
			),
			needsReview,
			lastMissedAt,
			lastClearedAt,
		};
	}

	const unrecognized = mergeExtra(local.unrecognized, remote.unrecognized);
	const merged: LearnPaliProgress = {
		version: PROGRESS_VERSION,
		seeds,
		days,
		badges: [...new Set([...local.badges, ...remote.badges])],
		activeView: local.activeView,
		activeThemeId: local.activeThemeId,
		reviewThemeOnly: local.reviewThemeOnly,
		// Text size is a per-device readability preference, so local wins.
		fontSizeStep: local.fontSizeStep,
		lessonsCompleted: Math.max(
			local.lessonsCompleted,
			remote.lessonsCompleted,
		),
		reviewsCompleted: Math.max(
			local.reviewsCompleted,
			remote.reviewsCompleted,
		),
		grammarGuides,
		grammarRules,
		readings: mergeWith(local.readings, remote.readings, Math.min),
		words: mergeWords(local.words, remote.words),
		vocabulary: mergeVocabulary(local.vocabulary, remote.vocabulary),
		grove: mergeGroves(local.grove, remote.grove),
		pendingSync: local.pendingSync,
		lastSyncedAt: Math.max(
			local.lastSyncedAt ?? 0,
			remote.lastSyncedAt ?? 0,
		) || null,
		keepsAll: true,
		...(unrecognized ? { unrecognized } : {}),
	};
	return withSyncedBadges(merged);
}

export const SEED_IDS = SEEDS.map((seed) => seed.id);
