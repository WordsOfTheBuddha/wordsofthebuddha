import assert from "node:assert/strict";
import { test } from "node:test";
import { PLACES } from "../../data/learnPali/places";
import { Herd, SneakingElephant, type ElephantParty } from "./groveAnimals";
import { Flight } from "./groveFlight";
import { feetOf, GAITS, strideOf } from "./groveGait";
import { bushScale, bushesAround, grassIn } from "./groveGround";
import { isPlant } from "./groveItems";
import { ringSpots } from "./groveRing";
import { GROVE_SETTINGS, gateAt, landAt, roadY, streamX } from "./groveRules";
import { CLEARINGS, FIELD, PLANTING, isCleared } from "./groveState";
import { GATHERS, Walk } from "./groveWalk";
import { Ways, gap, sizeFor, type Spot, type Terrain, type Walker } from "./groveWays";

const [place] = PLACES;

/** A grove whose words all have so many stones, but for an opening on the left, so many units high. */
function grove(
	high: number,
	{ closed = false, opening = 0, step = 1 } = {},
): { ways: Ways; terrain: Terrain } {
	const land = landAt(place, step);
	const stones = ringSpots(land, 144).map((spot) => ({
		...spot,
		high: spot.x < land[0] && Math.abs(spot.y - land[1]) < opening / 2 ? 0 : high,
	}));
	const terrain = { land, stones, closed, posts: closed, road: true, solids: [], bushes: [] };
	return { ways: new Ways(terrain), terrain };
}

/** Every few units of a way. */
const along = (way: Spot[]): Spot[] =>
	way.slice(1).flatMap((to, i) => {
		const from = way[i];
		const parts = Math.ceil(gap(from, to) / 4);
		return Array.from({ length: parts }, (_, k) => ({
			x: from.x + ((to.x - from.x) * k) / parts,
			y: from.y + ((to.y - from.y) * k) / parts,
		}));
	});
const within = (spot: Spot, step = 1) => isCleared(landAt(place, step), spot.x, spot.y);
const road = (step = 1) => ({ x: FIELD.right + 90, y: roadY(gateAt(landAt(place, step)), FIELD.right) });
/** In the middle, to the right of the stream. */
const middle = { x: 850, y: 560 };
const woods = { x: FIELD.left - 90, y: 560 };

for (const step of CLEARINGS.keys()) {
	test(`cattle come in where the gate will stand, and over no high wall, after ${step} clearings`, () => {
		const { ways, terrain } = grove(3, { step });
		const way = ways.find("cattle", road(step), middle);
		assert.ok(way, "there is a way in");
		const gate = gateAt(terrain.land);
		const enters = along(way).find((spot) => within(spot, step)) as Spot;
		assert.ok(gap(enters, gate) < 90, `in at ${enters.x}, ${enters.y}`);
		assert.deepEqual(ways.hurdles(way), []);
	});
	test(`a closed gate in a finished wall keeps cattle and elephants out after ${step} clearings`, () => {
		const { ways } = grove(3, { step, closed: true });
		for (const who of ["cattle", "elephant"] as Walker[]) {
			assert.equal(ways.find(who, road(step), middle), null, who);
			assert.equal(ways.find(who, woods, middle), null, who);
			assert.equal(ways.find(who, middle, road(step)), null, `${who}, out again`);
		}
	});
}

for (const words of [40, 59, 95, 165]) {
	test(`${words} words close the wall, however far it reaches`, () => {
		for (const stream of [true, false]) {
			for (const step of CLEARINGS.keys()) {
				const land = landAt(place, step);
				const stones = ringSpots(land, words, stream).map((spot) => ({ ...spot, high: 3 }));
				const terrain = { land, stones, closed: true, posts: stream, road: true, solids: [], bushes: [] };
				const ways = new Ways(terrain);
				for (const who of ["cattle", "elephant"] as Walker[])
					for (const from of [road(step), woods, { x: 900, y: FIELD.height - 10 }])
						assert.equal(ways.find(who, from, middle), null, `${who} after ${step} clearings`);
			}
		}
	});
}

test("cattle step over one stone, and never over two", () => {
	const low = grove(1, { closed: true });
	const way = low.ways.find("cattle", road(), middle);
	assert.ok(way);
	assert.deepEqual(
		low.ways.hurdles(way).map(({ high }) => high),
		[1],
	);
	assert.equal(grove(2, { closed: true }).ways.find("cattle", road(), middle), null);
});

test("cattle at a closed gate go where they look, and never straight up or down the field", () => {
	const { ways } = grove(3, { closed: true });
	const outside = [
		{ x: 1330, y: 400 },
		{ x: 1290, y: 900 },
		{ x: 1000, y: 1010 },
	];
	for (const spot of outside) {
		for (const [from, to] of [
			[road(), spot],
			[spot, road()],
		]) {
			const way = ways.find("cattle", from, to);
			assert.ok(way, `a way to ${to.x}, ${to.y}`);
			const walk = new Walk("cattle", way);
			let last = walk.at(0);
			let [aside, all] = [0, 0];
			for (let time = 50; time < walk.lasts; time += 50) {
				const now = walk.at(time);
				const ahead = (now.x - last.x) * (now.right ? 1 : -1);
				const far = Math.hypot(now.x - last.x, now.y - last.y);
				all += far;
				if (ahead < 0.6 * far) aside += far;
				last = now;
			}
			assert.ok(aside < all * 0.03, `it goes aside for ${aside} of ${all}`);
		}
	}
});

test("elephants go where they look, to the clearing, to the water and away", () => {
	for (const [high, water] of [
		[0, "none"],
		[0, "inside"],
		[3, "outside"],
	] as const) {
		const { ways, terrain } = grove(high, { closed: high > 0 });
		const see = { ways, inSight: () => true, open: () => true };
		for (const who of ["tusker", "calf", "both"] as ElephantParty[]) {
			let [aside, all] = [0, 0];
			for (let i = 0; i < 12; i++) {
				const elephant = new SneakingElephant();
				elephant.come(terrain.land, water, [], see, 0, who);
				let last = elephant.places(0);
				for (let time = 50; elephant.at(time); time += 50) {
					const places = elephant.places(time);
					places.slice(0, last.length).forEach((now, n) => {
						const far = Math.hypot(now.x - last[n].x, now.y - last[n].y);
						all += far;
						if ((now.x - last[n].x) * (now.right ? 1 : -1) < 0.6 * far) aside += far;
					});
					last = places;
				}
			}
			assert.ok(all > 0 && aside < all * 0.01, `${who}, ${water}: aside for ${aside} of ${all}`);
		}
	}
});

for (const closed of [true, false]) {
	test(`round a full grove, animals walk nearly level, with the gate ${closed ? "closed" : "open"}`, () => {
		const { ways, terrain } = grove(3, { step: CLEARINGS.length - 1, closed });
		for (const kind of ["cattle", "deer"] as const) {
			let [steep, all] = [0, 0];
			for (let run = 0; run < 10; run++) {
				const herd = new Herd();
				herd.invite(
					{ kind, count: 3, stay: false },
					terrain.land,
					() => ways,
					() => true,
					0,
					false,
				);
				const before = new Map<number, Spot>();
				for (let time = 0; time < 40_000; time += 100) {
					herd.actors(time, () => 1);
					herd.places(time).forEach((now, n) => {
						const from = before.get(n);
						before.set(n, now);
						if (!from) return;
						const [across, down] = [Math.abs(now.x - from.x), Math.abs(now.y - from.y)];
						all += across + down;
						if (down > across * 0.5) steep += across + down;
					});
				}
			}
			assert.ok(all > 0 && steep < all * 0.05, `${kind}: ${steep} of ${all} is steep`);
		}
	});
}

test("trees keep to the land they always had, and the wild land goes on beyond it", () => {
	assert.ok(PLANTING.left - FIELD.left >= 300 && FIELD.right - PLANTING.right >= 300);
	const [cx, , rx] = landAt(place, CLEARINGS.length - 1);
	assert.ok(FIELD.right - (cx + rx) > 400 && cx - rx - FIELD.left > 400);
});

test("cattle that find no way to anything stay at home", () => {
	const { ways, terrain } = grove(3, { closed: true });
	const walled = Object.assign(Object.create(ways), { find: () => null }) as Ways;
	const herd = new Herd();
	herd.invite(
		{ kind: "cattle", count: 3, stay: false },
		terrain.land,
		() => walled,
		() => true,
		0,
		false,
	);
	for (let time = 0; time < 20_000; time += 1000) assert.equal(herd.actors(time, () => 1).actors.length, 0);
	assert.equal(herd.present, false);
});

test("cattle and deer lower their heads only where something grows", () => {
	const { terrain } = grove(3);
	const { land } = terrain;
	const grass = grassIn(land, 3, 0.5);
	const bushes = bushesAround(land, false, true, true, place.scene);
	const plants = bushes.filter(({ kind }) => isPlant(kind));
	for (const [kind, closed] of [
		["cattle", true],
		["cattle", false],
		["deer", true],
	] as const) {
		const ways = new Ways({ ...terrain, bushes, closed });
		for (let run = 0; run < 8; run++) {
			const herd = new Herd();
			herd.invite(
				{ kind, count: 3, stay: false },
				land,
				() => ways,
				() => true,
				0,
				false,
				() => grass,
			);
			for (let time = 0; time < 20_000; time += 1000) herd.actors(time, () => 1);
			const mouths = herd.mouths;
			assert.equal(mouths.length, 3);
			for (const { x, y } of mouths) {
				const blade = grass.some((one) => Math.abs(one.x - x) < 9 && y < one.y + 3 && y > one.y - 14);
				const plant = plants.some((one) => {
					const size = bushScale(one);
					return Math.abs(one.x - x) < 34 * size && y < one.y + 3 && y > one.y - 34 * size;
				});
				assert.ok(blade || plant, `${kind} eat nothing at ${x}, ${y}`);
			}
		}
	}
});

test("cattle find an opening in the wall when the gate is closed", () => {
	const { ways } = grove(2, { closed: true, opening: 90 });
	const way = ways.find("cattle", road(), middle);
	assert.ok(way);
	assert.deepEqual(ways.hurdles(way), []);
});

test("a deer leaps a finished wall, in and out", () => {
	const { ways } = grove(3, { closed: true });
	for (const [from, to] of [
		[woods, middle],
		[middle, road()],
	]) {
		const way = ways.find("deer", from, to);
		assert.ok(way);
		const hurdles = ways.hurdles(way);
		assert.equal(hurdles.length, 1);
		const walk = new Walk("deer", way, { hurdles, hurries: true });
		let highest = 0;
		for (let time = 0; time < walk.lasts; time += 16)
			highest = Math.max(highest, walk.at(time).motion.up ?? 0);
		assert.ok(highest > 28, `it leaps ${highest}`);
	}
});

test("nobody walks through a tree", () => {
	const { terrain } = grove(0);
	const tree = { x: 1000, y: 560, room: 35 };
	const ways = new Ways({ ...terrain, solids: [tree] });
	for (const who of ["deer", "cattle", "elephant"] as Walker[]) {
		const way = ways.find(who, { x: 1300, y: 560 }, middle) as Spot[];
		const walk = new Walk(who, way);
		for (let time = 0; time < walk.lasts; time += 50) {
			const { x, y } = walk.at(time);
			assert.ok(Math.hypot(x - tree.x, y - tree.y) > 18, `${who} at ${x}, ${y}`);
		}
	}
});

test("a walk has no jumps, ends where it should, and looks the way it goes", () => {
	const { ways } = grove(1);
	for (const who of ["deer", "cattle", "elephant"] as Walker[]) {
		const way = ways.find(who, woods, middle) as Spot[];
		const walk = new Walk(who, way, {
			hurdles: ways.hurdles(way),
			rests: [{ part: 0.5, ms: 2000 }],
			ends: true,
		});
		let last = walk.at(0);
		let backwards = 0;
		assert.ok(gap(last, woods) < 1);
		for (let time = 16; time <= walk.lasts + 16; time += 16) {
			const now = walk.at(time);
			assert.ok(gap(last, now) < 5, `${who} jumps ${gap(last, now)} at ${time}`);
			// It never looks back over more than a step or two, so it isn't pushed along.
			const back = (now.x - last.x) * (now.right ? -1 : 1);
			backwards = back > 0 ? backwards + back : 0;
			assert.ok(backwards < 13, `${who} is pushed back ${backwards} at ${time}`);
			last = now;
		}
		assert.ok(gap(last, middle) < 1);
		const stands = walk.at(walk.lasts + GATHERS + 1);
		assert.deepEqual([stands.right, stands.motion.gathers], [true, 1]);
	}
});

test("a foot on the ground stays where it is while the body goes on", () => {
	for (const gaits of Object.values(GAITS)) {
		for (const fast of [0, 1]) {
			const long = strideOf(gaits, fast);
			for (let i = 0; i < 4; i++) {
				let before: { x: number; up: number } | null = null;
				for (let step = 0; step <= 200; step++) {
					const phase = step / 100;
					const foot = feetOf(gaits, { phase, go: 1, fast })[i];
					// The body goes left by so much, and the foot stays behind.
					const at = { x: foot.x - phase * long, up: foot.up };
					if (before && !before.up && !at.up) assert.ok(Math.abs(at.x - before.x) < 1e-6);
					before = at;
				}
			}
		}
	}
});

test("a foot on the ground stays there when the way leads up or down, and on either side", () => {
	for (const who of ["deer", "cattle", "elephant"] as Walker[]) {
		const [from, to] = [
			{ x: 900, y: 500 },
			{ x: 1300, y: 640 },
		];
		const gaits = { deer: GAITS.deer, cattle: GAITS.cow, elephant: GAITS.elephant }[who];
		for (const way of [
			[from, to],
			[to, from],
		]) {
			const walk = new Walk(who, way);
			const before: ({ x: number; y: number } | null)[] = [null, null, null, null];
			// In full stride, once its size hardly changes with the depth of the field.
			for (let time = 2500; time < walk.lasts - 1500; time += 16) {
				const { x, y, right, motion } = walk.at(time);
				const size = sizeFor(who, y);
				feetOf(gaits, motion).forEach((foot, i) => {
					const at = { x: x + foot.x * size * (right ? -1 : 1), y: y + foot.y * size };
					const last = before[i];
					if (last && !foot.up) assert.ok(Math.hypot(at.x - last.x, at.y - last.y) < 0.12, who);
					before[i] = foot.up ? null : at;
				});
			}
		}
	}
});

test("a calf comes only with its mother, and stays close to her", () => {
	const { ways, terrain } = grove(1);
	const see = { ways, inSight: () => true, open: () => true };
	const { elephantParties } = GROVE_SETTINGS;
	assert.ok(Math.abs(Object.values(elephantParties).reduce((a, b) => a + b, 0) - 1) < 1e-9);
	const met = new Set<string>();
	for (const who of ["tusker", "mother", "calf", "both"] as ElephantParty[]) {
		for (let i = 0; i < 25; i++) {
			const elephant = new SneakingElephant();
			elephant.come(terrain.land, i % 2 ? "inside" : "none", [], see, 0, who);
			const { kinds } = elephant;
			met.add(kinds.join());
			if (kinds.includes("calf")) assert.deepEqual(kinds, ["mother", "calf"]);
			for (let time = 0; kinds.length === 2 && elephant.at(time); time += 700) {
				const [mother, calf] = elephant.places(time);
				if (kinds[1] !== "calf" || !calf || Math.abs(calf.x - 700) > 1000) continue;
				assert.ok(gap(mother, calf) < 190, `${gap(mother, calf)} apart at ${time}`);
			}
		}
	}
	for (const kinds of ["tusker", "mother", "mother,calf", "tusker,mother"])
		assert.ok(met.has(kinds), kinds);
});

test("where the stream runs in, only a deer passes the posts", () => {
	const { ways, terrain } = grove(3, { closed: true });
	const [, cy, , ry] = terrain.land;
	const out = { x: streamX(cy + ry + 90), y: cy + ry + 90 };
	assert.equal(ways.find("elephant", out, middle), null);
	assert.ok(ways.find("deer", out, middle));
});

test("birds come from beyond the field and go out over its edge, without a jump", () => {
	for (const side of [-1, 1]) {
		for (const x of [FIELD.left + 40, 700, FIELD.right - 40]) {
			const spot = { x, y: 800 };
			const isBeyond = (at: number) => at < FIELD.left - 60 || at > FIELD.right + 60;
			const comes = new Flight(spot, side, 0, "in", { pace: 300, climb: 250 });
			const goes = new Flight(spot, -side, 0, "out", { pace: 300, climb: 250 });
			assert.ok(isBeyond(comes.placeAt(0).x) && isBeyond(goes.placeAt(goes.until).x));
			assert.equal(comes.placeAt(comes.until).away, 0);
			let last = comes.placeAt(0);
			for (let time = 16; time < comes.until; time += 16) {
				const now = comes.placeAt(time);
				assert.ok(Math.abs(now.x - last.x) < 12 && Math.abs(now.up - last.up) < 12);
				last = now;
			}
		}
	}
});
