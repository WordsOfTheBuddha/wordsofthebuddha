import { GAYA_GROUNDWORK } from "./gayaPlace";
import { KESAMUTTA_GROUNDWORK } from "./kesamuttaPlace";
/**
 * What a passage takes for granted, by passage id, as course.json has it. Only the
 * passages on the site are here, because the whole course is too big to send to the
 * page. What a passage deepens is in unlocks.json, with the other rules.
 */
export type Groundwork = {
	/** Passages whose words come back in this one. They are learned first. */
	wordsFrom?: string[];
	/** Grammar guides it uses. The lesson opens with one of them, and none has to be finished first. */
	guides: string[];
};

export const GROUNDWORK: Record<string, Groundwork> = {
	...KESAMUTTA_GROUNDWORK,
	...GAYA_GROUNDWORK,
	"dukkha-in-brief": { guides: ["gender-nominative"] },
	"eightfold-path": { guides: ["gender-nominative", "agreement-plurals"] },
	"dukkha-truth": { wordsFrom: ["dukkha-in-brief"], guides: ["gender-nominative", "small-words"] },
	"path-truth": { wordsFrom: ["cessation-truth", "eightfold-path"], guides: ["gender-nominative", "compounds"] },
	"craving-arising": { wordsFrom: ["dukkha-in-brief"], guides: ["gender-nominative", "compounds"] },
	"cessation-truth": { wordsFrom: ["craving-arising"], guides: ["gender-nominative", "compounds"] },
	"aggregates-not-self": { guides: ["gender-nominative", "verbs-moods", "indeclinables-frames"] },
	"the-deathless": { guides: ["i-we-future", "small-words"] },
	"noble-search": { guides: ["compounds", "having-done"] },
	"not-mine": { wordsFrom: ["aggregates-not-self"], guides: ["i-we-future", "indeclinables-frames"] },
	"second-dart": { wordsFrom: ["dukkha-in-brief"], guides: ["gender-nominative", "verbs-moods"] },
	"desire-the-root": { guides: ["gender-nominative"] },
	"feeding-the-fire": { wordsFrom: ["craving-arising"], guides: ["case-endings", "verbs-moods"] },
	"what-kondanna-saw": { wordsFrom: ["craving-arising", "cessation-truth"], guides: ["compounds", "who-that"] },
	"nibbana-you-can-see": { wordsFrom: ["cessation-truth"], guides: ["gender-nominative", "agreement-plurals", "case-endings"] },
	"putting-down-the-burden": { wordsFrom: ["dukkha-in-brief"], guides: ["agreement-plurals", "compounds"] },
	"good-friends": { wordsFrom: ["eightfold-path"], guides: ["compounds", "indeclinables-frames"] },
	"what-you-often-think": { guides: ["verbs-moods", "indeclinables-frames"] },
	"maras-snare": { guides: ["from-because"] },
	"craving-and-sorrow": { wordsFrom: ["craving-arising"], guides: ["case-endings", "one-ending-several-jobs", "verbs-moods"] },
	"foremost-path": { wordsFrom: ["cessation-truth", "eightfold-path"], guides: ["gender-nominative", "case-endings"] },
	"safe-refuge": { wordsFrom: ["craving-arising", "cessation-truth", "eightfold-path"], guides: ["case-endings", "verbs-moods"] },
};
