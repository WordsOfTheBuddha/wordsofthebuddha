/** Animals that come and go while someone is in the grove. They change nothing. */
import { drawCow, type Cow } from "./groveCattle";
import { drawElephant, drawSpray } from "./groveElephant";
import { isRiverOpen } from "./groveHerons";
import { RIVER } from "./groveHorizon";
import { BITES, drawDeer, type Deer } from "./groveItems";
import { GROVE_SETTINGS, gateAt, poolAt, roadY, streamX, type DeerVisit, type Land } from "./groveRules";
import { FIELD, type Placed } from "./groveState";
import type { Ctx } from "./groveTrees";
import { drawBird, drawButterfly } from "./groveWild";

type Spot = { x: number; y: number };
export type Actor = { y: number; draw: (g: Ctx) => void };
/** Things farther up the field are farther away. */
type Depth = (y: number) => number;

const between = ([low, high]: readonly number[]) => (low + Math.random() * (high - low)) * 1000;
const ease = (t: number) => t * t * (3 - 2 * t);
const along = (from: Spot, to: Spot, t: number): Spot => ({
	x: from.x + (to.x - from.x) * t,
	y: from.y + (to.y - from.y) * t,
});

type Look = ({ deer: Deer["kind"] } | { cow: Pick<Cow, "coat" | "calf"> }) & {
	pose: "graze" | "stand" | "rest";
};
const DEER: readonly Look[] = [
	{ deer: "doe", pose: "graze" },
	{ deer: "stag", pose: "stand" },
	{ deer: "fawn", pose: "stand" },
	{ deer: "doe", pose: "graze" },
	{ deer: "doe", pose: "rest" },
	{ deer: "fawn", pose: "graze" },
	{ deer: "stag", pose: "rest" },
];
const CATTLE: readonly Look[] = [
	{ cow: { coat: "white" }, pose: "graze" },
	{ cow: { coat: "red" }, pose: "graze" },
	{ cow: { coat: "white", calf: true }, pose: "stand" },
];
/** Field units a second. */
const PACE = { deer: 95, cattle: 48 };
const ELEPHANT_PACE = 105;

type Walk = {
	look: Look;
	/** From beyond the edge of the picture, perhaps through the gate, to where it grazes. */
	way: Spot[];
	pace: number;
	comes: number;
	leaves: number;
	right: boolean;
};

/** How long the walk takes, in milliseconds. */
const timeOf = ({ way, pace }: Pick<Walk, "way" | "pace">) => (lengthOf(way) / pace) * 1000;

const gap = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y);
const lengthOf = (way: Spot[]) => way.slice(1).reduce((sum, spot, i) => sum + gap(way[i], spot), 0);

/** The point at this part of the way, and the leg of it that leads there. */
function onWay(way: Spot[], part: number): Spot & { from: Spot; to: Spot } {
	let left = lengthOf(way) * part;
	for (let i = 1; i < way.length; i++) {
		const [from, to] = [way[i - 1], way[i]];
		const far = gap(from, to);
		if (left <= far || i === way.length - 1)
			return { ...along(from, to, far ? Math.min(1, left / far) : 1), from, to };
		left -= far;
	}
	return { ...way[0], from: way[0], to: way[0] };
}

/** Deer or cattle walk up, graze a while and go back. Deer stay where there is water. */
export class Herd {
	private walks: Walk[] = [];
	private want = "";

	/** Call it with every new view. It starts a visit only when the visit has changed. */
	invite(visit: DeerVisit, land: Land, open: (spot: Spot) => boolean, now: number, still: boolean): void {
		const want = [visit.count, visit.stay, visit.gate?.x, ...land].join();
		if (want === this.want) return;
		this.want = want;
		const [cx, cy, , ry] = land;
		// Those already here stay where they are. Any that are too many walk off.
		this.walks = this.walks.filter((walk) => now < walk.leaves + timeOf(walk));
		const here = this.walks.filter(({ leaves }) => leaves > now);
		here.forEach((walk, i) => {
			if (i >= visit.count) walk.leaves = Math.max(now, walk.comes + timeOf(walk));
			else if (visit.stay) walk.leaves = Infinity;
		});
		const { kind = "deer", gate } = visit;
		const added = (kind === "deer" ? DEER : CATTLE).slice(here.length, visit.count).flatMap((look, n) => {
			const i = here.length + n;
			const spot = this.findSpot(land, visit.stay && i % 2 === 0, open);
			if (!spot) return [];
			const side = spot.x > cx ? 1 : -1;
			const home = gate
				? { x: FIELD.right + 90, y: roadY(gate, FIELD.right) }
				: {
						// From beyond the edge of the picture, so that none appears out of nowhere.
						x: side > 0 ? FIELD.right + 90 : FIELD.left - 90,
						y: Math.max(cy - ry * 0.3, Math.min(cy + ry * 0.75, spot.y - 20)),
					};
			const way = gate
				? [home, { x: gate.x + 60, y: roadY(gate, gate.x + 60) }, { x: gate.x - 50, y: gate.y }, spot]
				: [home, spot];
			const pace = PACE[kind];
			const comes = still ? -1e9 : now + 600 + n * (kind === "deer" ? 1700 : 3200);
			const { deerGraze, cattleGraze } = GROVE_SETTINGS;
			const leaves =
				visit.stay || still
					? Infinity
					: kind === "deer"
						? now + 20_000 + between(deerGraze)
						: comes + timeOf({ way, pace }) + between(cattleGraze);
			// Those at the stream look towards the water.
			return [
				{
					look,
					way,
					pace,
					comes,
					leaves,
					right: visit.stay && i % 2 === 0 ? spot.x < streamX(spot.y) : i % 3 === 1,
				},
			];
		});
		this.walks.push(...added);
	}

	private findSpot([cx, cy, rx, ry]: Land, byWater: boolean, open: (spot: Spot) => boolean): Spot | null {
		for (let i = 0; i < 40; i++) {
			const turn = Math.random() * Math.PI * 2;
			const out = 0.25 + Math.random() * 0.6;
			const y = cy + Math.sin(turn) * ry * out;
			const bank = Math.random() > 0.5 ? 88 : -88;
			const spot = { x: byWater ? streamX(y) + bank : cx + Math.cos(turn) * rx * out, y };
			const near = this.walks.some(({ way }) => gap(way[way.length - 1], spot) < 90);
			if (!near && open(spot)) return spot;
		}
		return null;
	}

	/** Those in sight, and whether any of them is walking. */
	actors(now: number, depth: Depth): { actors: Actor[]; walking: boolean } {
		let walking = false;
		const actors = this.walks.flatMap(({ look, way, pace, comes, leaves, right }, i): Actor[] => {
			const time = timeOf({ way, pace });
			const part = Math.min(1, (now - comes) / time, 1 - (now - leaves) / time);
			// Someone still to come keeps the picture alive.
			if (now < comes) walking = true;
			if (part <= 0) return [];
			const moves = part < 1;
			if (moves) walking = true;
			const at = onWay(way, part);
			const goes = now > leaves;
			const facing = moves ? at.to.x > at.from.x !== goes : right;
			return [
				{
					y: at.y,
					draw: (g) => {
						const pose = {
							pose: moves ? "stand" : look.pose,
							size: 1.05 * depth(at.y),
							right: facing,
							step: moves ? (now * pace) / 8550 + i : now / 900 + i * 2,
							walking: moves,
						};
						if ("cow" in look) drawCow(g, at.x, at.y, { ...pose, ...look.cow });
						else drawDeer(g, at.x, at.y, { ...pose, kind: look.deer });
					},
				},
			];
		});
		return { actors, walking };
	}

	/** Whether any of them is there to look at. */
	get present(): boolean {
		return this.walks.length > 0;
	}

	/** How long until one of them sets off, in milliseconds. */
	nextMove(now: number): number {
		const next = Math.min(...this.walks.map(({ leaves }) => leaves).filter((at) => at > now), Infinity);
		return next - now;
	}
}

/** A walk in one go. It may stop on the way, and it never goes quite straight. */
type Leg = {
	from: Spot;
	to: Spot;
	at: number;
	until: number;
	/** How far it strays to either side, and where on the way it stands still for a while. */
	sway: number;
	rest: { part: number; ms: number };
};

type Sneak = {
	/** To the first spot, perhaps to others near it, and away. */
	legs: Leg[];
	hurry: boolean;
	/** For one that comes to drink: whether it throws up water, for each time it lifts its trunk. */
	sprays: boolean[] | null;
	/** For one that comes to eat: the plant. */
	plant: Spot | null;
	/** Whether the clearing, or the water, is to its right. */
	right: boolean;
};

type Print = Spot & { at: number; size: number; right: boolean };

function legOf(from: Spot, to: Spot, at: number, pace: number, plain = false): Leg {
	const far = Math.hypot(to.x - from.x, to.y - from.y);
	const rests = !plain && far > 250 && Math.random() < 0.6;
	const rest = { part: 0.3 + Math.random() * 0.45, ms: rests ? between([1.2, 3.5]) : 0 };
	const sway = plain ? 0 : Math.min(26, far * 0.05) * (Math.random() < 0.5 ? -1 : 1);
	return { from, to, at, until: at + (far / (ELEPHANT_PACE * pace)) * 1000 + rest.ms, sway, rest };
}

/** Where it is on the way, and whether it walks just then. */
function onLeg({ from, to, at, until, sway, rest }: Leg, now: number): Spot & { walks: boolean } {
	const walk = until - at - rest.ms;
	const stops = at + walk * rest.part;
	const walks = now < stops || now > stops + rest.ms;
	const part = walk ? (now < stops ? now - at : Math.max(walk * rest.part, now - at - rest.ms)) / walk : 1;
	const spot = along(from, to, Math.min(1, Math.max(0, part)));
	return { x: spot.x, y: spot.y + Math.sin(part * Math.PI * 2) * sway, walks };
}

/** One drink: the trunk in the water, then lifted, and perhaps some of it thrown up. In milliseconds. */
const DRINK = { low: 3200, lift: 900, high: 2600 };
const DRINK_MS = DRINK.low + DRINK.lift * 2 + DRINK.high;
/** One mouthful: the trunk pulls at the plant, goes to the mouth, and hangs down again. In milliseconds. */
const EAT = { pull: 1900, lift: 900, chew: 1900, lower: 700 };
const EAT_MS = EAT.pull + EAT.lift + EAT.chew + EAT.lower;
/** Where an elephant finds water: in the clearing, only outside its finished wall, or in the river behind it. */
export type Water = "none" | "inside" | "outside" | "river";
/** Where it stops, on which side of the clearing, and what it eats there. */
type Stop = Spot & { side: number; plant?: Spot };
const sizeAt = (y: number, depth: Depth) => 0.62 * depth(y) + 0.12;

/**
 * An elephant that comes while someone is there. It steals up to the clearing,
 * thinks better of it, and goes. Or it eats from the wild plants outside, and
 * once there is water, it comes to drink.
 */
export class SneakingElephant {
	private sneak: Sneak | null = null;
	private last: Spot | null = null;
	private prints: Print[] = [];
	private nextAt = Infinity;

	/** Starts the wait for the first one. */
	expect(now: number): void {
		if (this.nextAt === Infinity) this.nextAt = now + between(GROVE_SETTINGS.sneakAfter);
	}

	/** Sends one now, to eat, to drink or to the edge of the clearing, somewhere else than the last time and in sight if it can. */
	come(
		land: Land,
		water: Water,
		plants: Spot[],
		see: { depth: Depth; inSight: (spot: Spot) => boolean; open: (spot: Spot) => boolean },
		now: number,
	): void {
		const food =
			water !== "river" && Math.random() < GROVE_SETTINGS.feedChance ? this.meals(land, plants, see) : [];
		const drinks = food.length
			? false
			: water === "outside" ||
				water === "river" ||
				(water === "inside" && Math.random() < GROVE_SETTINGS.drinkChance);
		const banks = drinks ? this.banks(land, water, see.depth).filter(see.open) : [];
		const spots: Stop[] = food.length ? food : banks.length ? banks : this.edges(land);
		const near = spots.filter(see.inSight).slice(0, 4);
		const last = this.last;
		const far = (spot: Spot) => (last ? Math.hypot(spot.x - last.x, spot.y - last.y) : 0);
		const to = (near.length ? near : spots.slice(0, 4)).reduce((a, b) => (far(b) > far(a) ? b : a));
		this.last = to;
		// Out of the woods, and never along the road.
		const from = {
			x: to.side > 0 ? FIELD.right + 170 : FIELD.left - 170,
			y:
				water === "river" && banks.length
					? to.y
					: water === "outside" && banks.length
						? to.y + 40
						: to.y + (to.y < gateAt(land).y ? -60 : 60),
		};
		const { elephantPace, sneakLook, sneakSpots, sprayChance, sneakAgainAfter } = GROVE_SETTINGS;
		const pace = () => elephantPace[0] + Math.random() * (elephantPace[1] - elephantPace[0]);
		const legs = [legOf(from, to, now, pace())];
		const plant = to.plant ?? null;
		const sprays = banks.length ? Array.from({ length: 3 }, () => Math.random() < sprayChance) : null;
		let leaves =
			legs[0].until + (plant ? BITES * EAT_MS : sprays ? sprays.length * DRINK_MS : between(sneakLook));
		// One that only looks may try again a little farther along the edge.
		for (let tries = Math.floor(Math.random() * sneakSpots); !sprays && !plant && tries > 0; tries--) {
			const here = legs[legs.length - 1].to;
			const next = this.edges(land).find((spot) => {
				const far = Math.hypot(spot.x - here.x, spot.y - here.y);
				return spot.side === to.side && far > 60 && far < 210;
			});
			if (!next) break;
			legs.push(legOf(here, next, leaves, pace() * 0.8, true));
			leaves = legs[legs.length - 1].until + between(sneakLook);
		}
		legs.push(legOf(legs[legs.length - 1].to, from, leaves, pace()));
		this.sneak = { legs, hurry: false, sprays, plant, right: to.side < 0 };
		this.nextAt = legs[legs.length - 1].until + between(sneakAgainAfter);
	}

	/** Spots just outside plants near the clearing, with room for the trunk to reach them. */
	private meals(
		land: Land,
		plants: Spot[],
		{ depth, inSight }: { depth: Depth; inSight: (spot: Spot) => boolean },
	): Stop[] {
		const [cx, cy, rx, ry] = land;
		const gate = gateAt(land);
		const stops = plants
			.filter((plant) => {
				const out = Math.hypot((plant.x - cx) / rx, (plant.y - cy) / ry);
				// To either side, where nothing hides it and no buttons lie over it.
				const beside = Math.abs(plant.x - cx) > rx * 0.55 && plant.y > 380 && plant.y < FIELD.height - 180;
				return beside && out < 1.45 && Math.hypot(plant.x - gate.x, plant.y - gate.y) > 230 && inSight(plant);
			})
			.map((plant) => {
				const side = plant.x > cx ? 1 : -1;
				const y = plant.y + 3;
				return { x: plant.x + side * 122 * sizeAt(y, depth), y, side, plant };
			})
			.sort(() => Math.random() - 0.5);
		// Where all of it can be seen, if there is such a spot.
		const whole = stops.filter(({ x, y, side }) => inSight({ x: x + side * 90, y }));
		return whole.length ? whole : stops;
	}

	/** The plant it eats from, and how many mouthfuls it has taken. */
	meal(now: number): { plant: Spot; bites: number } | null {
		const { plant, legs } = this.sneak ?? {};
		if (!plant || !legs || now < legs[0].until) return null;
		const since = Math.min(now, legs[1].at) - legs[0].until;
		return { plant, bites: Math.min(BITES, Math.floor((since + EAT_MS - EAT.pull) / EAT_MS)) };
	}

	/** Spots on the edge of the clearing, clear of the gate. */
	private edges(land: Land): (Spot & { side: number })[] {
		const [cx, cy, rx, ry] = land;
		const gate = gateAt(land);
		return Array.from({ length: 24 }, () => {
			const side = Math.random() < 0.5 ? -1 : 1;
			// Up to 60 degrees above and below the middle of either side.
			const turn = (Math.random() * 2 - 1) * (Math.PI / 3);
			const x = cx + side * Math.cos(turn) * (rx + 60);
			return { x, y: Math.max(330, cy + Math.sin(turn) * (ry + 45)), side };
		}).filter(({ x, y }) => Math.hypot(x - gate.x, y - gate.y) > 230);
	}

	/** Spots beside the water, just far enough from it for the trunk to hang in. */
	private banks(land: Land, water: Water, depth: Depth): (Spot & { side: number })[] {
		if (water === "river") {
			return Array.from({ length: 60 }, () => {
				const x = FIELD.left + 120 + Math.random() * (FIELD.right - FIELD.left - 240);
				// It comes from the nearer side, and looks along the river.
				return { x, y: RIVER.low - 7, side: x > land[0] ? 1 : -1 };
			}).filter((spot) => isRiverOpen(land, spot));
		}
		const [, cy, , ry] = land;
		const pool = poolAt(land);
		return Array.from({ length: 24 }, () => {
			const side = Math.random() < 0.5 ? -1 : 1;
			const y = water === "outside" ? pool.y + 12 : cy + (Math.random() * 1.3 - 0.6) * ry;
			const reach = 118 * sizeAt(y, depth) + (water === "outside" ? 50 : 6);
			return { x: (water === "outside" ? pool.x : streamX(y)) + side * reach, y, side };
		});
	}

	get isDue(): (now: number) => boolean {
		return (now) => !this.sneak && now >= this.nextAt;
	}

	wait(now: number): number {
		return this.sneak ? 0 : this.nextAt - now;
	}

	/** What the one here has come for. Without either, it has something to hide. */
	get comesTo(): "eat" | "drink" | null {
		return this.sneak?.plant ? "eat" : this.sneak?.sprays ? "drink" : null;
	}

	/** Seen! It turns at once. */
	startle(now: number): void {
		const sneak = this.sneak;
		const home = sneak?.legs[0].from;
		const at = this.at(now);
		if (!sneak || !home || !at || this.comesTo || now >= sneak.legs[sneak.legs.length - 1].at) return;
		sneak.legs = [legOf(at, home, now, 2.4, true)];
		sneak.hurry = true;
		this.nextAt = sneak.legs[0].until + between(GROVE_SETTINGS.sneakAgainAfter);
	}

	/** Where it is now, or null. */
	at(now: number): (Spot & { walks: boolean; goesTo: Spot | null }) | null {
		const { legs } = this.sneak ?? {};
		if (!legs) return null;
		if (now > legs[legs.length - 1].until) {
			this.sneak = null;
			return null;
		}
		const begun = legs.filter(({ at }) => at <= now);
		const leg = begun[begun.length - 1] ?? legs[0];
		if (now >= leg.until) return { ...leg.to, walks: false, goesTo: null };
		return { ...onLeg(leg, now), goesTo: leg.to };
	}

	actor(now: number, depth: Depth): Actor | null {
		const at = this.at(now);
		const sneak = this.sneak;
		if (!at || !sneak) return null;
		const { legs, sprays, hurry } = sneak;
		const size = sizeAt(at.y, depth);
		const stands = !at.goesTo;
		if (sprays && stands) return this.drinker(at, size, sneak, now);
		if (sneak.plant && stands) return this.eater(at, size, sneak, now);
		// A few steps to the side are taken with the eyes on the clearing.
		const ahead = at.goesTo ? at.goesTo.x - at.x : 0;
		const last = legs[legs.length - 1];
		const aside = at.goesTo && at.goesTo !== last.to && legs[0].to !== at.goesTo;
		const right = stands || aside ? sneak.right : Math.abs(ahead) > 1 ? ahead > 0 : at.x > legs[0].from.x;
		if (at.walks) this.leavePrint(at, size, right, now);
		const since = legs.filter(({ until }) => until <= now).at(-1)?.until ?? now;
		const until = legs.find(({ at: begins }) => begins > now)?.at ?? now;
		const looking = stands ? Math.min(1, (now - since) / 900, Math.max(0, until - now) / 700) : 0;
		return {
			y: at.y,
			draw: (g) =>
				drawElephant(g, at.x, at.y, {
					size,
					step: at.walks ? now / (hurry ? 95 : 240) : 0,
					// It stretches its trunk towards the leaves, slowly, and smells the air.
					reach: ease(looking) * 0.5,
					curl: at.walks ? 0 : Math.sin(now / 800),
					right,
				}),
		};
	}

	/** One foot after the other, to either side of its way. */
	private leavePrint({ x, y }: Spot, size: number, right: boolean, now: number): void {
		const last = this.prints[this.prints.length - 1];
		if (last && now - last.at < 4000 && Math.hypot(x - last.x, (y - last.y) * 1.6) < 38 * size) return;
		const foot = this.prints.length % 2 ? 7 : -5;
		this.prints.push({ x, y: y + foot * size, at: now, size, right });
	}

	/** Its footprints, each with how much of it is still to be seen: from 1 down to 0. */
	tracks(now: number): (Print & { left: number })[] {
		const lasts = GROVE_SETTINGS.printsLast * 1000;
		this.prints = this.prints.filter(({ at }) => now - at < lasts);
		return this.prints.map((print) => ({
			...print,
			left: Math.min(1, (1 - (now - print.at) / lasts) * 1.6),
		}));
	}

	private eater(at: Spot, size: number, { legs, right }: Sneak, now: number): Actor {
		const time = (now - legs[0].until) % EAT_MS;
		const lifting = time - EAT.pull;
		const eat = ease(Math.min(1, Math.max(0, lifting / EAT.lift), Math.max(0, (EAT_MS - time) / EAT.lower)));
		// It tugs at the leaves, and later chews.
		const curl = lifting < 0 ? Math.sin(now / 210) * 0.9 : Math.sin(now / 160) * 0.25 * eat;
		const leaves = lifting > 0 && lifting < EAT.lift + 350;
		return {
			y: at.y,
			draw: (g) => drawElephant(g, at.x, at.y, { size, eat, curl, leaves, right }),
		};
	}

	private drinker(at: Spot, size: number, { legs, right, sprays }: Sneak, now: number): Actor {
		const since = now - legs[0].until;
		const time = since % DRINK_MS;
		const up = time - DRINK.low;
		const lifted = ease(
			Math.min(1, Math.max(0, up / DRINK.lift), Math.max(0, (DRINK_MS - time) / DRINK.lift)),
		);
		const sprayed = sprays?.[Math.floor(since / DRINK_MS)];
		const part = (up - DRINK.lift * 0.8) / DRINK.high;
		return {
			y: at.y,
			draw: (g) => {
				// Without a spray the trunk only goes halfway, to the mouth.
				const reach = lifted * (sprayed ? 1 : 0.35);
				drawElephant(g, at.x, at.y, { size, reach, curl: Math.sin(now / 700) * (1 - lifted), right });
				if (sprayed && part > 0 && part < 1) drawSpray(g, at.x, at.y, size, right, part);
			},
		};
	}
}

type Visit = {
	kind: "butterfly" | "bird";
	flower: Placed;
	/** Which side it comes from: -1 left, 1 right. */
	side: number;
	at: number;
	arrives: number;
	leaves: number;
	gone: number;
};

/** A butterfly or a bird that comes to a wildflower now and then. Nobody announces it. */
export class FlowerVisitor {
	private visit: Visit | null = null;
	private nextAt = Infinity;
	private newest = 0;

	/** Call it with every new view. A flower that has only just opened may draw one at once. */
	expect(flowers: Placed[], now: number): void {
		const last = flowers.at(-1);
		if (!last || last.at === this.newest) return;
		this.newest = last.at;
		const { freshFor, freshVisitChance, visitorAfter } = GROVE_SETTINGS;
		const fresh = Date.now() - last.at < freshFor * 60_000 && Math.random() < freshVisitChance;
		const next = now + (fresh ? 2500 : between(visitorAfter));
		if (!this.visit) this.nextAt = Math.min(this.nextAt, next);
	}

	/** Sends one when it is time, to a flower that can be seen from here if there is one. */
	move(flowers: Placed[], inSight: (flower: Placed) => boolean, now: number): void {
		if (this.visit && now > this.visit.gone) {
			this.visit = null;
			this.nextAt = now + between(GROVE_SETTINGS.visitorAgainAfter);
		}
		if (this.visit || now < this.nextAt || !flowers.length) return;
		const seen = flowers.filter(inSight);
		const from = seen.length ? seen : flowers;
		const flower =
			Math.random() < 0.5 ? from[from.length - 1] : from[Math.floor(Math.random() * from.length)];
		const kind = Math.random() < 0.65 ? "butterfly" : "bird";
		const flight = kind === "butterfly" ? 6500 : 2300;
		const arrives = now + flight;
		const leaves = arrives + 7000 + Math.random() * 6000;
		const side = Math.random() < 0.5 ? -1 : 1;
		this.visit = { kind, flower, side, at: now, arrives, leaves, gone: leaves + flight };
	}

	get present(): boolean {
		return this.visit !== null;
	}

	wait(now: number): number {
		return this.visit ? 0 : this.nextAt - now;
	}

	actor(now: number, depth: Depth): Actor | null {
		const visit = this.visit;
		if (!visit) return null;
		const { kind, flower, side, at, arrives, leaves, gone } = visit;
		const away =
			now < arrives ? 1 - (now - at) / (arrives - at) : Math.max(0, (now - leaves) / (gone - leaves));
		const size = depth(flower.y);
		const leaving = now > leaves;
		// It goes on past the flower, not back the way it came.
		const way = leaving ? -side : side;
		if (kind === "butterfly") {
			const flutter = Math.min(1, away * 5);
			const x = flower.x + way * 380 * away + Math.sin(now / 420) * 26 * flutter;
			const lift = 21 * size + 210 * away + Math.sin(now / 260) * 20 * flutter;
			const open = away > 0 ? Math.abs(Math.sin(now / 75)) : 0.5 + 0.5 * Math.sin(now / 620);
			return {
				y: flower.y + 1,
				draw: (g) => drawButterfly(g, x, flower.y - lift, open, 1.15 * size, flower.at),
			};
		}
		const stand = flower.x + side * 24;
		const x = stand + way * 520 * away;
		const lift = 330 * away ** 1.4;
		const beat = (now % 3200) / 3200;
		const peck = away > 0 || beat < 0.55 ? 0 : Math.abs(Math.sin((beat - 0.55) * 14));
		return {
			y: flower.y + 4,
			draw: (g) =>
				drawBird(g, x, flower.y + 4 - lift, {
					flap: away > 0 ? Math.sin(now / 45) : null,
					peck,
					right: side < 0,
					size: 1.25 * size,
				}),
		};
	}
}
