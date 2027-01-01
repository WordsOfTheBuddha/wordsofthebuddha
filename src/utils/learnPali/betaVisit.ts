/** Follows one visit of a tester, from what the course page shows. It knows nothing of the page itself, so it can be tested. */
import { localDayKey } from "../learningActivity";
import type { Mode, Run, Visit } from "./betaRecord";

/** After this long without a touch, a key or a scroll, time no longer counts. */
export const IDLE_MS = 120_000;
/** Coming back after this long is a new visit. */
export const VISIT_GAP_MS = 30 * 60_000;

/** What is on screen. The course page's own session fits it. */
export type Shown = {
	session: {
		mode: Mode;
		seedIds: string[];
		step: string | null;
		phase: string;
		cursor: number;
		queue: unknown[];
		attemptsBySeed: Record<string, { independent: boolean; hinted: boolean; wrong: boolean }[]>;
	} | null;
	guideId: string | null;
	/** How each answer of today's words went. */
	words: boolean[] | null;
};

export function newVisit(now: number, about: Pick<Visit, "device" | "version">): Visit {
	const id = Array.from(crypto.getRandomValues(new Uint8Array(9)), (byte) => byte.toString(36).padStart(2, "0")).join("");
	return {
		id,
		seq: 1,
		day: localDayKey(new Date(now)),
		startedAt: now,
		seenAt: now,
		activeSeconds: 0,
		...about,
		runs: [],
		words: { right: 0, missed: 0 },
		guides: [],
		errors: [],
	};
}

/** A visit goes on after a reload, but not on another day or after a long break. */
export const goesOn = (visit: Visit, now: number): boolean =>
	now - visit.seenAt < VISIT_GAP_MS && visit.day === localDayKey(new Date(now));

const same = (run: Run, session: NonNullable<Shown["session"]>) =>
	run.mode === session.mode && run.step === session.step && run.seeds.join() === session.seedIds.join();

/** Gives back `see`, which is called whenever the page may have changed. It says whether a round was just finished. */
export function follow(visit: Visit) {
	let session: Shown["session"] = null;
	let run: Run | null = null;
	let words: boolean[] | null = null;
	let counted = 0;
	let isFirst = true;

	return function see(shown: Shown, now: number): boolean {
		const before = JSON.stringify([visit.runs, visit.words, visit.guides]);
		let justDone = false;
		if (shown.session !== session) {
			session = shown.session;
			const last = visit.runs.at(-1);
			if (!session) run = null;
			// After a reload, the lesson that was open is the same one.
			else if (isFirst && last && !last.isDone && same(last, session)) run = last;
			else {
				run = { mode: session.mode, seeds: [...session.seedIds], step: session.step, startedAt: now, seenAt: now, isDone: false, phase: session.phase, question: 0, of: 0, right: 0, hinted: 0, missed: 0 };
				visit.runs.push(run);
			}
		}
		if (session && run) {
			const tries = Object.values(session.attemptsBySeed).flat();
			justDone = session.phase === "summary" && !run.isDone;
			Object.assign(run, {
				isDone: run.isDone || justDone,
				phase: session.phase,
				question: session.phase === "question" ? session.cursor + 1 : run.question,
				of: session.queue.length,
				right: tries.filter(({ independent }) => independent).length,
				hinted: tries.filter(({ hinted, wrong }) => hinted && !wrong).length,
				missed: tries.filter(({ wrong }) => wrong).length,
			});
		}
		if (shown.words !== words) {
			words = shown.words;
			// What was answered before a reload is counted already.
			counted = isFirst ? (words?.length ?? 0) : 0;
		}
		for (const isRight of words?.slice(counted) ?? []) visit.words[isRight ? "right" : "missed"] += 1;
		counted = words?.length ?? 0;
		if (shown.guideId && !visit.guides.includes(shown.guideId)) visit.guides.push(shown.guideId);
		isFirst = false;
		if (JSON.stringify([visit.runs, visit.words, visit.guides]) !== before) {
			if (run) run.seenAt = now;
			visit.seenAt = now;
			visit.seq += 1;
		}
		return justDone;
	};
}

/** Adds the time since the last look, when the page was in use. */
export function addTime(visit: Visit, { now, since, touchedAt, isVisible }: { now: number; since: number; touchedAt: number; isVisible: boolean }): void {
	if (!isVisible || now - touchedAt > IDLE_MS) return;
	// A computer that slept between two looks wasn't in use.
	visit.activeSeconds += Math.min(10, Math.max(0, (now - since) / 1000));
	visit.seenAt = now;
	visit.seq += 1;
}
