/**
 * Trying out the groves that are still being written, in development only. It has its
 * own copy of the progress, as if the Deer Park were finished. The learner's own
 * progress is only read, and nothing is sent to the account.
 */
import { QUESTS } from "../../data/learnPali/quests";
import type { LearnPaliProgress, SeedProgress } from "./progress";
import { STAGES, atStage, type StageId } from "./groveStages";
import { emptyLearnPaliProgress, sanitizeLearnPaliProgress } from "./progress";
import {
	isSavedHere,
	LEARN_PALI_PROGRESS_KEY,
	readLocalLearnPaliProgress,
	saveLocalLearnPaliProgress,
	syncLearnPaliProgress,
	watchOtherTabs,
} from "./progressClient";
import { DAY_MS, newMemory } from "./memory";

const TRIAL_KEY = "learn-pali-trial-v1";

/** The learner's own progress, with the core and the quest of the Deer Park done if they are not. */
export function trialFrom(own: LearnPaliProgress, now: number): LearnPaliProgress {
	const at = now - 7 * DAY_MS;
	const known: SeedProgress = {
		plantedAt: at,
		learnedAt: at,
		dueAt: now + 7 * DAY_MS,
		recalls: 2,
		countedAt: null,
		memory: newMemory(),
		lastReviewedAt: null,
		lastIndependentAt: null,
		reviewCount: 2,
		independentCount: 2,
		hintedCount: 0,
		wrongCount: 0,
	};
	const core = QUESTS["deer-park"].needs.map((id) => {
		const seed = own.seeds[id];
		return [id, seed?.learnedAt === undefined ? known : seed] as const;
	});
	const { grove } = own;
	return {
		...own,
		seeds: { ...own.seeds, ...Object.fromEntries(core) },
		grove: {
			...grove,
			ground: { "deer-park": 0, ...grove.ground },
			tasks: { "deer-park": at, ...grove.tasks },
			quests: { "deer-park": at, ...grove.quests },
		},
	};
}

/** Only looks: reading the learner's own progress in the usual way may also mend it. */
function savedUnder(key: string): unknown {
	try {
		return JSON.parse(localStorage.getItem(key) ?? "null");
	} catch {
		return null;
	}
}

/** The later stage that the address asks for, such as `?groves&stage=full`, or null for the trial itself. */
export function stageAsked(): StageId | null {
	if (typeof location === "undefined") return null;
	const asked = new URLSearchParams(location.search).get("stage");
	return STAGES.find(({ id }) => id === asked)?.id ?? null;
}

function readTrial(): LearnPaliProgress {
	const now = Date.now();
	const stage = stageAsked();
	if (stage) return atStage(trialFrom(emptyLearnPaliProgress(), now), stage, now);
	const saved = savedUnder(TRIAL_KEY);
	if (saved) return sanitizeLearnPaliProgress(saved, now);
	return trialFrom(sanitizeLearnPaliProgress(savedUnder(LEARN_PALI_PROGRESS_KEY), now), now);
}

function saveTrial(progress: LearnPaliProgress): LearnPaliProgress {
	// A stage is only for looking at.
	if (stageAsked()) return progress;
	try {
		localStorage.setItem(TRIAL_KEY, JSON.stringify(progress));
	} catch {
		// Without storage, the trial lasts until the page closes.
	}
	return progress;
}

type ProgressStore = {
	read: typeof readLocalLearnPaliProgress;
	save: typeof saveLocalLearnPaliProgress;
	sync: typeof syncLearnPaliProgress;
	/** Follows what other tabs save. */
	watch: typeof watchOtherTabs;
	isSaved: typeof isSavedHere;
};

/** Where the page keeps what was learned. */
export const progressStore = (isTrial: boolean): ProgressStore =>
	isTrial
		? {
				read: readTrial,
				save: saveTrial,
				sync: async () => ({ signedIn: true, synced: true }),
				watch: () => {},
				isSaved: () => true,
			}
		: {
				read: readLocalLearnPaliProgress,
				save: saveLocalLearnPaliProgress,
				sync: syncLearnPaliProgress,
				watch: watchOtherTabs,
				isSaved: isSavedHere,
			};
