import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	authorizeResearch,
	researchAuthAction,
	SIGN_IN_CHECK_UNAVAILABLE,
} from "./aiAskResearchAuth";

describe("authorizeResearch", () => {
	it("asks signed-out readers to sign in", async () => {
		const result = await authorizeResearch(async () => null);
		assert.ok("response" in result);
		const body = await result.response.json();
		assert.equal(result.response.status, 401);
		assert.equal(researchAuthAction(result.response.status, body.code), "signin");
	});

	it("asks signed-in readers with unverified email to verify it", async () => {
		const result = await authorizeResearch(async () => ({ uid: "u1", emailVerified: false }));
		assert.ok("response" in result);
		const body = await result.response.json();
		assert.equal(result.response.status, 403);
		assert.equal(researchAuthAction(result.response.status, body.code), "verify");
	});

	it("tells the reader to retry if Firebase times out", async () => {
		const result = await authorizeResearch(async () => {
			throw Object.assign(new Error("Firebase timeout"), { code: "app/network-timeout" });
		});
		assert.ok("response" in result);
		const body = await result.response.json();
		assert.equal(result.response.status, 503);
		assert.equal(body.error, SIGN_IN_CHECK_UNAVAILABLE);
		assert.equal(researchAuthAction(result.response.status, body.code), "retry");
	});

	it("lets a verified session through on retry", async () => {
		const user = { uid: "u1", emailVerified: true };
		assert.deepEqual(await authorizeResearch(async () => user), { user });
	});

	it("does not display an auth dialog for unrelated API errors", () => {
		assert.equal(researchAuthAction(503, undefined), null);
		assert.equal(researchAuthAction(401, undefined), null);
	});
});
