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

export function readLocalLearnPaliProgress(
	now: number = Date.now(),
): LearnPaliProgress {
	const store = storage();
	if (!store) return sanitizeLearnPaliProgress(null, now);
	try {
		const raw = store.getItem(LEARN_PALI_PROGRESS_KEY);
		if (!raw) return sanitizeLearnPaliProgress(null, now);
		return sanitizeLearnPaliProgress(JSON.parse(raw), now);
	} catch {
		return sanitizeLearnPaliProgress(null, now);
	}
}

export function writeLocalLearnPaliProgress(
	progress: LearnPaliProgress,
): void {
	const store = storage();
	if (!store) return;
	try {
		store.setItem(LEARN_PALI_PROGRESS_KEY, JSON.stringify(progress));
	} catch {
		/* quota / private mode: progress still lives in memory for this visit */
	}
}

/** Save a local mutation and mark it for the next optional account sync. */
export function saveLocalLearnPaliProgress(
	progress: LearnPaliProgress,
): LearnPaliProgress {
	const next: LearnPaliProgress = { ...progress, pendingSync: true };
	writeLocalLearnPaliProgress(next);
	return next;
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
