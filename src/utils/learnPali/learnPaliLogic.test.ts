import assert from "node:assert/strict";
import { test } from "node:test";
import { answerLine } from "./question";
import type { LearnPaliItem } from "../../data/learnPali/types";
import { getSeed } from "../../data/learnPali";
import {
	isItemCorrect,
	normalizePaliAnswer,
} from "./normalize";
import {
	isIndependent,
	pickBonus,
} from "./scoring";
import {
	DAY_MS,
	MAX_FONT_SIZE_STEP,
	clampFontSizeStep,
	fontSizePercent,
	fontSizeScale,
	applyLessonOutcome,
	applyReviewOutcome,
	canRecall,
	dueInDays,
	isSeedDue,
	computeEarnedBadges,
	dueSeedIds,
	emptyLearnPaliProgress,
	grammarRefreshForSeed,
	mergeLearnPaliProgress,
	newBadges,
	recordGrammarGuideRound,
	recordGrammarGuideViewed,
	recordGrammarRuleIndependentCorrect,
	recordGrammarRuleMiss,
	sanitizeLearnPaliProgress,
	suggestedGrammarGuides,
	summarizeSeedOutcome,
	updatePreferences,
	type LearnPaliProgress,
	type SeedItemAttempt,
	type SeedSessionOutcome,
} from "./progress";

const NOW = Date.UTC(2026, 0, 1, 12, 0, 0);
const DAY = "2026-01-01";

const cloze: LearnPaliItem = {
	id: "test-cloze",
	kind: "cloze",
	skill: "production",
	prompt: "Complete",
	hints: ["hint"],
	explanation: "explanation",
	before: "Saṅkhittena ",
	after: " dukkhā.",
	answers: ["dukkhā"],
	display: "dukkhā",
	grammarRuleIds: [],
};

const multi: LearnPaliItem = {
	id: "test-multi",
	kind: "multi",
	skill: "meaning",
	prompt: "Pick",
	hints: ["hint"],
	explanation: "explanation",
	options: [
		{ id: "a", text: "A" },
		{ id: "b", text: "B" },
		{ id: "c", text: "C" },
	],
	correct: ["a", "c"],
	grammarRuleIds: [],
};

const single: LearnPaliItem = {
	id: "test-single",
	kind: "single",
	skill: "meaning",
	prompt: "Pick one",
	hints: ["hint"],
	explanation: "explanation",
	options: [
		{ id: "a", text: "A" },
		{ id: "b", text: "B" },
	],
	correct: "b",
	grammarRuleIds: [],
};

function independentAttempt(): SeedItemAttempt {
	return { independent: true, hinted: false, wrong: false };
}

function plant(
	progress: LearnPaliProgress,
	seedId: string,
	now = NOW,
): LearnPaliProgress {
	return applyLessonOutcome(
		progress,
		seedId,
		{
			independent: true,
			hadHint: false,
			hadWrong: false,
			itemsTotal: 4,
			itemsIndependent: 4,
		},
		{ now, dayKey: DAY },
	);
}
import { choiceOrder, reviewItems } from "./session";
import { SEEDS } from "../../data/learnPali/seeds";

test("Pali answers accept diacritic-free input and normalise ṁ/ṃ, quotes, and spaces", () => {
	assert.equal(normalizePaliAnswer("dukkha"), normalizePaliAnswer("dukkhā"));
	assert.equal(normalizePaliAnswer("nibbanam"), normalizePaliAnswer("nibbānaṁ"));
	assert.equal(normalizePaliAnswer("sankhara"), normalizePaliAnswer("saṅkhārā"));
	assert.equal(normalizePaliAnswer("  “Dukkha.” "), "dukkha");
	assert.equal(normalizePaliAnswer("taṇhaṃ"), normalizePaliAnswer("taṇhaṁ"));
	assert.equal(
		normalizePaliAnswer("taṇhaṃ", { strict: true }),
		normalizePaliAnswer("taṇhaṁ", { strict: true }),
	);
	assert.notEqual(
		normalizePaliAnswer("dukkha", { strict: true }),
		normalizePaliAnswer("dukkhā", { strict: true }),
	);
});

test("grading handles single, multi-select, and fill-in-the-blank items", () => {
	assert.equal(isItemCorrect(single, "b"), true);
	assert.equal(isItemCorrect(single, "a"), false);
	assert.equal(isItemCorrect(single, ""), false);

	assert.equal(isItemCorrect(multi, ["c", "a"]), true);
	assert.equal(isItemCorrect(multi, ["a", "b", "c"]), false);
	assert.equal(isItemCorrect(multi, ["a"]), false);
	assert.equal(isItemCorrect(multi, "a"), false);

	assert.equal(isItemCorrect(cloze, "dukkha"), true);
	assert.equal(isItemCorrect(cloze, "  DUKKHĀ "), true);
	assert.equal(isItemCorrect(cloze, "dukkha."), true);
	assert.equal(isItemCorrect(cloze, ""), false);
	assert.equal(isItemCorrect(cloze, "dukkho"), false);

	// A final anusvāra cannot be added or dropped.
	const nasalCloze: LearnPaliItem = {
		...cloze,
		id: "test-nasal",
		answers: ["nibbānaṁ"],
		display: "nibbānaṁ",
	};
	assert.equal(isItemCorrect(nasalCloze, "nibbana"), false);
	assert.equal(isItemCorrect(nasalCloze, "nibbanam"), true);
	assert.equal(isItemCorrect(nasalCloze, "nibbānaṃ"), true);
	assert.equal(
		isItemCorrect(nasalCloze, "nibbana", { strict: true }),
		false,
	);
});

test("only a right first answer without hints counts as remembering", () => {
	const right = { correct: true, firstAttempt: true, hintsUsed: 0 };
	assert.equal(isIndependent(right), true);
	assert.equal(isIndependent({ ...right, hintsUsed: 1 }), false);
	assert.equal(isIndependent({ ...right, firstAttempt: false }), false);
	assert.equal(isIndependent({ ...right, correct: false }), false);
});

test("the wildflower is on one of the questions", () => {
	assert.equal(pickBonus(0, 4), 0);
	assert.equal(pickBonus(0.5, 4), 2);
	assert.equal(pickBonus(1, 4), 3);
	assert.equal(pickBonus(0.2, 0), -1);
});

test("seed outcome requires every item to be independent", () => {
	const allIndependent = summarizeSeedOutcome([
		independentAttempt(),
		{ independent: false, hinted: true, wrong: false },
	]);
	assert.equal(allIndependent.independent, false);
	assert.equal(allIndependent.hadHint, true);
	assert.equal(allIndependent.itemsTotal, 2);
	assert.equal(allIndependent.itemsIndependent, 1);
	assert.equal(summarizeSeedOutcome([]).independent, false);
});

test("lessons plant a seed due after one day and never reset an existing plant", () => {
	let progress = emptyLearnPaliProgress();
	progress = plant(progress, "dukkha-in-brief");
	const seed = progress.seeds["dukkha-in-brief"];
	assert.equal(seed.recalls, 0);
	assert.equal(seed.learnedAt, NOW);
	assert.equal(seed.dueAt, NOW + DAY_MS);
	assert.deepEqual(progress.days, [DAY]);
	assert.ok(progress.badges.includes("first-seed"));
	assert.equal(progress.pendingSync, true);

	// Later re-practice must not reset recalls or schedule.
	const grown = applyReviewOutcome(
		progress,
		"dukkha-in-brief",
		{
			independent: true,
			hadHint: false,
			hadWrong: false,
			itemsTotal: 4,
			itemsIndependent: 4,
		},
		{ now: NOW + DAY_MS, dayKey: "2026-01-02" },
	);
	assert.equal(grown.seeds["dukkha-in-brief"].recalls, 1);
	const before = grown.seeds["dukkha-in-brief"];
	const after = {
		...applyLessonOutcome(
			grown,
			"dukkha-in-brief",
			{
				independent: false,
				hadHint: true,
				hadWrong: false,
				itemsTotal: 4,
				itemsIndependent: 3,
			},
			{ now: NOW + 2 * DAY_MS, dayKey: "2026-01-03" },
		).seeds["dukkha-in-brief"],
	};
	assert.equal(after.recalls, before.recalls);
	assert.equal(after.dueAt, before.dueAt);
});

const outcome = (over: Partial<SeedSessionOutcome> = {}): SeedSessionOutcome => ({
	independent: true, hadHint: false, hadWrong: false,
	itemsTotal: 4, itemsIndependent: 4, ...over,
});
const ID = "dukkha-in-brief";
/** Recall on a day counted from the lesson. */
const recallOn = (progress: LearnPaliProgress, day: number, over: Partial<SeedSessionOutcome> = {}) =>
	applyReviewOutcome(progress, ID, outcome(over), { now: NOW + day * DAY_MS, dayKey: DAY });

test("gaps lengthen with clear recall, and only spaced recalls count", () => {
	let progress = plant(emptyLearnPaliProgress(), ID);
	const gaps: number[] = [];
	let day = 1;
	for (let i = 0; i < 4; i++) {
		progress = recallOn(progress, day);
		const gap = Math.round((progress.seeds[ID].dueAt - (NOW + day * DAY_MS)) / DAY_MS);
		gaps.push(gap);
		day += gap;
	}
	// The published FSRS-6 weights at 95%, the same as the ts-fsrs package gives.
	assert.deepEqual(gaps, [3, 8, 19, 43]);
	assert.equal(progress.seeds[ID].recalls, 4);
	const soon = recallOn(recallOn(plant(emptyLearnPaliProgress(), ID), 1), 2);
	assert.equal(soon.seeds[ID].recalls, 1, "the day after does not count again");
	assert.equal(recallOn(soon, 3).seeds[ID].recalls, 2);
});

test("a hint or a miss brings the passage back tomorrow and takes nothing away", () => {
	const known = recallOn(plant(emptyLearnPaliProgress(), ID), 1);
	for (const over of [{ hadHint: true }, { hadWrong: true }]) {
		const after = recallOn(known, 4, { independent: false, ...over }).seeds[ID];
		assert.equal(after.recalls, 1);
		assert.equal(after.dueAt, NOW + 5 * DAY_MS);
		assert.equal(after.lastIndependentAt, known.seeds[ID].lastIndependentAt);
	}
	const hinted = recallOn(known, 4, { independent: false, hadHint: true }).seeds[ID].memory;
	const missed = recallOn(known, 4, { independent: false, hadWrong: true }).seeds[ID].memory;
	assert.ok(missed.stability < hinted.stability);
});

test("a passage is recalled at most once a day, never on the day it is learned", () => {
	const progress = plant(emptyLearnPaliProgress(), ID);
	assert.equal(recallOn(progress, 0), progress);
	assert.ok(!canRecall(progress.seeds[ID], NOW));
	// Learned at any hour, due from the next morning.
	const morning = new Date(NOW);
	morning.setDate(morning.getDate() + 1);
	morning.setHours(0, 5, 0, 0);
	assert.ok(isSeedDue(progress.seeds[ID], morning.getTime()));
	const once = recallOn(progress, 1);
	assert.equal(recallOn(once, 1), once);
	assert.ok(!canRecall(once.seeds[ID], NOW + DAY_MS));
	// Ahead of its day, it can be recalled from tomorrow.
	assert.ok(canRecall(once.seeds[ID], NOW + 2 * DAY_MS));
	assert.ok(!isSeedDue(once.seeds[ID], NOW + 2 * DAY_MS));
	assert.equal(dueInDays(once.seeds[ID], NOW + DAY_MS), 3);
});

test("a missed recall that is still overdue today opens again tomorrow", () => {
	const missed = recallOn(plant(emptyLearnPaliProgress(), ID), 9, { independent: false, hadWrong: true });
	assert.equal(dueInDays(missed.seeds[ID], NOW + 9 * DAY_MS), 1);
	assert.ok(isSeedDue(missed.seeds[ID], NOW + 10 * DAY_MS));
});

test("badges attach to cultivation milestones without loss framing", () => {
	let progress = emptyLearnPaliProgress();
	assert.deepEqual(computeEarnedBadges(progress), []);
	for (const seedId of [
		"dukkha-in-brief",
		"craving-arising",
		"cessation-truth",
		"eightfold-path",
		"aggregates-not-self",
		"three-characteristics",
	]) {
		progress = plant(progress, seedId);
	}
	assert.ok(progress.badges.includes("field-tender"));
	assert.ok(progress.badges.includes("first-seed"));
	assert.ok(!progress.badges.includes("first-sprout"));

	let advanced = progress;
	for (const seedId of ["dukkha-in-brief", "craving-arising", "cessation-truth"]) {
		advanced = applyReviewOutcome(
			advanced,
			seedId,
			{
				independent: true,
				hadHint: false,
				hadWrong: false,
				itemsTotal: 4,
				itemsIndependent: 4,
			},
			{ now: NOW + DAY_MS, dayKey: "2026-01-02" },
		);
		advanced = applyReviewOutcome(
			advanced,
			seedId,
			{
				independent: true,
				hadHint: false,
				hadWrong: false,
				itemsTotal: 4,
				itemsIndependent: 4,
			},
			{ now: NOW + 4 * DAY_MS, dayKey: "2026-01-05" },
		);
	}
	assert.ok(advanced.badges.includes("steady-growth"));
	assert.deepEqual(
		newBadges(progress, advanced).map((badge) => badge.id),
		["first-sprout", "steady-growth"],
	);
});

test("sanitize repairs bad or legacy progress and drops unknown seeds", () => {
	const sanitized = sanitizeLearnPaliProgress({
		drops: 40,
		hiddenBonusFound: 2,
		seeds: {
			"dukkha-in-brief": {
				stage: 99,
				plantedAt: NOW,
				dueAt: NOW + DAY_MS,
			},
			"not-a-seed": { stage: 2, plantedAt: NOW },
		},
		days: ["2026-01-01", "bad", "2026-01-01", "2026-02-30"],
		badges: ["first-seed", "rain-catcher", "bogus"],
		activeView: "themes",
		activeThemeId: "missing-theme",
		reviewThemeOnly: "yes",
	});
	assert.equal(sanitized.seeds["not-a-seed"], undefined);
	assert.equal(sanitized.seeds["dukkha-in-brief"].recalls, 6, "old stages were spaced recalls");
	assert.ok(!("drops" in sanitized), "raindrops are no longer counted");
	assert.deepEqual(sanitized.days, ["2026-01-01"]);
	assert.ok(sanitized.badges.includes("first-seed"));
	assert.ok(!sanitized.badges.includes("bogus"));
	assert.ok(!sanitized.badges.includes("rain-catcher"));
	assert.equal(sanitized.activeThemeId, null);
	assert.equal(sanitized.reviewThemeOnly, false);
	assert.equal(sanitized.pendingSync, false);
	assert.deepEqual(sanitizeLearnPaliProgress(null), emptyLearnPaliProgress());
	assert.deepEqual(
		sanitizeLearnPaliProgress({ version: 0, seeds: {} }).seeds,
		{},
	);
});

test("merge keeps the most advanced seed and unions days and badges", () => {
	let local = plant(emptyLearnPaliProgress(), "dukkha-in-brief");
	local = applyReviewOutcome(
		local,
		"dukkha-in-brief",
		{
			independent: true,
			hadHint: false,
			hadWrong: false,
			itemsTotal: 4,
			itemsIndependent: 4,
		},
		{ now: NOW + DAY_MS, dayKey: "2026-01-02" },
	);
	let remote = plant(emptyLearnPaliProgress(), "craving-arising", NOW - DAY_MS);
	remote = {
		...remote,
		days: ["2025-12-31"],
		badges: [...remote.badges, "steady-growth"],
		pendingSync: false,
	};
	local = { ...local, pendingSync: true };

	const merged = mergeLearnPaliProgress(local, remote, NOW);
	assert.equal(merged.seeds["dukkha-in-brief"].recalls, 1);
	assert.equal(merged.seeds["craving-arising"].recalls, 0);
	assert.deepEqual(merged.days, ["2025-12-31", "2026-01-01", "2026-01-02"]);
	assert.ok(merged.badges.includes("first-sprout"));
	assert.ok(merged.badges.includes("steady-growth"));
	assert.equal(merged.pendingSync, true);

	// More recalls on either side always wins.
	const remoteAhead = {
		...emptyLearnPaliProgress(),
		seeds: {
			"dukkha-in-brief": {
				...local.seeds["dukkha-in-brief"],
				recalls: 4,
				lastReviewedAt: NOW + 10 * DAY_MS,
			},
		},
	};
	const mergedAhead = mergeLearnPaliProgress(local, remoteAhead, NOW);
	assert.equal(mergedAhead.seeds["dukkha-in-brief"].recalls, 4);
});

test("preferences validate themes and persist focus", () => {
	let progress = emptyLearnPaliProgress();
	progress = updatePreferences(progress, {
		activeView: "themes",
		activeThemeId: "loving-kindness",
		reviewThemeOnly: true,
	});
	assert.equal(progress.activeView, "themes");
	assert.equal(progress.activeThemeId, "loving-kindness");
	assert.equal(progress.reviewThemeOnly, true);
	progress = updatePreferences(progress, { activeThemeId: "unknown" });
	assert.equal(progress.activeThemeId, null);
	const sanitized = sanitizeLearnPaliProgress(progress);
	assert.equal(sanitized.activeView, "themes");
	assert.equal(sanitized.activeThemeId, null);
});

test("due review is mixed by default and can optionally filter to a theme", () => {
	let progress = plant(emptyLearnPaliProgress(), "dukkha-in-brief", NOW - 5 * DAY_MS);
	progress = plant(progress, "metta-verse", NOW - 4 * DAY_MS);
	progress = plant(progress, "metta-mother", NOW - 3 * DAY_MS);
	progress = plant(progress, "anapanassati", NOW - 2 * DAY_MS);
	const now = NOW + 3 * DAY_MS;

	const mixed = dueSeedIds(progress, now);
	assert.deepEqual(mixed, [
		"dukkha-in-brief",
		"metta-verse",
		"metta-mother",
		"anapanassati",
	]);

	const mettaOnly = dueSeedIds(progress, now, {
		themeId: "loving-kindness",
		themeOnly: true,
	});
	assert.deepEqual(mettaOnly, ["metta-verse", "metta-mother"]);

	const unfilteredWithTheme = dueSeedIds(progress, now, {
		themeId: "loving-kindness",
		themeOnly: false,
	});
	assert.deepEqual(unfilteredWithTheme, mixed);
});

test("seed catalog exports seed lookup used by client", () => {
	const seed = getSeed("dukkha-in-brief");
	assert.ok(seed);
	assert.equal(seed.items.length, 4);
});

test("grammar views, misses, and independent correct answers drive suggestions", () => {
	const guideId = "agreement-plurals";
	const ruleId = "plural-a-subject-agreement";
	let progress = emptyLearnPaliProgress();
	assert.deepEqual(progress.grammarGuides, {});
	assert.deepEqual(progress.grammarRules, {});

	const invalid = recordGrammarGuideViewed(progress, "missing-guide", { now: NOW });
	assert.equal(invalid, progress);
	progress = recordGrammarGuideViewed(progress, guideId, { now: NOW });
	assert.equal(progress.grammarGuides[guideId].viewed, true);
	assert.equal(progress.grammarGuides[guideId].lastViewedAt, NOW);

	assert.equal(
		recordGrammarRuleMiss(progress, "missing-rule", { now: NOW }),
		progress,
	);
	progress = recordGrammarRuleMiss(progress, ruleId, { now: NOW + 10 });
	const missed = progress.grammarRules[ruleId];
	assert.equal(missed.misses, 1);
	assert.equal(missed.needsReview, true);
	assert.equal(missed.lastMissedAt, NOW + 10);

	assert.deepEqual(suggestedGrammarGuides(progress, NOW + 20), [], "not on the day of the miss");
	const suggestions = suggestedGrammarGuides(progress, NOW + 10 + DAY_MS);
	assert.equal(suggestions.length, 1);
	assert.equal(suggestions[0].guide.id, guideId);
	assert.deepEqual(
		suggestions[0].rules.map((rule) => rule.id),
		[ruleId],
	);
	assert.equal(grammarRefreshForSeed(progress, "dukkha-in-brief")?.rule.id, ruleId);
	assert.equal(grammarRefreshForSeed(progress, "anapanassati"), null);

	// Grammar tracking must not alter scoring, growth or badges.
	const planted = plant(emptyLearnPaliProgress(), "dukkha-in-brief");
	const withGrammar = recordGrammarRuleMiss(planted, ruleId, { now: NOW + 10 });
	assert.deepEqual(withGrammar.seeds, planted.seeds);
	assert.deepEqual(withGrammar.badges, planted.badges);
	assert.equal(withGrammar.lessonsCompleted, planted.lessonsCompleted);

	progress = recordGrammarRuleIndependentCorrect(progress, ruleId, {
		now: NOW + 20,
	});
	const cleared = progress.grammarRules[ruleId];
	assert.equal(cleared.independentCorrect, 1);
	assert.equal(cleared.needsReview, false);
	assert.equal(cleared.lastClearedAt, NOW + 20);
	assert.deepEqual(suggestedGrammarGuides(progress, NOW + 2 * DAY_MS), []);

	// A later miss reopens the suggestion.
	progress = recordGrammarRuleMiss(progress, ruleId, { now: NOW + 30 });
	assert.equal(progress.grammarRules[ruleId].misses, 2);
	assert.equal(progress.grammarRules[ruleId].needsReview, true);
	assert.equal(progress.grammarRules[ruleId].lastMissedAt, NOW + 30);
	assert.equal(suggestedGrammarGuides(progress, NOW + 30 + DAY_MS).length, 1);

	// Opening the guide puts the suggestion off for another day.
	progress = recordGrammarGuideViewed(progress, guideId, { now: NOW + DAY_MS });
	assert.deepEqual(suggestedGrammarGuides(progress, NOW + 30 + DAY_MS), []);
	assert.equal(suggestedGrammarGuides(progress, NOW + 2 * DAY_MS).length, 1);
});

test("a guide finished today is not suggested again until a day has passed", () => {
	const guideId = "agreement-plurals";
	const finished = recordGrammarGuideRound(emptyLearnPaliProgress(), guideId, { asked: 4, right: 4, now: NOW }).progress;
	const missed = recordGrammarRuleMiss(finished, "plural-a-subject-agreement", { now: NOW + 60_000 });
	assert.deepEqual(suggestedGrammarGuides(missed, NOW + 120_000), []);
	assert.equal(suggestedGrammarGuides(missed, NOW + 60_000 + DAY_MS).length, 1);
	assert.equal(missed.grammarGuides[guideId].finishedAt, NOW, "it stays finished");
});

test("a guide is finished by a round without a mistake, which also clears its suggestions", () => {
	const guideId = "agreement-plurals";
	const ruleId = "plural-a-subject-agreement";
	let progress = recordGrammarRuleMiss(emptyLearnPaliProgress(), ruleId, {
		now: NOW,
	});

	const wrong = recordGrammarGuideRound(progress, guideId, {
		asked: 3,
		right: 2,
		now: NOW + 5,
	});
	const wrongGuide = wrong.progress.grammarGuides[guideId];
	assert.equal(wrongGuide.quickCheckAttempts, 3);
	assert.equal(wrongGuide.quickCheckCorrect, 2);
	assert.equal(wrongGuide.finishedAt, null);
	assert.equal(wrongGuide.lastPracticedAt, NOW + 5);
	assert.deepEqual(wrong.clearedRuleIds, []);
	assert.equal(suggestedGrammarGuides(wrong.progress, NOW + 5 + DAY_MS).length, 1);

	const right = recordGrammarGuideRound(wrong.progress, guideId, {
		asked: 3,
		right: 3,
		now: NOW + 6,
	});
	const rightGuide = right.progress.grammarGuides[guideId];
	assert.equal(rightGuide.quickCheckAttempts, 6);
	assert.equal(rightGuide.quickCheckCorrect, 5);
	assert.equal(rightGuide.finishedAt, NOW + 6);
	const later = recordGrammarGuideRound(right.progress, guideId, { asked: 3, right: 1, now: NOW + 9 });
	assert.equal(later.progress.grammarGuides[guideId].finishedAt, NOW + 6, "it stays finished");
	assert.equal(rightGuide.lastPracticedAt, NOW + 6);
	assert.deepEqual(right.clearedRuleIds, [ruleId]);
	assert.equal(right.progress.grammarRules[ruleId].needsReview, false);
	assert.deepEqual(suggestedGrammarGuides(right.progress, NOW + 2 * DAY_MS), []);

	const invalid = recordGrammarGuideRound(right.progress, "missing-guide", {
		correct: true,
		now: NOW + 7,
	});
	assert.equal(invalid.progress, right.progress);
	assert.deepEqual(invalid.clearedRuleIds, []);
});

test("sanitize and merge preserve grammar progress across legacy and synced records", () => {
	const legacy = sanitizeLearnPaliProgress({ drops: 5, seeds: {} });
	assert.deepEqual(legacy.grammarGuides, {});
	assert.deepEqual(legacy.grammarRules, {});

	const sanitized = sanitizeLearnPaliProgress({
		grammarGuides: {
			"agreement-plurals": {
				viewed: true,
				quickCheckAttempts: "oops",
				quickCheckCorrect: 99,
				lastViewedAt: NOW,
			},
			"missing-guide": { viewed: true },
		},
		grammarRules: {
			"plural-a-subject-agreement": {
				misses: -2,
				needsReview: true,
				lastMissedAt: NOW,
				lastClearedAt: null,
			},
			"missing-rule": { needsReview: true },
		},
	});
	assert.deepEqual(Object.keys(sanitized.grammarGuides), ["agreement-plurals"]);
	assert.equal(sanitized.grammarGuides["agreement-plurals"].quickCheckAttempts, 0);
	assert.equal(sanitized.grammarGuides["agreement-plurals"].quickCheckCorrect, 0);
	assert.deepEqual(Object.keys(sanitized.grammarRules), [
		"plural-a-subject-agreement",
	]);
	assert.equal(sanitized.grammarRules["plural-a-subject-agreement"].misses, 0);
	assert.equal(sanitized.grammarRules["plural-a-subject-agreement"].needsReview, true);

	const local = {
		...emptyLearnPaliProgress(),
		grammarGuides: {
			"agreement-plurals": {
				viewed: true,
				quickCheckAttempts: 1,
				quickCheckCorrect: 0,
				lastViewedAt: NOW,
				lastPracticedAt: NOW,
			},
		},
		grammarRules: {
			"plural-a-subject-agreement": {
				misses: 1,
				independentCorrect: 0,
				needsReview: true,
				lastMissedAt: NOW + 10,
				lastClearedAt: null,
			},
		},
	};
	const remote = {
		...emptyLearnPaliProgress(),
		grammarGuides: {
			"agreement-plurals": {
				viewed: true,
				quickCheckAttempts: 2,
				quickCheckCorrect: 2,
				lastViewedAt: NOW + 5,
				lastPracticedAt: NOW + 5,
			},
		},
		grammarRules: {
			"plural-a-subject-agreement": {
				misses: 2,
				independentCorrect: 1,
				needsReview: false,
				lastMissedAt: NOW + 5,
				lastClearedAt: NOW + 15,
			},
		},
	};

	const merged = mergeLearnPaliProgress(local, remote, NOW);
	assert.equal(merged.grammarGuides["agreement-plurals"].quickCheckAttempts, 2);
	assert.equal(merged.grammarGuides["agreement-plurals"].quickCheckCorrect, 2);
	assert.equal(merged.grammarGuides["agreement-plurals"].lastViewedAt, NOW + 5);
	assert.equal(merged.grammarGuides["agreement-plurals"].lastPracticedAt, NOW + 5);
	assert.equal(merged.grammarRules["plural-a-subject-agreement"].misses, 2);
	assert.equal(
		merged.grammarRules["plural-a-subject-agreement"].independentCorrect,
		1,
	);
	// Correct at NOW+15 clears a miss at NOW+10 from the other device.
	assert.equal(merged.grammarRules["plural-a-subject-agreement"].needsReview, false);
	assert.equal(merged.grammarRules["plural-a-subject-agreement"].lastClearedAt, NOW + 15);
	assert.equal(merged.grammarRules["plural-a-subject-agreement"].lastMissedAt, NOW + 10);

	const localNewerMiss = {
		...local,
		grammarRules: {
			"plural-a-subject-agreement": {
				...local.grammarRules["plural-a-subject-agreement"],
				lastMissedAt: NOW + 20,
			},
		},
	};
	const mergedMiss = mergeLearnPaliProgress(localNewerMiss, remote, NOW);
	assert.equal(mergedMiss.grammarRules["plural-a-subject-agreement"].needsReview, true);
	assert.equal(mergedMiss.grammarRules["plural-a-subject-agreement"].lastMissedAt, NOW + 20);
});

test("text size defaults to the smallest step, clamps to 120%, and stays local on merge", () => {
	let progress = emptyLearnPaliProgress();
	assert.equal(progress.fontSizeStep, 0);
	assert.equal(fontSizeScale(progress.fontSizeStep), 1);
	assert.equal(fontSizePercent(progress.fontSizeStep), 100);
	assert.equal(MAX_FONT_SIZE_STEP, 2);

	progress = updatePreferences(progress, { fontSizeStep: 2 });
	assert.equal(progress.fontSizeStep, 2);
	assert.equal(fontSizeScale(progress.fontSizeStep), 1.2);
	assert.equal(fontSizePercent(progress.fontSizeStep), 120);
	assert.equal(updatePreferences(progress, { fontSizeStep: 99 }).fontSizeStep, MAX_FONT_SIZE_STEP);
	assert.equal(updatePreferences(progress, { fontSizeStep: -4 }).fontSizeStep, 0);
	assert.equal(clampFontSizeStep(1.6), 2);
	assert.equal(clampFontSizeStep(4), MAX_FONT_SIZE_STEP);
	assert.equal(fontSizePercent(4), 120);

	// Changing text size alone must not alter learning progress or scoring.
	const planted = plant(emptyLearnPaliProgress(), "dukkha-in-brief");
	const larger = updatePreferences(planted, { fontSizeStep: 2 });
	assert.deepEqual(larger.seeds, planted.seeds);
	assert.deepEqual(larger.badges, planted.badges);
	assert.equal(larger.lessonsCompleted, planted.lessonsCompleted);

	// Legacy records without a size get the smallest step; garbage is ignored.
	assert.equal(sanitizeLearnPaliProgress({}).fontSizeStep, 0);
	assert.equal(sanitizeLearnPaliProgress({ fontSizeStep: "big" }).fontSizeStep, 0);
	assert.equal(sanitizeLearnPaliProgress({ fontSizeStep: 500 }).fontSizeStep, MAX_FONT_SIZE_STEP);

	// Sync keeps the device's own readability setting.
	const merged = mergeLearnPaliProgress(larger, { ...larger, fontSizeStep: 1 }, NOW);
	assert.equal(merged.fontSizeStep, 2);
});

test("legacy grammar views sanitize back to the path", () => {
	const sanitized = sanitizeLearnPaliProgress({ activeView: "grammar" });
	assert.equal(sanitized.activeView, "path");
});

test("a dropped or added final ṁ changes the form and fails", () => {
	const plural = {
		kind: "cloze" as const,
		answers: ["dukkhā"],
		display: "dukkhā",
	} as Parameters<typeof isItemCorrect>[0];
	assert.equal(isItemCorrect(plural, "dukkhaṁ"), false);
	assert.equal(isItemCorrect(plural, "dukkha"), true);
});

test("mixed review always includes typed recall, first", () => {
	for (const seed of SEEDS) {
		const items = reviewItems(seed.items, { mixed: true, reviewCount: 1 });
		assert.equal(items.length, 2);
		assert.equal(items[0].kind, "cloze");
	}
});

test("answer choices are shuffled without losing any", () => {
	const item = SEEDS[0].items[0];
	const order = choiceOrder(item, () => 0);
	assert.equal(order.length, 4);
	assert.notEqual(order[0], "a");
	assert.deepEqual([...order].sort(), ["a", "b", "c", "d"]);
});

test("commas, hyphens and spaces between words never make an answer wrong", () => {
	const line = "seyyathidaṁ kāmataṇhā, bhavataṇhā, vibhavataṇhā";
	const recall: LearnPaliItem = { ...cloze, id: "test-line", kind: "recall", line, passage: line } as unknown as LearnPaliItem;
	for (const typed of [
		"seyyathidaṁ, kāmataṇhā bhavataṇhā vibhavataṇhā",
		"seyyathidam - kama-tanha – bhava-tanha; vibhavatanha.",
		"seyyathidaṁ,kāmataṇhā,bhavataṇhā…vibhavataṇhā",
	]) assert.equal(isItemCorrect(recall, typed), true, typed);
	const words = { ...cloze, answers: ["ariyo aṭṭhaṅgiko maggo"], wordBank: undefined } as LearnPaliItem;
	for (const typed of ["ariyo, aṭṭhaṅgiko maggo", "ariyo-atthangiko-maggo", "ariyo aṭṭhaṅgiko, maggo."])
		assert.equal(isItemCorrect(words, typed), true, typed);
	assert.equal(isItemCorrect(words, "-, ."), false);
	assert.equal(isItemCorrect(recall, "seyatthidaṁ, kāmataṇhā, bhavataṇhā, vibhavataṇhā"), false);
	const shown = answerLine(recall, "seyatthidaṁ, kāmataṇhā, bhavataṇhā, vibhavataṇhā");
	assert.match(shown, /“at” should be “ya”/);
	assert.doesNotMatch(shown, /,\s*<\/span>|,\./, "the comma isn’t shown as part of the mistake");
});
