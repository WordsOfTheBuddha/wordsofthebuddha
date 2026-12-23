import assert from "node:assert/strict";
import { test } from "node:test";
import { bite, eatenOf, type Browsed } from "./groveBrowsed";
import { DAY_MS } from "./memory";

test("a plant that elephants ate from grows back, one bite a day", () => {
	const [bush, other] = [
		{ x: 100.4, y: 300.2 },
		{ x: 200, y: 300 },
	];
	let browsed: Browsed = {};
	for (let i = 0; i < 3; i++) browsed = bite(browsed, bush, i);
	assert.equal(eatenOf(browsed, bush, 10), 3);
	assert.equal(eatenOf(browsed, other, 10), 0);
	assert.equal(eatenOf(browsed, bush, DAY_MS + 10), 2);
	assert.equal(eatenOf(browsed, bush, 3 * DAY_MS + 10), 0);
	assert.deepEqual(Object.keys(bite(browsed, other, 4 * DAY_MS)), ["200,300"], "grown back, so forgotten");
});
