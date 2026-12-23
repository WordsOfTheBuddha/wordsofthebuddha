import type { LearnPaliProgress } from "../../utils/learnPali/progress";

/**
 * Grove species and milestone manifest.
 *
 * Everything in the grove is a pure, additive projection of existing
 * LearnPaliProgress metrics — no separate currency, nothing wilts or decays.
 */

export type GroveSpecies = "bodhi" | "sala" | "bamboo" | "lotus" | "evergreen";

export const SEED_SPECIES: Record<string, GroveSpecies> = {
	// Main clearing — core Field 1 (Dukkha) seeds.
	"dukkha-in-brief": "bodhi",
	"craving-arising": "sala",
	"cessation-truth": "bodhi",
	"eightfold-path": "sala",
	"aggregates-not-self": "bodhi",
	"three-characteristics": "sala",
	// Sati glade — upright, calm bamboo.
	anapanassati: "bamboo",
	upasamanussati: "bamboo",
	// Mettā glade — lotus & blossoming presence.
	"metta-verse": "lotus",
	"metta-mother": "lotus",
	// Appamāda glade — steady evergreen silhouettes.
	"appamada-deathless": "evergreen",
	"appamada-nibbana": "evergreen",
};

export type GroveMilestoneId =
	| "border-saplings"
	| "wildflowers"
	| "stepping-stones"
	| "understory"
	| "lanterns"
	| "footbridge"
	| "bench"
	| "lotus-pads"
	| "canopy-trees";

export type GroveMilestone = {
	id: GroveMilestoneId;
	label: string;
	requirement: string;
	isUnlocked: (stats: GroveStats) => boolean;
};

export type GroveStats = {
	plantedCount: number;
	grownCount: number;
	evergreenCount: number;
	drops: number;
	rainTilesFound: number;
	daysVisited: number;
	guidesViewed: number;
};

export function groveStatsFromProgress(progress: LearnPaliProgress): GroveStats {
	const seeds = Object.values(progress.seeds);
	const plantedCount = seeds.length;
	const grownCount = seeds.filter((seed) => seed.recalls >= 1).length;
	const evergreenCount = seeds.filter((seed) => seed.recalls >= 6).length;
	const guidesViewed = Object.values(progress.grammarGuides).filter(
		(guide) => guide.viewed,
	).length;
	return {
		plantedCount,
		grownCount,
		evergreenCount,
		drops: progress.drops,
		rainTilesFound: progress.hiddenBonusFound,
		daysVisited: progress.days.length,
		guidesViewed,
	};
}

export const GROVE_MILESTONES: GroveMilestone[] = [
	{
		id: "border-saplings",
		label: "Border saplings",
		requirement: "Plant your first seed",
		isUnlocked: (s) => s.plantedCount >= 1,
	},
	{
		id: "wildflowers",
		label: "First wildflowers",
		requirement: "Grow 1 seed to sprout or beyond",
		isUnlocked: (s) => s.grownCount >= 1,
	},
	{
		id: "stepping-stones",
		label: "Stepping-stone path",
		requirement: "Plant 2 seeds or gather 40 raindrops",
		isUnlocked: (s) => s.plantedCount >= 2 || s.drops >= 40,
	},
	{
		id: "lanterns",
		label: "Stone garden lanterns",
		requirement: "View a grammar guide or visit on 2 days",
		isUnlocked: (s) => s.guidesViewed >= 1 || s.daysVisited >= 2,
	},
	{
		id: "footbridge",
		label: "Wooden footbridge",
		requirement: "Find a rain tile or gather 60 raindrops",
		isUnlocked: (s) => s.rainTilesFound >= 1 || s.drops >= 60,
	},
	{
		id: "understory",
		label: "Shade bushes",
		requirement: "Plant 3 seeds",
		isUnlocked: (s) => s.plantedCount >= 3,
	},
	{
		id: "bench",
		label: "Meditation bench",
		requirement: "Visit on 2 days or grow 3 seeds",
		isUnlocked: (s) => s.daysVisited >= 2 || s.grownCount >= 3,
	},
	{
		id: "lotus-pads",
		label: "Pond lotus blooms",
		requirement: "Gather 100 raindrops or reach evergreen",
		isUnlocked: (s) => s.drops >= 100 || s.evergreenCount >= 1,
	},
	{
		id: "canopy-trees",
		label: "Full canopy border",
		requirement: "Plant all 6 core seeds in Grove 1",
		isUnlocked: (s) => s.plantedCount >= 6,
	},
];

export function evaluateGroveMilestones(progress: LearnPaliProgress): {
	stats: GroveStats;
	unlocked: Set<GroveMilestoneId>;
	next: GroveMilestone | null;
} {
	const stats = groveStatsFromProgress(progress);
	const unlocked = new Set<GroveMilestoneId>();
	let next: GroveMilestone | null = null;
	for (const milestone of GROVE_MILESTONES) {
		if (milestone.isUnlocked(stats)) {
			unlocked.add(milestone.id);
		} else if (!next) {
			next = milestone;
		}
	}
	return { stats, unlocked, next };
}
