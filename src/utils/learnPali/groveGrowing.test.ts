import assert from "node:assert/strict";
import { test } from "node:test";
import { SHAPES, between, grownFrom, lifeOf, momentOf, noteSeen, shapeOf } from "./groveGrowing";

const fruiting = lifeOf({ size: 3, fruit: "fruit", broken: false });
const young = lifeOf({ size: 2, fruit: "none", broken: false });

test("a tree grows on from the stage the learner saw last, and only once", () => {
	const seen = noteSeen({}, "tree", young);
	assert.deepEqual(grownFrom(seen, "tree", fruiting), young);
	assert.equal(grownFrom(noteSeen(seen, "tree", fruiting), "tree", fruiting), null);
});

test("a tree that this device has not shown before simply stands there", () => {
	assert.equal(grownFrom({}, "tree", fruiting), null);
});

test("a torn tree is not shown growing, and a healed one is", () => {
	const torn = lifeOf({ size: 2, fruit: "none", broken: true });
	assert.equal(grownFrom(noteSeen({}, "tree", fruiting), "tree", torn), null);
	assert.deepEqual(grownFrom(noteSeen({}, "tree", torn), "tree", young), torn);
	assert.equal(between(torn, young, 0).torn, 1);
	assert.equal(between(torn, young, 1).torn, 0);
});

test("flowers open before any fruit forms, and size never goes back", () => {
	let last = 0;
	for (let stage = 1; stage <= 5; stage += 0.1) {
		const { a, bloom, fruit } = momentOf(stage);
		assert.ok(a >= last);
		assert.ok(!fruit || bloom === 1);
		last = a;
	}
	assert.deepEqual(momentOf(5), { a: 1, bloom: 1, fruit: 1, torn: 0 });
});

test("more practice brings a tree closer to its next stage, never past it", () => {
	const grown = { size: 3, fruit: "bloom", broken: false } as const;
	assert.equal(lifeOf({ ...grown, full: 0.4 }).stage, 4.4);
	assert.equal(lifeOf({ ...grown, fruit: "fruit", full: 0.8 }).stage, 5);
	assert.ok(lifeOf({ size: 2, fruit: "none", broken: false, full: 0.8 }).stage < 3);
});

test("a tree keeps its own shape", () => {
	const shapes = new Set(Array.from({ length: 40 }, (_, i) => shapeOf(`tree-${i}`)));
	assert.equal(shapes.size, SHAPES);
	assert.equal(shapeOf("path"), shapeOf("path"));
});
