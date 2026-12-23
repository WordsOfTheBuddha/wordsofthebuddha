import assert from "node:assert/strict";
import { test } from "node:test";
import { PLACES } from "../../data/learnPali/places";
import { gateAt, landAt, streamX } from "./groveRules";
import { ringSpots } from "./groveRing";
import { CLEARINGS } from "./groveState";

const [place] = PLACES;

for (const step of CLEARINGS.keys()) {
	test(`every word has its own open spot after ${step} clearings`, () => {
		const land = landAt(place, step);
		const gate = gateAt(land);
		const spots = ringSpots(land, 144);
		assert.equal(spots.length, 144);
		for (const [i, { x, y }] of spots.entries()) {
			assert.ok(Math.hypot(x - gate.x, (y - gate.y + 10) * 1.5) > 60, `stone ${i} blocks the gate`);
			assert.ok(Math.abs(x - streamX(y)) > 45, `stone ${i} is in the stream`);
			for (const other of spots.slice(0, i)) {
				assert.ok(Math.hypot(other.x - x, other.y - y) > 9, `stone ${i} lies on another`);
			}
		}
	});
}

test("a wide clearing has one row, and more words than fit start another outside it", () => {
	const land = landAt(place, CLEARINGS.length - 1);
	const [cx, cy, rx, ry] = land;
	const out = ({ x, y }: { x: number; y: number }) => Math.hypot((x - cx) / rx, (y - cy - 6) / ry);
	assert.ok(ringSpots(land, 144).every((spot) => out(spot) < 1.01));
	const more = ringSpots(land, 300);
	assert.equal(more.length, 300);
	assert.ok(out(more[0]) < 1.01 && out(more[299]) > 1.01);
});

test("a grove without words has no ring", () => {
	assert.deepEqual(ringSpots(place.land, 0), []);
});
