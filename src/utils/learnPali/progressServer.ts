import { FieldValue } from "firebase-admin/firestore";
import type { UserRecord } from "firebase-admin/auth";
import { db, isFirebaseInitialized } from "../../service/firebase/server";
import { sanitizeLearnPaliProgress, type LearnPaliProgress } from "./progress";
import { progressToStore } from "./progressStore";
import { recordName } from "./liveData";

function learnPaliRef(uid: string) {
	return db!
		.collection("users")
		.doc(uid)
		.collection("activity")
		.doc(recordName("learnPali"));
}

export async function loadUserLearnPaliProgress(
	user: UserRecord,
	now: number = Date.now(),
): Promise<LearnPaliProgress | null> {
	if (!isFirebaseInitialized || !db) return null;
	const snap = await learnPaliRef(user.uid).get();
	if (!snap.exists) return null;
	const data = snap.data() as { progress?: unknown } | undefined;
	const raw = data?.progress;
	if (!raw || typeof raw !== "object") return null;
	return sanitizeLearnPaliProgress(raw, now);
}

/**
 * Merge local progress into the signed-in account, in one step, so that two devices
 * can't write over each other. The record is replaced as a whole: what this version
 * doesn't know is in it too, under `unrecognized`. Null means it is too large to store.
 */
export async function mergeUserLearnPaliProgress(
	user: UserRecord,
	incomingRaw: unknown,
	now: number = Date.now(),
): Promise<LearnPaliProgress | null> {
	if (!isFirebaseInitialized || !db) return progressToStore(incomingRaw, null, now);

	const ref = learnPaliRef(user.uid);
	return db.runTransaction(async (tx) => {
		const snap = await tx.get(ref);
		const remoteRaw = snap.exists
			? (snap.data() as { progress?: unknown } | undefined)?.progress
			: null;
		const stored = progressToStore(incomingRaw, remoteRaw, now);
		if (stored) {
			tx.set(
				ref,
				{ progress: stored, updatedAt: FieldValue.serverTimestamp() },
				{ mergeFields: ["progress", "updatedAt"] },
			);
		}
		return stored;
	});
}
