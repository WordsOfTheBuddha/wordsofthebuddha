import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { DAY, KEEP_DAYS, BETA_DAYS, codeIn, isCode, isRatingDue, netPromoters, scoreIn, summaryOf, visitIn, type Visit } from "./betaRecord";
import { clearOld, invite, join, leave, mergeTesterProgress, rate, remove, results, saveVisit, testerOf, testerProgress } from "./betaServer";
import { IDLE_MS, addTime, follow, goesOn, newVisit, type Shown } from "./betaVisit";
import { recordName } from "./liveData";
import { emptyLearnPaliProgress } from "./progress";

const NOW = new Date(2027, 0, 5, 12).getTime();
const visit = (): Visit => newVisit(NOW, { device: "phone", version: "abc" });
const session = (over: Partial<NonNullable<Shown["session"]>> = {}): NonNullable<Shown["session"]> => ({
	mode: "lesson", seedIds: ["metta"], step: null, phase: "intro", cursor: 0, queue: [1, 2], attemptsBySeed: {}, ...over,
});
const shown = (over: Partial<Shown> = {}): Shown => ({ session: null, guideId: null, words: null, ...over });

describe("following a visit", () => {
	it("notes a lesson from its start to its end, once", () => {
		const record = visit();
		const see = follow(record);
		const open = session();
		assert.equal(see(shown({ session: open }), NOW), false);
		open.phase = "question";
		open.cursor = 1;
		open.attemptsBySeed = { metta: [{ independent: true, hinted: false, wrong: false }, { independent: false, hinted: true, wrong: true }] };
		see(shown({ session: open }), NOW + 1000);
		open.phase = "summary";
		assert.equal(see(shown({ session: open }), NOW + 2000), true);
		assert.equal(see(shown({ session: open }), NOW + 3000), false);
		assert.equal(record.runs.length, 1);
		const [{ isDone, question, of, right, hinted, missed, seenAt }] = record.runs;
		assert.deepEqual({ isDone, question, of, right, hinted, missed }, { isDone: true, question: 2, of: 2, right: 1, hinted: 0, missed: 1 });
		assert.equal(seenAt, NOW + 2000);
	});

	it("goes on with the same lesson after a reload, and begins a new one when it is opened again", () => {
		const record = visit();
		follow(record)(shown({ session: session() }), NOW);
		const see = follow(record);
		see(shown({ session: session() }), NOW);
		assert.equal(record.runs.length, 1);
		see(shown(), NOW);
		see(shown({ session: session() }), NOW);
		assert.equal(record.runs.length, 2);
	});

	it("counts each answer about a word once, also after a reload", () => {
		const record = visit();
		const see = follow(record);
		see(shown(), NOW);
		const words = [true];
		see(shown({ words }), NOW);
		words.push(false);
		see(shown({ words }), NOW);
		follow(record)(shown({ words: [...words] }), NOW);
		assert.deepEqual(record.words, { right: 1, missed: 1 });
	});

	it("counts time only while the page is in use", () => {
		const record = visit();
		const look = { now: NOW + 5000, since: NOW, touchedAt: NOW, isVisible: true };
		addTime(record, look);
		addTime(record, { ...look, isVisible: false });
		addTime(record, { ...look, now: NOW + IDLE_MS + 1 });
		assert.equal(record.activeSeconds, 5);
		addTime(record, { ...look, now: NOW + 100_000 });
		assert.equal(record.activeSeconds, 15);
		assert.equal(goesOn(record, NOW + 200_000), true);
		assert.equal(goesOn(record, NOW + 3 * 3_600_000), false);
	});
});

describe("what is stored", () => {
	it("takes a real visit as it is, and nothing that isn't asked for", () => {
		const record = visit();
		follow(record)(shown({ session: session(), guideId: "cases" }), NOW);
		assert.deepEqual(visitIn(JSON.parse(JSON.stringify(record)), NOW), record);
		const clean = visitIn({ ...record, email: "a@b.c", runs: [{ ...record.runs[0], answer: "typed" }, { mode: "other" }] }, NOW);
		assert.equal(JSON.stringify(clean).includes("a@b.c") || JSON.stringify(clean).includes("typed"), false);
		assert.equal(clean?.runs.length, 1);
	});
	it("refuses what isn't a visit", () => {
		for (const raw of [null, [], {}, { ...visit(), id: "a/b" }, { ...visit(), startedAt: 5 }]) assert.equal(visitIn(raw, NOW), null);
	});
	it("adds up days and recalls", () => {
		const one = { ...visit(), activeSeconds: 60 };
		const two = { ...visit(), day: "2027-01-07", activeSeconds: 30 };
		follow(two)(shown({ session: session({ mode: "review", phase: "summary", attemptsBySeed: { metta: [{ independent: true, hinted: false, wrong: false }] } }) }), NOW);
		const sum = summaryOf([one, two]);
		assert.deepEqual([sum.byDay.size, sum.practised, sum.activeSeconds, sum.done, sum.recalled.right], [2, 1, 90, 1, 1]);
	});
});

describe("the test itself", () => {
	it("records nothing before someone joins, after they stop, or after two weeks", async () => {
		const { code } = await invite("A", NOW);
		assert.equal(await saveVisit(code, visit(), NOW), false);
		await join(code, NOW);
		assert.equal(await saveVisit(code, visit(), NOW), true);
		assert.equal(await saveVisit(code, visit(), NOW + BETA_DAYS * DAY), false);
		await leave(code, NOW);
		assert.equal(await saveVisit(code, visit(), NOW), false);
		await remove(code);
		assert.equal(await testerOf(code), null);
	});
	it("keeps the newest copy of a visit", async () => {
		const { code } = await invite("B", NOW);
		await join(code, NOW);
		const record = { ...visit(), seq: 5, activeSeconds: 50 };
		await saveVisit(code, record, NOW);
		await saveVisit(code, { ...record, seq: 4, activeSeconds: 40 }, NOW);
		assert.equal((await results()).find(({ tester }) => tester.code === code)?.visits[0].activeSeconds, 50);
		await remove(code);
	});
	it("doesn't start the two weeks again when someone joins twice, and deletes the records in time", async () => {
		const { code } = await invite("C", NOW);
		const first = await join(code, NOW);
		const until = first?.until;
		assert.equal((await join(code, NOW + 3 * DAY))?.until, until);
		const end = NOW + (BETA_DAYS + KEEP_DAYS) * DAY;
		await clearOld(end - DAY);
		assert.ok(await testerOf(code));
		await clearOld(end);
		assert.equal(await testerOf(code), null);
	});
});

describe("a tester's code", () => {
	it("is read from what someone types or pastes", async () => {
		const { code } = await invite("D", NOW);
		assert.ok(isCode(code));
		for (const typed of [code, ` ${code.toUpperCase()} `, code.replaceAll("-", ""), code.replaceAll("-", " "), `https://example.org/pilot/${code}?grammar=x#y`]) assert.equal(codeIn(typed), code);
		for (const typed of ["", null, "abcd", "../../etc", `${code}x`]) assert.equal(codeIn(typed), null);
		await remove(code);
	});
});

describe("ratings", () => {
	it("are asked for around day 3, day 7 and the end, once each", async () => {
		const { code } = await invite("E", NOW);
		assert.equal(isRatingDue((await testerOf(code))!, NOW), false);
		await join(code, NOW);
		const due = async (day: number) => isRatingDue((await testerOf(code))!, NOW + day * DAY);
		assert.deepEqual([await due(0), await due(2), await due(3)], [false, false, true]);
		await rate(code, null, "", NOW + 3 * DAY);
		assert.deepEqual([await due(4), await due(7)], [false, true]);
		await rate(code, 6, "Too fast", NOW + 7 * DAY);
		await rate(code, 8, " Better ", NOW + 8 * DAY);
		assert.deepEqual([await due(9), await due(12)], [false, true]);
		// The last one can still be changed after the end.
		await rate(code, 9, "", NOW + 12 * DAY);
		await rate(code, 10, "Done", NOW + 20 * DAY);
		assert.deepEqual((await testerOf(code))?.ratings?.map(({ slot, score, note }) => [slot, score, note]), [[1, null, ""], [2, 8, "Better"], [3, 10, "Done"]]);
		await remove(code);
	});
	it("are whole numbers from 0 to 10", () => {
		assert.deepEqual(["0", "10", 7, "11", "", null, 1.5, "x"].map(scoreIn), [0, 10, 7, null, null, null, null, null]);
		assert.deepEqual([netPromoters([]), netPromoters([10, 9, 8, 3]), netPromoters([0])], [null, 25, -100]);
	});
});

describe("a tester's progress", () => {
	it("is kept with the invitation, and only while they test", async () => {
		const { code } = await invite("F", NOW);
		const progress = { ...emptyLearnPaliProgress(), fontSizeStep: 1 };
		assert.equal(await mergeTesterProgress(code, progress, NOW), undefined);
		await join(code, NOW);
		assert.equal(await testerProgress(code, NOW), null);
		assert.ok(await mergeTesterProgress(code, progress, NOW));
		assert.ok(await testerProgress(code, NOW));
		await leave(code, NOW);
		assert.equal(await testerProgress(code, NOW), undefined);
		await join(code, NOW);
		assert.ok(await testerProgress(code, NOW));
		await remove(code);
		assert.equal(await testerProgress(code, NOW), undefined);
	});
});

describe("a deployment of a branch", () => {
	const before = process.env.VERCEL_ENV;
	afterEach(() => {
		if (before === undefined) delete process.env.VERCEL_ENV;
		else process.env.VERCEL_ENV = before;
	});
	it("keeps its records apart from the live site's", () => {
		process.env.VERCEL_ENV = "production";
		assert.equal(recordName("learnPali"), "learnPali");
		process.env.VERCEL_ENV = "preview";
		assert.equal(recordName("learnPali"), "learnPali-trial");
	});
});
