import assert from "node:assert/strict";
import { test } from "node:test";
import { checksLeft, learner, signedInVisitor, takeCheck } from "./reciteQuota";

test("a signed-in learner gets five checks on the homepage, and keeps those for the course", async () => {
	const homepage = signedInVisitor("someone");
	for (let n = 4; n >= 0; n--) assert.equal((await takeCheck(homepage))?.left, n);
	assert.equal(await takeCheck(homepage), null);
	assert.equal(await checksLeft(homepage), 0);
	assert.equal(await checksLeft(learner("someone")), 20);
});

test("a check that failed is given back", async () => {
	const homepage = signedInVisitor("someone else");
	await (await takeCheck(homepage))!.giveBack();
	assert.equal(await checksLeft(homepage), 5);
});
