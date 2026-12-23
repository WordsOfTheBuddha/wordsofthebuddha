import { FieldValue } from "firebase-admin/firestore";
import { db, isFirebaseInitialized } from "../../service/firebase/server";
import { ALL_DAILY_CHECKS, DAILY_CHECKS, mayCheck, type Used } from "./reciteLimit";

const COLLECTION = "reciteQuota";
/** Without a database, as on a local copy of the site. */
const memory = new Map<string, number>();

const today = () => new Date().toISOString().slice(0, 10);
const keys = (uid: string, day: string) => ({ own: `${day}_${uid}`, all: `${day}_all` });
const countOf = (data: Record<string, unknown> | undefined) => (typeof data?.used === "number" ? data.used : 0);

/** How many checks someone has left today. */
export async function checksLeft(uid: string): Promise<number> {
	const { own, all } = keys(uid, today());
	const used: Used =
		isFirebaseInitialized && db
			? await Promise.all([own, all].map((key) => db!.collection(COLLECTION).doc(key).get())).then(
					([mine, everyone]) => ({ own: countOf(mine.data()), all: countOf(everyone.data()) }),
				)
			: { own: memory.get(own) ?? 0, all: memory.get(all) ?? 0 };
	return mayCheck(used) ? Math.min(DAILY_CHECKS - used.own, ALL_DAILY_CHECKS - used.all) : 0;
}

/** Takes one check, or returns null when none is left. The result gives it back, for a check that failed. */
export async function takeCheck(uid: string): Promise<{ left: number; giveBack: () => Promise<void> } | null> {
	const { own, all } = keys(uid, today());
	if (!isFirebaseInitialized || !db) {
		const used = { own: memory.get(own) ?? 0, all: memory.get(all) ?? 0 };
		if (!mayCheck(used)) return null;
		const add = (by: number) => [own, all].forEach((key) => memory.set(key, (memory.get(key) ?? 0) + by));
		add(1);
		return { left: DAILY_CHECKS - used.own - 1, giveBack: async () => add(-1) };
	}
	const store = db;
	const refs = [own, all].map((key) => store.collection(COLLECTION).doc(key));
	const add = (by: number) => ({ used: FieldValue.increment(by), updatedAt: FieldValue.serverTimestamp() });
	const left = await store.runTransaction(async (tx) => {
		const [mine, everyone] = await tx.getAll(...refs);
		const used = { own: countOf(mine.data()), all: countOf(everyone.data()) };
		if (!mayCheck(used)) return null;
		for (const ref of refs) tx.set(ref, add(1), { merge: true });
		return DAILY_CHECKS - used.own - 1;
	});
	if (left === null) return null;
	return {
		left,
		giveBack: async () => {
			const batch = store.batch();
			for (const ref of refs) batch.set(ref, add(-1), { merge: true });
			await batch.commit();
		},
	};
}
