import { FieldValue } from "firebase-admin/firestore";
import type { UserRecord } from "firebase-admin/auth";
import { db, isFirebaseInitialized } from "../../service/firebase/server";
import {
	mergeLearnPaliProgress,
	sanitizeLearnPaliProgress,
	type LearnPaliProgress,
} from "./progress";

function learnPaliRef(uid: string) {
	return db!
		.collection("users")
		.doc(uid)
		.collection("activity")
		.doc("learnPali");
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
 * Merge local progress into the signed-in account.
 * One read + one write, mirroring the learning-activity and listen summaries.
 */
export async function mergeUserLearnPaliProgress(
	user: UserRecord,
	incomingRaw: unknown,
	now: number = Date.now(),
): Promise<LearnPaliProgress> {
	const incoming = sanitizeLearnPaliProgress(incomingRaw, now);
	if (!isFirebaseInitialized || !db) {
		return { ...incoming, pendingSync: false };
	}

	const ref = learnPaliRef(user.uid);
	const snap = await ref.get();
	const remoteRaw = snap.exists
		? (snap.data() as { progress?: unknown } | undefined)?.progress
		: null;
	const merged = mergeLearnPaliProgress(incoming, remoteRaw, now);
	const stored: LearnPaliProgress = { ...merged, pendingSync: false };

	await ref.set(
		{
			progress: stored,
			updatedAt: FieldValue.serverTimestamp(),
		},
		{ merge: true },
	);

	return stored;
}
