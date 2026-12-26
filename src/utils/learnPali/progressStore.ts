/** What the server saves for a learner. It is apart from the database, so that it can be tested. */
import { mergeLearnPaliProgress, sanitizeLearnPaliProgress, type LearnPaliProgress } from "./progress";

/** The database holds up to 1 MiB in one record. */
export const MOST_BYTES = 900_000;

/**
 * Both records are cleaned, so only well-formed progress of a limited size is stored,
 * whatever was sent. Null means that there would be too much of it.
 */
export function progressToStore(incoming: unknown, stored: unknown, now: number): LearnPaliProgress | null {
	const merged = stored ? mergeLearnPaliProgress(incoming, stored, now) : sanitizeLearnPaliProgress(incoming, now);
	const next: LearnPaliProgress = { ...merged, pendingSync: false };
	return new TextEncoder().encode(JSON.stringify(next)).length <= MOST_BYTES ? next : null;
}
