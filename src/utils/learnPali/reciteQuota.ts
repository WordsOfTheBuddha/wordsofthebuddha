import { createHmac } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { db, isFirebaseInitialized } from "../../service/firebase/server";
import { LEARNERS, SIGNED_IN_VISITORS, VISITORS, leftOf, type Limits, type Used } from "./reciteLimit";
import { reciteKey } from "./reciteServer";

const COLLECTION = "reciteQuota";
/** Without a database, as on a local copy of the site. */
const memory = new Map<string, number>();

const today = () => new Date().toISOString().slice(0, 10);
const countOf = (data: Record<string, unknown> | undefined) => (typeof data?.used === "number" ? data.used : 0);

/** Whose checks are counted, and against which limits. */
export type Counted = { own: string; all: string; limits: Limits };

export const learner = (uid: string): Counted => ({ own: `${today()}_${uid}`, all: `${today()}_all`, limits: LEARNERS });
/** A learner on the homepage, where there is only one line to say. */
export const signedInVisitor = (uid: string): Counted => ({ own: `${today()}_${uid}_homepage`, all: `${today()}_all`, limits: SIGNED_IN_VISITORS });
/**
 * Someone without an account, told apart by their internet address. Only a code
 * made from it is stored. It changes each day, and can't be worked out again
 * without a secret of the server, for which the course’s Gemini key serves.
 * On a local copy everyone has the same address, so there are more tries there.
 */
export function visitor(ip: string): Counted {
	const code = createHmac("sha256", reciteKey() || "local").update(`recite ${today()} ${ip}`).digest("hex").slice(0, 32);
	return { own: `${today()}_visitor_${code}`, all: `${today()}_visitors`, limits: import.meta.env?.DEV ? { ...VISITORS, own: 30 } : VISITORS };
}

/** How many checks someone has left today. */
export async function checksLeft({ own, all, limits }: Counted): Promise<number> {
	const used: Used =
		isFirebaseInitialized && db
			? await Promise.all([own, all].map((key) => db!.collection(COLLECTION).doc(key).get())).then(
					([mine, everyone]) => ({ own: countOf(mine.data()), all: countOf(everyone.data()) }),
				)
			: { own: memory.get(own) ?? 0, all: memory.get(all) ?? 0 };
	return leftOf(used, limits);
}

/** Takes one check, or returns null when none is left. The result gives it back, for a check that failed. */
export async function takeCheck({ own, all, limits }: Counted): Promise<{ left: number; giveBack: () => Promise<void> } | null> {
	if (!isFirebaseInitialized || !db) {
		const left = leftOf({ own: memory.get(own) ?? 0, all: memory.get(all) ?? 0 }, limits);
		if (!left) return null;
		const add = (by: number) => [own, all].forEach((key) => memory.set(key, (memory.get(key) ?? 0) + by));
		add(1);
		return { left: left - 1, giveBack: async () => add(-1) };
	}
	const store = db;
	const refs = [own, all].map((key) => store.collection(COLLECTION).doc(key));
	const add = (by: number) => ({ used: FieldValue.increment(by), updatedAt: FieldValue.serverTimestamp() });
	const left = await store.runTransaction(async (tx) => {
		const [mine, everyone] = await tx.getAll(...refs);
		const before = leftOf({ own: countOf(mine.data()), all: countOf(everyone.data()) }, limits);
		if (!before) return null;
		for (const ref of refs) tx.set(ref, add(1), { merge: true });
		return before - 1;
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
