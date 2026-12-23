/** How many checks one person, and everyone together, may use in a day. */
export type Limits = { own: number; all: number };

/**
 * A busy day of recall is about ten passages, some said twice. The total is
 * there so that the cost can never run away: about $1 at a quarter of a cent each.
 */
export const LEARNERS: Limits = { own: 20, all: 400 };
/** Trying it on the homepage without an account. It has its own total, about 10 cents, so it never uses up the learners' checks. */
export const VISITORS: Limits = { own: 3, all: 60 };

/** The one short passage that visitors can say, and how long they may take. */
export const VISITOR_PASSAGE = "dukkha-in-brief";
export const VISITOR_SECONDS = 20;
/** How long the server waits for a visitor’s check, in milliseconds. Most take 3 to 5 seconds. */
export const VISITOR_WAIT = 18_000;

export type Used = { own: number; all: number };

export const leftOf = (used: Used, limits: Limits): number => Math.max(0, Math.min(limits.own - used.own, limits.all - used.all));
