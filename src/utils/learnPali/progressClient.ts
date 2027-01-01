import { combineProgress } from "./combine";
import { recordEarned } from "./earned";
import { savedPrefix, testerHeaders } from "./tester";
import { isPlain, type Extra } from "./unrecognized";
import {
	mergeLearnPaliProgress,
	sanitizeLearnPaliProgress,
	type LearnPaliProgress,
} from "./progress";

export const LEARN_PALI_PROGRESS_KEY = `${savedPrefix}progress-v1`;
export const LEARN_PALI_API = "/api/learning/learn-pali";

function storage(): Storage | null {
	if (typeof localStorage === "undefined") return null;
	try {
		return localStorage;
	} catch {
		return null;
	}
}

/**
 * A copy of every save, under a key that versions before `keepsAll` never touch. When
 * one of them has saved since, in an old tab or after a rollback, what it dropped
 * comes back from here. It also stands in for a save that is damaged.
 */
export const COPY_KEY = `${savedPrefix}progress-copy-v1`;

/** The saved text as this page last read or wrote it. Another text means that another tab saved. */
let seenText: string | null = null;
/** The progress it stood for, as text. */
let seenAs: string | null = null;

/** Saved text that nothing can be read from is kept here, beside the progress, and never written over. */
export const DAMAGED_KEYS = [1, 2, 3].map((number) => `${savedPrefix}damaged-${number}`);

/** What was saved, or null when the text is damaged. */
function rawIn(text: string): Extra | null {
	try {
		const raw: unknown = JSON.parse(text);
		return isPlain(raw) && (raw.seeds === undefined || isPlain(raw.seeds)) ? raw : null;
	} catch {
		return null;
	}
}

function progressIn(text: string | null, now: number): LearnPaliProgress {
	return sanitizeLearnPaliProgress(text ? rawIn(text) : null, now);
}

/** The progress that saved text stands for, with whatever only the copy still has. */
function progressFrom(text: string | null, now: number): LearnPaliProgress {
	const raw = text ? rawIn(text) : null;
	if (!text || raw?.keepsAll === true) return sanitizeLearnPaliProgress(raw, now);
	const copyText = readText(COPY_KEY);
	const copy = copyText ? rawIn(copyText) : null;
	if (!raw || !copy) return sanitizeLearnPaliProgress(raw ?? copy, now);
	return { ...mergeLearnPaliProgress(raw, copy, now), pendingSync: true };
}

/** Puts damaged text aside before anything is saved over it. False when there is no room for it. */
function keepDamaged(text: string | null): boolean {
	if (!text || rawIn(text)) return true;
	try {
		const store = storage();
		if (DAMAGED_KEYS.some((key) => store?.getItem(key) === text)) return true;
		const free = DAMAGED_KEYS.find((key) => store?.getItem(key) === null);
		// After three, the first ones matter most.
		if (free) store?.setItem(free, text);
		return true;
	} catch {
		return false;
	}
}

let isSaved = true;
/** Whether the last change was saved on this device. It isn't when the storage is full or blocked. */
export const isSavedHere = (): boolean => isSaved;

function readText(key: string = LEARN_PALI_PROGRESS_KEY): string | null {
	try {
		return storage()?.getItem(key) ?? null;
	} catch {
		return null;
	}
}

/** `mine` with what another tab saved since, or null when none did. */
function withOtherTabs(mine: LearnPaliProgress, text: string | null, now: number): LearnPaliProgress | null {
	if (!text || text === seenText || !rawIn(text)) return null;
	return combineProgress(progressIn(seenAs, now), mine, progressFrom(text, now), now);
}

export function readLocalLearnPaliProgress(
	now: number = Date.now(),
): LearnPaliProgress {
	seenText = readText();
	keepDamaged(seenText);
	const progress = progressFrom(seenText, now);
	seenAs = JSON.stringify(progress);
	const earned = withEarned(progress, now);
	return earned === progress ? progress : saveLocalLearnPaliProgress(earned, now);
}

function drop(key: string): void {
	try {
		storage()?.removeItem(key);
	} catch {
		/* Blocked. */
	}
}

/** Whether it was saved. The copy makes room for the progress itself. */
function put(key: string, text: string): boolean {
	for (const makeRoom of [false, true]) {
		if (makeRoom && key !== COPY_KEY) drop(COPY_KEY);
		try {
			const store = storage();
			store?.setItem(key, text);
			return Boolean(store);
		} catch {
			/* Full or blocked. Progress still lives in memory for this visit, and the page says so. */
		}
	}
	return false;
}

/** Saves, together with what other tabs saved since. Gives back what is saved now. */
export function writeLocalLearnPaliProgress(
	progress: LearnPaliProgress,
	now: number = Date.now(),
): LearnPaliProgress {
	const text = readText();
	const joined = withOtherTabs(progress, text, now);
	// What the other tab saved may not have been sent to the account yet.
	let next = joined ? { ...joined, pendingSync: progress.pendingSync || progressFrom(text, now).pendingSync } : progress;
	const earned = withEarned(next, now);
	// The account needs a new record too.
	if (earned !== next) next = { ...earned, pendingSync: true };
	const nextText = JSON.stringify(next);
	isSaved = keepDamaged(text) && put(LEARN_PALI_PROGRESS_KEY, nextText);
	if (isSaved) {
		seenText = seenAs = nextText;
		// An outdated copy is worse than none.
		if (!put(COPY_KEY, nextText)) drop(COPY_KEY);
	}
	return next;
}

/** Save a local mutation and mark it for the next optional account sync. */
export function saveLocalLearnPaliProgress(
	progress: LearnPaliProgress,
	now: number = Date.now(),
): LearnPaliProgress {
	return writeLocalLearnPaliProgress({ ...progress, pendingSync: true }, now);
}

/** On other hosts the rules may be drafts, and what they give must not reach anyone's real progress. */
function withEarned(progress: LearnPaliProgress, now: number): LearnPaliProgress {
	const isRealSite =
		import.meta.env?.PROD === true && window.location.host.replace("www.", "") === new URL(import.meta.env.SITE).host.replace("www.", "");
	return isRealSite ? recordEarned(progress, now) : progress;
}

/** Tells this page what another tab saved. It never saves, so that two tabs can't answer each other forever. */
export function watchOtherTabs(current: () => LearnPaliProgress, show: (next: LearnPaliProgress) => void): void {
	window.addEventListener("storage", ({ key }) => {
		if (key !== LEARN_PALI_PROGRESS_KEY) return;
		const text = readText();
		const next = withOtherTabs(current(), text, Date.now());
		if (!next) return;
		seenText = text;
		seenAs = JSON.stringify(progressFrom(text, Date.now()));
		show(next);
	});
}

export type LearnPaliSyncResult = {
	signedIn: boolean;
	synced: boolean;
	error?: boolean;
	/** The account has no room for it, so trying again doesn't help. What it had is still there. */
	isTooLarge?: boolean;
};

type ApiPayload = {
	success?: boolean;
	signedIn?: boolean;
	progress?: unknown;
};

async function readPayload(response: Response): Promise<ApiPayload | null> {
	if (!response.ok) return null;
	try {
		return (await response.json()) as ApiPayload;
	} catch {
		return null;
	}
}

const recordIn = (data: ApiPayload): unknown => (data.progress && typeof data.progress === "object" ? data.progress : null);

let running: Promise<LearnPaliSyncResult> | null = null;

/**
 * Optional signed-in sync. Local progress always wins as the source of truth
 * for this device; the server merge only ever adds progress.
 *
 * The learner goes on while this runs, so the page's progress is read again after
 * every answer, and `show` gets that together with what the account had.
 */
export function syncLearnPaliProgress(
	current: () => LearnPaliProgress,
	show: (next: LearnPaliProgress) => void,
	now: number = Date.now(),
): Promise<LearnPaliSyncResult> {
	running ??= sync(current, show, now).finally(() => {
		running = null;
	});
	return running;
}

async function sync(
	current: () => LearnPaliProgress,
	show: (next: LearnPaliProgress) => void,
	now: number,
): Promise<LearnPaliSyncResult> {
	/** What the account has, once it is known. */
	let remote: unknown = null;
	const joined = () => (remote ? mergeLearnPaliProgress(current(), remote, now) : current());
	const failed = (signedIn: boolean): LearnPaliSyncResult => {
		if (remote) show(writeLocalLearnPaliProgress(joined(), now));
		return { signedIn, synced: false, error: true };
	};
	try {
		const data = await readPayload(await fetch(LEARN_PALI_API, { credentials: "same-origin", headers: testerHeaders() }));
		if (!data?.success || !data.signedIn) return { signedIn: false, synced: false };
		remote = recordIn(data);

		// Whatever changes while the account saves is sent in the next round.
		let sent: LearnPaliProgress | null = null;
		while (current().pendingSync && current() !== sent) {
			sent = current();
			const response = await fetch(LEARN_PALI_API, {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json", ...testerHeaders() },
				body: JSON.stringify({ progress: joined() }),
			});
			if (response.status === 413) return { ...failed(true), isTooLarge: true };
			const answer = await readPayload(response);
			if (!answer?.success || !answer.signedIn) return failed(true);
			remote = recordIn(answer) ?? remote;
		}
		show(writeLocalLearnPaliProgress({ ...joined(), pendingSync: false, lastSyncedAt: now }, now));
		return { signedIn: true, synced: true };
	} catch {
		return failed(false);
	}
}
