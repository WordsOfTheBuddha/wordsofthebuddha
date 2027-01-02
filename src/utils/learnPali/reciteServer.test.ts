import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { LimitReached, NotReached, writeDown } from "./reciteServer";

const SOUND = { base64: "AAAA", mimeType: "audio/wav" };
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const heard = (text: string) => answer(200, { candidates: [{ content: { parts: [{ text: "…", thought: true }, { text: JSON.stringify({ heard: text }) }] } }] });
/** As Node's fetch fails when it gets no connection within ten seconds. */
const noConnection = () => new TypeError("fetch failed", { cause: Object.assign(new Error("Connect Timeout Error"), { code: "UND_ERR_CONNECT_TIMEOUT" }) });

const key = process.env.LEARN_GEMINI_API_KEY;
beforeEach(() => {
	process.env.LEARN_GEMINI_API_KEY = "test";
	mock.method(console, "warn", () => undefined);
});
afterEach(() => {
	mock.restoreAll();
	if (key === undefined) delete process.env.LEARN_GEMINI_API_KEY;
	else process.env.LEARN_GEMINI_API_KEY = key;
});
/** Each call gives, or throws, the next of these. */
const answers = (...all: (Response | Error)[]) =>
	mock.method(globalThis, "fetch", async () => {
		const next = all.shift();
		if (next instanceof Error || !next) throw next ?? new Error("asked too often");
		return next;
	});

test("with no connection at first, it tries once more", async () => {
	const fetched = answers(noConnection(), heard("rūpaṁ anattā"));
	assert.equal((await writeDown(SOUND)).heard, "rūpaṁ anattā");
	assert.equal(fetched.mock.callCount(), 2);
});

test("with no connection twice, it says so, and stops", async () => {
	const fetched = answers(noConnection(), noConnection());
	await assert.rejects(writeDown(SOUND), NotReached);
	assert.equal(fetched.mock.callCount(), 2);
});

test("every address refused, or no address found, is no connection either", async () => {
	const refused = Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED", syscall: "connect" });
	const unknown = Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND", syscall: "getaddrinfo" });
	answers(new TypeError("fetch failed", { cause: new AggregateError([refused, refused]) }), new TypeError("fetch failed", { cause: unknown }));
	await assert.rejects(writeDown(SOUND), NotReached);
});

test("what may have been sent is never sent twice", async () => {
	const reset = new TypeError("fetch failed", { cause: Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET", syscall: "read" }) });
	const late = new DOMException("The operation was aborted due to timeout", "TimeoutError");
	for (const error of [reset, late]) {
		const fetched = answers(error, heard("twice"));
		await assert.rejects(writeDown(SOUND), (thrown) => thrown === error);
		assert.equal(fetched.mock.callCount(), 1);
		mock.restoreAll();
	}
	const fetched = answers(answer(500, { error: { message: "down" } }), heard("twice"));
	await assert.rejects(writeDown(SOUND), /down/);
	assert.equal(fetched.mock.callCount(), 1);
});

test("once the time is up, it doesn't try again", async () => {
	const fetched = answers(noConnection(), heard("late"));
	await assert.rejects(writeDown(SOUND, { signal: AbortSignal.abort() }));
	assert.equal(fetched.mock.callCount(), 1);
});

test("used-up credit is told apart", async () => {
	answers(answer(402, { error: { message: "no credit" } }));
	await assert.rejects(writeDown(SOUND), LimitReached);
});

test("the key goes in a header, and never into a message", async () => {
	process.env.LEARN_GEMINI_API_KEY = "a-secret-key";
	const fetched = answers(answer(400, { error: { message: "a-secret-key is not valid" } }));
	await assert.rejects(writeDown(SOUND), (error: Error) => !error.message.includes("a-secret-key") && /400/.test(error.message));
	const [address, request] = fetched.mock.calls[0].arguments as unknown as [string, RequestInit];
	assert.ok(!address.includes("a-secret-key") && !String(request.body).includes("a-secret-key"));
	assert.equal((request.headers as Record<string, string>)["x-goog-api-key"], "a-secret-key");
});
