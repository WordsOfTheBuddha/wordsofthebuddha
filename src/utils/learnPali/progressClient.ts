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
	const next = withOtherTabs(progress, readText(), now) ?? progress;
	const text = JSON.stringify(next);
	try {
		storage()?.setItem(LEARN_PALI_PROGRESS_KEY, text);
		seenText = text;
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
	progress: LearnPaliProgress;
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

/**
 * Optional signed-in sync. Local progress always wins as the source of truth
 * for this device; the server merge only ever adds progress.
 */
export async function syncLearnPaliProgress(
	now: number = Date.now(),
): Promise<LearnPaliSyncResult> {
	let local = readLocalLearnPaliProgress(now);
	try {
		const response = await fetch(LEARN_PALI_API, {
			credentials: "same-origin",
		});
		const data = await readPayload(response);
		if (!data?.success || !data.signedIn) {
			return { signedIn: false, synced: false, progress: local };
		}

		const remoteRaw =
			data.progress && typeof data.progress === "object"
				? data.progress
				: null;
		if (remoteRaw) {
			local = mergeLearnPaliProgress(local, remoteRaw, now);
		}

		if (local.pendingSync) {
			const postResponse = await fetch(LEARN_PALI_API, {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ progress: local }),
			});
			const postData = await readPayload(postResponse);
			if (!postData?.success || !postData.signedIn) {
				writeLocalLearnPaliProgress(local);
				return {
					signedIn: true,
					synced: false,
					progress: local,
					error: true,
				};
			}
			const serverRemote =
				postData.progress && typeof postData.progress === "object"
					? postData.progress
					: null;
			const merged = serverRemote
				? mergeLearnPaliProgress(
						{ ...local, pendingSync: false },
						serverRemote,
						now,
					)
				: local;
			const next: LearnPaliProgress = {
				...merged,
				pendingSync: false,
				lastSyncedAt: now,
			};
			writeLocalLearnPaliProgress(next);
			return { signedIn: true, synced: true, progress: next };
		}

		const next: LearnPaliProgress = {
			...local,
			pendingSync: false,
			lastSyncedAt: now,
		};
		writeLocalLearnPaliProgress(next);
		return { signedIn: true, synced: true, progress: next };
	} catch {
		return {
			signedIn: false,
			synced: false,
			progress: local,
			error: true,
		};
	}
}
