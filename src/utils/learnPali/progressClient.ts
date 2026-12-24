import { combineProgress } from "./combine";
import {
	mergeLearnPaliProgress,
	sanitizeLearnPaliProgress,
	type LearnPaliProgress,
} from "./progress";

export const LEARN_PALI_PROGRESS_KEY = "learn-pali-progress-v1";
export const LEARN_PALI_API = "/api/learning/learn-pali";

function storage(): Storage | null {
	if (typeof localStorage === "undefined") return null;
	try {
		return localStorage;
	} catch {
		return null;
	}
}

/** The saved text as this page last read or wrote it. Another text means that another tab saved. */
let seenText: string | null = null;

function progressIn(text: string | null, now: number): LearnPaliProgress {
	try {
		return sanitizeLearnPaliProgress(text ? JSON.parse(text) : null, now);
	} catch {
		return sanitizeLearnPaliProgress(null, now);
	}
}

function readText(): string | null {
	try {
		return storage()?.getItem(LEARN_PALI_PROGRESS_KEY) ?? null;
	} catch {
		return null;
	}
}

/** `mine` with what another tab saved since, or null when none did. */
function withOtherTabs(mine: LearnPaliProgress, text: string | null, now: number): LearnPaliProgress | null {
	if (!text || text === seenText) return null;
	return combineProgress(progressIn(seenText, now), mine, progressIn(text, now), now);
}

export function readLocalLearnPaliProgress(
	now: number = Date.now(),
): LearnPaliProgress {
	seenText = readText();
	return progressIn(seenText, now);
}

/** Saves, together with what other tabs saved since. Gives back what is saved now. */
export function writeLocalLearnPaliProgress(
	progress: LearnPaliProgress,
	now: number = Date.now(),
): LearnPaliProgress {
	const text = readText();
	const joined = withOtherTabs(progress, text, now);
	// What the other tab saved may not have been sent to the account yet.
	const next = joined ? { ...joined, pendingSync: progress.pendingSync || progressIn(text, now).pendingSync } : progress;
	const nextText = JSON.stringify(next);
	try {
		storage()?.setItem(LEARN_PALI_PROGRESS_KEY, nextText);
		seenText = nextText;
	} catch {
		/* quota / private mode: progress still lives in memory for this visit */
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

/** Tells this page what another tab saved. It never saves, so that two tabs can't answer each other forever. */
export function watchOtherTabs(current: () => LearnPaliProgress, show: (next: LearnPaliProgress) => void): void {
	window.addEventListener("storage", ({ key }) => {
		if (key !== LEARN_PALI_PROGRESS_KEY) return;
		const text = readText();
		const next = withOtherTabs(current(), text, Date.now());
		if (!next) return;
		seenText = text;
		show(next);
	});
}

export type LearnPaliSyncResult = {
	signedIn: boolean;
	synced: boolean;
	error?: boolean;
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
		const data = await readPayload(await fetch(LEARN_PALI_API, { credentials: "same-origin" }));
		if (!data?.success || !data.signedIn) return { signedIn: false, synced: false };
		remote = recordIn(data);

		// Whatever changes while the account saves is sent in the next round.
		let sent: LearnPaliProgress | null = null;
		while (current().pendingSync && current() !== sent) {
			sent = current();
			const answer = await readPayload(
				await fetch(LEARN_PALI_API, {
					method: "POST",
					credentials: "same-origin",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ progress: joined() }),
				}),
			);
			if (!answer?.success || !answer.signedIn) return failed(true);
			remote = recordIn(answer) ?? remote;
		}
		show(writeLocalLearnPaliProgress({ ...joined(), pendingSync: false, lastSyncedAt: now }, now));
		return { signedIn: true, synced: true };
	} catch {
		return failed(false);
	}
}
