/**
 * What the beta test records about a tester who agreed to it. The page sends one
 * record for each visit, and sends the whole of it again as it grows.
 * Nothing that a tester writes or says in an answer is in it.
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
};

const most = { runs: 60, seeds: 30, guides: 40, errors: 10 };

const isRecord = (raw: unknown): raw is Record<string, unknown> => Boolean(raw) && typeof raw === "object" && !Array.isArray(raw);
const text = (raw: unknown, length: number) => (typeof raw === "string" ? raw.slice(0, length) : "");
const idIn = (raw: unknown) => (typeof raw === "string" && /^[\w.-]{1,64}$/.test(raw) ? raw : null);
const count = (raw: unknown, limit: number) =>
	typeof raw === "number" && Number.isFinite(raw) ? Math.min(limit, Math.max(0, Math.round(raw))) : 0;
const list = (raw: unknown, limit: number): unknown[] => (Array.isArray(raw) ? raw.slice(-limit) : []);
const ids = (raw: unknown, limit: number) => list(raw, limit).map(idIn).filter((id): id is string => id !== null);

export const isCode = (raw: unknown): raw is string => typeof raw === "string" && /^[\w-]{12}$/.test(raw);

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
