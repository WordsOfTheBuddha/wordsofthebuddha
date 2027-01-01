/**
 * What the beta test records about a tester who agreed to it. The page sends one
 * record for each visit, and sends the whole of it again as it grows.
 * Nothing that a tester writes or says in an answer is in it. Their progress in the
 * course is kept beside it, as an account would keep it.
 */
import { sanitizeDayKey } from "../learningActivity";

export const BETA_DAYS = 14;
/** Records go this many days after someone's test ends. The banner and the privacy page say so. */
export const KEEP_DAYS = 60;
/** An invitation nobody used goes after this many days. */
export const UNUSED_DAYS = 90;
export const DAY = 86_400_000;

export const MODES = ["lesson", "review", "practise", "recite", "tasks", "quest", "reading"] as const;
export type Mode = (typeof MODES)[number];

/** One lesson, recall or other round of questions. */
export type Run = {
	mode: Mode;
	/** The passages, by id. */
	seeds: string[];
	step: string | null;
	startedAt: number;
	/** When it was last on screen. */
	seenAt: number;
	isDone: boolean;
	/** How far it came: the screen, and the question when there was one. */
	phase: string;
	question: number;
	of: number;
	/** First tries: right without help, right with a hint, and wrong. */
	right: number;
	hinted: number;
	missed: number;
};

export type Visit = {
	id: string;
	/** Goes up with each change, so that a late, older copy never replaces a newer one. */
	seq: number;
	/** The day on the tester's own clock. */
	day: string;
	startedAt: number;
	seenAt: number;
	activeSeconds: number;
	device: "phone" | "tablet" | "computer";
	/** The version of the site. */
	version: string;
	runs: Run[];
	words: { right: number; missed: number };
	guides: string[];
	errors: string[];
};

export type Tester = {
	code: string;
	/** What the inviter calls this person. Only the results page shows it. */
	name: string;
	createdAt: number;
	joinedAt: number | null;
	until: number | null;
	leftAt: number | null;
	deleteAfter: number;
	/** One for each time it was asked, oldest first. */
	ratings?: Rating[];
};

const most = { runs: 60, seeds: 30, guides: 40, errors: 10 };

const isRecord = (raw: unknown): raw is Record<string, unknown> => Boolean(raw) && typeof raw === "object" && !Array.isArray(raw);
const text = (raw: unknown, length: number) => (typeof raw === "string" ? raw.slice(0, length) : "");
const idIn = (raw: unknown) => (typeof raw === "string" && /^[\w.-]{1,64}$/.test(raw) ? raw : null);
const count = (raw: unknown, limit: number) =>
	typeof raw === "number" && Number.isFinite(raw) ? Math.min(limit, Math.max(0, Math.round(raw))) : 0;
const list = (raw: unknown, limit: number): unknown[] => (Array.isArray(raw) ? raw.slice(-limit) : []);
const ids = (raw: unknown, limit: number) => list(raw, limit).map(idIn).filter((id): id is string => id !== null);

/** Letters and digits that are hard to mix up, in three groups: k7qm-x2vb-9tzd. */
export const CODE_LETTERS = "23456789abcdefghjkmnpqrstuvwxyz";
const CODE = /^[2-9a-hjkmnp-z]{4}(-[2-9a-hjkmnp-z]{4}){2}$/;
export const isCode = (raw: unknown): raw is string => typeof raw === "string" && CODE.test(raw);

/** The code in what someone typed or pasted, which may be the whole link. */
export function codeIn(raw: unknown): string | null {
	if (typeof raw !== "string") return null;
	const last = raw.trim().replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop() ?? "";
	const code = last.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^(.{4})(.{4})(.{4})$/, "$1-$2-$3");
	return isCode(code) ? code : null;
}

/** When a rating is asked for: about day 3, about day 7, and at the end. 0 is one given before that. */
export type Slot = 0 | 1 | 2 | 3;
const ASKED_FROM = [3, 7, 12];
export const MOST_NOTE = 2000;

/** "How likely are you to recommend this course?", from 0 to 10. Null when the person chose not to say. */
export type Rating = { slot: Slot; score: number | null; note: string; at: number };

export function slotAt({ joinedAt, leftAt, until }: Tester, now: number): Slot {
	if (joinedAt === null) return 0;
	if (leftAt !== null || (until !== null && now >= until)) return 3;
	return ASKED_FROM.filter((day) => now - joinedAt >= day * DAY).length as Slot;
}

export const ratingNow = (tester: Tester, now: number): Rating | undefined =>
	tester.ratings?.find(({ slot }) => slot === slotAt(tester, now));

/** Each time is asked once, also when the answer was "Not now". */
export const isRatingDue = (tester: Tester, now: number): boolean => slotAt(tester, now) > 0 && !ratingNow(tester, now);

/** Null when it isn't a whole number from 0 to 10. */
export function scoreIn(raw: unknown): number | null {
	const score = typeof raw === "string" && /^\d{1,2}$/.test(raw) ? Number(raw) : raw;
	return typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= 10 ? score : null;
}

/** The net promoter score: the share of 9s and 10s less the share of 0 to 6, from -100 to 100. */
export const netPromoters = (scores: number[]): number | null =>
	scores.length ? Math.round((100 * (scores.filter((score) => score >= 9).length - scores.filter((score) => score <= 6).length)) / scores.length) : null;

function runIn(raw: unknown, last: number): Run | null {
	if (!isRecord(raw) || !MODES.includes(raw.mode as Mode)) return null;
	return {
		mode: raw.mode as Mode,
		seeds: ids(raw.seeds, most.seeds),
		step: idIn(raw.step),
		startedAt: count(raw.startedAt, last),
		seenAt: count(raw.seenAt, last),
		isDone: raw.isDone === true,
		phase: idIn(raw.phase) ?? "",
		question: count(raw.question, 999),
		of: count(raw.of, 999),
		right: count(raw.right, 999),
		hinted: count(raw.hinted, 999),
		missed: count(raw.missed, 999),
	};
}

/** Only the fields above, each of a limited size, whatever was sent. Null when it isn't a visit. */
export function visitIn(raw: unknown, now: number): Visit | null {
	if (!isRecord(raw)) return null;
	const id = idIn(raw.id);
	const day = sanitizeDayKey(raw.day);
	const last = now + DAY;
	if (!id || !day || typeof raw.startedAt !== "number" || raw.startedAt < now - 30 * DAY || raw.startedAt > last) return null;
	const words = isRecord(raw.words) ? raw.words : {};
	const device = raw.device === "phone" || raw.device === "tablet" ? raw.device : "computer";
	return {
		id,
		seq: count(raw.seq, 1_000_000),
		day,
		startedAt: count(raw.startedAt, last),
		seenAt: count(raw.seenAt, last),
		activeSeconds: count(raw.activeSeconds, 86_400),
		device,
		version: text(raw.version, 40),
		runs: list(raw.runs, most.runs).map((run) => runIn(run, last)).filter((run): run is Run => run !== null),
		words: { right: count(words.right, 9999), missed: count(words.missed, 9999) },
		guides: ids(raw.guides, most.guides),
		errors: list(raw.errors, most.errors).map((error) => text(error, 300)).filter(Boolean),
	};
}

export const isTesting = ({ joinedAt, leftAt, until }: Tester, now: number): boolean =>
	joinedAt !== null && leftAt === null && until !== null && now < until;

/** Each tester's use, added up for the results page. */
export function summaryOf(visits: Visit[]) {
	const runs = visits.flatMap((visit) => visit.runs);
	const recalls = runs.filter(({ mode }) => mode === "review");
	const add = (of: Run[], key: "right" | "hinted" | "missed") => of.reduce((sum, run) => sum + run[key], 0);
	const byDay = new Map<string, number>();
	for (const { day, activeSeconds } of visits) byDay.set(day, (byDay.get(day) ?? 0) + activeSeconds);
	return {
		/** Active seconds on each day the course was opened. */
		byDay,
		activeSeconds: visits.reduce((sum, visit) => sum + visit.activeSeconds, 0),
		practised: new Set(visits.filter((visit) => visit.words.right + visit.words.missed > 0 || visit.runs.some((run) => run.isDone)).map(({ day }) => day)).size,
		started: runs.length,
		done: runs.filter((run) => run.isDone).length,
		unfinished: runs.filter((run) => !run.isDone),
		recalled: { right: add(recalls, "right"), hinted: add(recalls, "hinted"), missed: add(recalls, "missed") },
		errors: visits.flatMap((visit) => visit.errors),
		seenAt: Math.max(0, ...visits.map((visit) => visit.seenAt)),
	};
}
