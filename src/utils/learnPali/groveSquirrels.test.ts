import assert from "node:assert/strict";
import { test } from "node:test";
import { trunkSide } from "./groveBranching";
import { GAITS, feetOf, strideOf } from "./groveGait";
import { GROVE_SETTINGS, depth } from "./groveRules";
import { isFruitKind, type FruitKind } from "./groveSquirrel";
import { Squirrels, fallenUnder, type Host } from "./groveSquirrels";
import { TREE_KINDS } from "./groveState";
import { SHAPES } from "./groveGrowing";

const KINDS = TREE_KINDS.map(({ id }) => id).filter(isFruitKind);
const hostOf = (kind: FruitKind, shape = 0, x = 900, y = 640): Host => ({
	id: `${kind}-${shape}`,
	kind,
	x,
	y,
	scale: 0.62 * depth(y),
	shape,
});
const anywhere = () => true;

/** A visit from its first moment to its last. */
function visitTo(host: Host, pair: boolean, taken = new Set<string>()): Squirrels {
	const squirrels = new Squirrels(taken);
	squirrels.see([host], 20_000, anywhere, 0, false);
	squirrels.send(host, 0, pair);
	return squirrels;
}

test("squirrels eat only fruit that lies on the ground, in front of its own tree", () => {
	assert.deepEqual(KINDS, ["mango", "jambu", "bodhi", "banyan"]);
	for (const kind of KINDS) {
		for (let shape = 0; shape < SHAPES; shape++) {
			const host = hostOf(kind, shape);
			const fruit = fallenUnder(host, 20_000, anywhere);
			assert.equal(fruit.length, GROVE_SETTINGS.fallenFruit, host.id);
			for (const { x, y } of fruit)
				assert.ok(y > host.y && y < host.y + 60 && Math.abs(x - host.x) < 170);
			// The same all day, and other fruit tomorrow.
			assert.deepEqual(fallenUnder(host, 20_000, anywhere), fruit);
			assert.notDeepEqual(fallenUnder(host, 20_001, anywhere), fruit);
		}
	}
	for (const kind of ["bamboo", "sal", "palm", "karira"] as const)
		assert.deepEqual(fallenUnder({ ...hostOf("mango"), kind }, 20_000, anywhere), []);
});

test("no fruit lies, and no squirrel goes, where something stands or water runs", () => {
	const host = hostOf("jambu");
	/** Water to the left of the tree, and something in front of it to the right. */
	const open = ({ x, y }: { x: number; y: number }) =>
		x > host.x - 70 && !(Math.abs(x - 990) < 20 && y > host.y);
	for (let day = 20_000; day < 20_060; day++) {
		const squirrels = new Squirrels();
		squirrels.see([host], day, open, 0, false);
		for (const fruit of squirrels.lying) assert.ok(open(fruit));
		squirrels.send(host, 0, true);
		for (let time = 0; time < 40_000; time += 60)
			for (const { x, y, does } of squirrels.places(time))
				if (does === "run")
					assert.ok(open({ x, y }) || Math.abs(x - host.x) < 62, `day ${day}: ${x}, ${y}`);
	}
});

test("a squirrel comes out of the leaves and goes back into them, without a jump", () => {
	for (const kind of KINDS) {
		for (let shape = 0; shape < SHAPES; shape++) {
			const host = hostOf(kind, shape);
			const squirrels = visitTo(host, false);
			const inLeaves = (y: number) => host.y - y > 240 * host.scale;
			let last = squirrels.places(1)[0];
			assert.ok(inLeaves(last.y), `${host.id} comes from the leaves`);
			let time = 16;
			for (; squirrels.places(time).length; time += 16) {
				const [now] = squirrels.places(time);
				const far = Math.hypot(now.x - last.x, now.y - last.y);
				assert.ok(far < 5, `${host.id} jumps ${far} at ${time}, ${last.does} to ${now.does}`);
				last = now;
			}
			assert.ok(inLeaves(last.y), `${host.id} goes into the leaves`);
			assert.ok(time > 9000 && time < 40_000);
		}
	}
});

test("on a trunk its feet are on the bark, and it looks where it climbs", () => {
	for (const kind of KINDS) {
		const host = hostOf(kind, 1);
		const squirrels = visitTo(host, true);
		let last = new Map<boolean, number>();
		for (let time = 1; time < 40_000; time += 40) {
			const places = squirrels.places(time);
			const sides = new Map<boolean, number>();
			for (const { x, y, does, turn, right } of places) {
				const isRight = x > host.x;
				const bark = trunkSide(kind, 1, isRight ? 1 : -1)
					.map(([dx, dy]) => [host.x + dx * host.scale, host.y + dy * host.scale])
					.sort((a, b) => b[1] - a[1]);
				const above = bark.findIndex(([, at]) => at <= y);
				if (does === "climb" && above > 0 && host.y - y > 20 * host.scale) {
					const [[ax, ay], [bx, by]] = [bark[above - 1], bark[above]];
					const off = Math.abs(ax + ((bx - ax) * (y - ay)) / (by - ay || 1) - x);
					assert.ok(off < 2, `${off} off the bark`);
					// Its belly is to the tree: a quarter turn, one way or the other.
					assert.ok(Math.abs(Math.abs(turn) - Math.PI / 2) < 0.5);
					const looksUp = right !== isRight;
					const before = last.get(isRight);
					if (before !== undefined && Math.abs(before - y) > 0.5) assert.equal(y < before, looksUp);
				}
				sides.set(isRight, y);
			}
			last = sides;
		}
	}
});

test("on the ground its feet stay where they are put", () => {
	const { squirrel } = GAITS;
	const stride = strideOf(squirrel);
	const before: ({ x: number } | null)[] = [null, null, null, null];
	for (let far = 0; far < stride * 3; far += 0.4) {
		feetOf(squirrel, { phase: far / stride, go: 1 }).forEach((foot, i) => {
			// It looks left, so it goes to the left.
			const x = foot.x - far;
			const last = before[i];
			if (last && !foot.up) assert.ok(Math.abs(x - last.x) < 0.05);
			before[i] = foot.up ? null : { x };
		});
	}
});

test("what is eaten is gone for the day, and a second one never goes for the same fruit", () => {
	for (let run = 0; run < 40; run++) {
		const taken = new Set<string>();
		const host = hostOf(KINDS[run % KINDS.length], run % SHAPES);
		const squirrels = visitTo(host, true, taken);
		const all = squirrels.lying.length;
		assert.equal(all, 4);
		let most = 0;
		for (let time = 0; time < 45_000; time += 50) {
			most = Math.max(most, squirrels.places(time).length);
			squirrels.actors(time);
		}
		assert.equal(most, 2);
		assert.ok(taken.size >= 2 && taken.size <= 4, `${taken.size} taken`);
		assert.equal(squirrels.lying.length, all - taken.size);
		// Also after the learner has looked at another grove.
		const again = new Squirrels(taken);
		again.see([host], 20_000, anywhere, 0, false);
		assert.equal(again.lying.length, all - taken.size);
		again.see([host], 20_001, anywhere, 0, false);
		assert.equal(again.lying.length, all);
	}
});

test("they come only while a tree in sight has fruit, and none is left when all is eaten", () => {
	const host = hostOf("mango");
	const squirrels = new Squirrels();
	squirrels.see([], 20_000, anywhere, 0, false);
	assert.equal(squirrels.wait(0), Infinity);
	squirrels.see([host], 20_000, anywhere, 0, false);
	const [soonest, latest] = GROVE_SETTINGS.squirrelAfter;
	assert.ok(squirrels.wait(0) >= soonest * 1000 && squirrels.wait(0) <= latest * 1000);
	// Out of sight, none is sent.
	squirrels.move(() => false, latest * 1000 + 1);
	assert.equal(squirrels.present, false);
	let visits = 0;
	let was = false;
	for (let time = latest * 1000; time < 3_600_000; time += 200) {
		squirrels.move(anywhere, time);
		squirrels.actors(time);
		if (squirrels.present && !was) visits++;
		was = squirrels.present;
	}
	assert.equal(squirrels.lying.length, 0);
	assert.ok(visits >= 1 && visits <= 4, `${visits} visits`);
	// Elephants took the fruit of its tree: whoever was there is not drawn in thin air.
	const other = visitTo(host, false);
	other.see([], 20_000, anywhere, 0, false);
	assert.equal(other.present, false);
});

test("for someone who wants no movement, one sits by its fruit", () => {
	const squirrels = new Squirrels();
	squirrels.see([hostOf("jambu")], 20_000, anywhere, 0, true);
	assert.equal(squirrels.actors(0).length, 5);
	assert.equal(squirrels.present, false);
});
