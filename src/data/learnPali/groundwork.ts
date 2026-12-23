/**
 * What a passage takes for granted, by passage id, as course.json has it. Only the
 * passages on the site are here, because the whole course is too big to send to the
 * page. What a passage deepens is in unlocks.json, with the other rules.
 */
export type Groundwork = {
	/** Passages whose words come back in this one. They are learned first. */
	wordsFrom?: string[];
	/** Grammar guides it uses. One may still be unread, because it opens the lesson. */
	guides: string[];
};

export const GROUNDWORK: Record<string, Groundwork> = {
	"dukkha-in-brief": { guides: ["gender-nominative"] },
	"eightfold-path": { guides: ["gender-nominative", "agreement-plurals"] },
	"craving-arising": { wordsFrom: ["dukkha-in-brief"], guides: ["gender-nominative", "compounds"] },
	"cessation-truth": { wordsFrom: ["craving-arising"], guides: ["gender-nominative", "compounds"] },
	"aggregates-not-self": { guides: ["gender-nominative", "verbs-moods", "indeclinables-frames"] },
};
