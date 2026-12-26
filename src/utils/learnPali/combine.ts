/** Joins the changes that two open pages, or a page and the account, made to the same saved progress. */
import { mergeLearnPaliProgress, sanitizeLearnPaliProgress, type LearnPaliProgress } from "./progress";
import { isPlain, type Extra } from "./unrecognized";

function isSame(a: unknown, b: unknown): boolean {
	if (Object.is(a, b)) return true;
	if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((one, i) => isSame(one, b[i]));
	if (!isPlain(a) || !isPlain(b)) return false;
	const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
	return [...keys].every((key) => isSame(a[key], b[key]));
}

/** Where each entry is its own: one that only one side changed, or took away, is as that side has it. */
const isMap = (path: string) =>
	/^(|seeds|grammarGuides|grammarRules|vocabulary|words|grove|grove\.trees|grove\.things(\.[^.]+)?)$/.test(path);

function pick(before: unknown, mine: unknown, theirs: unknown, merged: unknown, path = ""): unknown {
	if (isSame(mine, theirs) || isSame(theirs, before)) return mine;
	if (isSame(mine, before)) return theirs;
	if (!isMap(path) || !isPlain(mine) || !isPlain(theirs)) return merged;
	const at = (value: unknown, key: string) => (isPlain(value) && Object.hasOwn(value, key) ? value[key] : undefined);
	const out: Extra = {};
	for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
		const one = pick(at(before, key), mine[key], theirs[key], at(merged, key), path ? `${path}.${key}` : key);
		if (one !== undefined) out[key] = one;
	}
	return out;
}

/**
 * `before` is what both sides began with. What one side changed is taken from there,
 * also when it took something away. What both changed is merged as between two devices.
 */
export function combineProgress(
	before: LearnPaliProgress,
	mine: LearnPaliProgress,
	theirs: LearnPaliProgress,
	now: number = Date.now(),
): LearnPaliProgress {
	const merged = mergeLearnPaliProgress(mine, theirs, now);
	const both = (count: "lessonsCompleted" | "reviewsCompleted") =>
		Math.max(merged[count], mine[count] + theirs[count] - before[count]);
	return sanitizeLearnPaliProgress(
		{
			...(pick(before, mine, theirs, merged) as LearnPaliProgress),
			lessonsCompleted: both("lessonsCompleted"),
			reviewsCompleted: both("reviewsCompleted"),
		},
		now,
	);
}
