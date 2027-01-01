/** Where the beta test's invitations and visits are kept. */
import { randomBytes } from "node:crypto";
import { db, isFirebaseInitialized } from "../../service/firebase/server";
import { BETA_DAYS, DAY, KEEP_DAYS, UNUSED_DAYS, isTesting, type Tester, type Visit } from "./betaRecord";
import { recordName } from "./liveData";

type Kept = { tester: Tester; visits: Map<string, Visit> };
/** Without a database, as on a local copy of the site. */
const memory = new Map<string, Kept>();

const store = () => (isFirebaseInitialized && db ? db : null);
const testers = () => store()!.collection(recordName("courseBeta"));

export async function invite(name: string, now = Date.now()): Promise<Tester> {
	const tester: Tester = {
		code: randomBytes(9).toString("base64url"),
		name,
		createdAt: now,
		joinedAt: null,
		until: null,
		leftAt: null,
		deleteAfter: now + UNUSED_DAYS * DAY,
	};
	if (store()) await testers().doc(tester.code).create(tester);
	else memory.set(tester.code, { tester, visits: new Map() });
	return tester;
}

export async function testerOf(code: string): Promise<Tester | null> {
	if (!store()) return memory.get(code)?.tester ?? null;
	return ((await testers().doc(code).get()).data() as Tester | undefined) ?? null;
}

async function change(code: string, to: (tester: Tester) => Partial<Tester>): Promise<Tester | null> {
	const base = store();
	if (!base) {
		const kept = memory.get(code);
		if (!kept) return null;
		return Object.assign(kept.tester, to(kept.tester));
	}
	const ref = testers().doc(code);
	return base.runTransaction(async (tx) => {
		const tester = (await tx.get(ref)).data() as Tester | undefined;
		if (!tester) return null;
		const next = { ...tester, ...to(tester) };
		tx.set(ref, next);
		return next;
	});
}

/** The two weeks run from the first time someone joins, also on a second device or after a pause. */
export const join = (code: string, now = Date.now()) =>
	change(code, (tester) => {
		const until = tester.until ?? now + BETA_DAYS * DAY;
		return { joinedAt: tester.joinedAt ?? now, until, leftAt: null, deleteAfter: until + KEEP_DAYS * DAY };
	});

export const leave = (code: string, now = Date.now()) =>
	change(code, (tester) => (tester.joinedAt === null ? {} : { leftAt: now, deleteAfter: Math.min(tester.deleteAfter, now + KEEP_DAYS * DAY) }));

/** False when this person isn't in the test now, so the page stops recording. */
export async function saveVisit(code: string, visit: Visit, now = Date.now()): Promise<boolean> {
	const base = store();
	if (!base) {
		const kept = memory.get(code);
		if (!kept || !isTesting(kept.tester, now)) return false;
		if ((kept.visits.get(visit.id)?.seq ?? 0) < visit.seq) kept.visits.set(visit.id, visit);
		return true;
	}
	const ref = testers().doc(code);
	const at = ref.collection("visits").doc(visit.id);
	return base.runTransaction(async (tx) => {
		const [tester, before] = await tx.getAll(ref, at);
		if (!tester.exists || !isTesting(tester.data() as Tester, now)) return false;
		if (((before.data() as Visit | undefined)?.seq ?? 0) < visit.seq) tx.set(at, visit);
		return true;
	});
}

/** Takes away the invitation too, with everything recorded under it. */
export async function remove(code: string): Promise<void> {
	const base = store();
	if (base) await base.recursiveDelete(testers().doc(code));
	else memory.delete(code);
}

export async function results(): Promise<{ tester: Tester; visits: Visit[] }[]> {
	if (!store()) return [...memory.values()].map(({ tester, visits }) => ({ tester, visits: [...visits.values()] }));
	const all = await testers().orderBy("createdAt").get();
	return Promise.all(
		all.docs.map(async (doc) => ({
			tester: doc.data() as Tester,
			visits: (await doc.ref.collection("visits").get()).docs.map((visit) => visit.data() as Visit),
		})),
	);
}

let clearedAt = 0;
/**
 * Deletes what has been kept long enough. Any visit to the course calls it, so it
 * doesn't depend on someone opening the results page. It looks once an hour at most.
 */
export async function clearOld(now = Date.now()): Promise<void> {
	if (now - clearedAt < 3_600_000) return;
	clearedAt = now;
	if (!store()) {
		for (const [code, { tester }] of memory) if (tester.deleteAfter <= now) memory.delete(code);
		return;
	}
	const old = await testers().where("deleteAfter", "<=", now).limit(20).get();
	await Promise.all(old.docs.map((doc) => remove(doc.id)));
}
