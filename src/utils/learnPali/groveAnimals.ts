/** Animals that come and go while someone is in the grove. They change nothing. */
import { drawCow, type Cow } from "./groveCattle";
import { drawElephant, drawSpray, type ElephantKind } from "./groveElephant";
import { Flight } from "./groveFlight";
import { smooth } from "./groveGait";
import { isRiverOpen } from "./groveHerons";
import { bushScale } from "./groveGround";
import { RIVER } from "./groveHorizon";
import { BITES, drawDeer, type Deer } from "./groveItems";
import {
	GROVE_SETTINGS,
	depth as depthAt,
	gateAt,
	poolAt,
	roadY,
	streamX,
	type DeerVisit,
	type Land,
} from "./groveRules";
import { FIELD, type Placed } from "./groveState";
import { oval, rng, type Ctx } from "./groveTrees";
import { GATHERS, Walk, type Going, type Place } from "./groveWalk";
import { gap, sizeFor, type Spot, type Ways } from "./groveWays";
import { drawBird, drawButterfly } from "./groveWild";

export type Actor = { y: number; draw: (g: Ctx) => void };
/** Things farther up the field are farther away. */
type Depth = (y: number) => number;

const between = ([low, high]: readonly number[]) => (low + Math.random() * (high - low)) * 1000;
const share = (n: number) => n - Math.floor(n);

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

type Guest = {
	look: Look;
	/** Beyond the edge of the picture, so that none appears out of nowhere. */
	home: Spot;
	/** Where it grazes, or null until it has found a way there. */
	spot: Spot;
	comes: number;
	comesBy: Walk | null;
	leaves: number;
	goesBy: Walk | null;
	/** Whether it looks right while it stays. */
	right: boolean;
	/** Keeps two of them from doing the same at once. */
	odd: number;
};

/** Farther up than this lie the hills, the rice or the river. */
const HILLS_END = 330;
/** So long before it goes, it lifts its head or gets up. In milliseconds. */
const GETS_UP = 1900;
/** It looks for a way out again after so long, if there was none. */
const TRIES_AGAIN = 15_000;

/** How its head and body are while it stays, `since` it came and `until` it goes, and whether they move just then. */
function restOf(
	pose: Look["pose"],
	odd: number,
	since: number,
	until: number,
): { graze: number; lie: number; moves: boolean } {
	const settled = smooth((since - 900) / 1300) * smooth(until / 1000);
	if (pose === "rest") {
		const lie = Math.min(smooth((since - 900) / 1700), smooth(until / 1700));
		return { graze: 0, lie, moves: lie > 0 && lie < 1 };
	}
	// It looks up now and then, or down, for one that mostly stands.
	const every = 15_000 + odd * 5200;
	const time = share(since / every + 0.02) * every;
	const down = pose === "graze" ? 0.78 : 0.34;
	const low = smooth(time / 1200) * smooth((down * every - time) / 1100);
	const graze = low * settled;
	return { graze, lie: 0, moves: graze > 0 && graze < 1 };
}

/** Where the mouth of one that grazes is, for a full-grown one: so far ahead of its middle, and off the ground. */
const MOUTH = { deer: { ahead: 46, up: 5 }, cattle: { ahead: 51, up: 8 } };

const whoOf = ({ kind = "deer" }: DeerVisit) => kind;

/** Deer or cattle walk up, graze a while and go back. Deer stay where there is water. */
export class Herd {
	private guests: Guest[] = [];
	private want = "";
	private who: "deer" | "cattle" = "deer";
	private ways: (() => Ways) | null = null;
	private land: Land = [0, 0, 1, 1];
	private open: (spot: Spot) => boolean = () => true;
	private grass: () => Spot[] = () => [];
	private isSeen: (spot: Spot) => boolean = () => true;
	private still = false;

	/** Call it with every new view. It starts a visit only when the visit has changed. */
	invite(
		visit: DeerVisit,
		land: Land,
		ways: () => Ways,
		open: (spot: Spot) => boolean,
		now: number,
		still: boolean,
		grass: () => Spot[] = () => [],
		isSeen: (spot: Spot) => boolean = () => true,
	): void {
		// The wall and the gate may have changed since they came in.
		Object.assign(this, { ways, land, open, still, grass, isSeen, who: whoOf(visit) });
		const want = [visit.count, visit.stay, this.who, ...land].join();
		if (want === this.want) return;
		this.want = want;
		const [cx, cy, , ry] = land;
		// Those already here stay where they are. Any that are too many walk off.
		this.guests = this.guests.filter((guest) => !this.isGone(guest, now));
		const here = this.guests.filter(({ leaves }) => leaves > now);
		here.forEach((guest, i) => {
			if (i >= visit.count) {
				const soon = Math.max(now, guest.comes + (guest.comesBy?.lasts ?? 0)) + GETS_UP;
				guest.leaves = Math.min(guest.leaves, soon);
			} else if (visit.stay) guest.leaves = Infinity;
		});
		// Whoever had not set off yet stays at home.
		this.guests = this.guests.filter((guest) => guest.comesBy || here.indexOf(guest) < visit.count);
		const isDeer = this.who === "deer";
		(isDeer ? DEER : CATTLE).slice(here.length, visit.count).forEach((look, n) => {
			const i = here.length + n;
			const byWater = visit.stay && i % 2 === 0;
			const spot = this.findSpot(byWater);
			if (!spot) return;
			const gate = gateAt(land);
			const side = spot.x > cx ? 1 : -1;
			const home = isDeer
				? {
						x: side > 0 ? FIELD.right + 90 : FIELD.left - 90,
						y: Math.max(cy - ry * 0.3, Math.min(cy + ry * 0.75, spot.y - 20)),
					}
				: { x: FIELD.right + 90, y: roadY(gate, FIELD.right) };
			const guest: Guest = {
				look,
				home,
				spot,
				comes: still ? -Infinity : now + 600 + n * (isDeer ? 1700 : 4200),
				comesBy: null,
				leaves: Infinity,
				goesBy: null,
				// Those at the stream look towards the water. Cattle eat from the side they come from.
				right: byWater ? spot.x < streamX(spot.y) : isDeer && i % 3 === 1,
				odd: share(i * 0.37 + 0.11),
			};
			guest.spot = this.toGrass(guest);
			this.guests.push(guest);
			if (still) this.setOff(guest);
			else if (!visit.stay) {
				const { deerGraze, cattleGraze } = GROVE_SETTINGS;
				guest.leaves = guest.comes + between(isDeer ? deerGraze : cattleGraze);
			}
		});
	}

	private isGone = ({ leaves, goesBy }: Guest, now: number): boolean =>
		goesBy !== null && now > leaves + goesBy.lasts;

	/** Finds its way in as it sets off. Where the wall keeps it out, it grazes outside. */
	private setOff(guest: Guest): void {
		const ways = this.ways?.();
		if (!ways) return;
		const { look } = guest;
		let { home } = guest;
		const others = this.guests
			.filter((other) => other !== guest && other.comesBy)
			.map(({ spot }) => spot);
		let way = ways.find(this.who, home, guest.spot, others);
		if (!way) {
			for (let tries = 0; tries < 5 && !way; tries++) {
				const outside = this.findPlant(guest, ways) ?? this.findSpot(false, true);
				if (!outside) break;
				guest.spot = outside;
				// To a place beside the wall it comes straight over the wild land, not down the road.
				if (this.who === "cattle") guest.home = home = { x: home.x, y: outside.y + (guest.odd - 0.5) * 60 };
				// It eats from the side it comes from, and need not turn.
				guest.right = home.x < outside.x;
				way = ways.find(this.who, home, outside, others);
			}
		}
		// With no way to anywhere it stays at home, and never goes through the wall.
		if (!way) {
			this.guests = this.guests.filter((other) => other !== guest);
			return;
		}
		const long = gap(home, guest.spot);
		guest.comesBy = new Walk(this.who, way, {
			hurries: this.who === "deer" && long > 260,
			size: sizeOf(look),
			hurdles: ways.hurdles(way),
			ends: guest.right,
		});
		// It is already on its way, just out of sight.
		const under = this.still ? 0 : guest.comesBy.firstSeen(this.isSeen);
		guest.comes -= under;
		// The time it grazes counts from when it is there.
		if (guest.leaves < Infinity) guest.leaves += guest.comesBy.lasts - under;
	}

	/** Finds its way out, or stays longer while there is none. */
	private turnBack(guest: Guest): void {
		const { look, home, spot } = guest;
		const ways = this.ways?.();
		const way = ways?.find(this.who, spot, home);
		if (!ways || !way) {
			guest.leaves += TRIES_AGAIN;
			return;
		}
		guest.goesBy = new Walk(this.who, way, {
			hurries: this.who === "deer",
			size: sizeOf(look),
			hurdles: ways.hurdles(way),
		});
	}

	/** How far its mouth is ahead of its middle, and off the ground, where it stands. */
	private mouthOf(look: Look, y: number): { ahead: number; up: number } {
		const { ahead, up } = MOUTH[this.who];
		const size = sizeOf(look) * 1.05 * depthAt(y);
		return { ahead: ahead * size, up: up * size };
	}

	/** A step or two from its spot, so that there are blades of grass at its mouth. */
	private toGrass({ look, spot, right }: Guest): Spot {
		const [cx, cy, rx, ry] = this.land;
		// Clear of the wall and of the others.
		const isFree = (there: Spot) =>
			Math.hypot((there.x - cx) / rx, (there.y - cy) / ry) < 0.87 &&
			!this.guests.some((guest) => gap(guest.spot, there) < 100) &&
			this.open(there);
		const { ahead } = this.mouthOf(look, spot.y);
		const mouth = { x: spot.x + (right ? ahead : -ahead), y: spot.y };
		const near = this.grass()
			.map((blade) => ({ blade, far: gap(blade, mouth) }))
			.filter(({ far }) => far < 160)
			.sort((a, b) => a.far - b.far);
		for (const { blade } of near) {
			const there = { x: spot.x + blade.x - mouth.x, y: blade.y + 1 };
			if (isFree(there)) return there;
		}
		return spot;
	}

	/** Beside a bush or high grass outside the clearing, with its mouth in the leaves. */
	private findPlant({ look, home }: Guest, ways: Ways): Spot | null {
		const [cx, cy, rx, ry] = this.land;
		const spots = ways.plants.flatMap((plant): Spot[] => {
			const [dx, dy] = [(plant.x - cx) / rx, (plant.y - cy) / ry];
			const [turn, out] = [Math.atan2(dy, dx), Math.hypot(dx, dy)];
			// To the side of the road and to the front, where it can be seen.
			if (turn < -0.9 || turn > 1.7 || out < 1.08 || out > 1.5) return [];
			const { ahead } = this.mouthOf(look, plant.y);
			const x = plant.x + (home.x < plant.x ? -1 : 1) * (ahead + 18 * bushScale(plant));
			return [{ x, y: plant.y + 1 }];
		});
		const free = spots.filter(
			(spot) =>
				spot.y > HILLS_END &&
				spot.y < FIELD.height - 150 &&
				ways.isOpen(this.who, spot) &&
				this.open(spot) &&
				!this.guests.some((guest) => gap(guest.spot, spot) < 120),
		);
		return free[Math.floor(Math.random() * free.length)] ?? null;
	}

	private findSpot(byWater: boolean, outside = false): Spot | null {
		const [cx, cy, rx, ry] = this.land;
		const ways = this.ways?.();
		for (let i = 0; i < 90; i++) {
			// Outside, they keep to the side of the road and to the front, where they can be seen.
			const turn = outside ? -0.9 + Math.random() * 2.6 : Math.random() * Math.PI * 2;
			const out = outside ? 1.13 + Math.random() * 0.22 : 0.25 + Math.random() * 0.6;
			const y = cy + Math.sin(turn) * ry * out;
			const bank = Math.random() > 0.5 ? 88 : -88;
			const spot = { x: byWater ? streamX(y) + bank : cx + Math.cos(turn) * rx * out, y };
			const near = this.guests.some((guest) => gap(guest.spot, spot) < 120);
			if (near || !this.open(spot)) continue;
			if (!outside || (ways?.isOpen(this.who, spot) && y > HILLS_END && y < FIELD.height - 150)) return spot;
		}
		return null;
	}

	/** Those in sight, and whether any of them is walking. */
	actors(now: number, depth: Depth): { actors: Actor[]; walking: boolean } {
		let walking = false;
		this.guests = this.guests.filter((guest) => !this.isGone(guest, now));
		const actors = this.guests.flatMap((guest): Actor[] => {
			// Someone still to come keeps the picture alive.
			if (now < guest.comes) walking = true;
			if (now < guest.comes) return [];
			if (!guest.comesBy) this.setOff(guest);
			if (now > guest.leaves - GETS_UP && !guest.goesBy && !this.still) this.turnBack(guest);
			const { look, comes, comesBy, leaves, goesBy, odd } = guest;
			if (!comesBy) return [];
			const since = this.still ? Infinity : now - comes - comesBy.lasts;
			const goes = goesBy && now > leaves;
			const place = goes ? goesBy.at(now - leaves) : comesBy.at(this.still ? Infinity : now - comes);
			let rest = { graze: 0, lie: 0, moves: false };
			if (!goes && since >= 0) {
				rest = this.still
					? {
							graze: look.pose === "graze" ? 1 : 0,
							lie: look.pose === "rest" ? 1 : 0,
							moves: false,
						}
					: restOf(look.pose, odd, since, leaves - now);
			}
			// It still brings its feet together.
			if (!goes && since < GATHERS + 100) walking = true;
			if (place.walks || rest.moves || (goes && now < leaves + goesBy.lasts)) walking = true;
			return [
				{
					y: place.y,
					draw: (g) => {
						const pose = {
							size: 1.05 * depth(place.y),
							right: place.right,
							motion: place.motion,
							now: this.still ? 0 : now + odd * 9000,
							graze: rest.graze,
						};
						if ("cow" in look) drawCow(g, place.x, place.y, { ...pose, ...look.cow });
						else drawDeer(g, place.x, place.y, { ...pose, kind: look.deer, lie: rest.lie });
					},
				},
			];
		});
		return { actors, walking };
	}

	/** Where each of them is, in the same order until one is gone. */
	places(now: number): Spot[] {
		return this.guests.flatMap(({ comes, comesBy, leaves, goesBy }) =>
			comesBy ? [goesBy && now > leaves ? goesBy.at(now - leaves) : comesBy.at(now - comes)] : [],
		);
	}

	/** Where the mouths of those that have set off will be while they graze. */
	get mouths(): Spot[] {
		return this.guests.flatMap(({ look, spot, right, comesBy }) => {
			const { ahead, up } = this.mouthOf(look, spot.y);
			return comesBy ? [{ x: spot.x + (right ? ahead : -ahead), y: spot.y - up }] : [];
		});
	}

	/** Whether any of them is there to look at. */
	get present(): boolean {
		return this.guests.length > 0;
	}
}

/** A young one takes shorter steps. */
const sizeOf = (look: Look): number =>
	"cow" in look
		? look.cow.calf
			? 0.58
			: 1
		: look.deer === "fawn"
			? 0.62
			: look.deer === "stag"
				? 1.08
				: 0.94;

/** A walk in one go. */
type Leg = { way: Spot[]; to: Spot; at: number; until: number; walk: Walk; rests: Going["rests"] };

/** One elephant of those that came together. */
type Member = {
	kind: ElephantKind;
	/** To the first spot, perhaps to others near it, and away. */
	legs: Leg[];
	/** For one that comes to drink: whether it throws up water, for each time it lifts its trunk. */
	sprays: boolean[] | null;
	/** For one that comes to eat: the plant. */
	plant: Spot | null;
	/** Whether the clearing, or the water, is to its right. */
	right: boolean;
	/** Beyond the edge of the picture. */
	home: Spot;
};

/** How big each of them is beside the tusker. The calf is drawn to the measure of its mother. */
const SIZES: Record<ElephantKind, number> = { tusker: 1, mother: 0.92, calf: 0.92 };

type Print = Spot & { at: number; size: number; right: boolean; kind: ElephantKind };

function legOf(ways: Ways, way: Spot[], at: number, going: Going): Leg {
	const walk = new Walk("elephant", way, { hurdles: ways.hurdles(way), ...going });
	return { way, to: way[way.length - 1], at, until: at + walk.lasts, walk, rests: going.rests };
}

const lengthOf = (way: readonly Spot[]): number =>
	way.reduce((sum, spot, i) => sum + (i ? gap(way[i - 1], spot) : 0), 0);

/** On a longer way it may stop and listen. */
function restsOn(way: readonly Spot[]): { part: number; ms: number }[] {
	const long = gap(way[0], way[way.length - 1]);
	return long > 250 && Math.random() < 0.6
		? [{ part: 0.3 + Math.random() * 0.45, ms: between([1.6, 4]) }]
		: [];
}

function firstWay<T extends Spot>(
	spots: readonly T[],
	find: (spot: T) => Spot[] | null,
): [T, Spot[]] | [null, null] {
	for (const spot of spots) {
		const way = find(spot);
		if (way) return [spot, way];
	}
	return [null, null];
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
const sizeAt = (y: number) => sizeFor("elephant", y);

/** Who comes: the tusker, the mother on her own or with her calf, or the two grown ones. */
export type ElephantParty = "tusker" | "mother" | "calf" | "both";

function pickParty(): ElephantParty {
	const { elephantParties } = GROVE_SETTINGS;
	let left = Math.random();
	for (const [who, chance] of Object.entries(elephantParties) as [ElephantParty, number][])
		if ((left -= chance) < 0) return who;
	return "tusker";
}

/** Where one of them is, walking or standing. */
function placeOf({ legs }: Member, now: number): Place & { stands: boolean } {
	const leg = legs.filter(({ at }) => at <= now).at(-1) ?? legs[0];
	return { ...leg.walk.at(now - leg.at), stands: now >= leg.until };
}

/** Where a calf stands beside its mother, in her measures: how far ahead of her middle, and how far to our side. */
const BESIDE = [
	[30, 40],
	[-10, 42],
	[62, 34],
	[-60, 40],
	[40, -40],
	[-40, -40],
] as const;

/**
 * A calf that goes wherever its mother goes, close beside her: it sets off a moment after her, takes two
 * steps to one of hers, and stands by her. Without room for that, it stays at home.
 */
function calfOf({ legs, home, right, plant }: Member, ways: Ways): Member | null {
	const size = SIZES.calf;
	const besides = (at: Spot): Spot[] => {
		const by = size * sizeAt(at.y);
		// Where she eats, it doesn't stand before the plant.
		const spots = plant ? [BESIDE[1], BESIDE[3], BESIDE[5]] : BESIDE;
		return spots.map(([ahead, near]) => ({
			x: at.x + (right ? ahead : -ahead) * by,
			y: at.y + near * by,
		}));
	};
	const out = { x: home.x + (right ? -70 : 70), y: home.y + 26 };
	let from: Spot = out;
	const own: Leg[] = [];
	for (const leg of legs) {
		const last = leg === legs[legs.length - 1];
		const start = from;
		/** The way she takes, a little to the side of it. Where there is no room for that, it finds its own. */
		const wayTo = (spot: Spot): Spot[] | null => {
			const { length } = leg.way;
			const [out, there] = [leg.way[0], leg.to];
			const beside = leg.way.map(({ x, y }, i) => {
				const part = i / (length - 1);
				return {
					x: x + (start.x - out.x) * (1 - part) + (spot.x - there.x) * part,
					y: y + (start.y - out.y) * (1 - part) + (spot.y - there.y) * part,
				};
			});
			return ways.isFree("elephant", beside) ? beside : ways.find("elephant", start, spot);
		};
		const [to, way] = firstWay(last ? [out] : besides(leg.to), wayTo);
		if (!to || !way) return null;
		const before = own[own.length - 1];
		const at = Math.max(leg.at + between([0.4, 1.1]), before ? before.until + 200 : 0);
		const going: Going = {
			size,
			calf: true,
			// It stops where she stops.
			rests: leg.rests,
			...(last ? {} : { ends: right }),
		};
		// It keeps up with her.
		const stops = (leg.rests ?? []).reduce((sum, { ms }) => sum + ms, 0);
		const alone = legOf(ways, way, at, going).walk.lasts - stops;
		const pace = Math.max(0.6, Math.min(2, alone / Math.max(1500, leg.until - at + 500 - stops)));
		own.push(legOf(ways, way, at, { ...going, pace }));
		from = to;
	}
	return { kind: "calf", home: out, legs: own, sprays: null, plant: null, right };
}

/**
 * An elephant that comes while someone is there. It steals up to the clearing,
 * thinks better of it, and goes. Or it eats from the wild plants outside, and
 * once there is water, it comes to drink.
 */
export class SneakingElephant {
	/** Whoever is there: first the one that leads, then a calf or another one with it. */
	private party: Member[] = [];
	private last: Spot | null = null;
	private prints: Print[] = [];
	private nextAt = Infinity;

	/** Starts the wait for the first one. */
	expect(now: number): void {
		if (this.nextAt === Infinity) this.nextAt = now + between(GROVE_SETTINGS.sneakAfter);
	}

	/**
	 * Sends one now, to eat, to drink or to the edge of the clearing, somewhere else than the last time and in
	 * sight if it can. Now and then two come, or a mother with her calf.
	 */
	come(
		land: Land,
		water: Water,
		plants: Spot[],
		see: { ways: Ways; inSight: (spot: Spot) => boolean; open: (spot: Spot) => boolean },
		now: number,
		who: ElephantParty = pickParty(),
	): void {
		const food =
			water !== "river" && Math.random() < GROVE_SETTINGS.feedChance
				? this.meals(land, plants, see)
				: [];
		const drinks = food.length
			? false
			: water === "outside" ||
				water === "river" ||
				(water === "inside" && Math.random() < GROVE_SETTINGS.drinkChance);
		const banks = drinks ? this.banks(land, water).filter(see.open) : [];
		const spots: Stop[] = food.length ? food : banks.length ? banks : this.edges(land);
		const near = spots.filter(see.inSight).slice(0, 4);
		const last = this.last;
		const far = (spot: Spot) => (last ? Math.hypot(spot.x - last.x, spot.y - last.y) : 0);
		const choice = (near.length ? near : spots.slice(0, 4)).sort((a, b) => far(b) - far(a));
		// Out of the woods, and never along the road.
		const homeOf = (to: Stop) => ({
			x: to.side > 0 ? FIELD.right + 170 : FIELD.left - 170,
			y:
				water === "river" && banks.length
					? to.y
					: water === "outside" && banks.length
						? to.y + 40
						: to.y + (to.y < gateAt(land).y ? -60 : 60),
		});
		const { elephantPace, sneakLook, sneakSpots, sprayChance, sneakAgainAfter } = GROVE_SETTINGS;
		const kind = who === "tusker" || who === "both" ? "tusker" : "mother";
		// With a calf she takes her time.
		const slow = who === "calf" ? 0.8 : 1;
		const pace = () => slow * (elephantPace[0] + Math.random() * (elephantPace[1] - elephantPace[0]));
		const { ways } = see;
		// It takes the first spot that it can walk to. A high wall keeps it from the water inside.
		const [to, way] = firstWay(choice, (spot) => ways.find("elephant", homeOf(spot), spot));
		if (!to || !way) {
			this.nextAt = now + between(sneakAgainAfter);
			return;
		}
		this.last = to;
		const home = homeOf(to);
		const right = to.side < 0;
		const size = SIZES[kind];
		const legs = [legOf(ways, way, now, { pace: pace(), size, rests: restsOn(way), ends: right })];
		const plant = to.plant ?? null;
		const sprays = banks.length ? Array.from({ length: 3 }, () => Math.random() < sprayChance) : null;
		let leaves =
			legs[0].until + (plant ? BITES * EAT_MS : sprays ? sprays.length * DRINK_MS : between(sneakLook));
		const goOn = (way: Spot[], by: Going) => {
			legs.push(legOf(ways, way, leaves, { ...by, size }));
			leaves = legs[legs.length - 1].until;
		};
		// One that only looks may try again a little farther along the edge.
		for (let tries = Math.floor(Math.random() * sneakSpots); !sprays && !plant && tries > 0; tries--) {
			const here = legs[legs.length - 1].to;
			const next = this.edges(land).find((spot) => {
				const far = Math.hypot(spot.x - here.x, spot.y - here.y);
				return spot.side === to.side && far > 90 && far < 230;
			});
			const on = next && ways.find("elephant", here, next);
			// Straight along the wall it would have to go to and fro.
			if (!on || lengthOf(on) > 1.5 * gap(here, on[on.length - 1])) break;
			goOn(on, { pace: pace() * 0.8, ends: right });
			leaves += between(sneakLook);
		}
		const here = legs[legs.length - 1].to;
		const back = ways.find("elephant", here, home) ?? [here, home];
		goOn(back, { pace: pace(), rests: restsOn(back) });
		const leader: Member = { kind, home, legs, sprays, plant, right };
		const other =
			who === "calf"
				? calfOf(leader, ways)
				: who === "both"
					? this.second(
							leader,
							(banks.length
								? this.banks(land, water).filter(see.open)
								: this.edges(land)
							).filter((spot) => {
								const far = Math.hypot(spot.x - to.x, spot.y - to.y);
								return far > 190 && far < 520 && spot.y > 0;
							}),
							homeOf,
							ways,
						)
					: null;
		this.party = other ? [leader, other] : [leader];
		this.nextAt = this.isGoneAt + between(sneakAgainAfter);
	}

	/** Another grown one that comes a little later, to a spot not far off, and leaves with the first. */
	private second(
		{ legs, sprays }: Member,
		spots: Stop[],
		homeOf: (to: Stop) => Spot,
		ways: Ways,
	): Member | null {
		const [to, way] = firstWay(spots.slice(0, 5), (spot) => ways.find("elephant", homeOf(spot), spot));
		if (!to || !way) return null;
		const right = to.side < 0;
		const size = SIZES.mother;
		const at = legs[0].at + between([2.5, 6]);
		const comes = legOf(ways, way, at, { size, ends: right });
		const last = legs[legs.length - 1].at + between([0.8, 2.5]);
		const drinks = Math.max(1, Math.round((last - comes.until) / DRINK_MS));
		const leaves = sprays ? comes.until + drinks * DRINK_MS : Math.max(last, comes.until + 3000);
		const home = homeOf(to);
		const back = ways.find("elephant", to, home) ?? [to, home];
		return {
			kind: "mother",
			home,
			legs: [comes, legOf(ways, back, leaves, { size })],
			sprays: sprays && Array.from({ length: drinks }, () => Math.random() < 0.2),
			plant: null,
			right,
		};
	}

	/** Spots just outside plants near the clearing, with room for the trunk to reach them. */
	private meals(land: Land, plants: Spot[], { inSight }: { inSight: (spot: Spot) => boolean }): Stop[] {
		const [cx, cy, rx, ry] = land;
		const gate = gateAt(land);
		const stops = plants
			.filter((plant) => {
				const out = Math.hypot((plant.x - cx) / rx, (plant.y - cy) / ry);
				// To either side, where nothing hides it and no buttons lie over it.
				const beside =
					Math.abs(plant.x - cx) > rx * 0.55 && plant.y > 380 && plant.y < FIELD.height - 180;
				return (
					beside &&
					out < 1.45 &&
					Math.hypot(plant.x - gate.x, plant.y - gate.y) > 230 &&
					inSight(plant)
				);
			})
			.map((plant) => {
				const side = plant.x > cx ? 1 : -1;
				const y = plant.y + 3;
				return { x: plant.x + side * 122 * sizeAt(y), y, side, plant };
			})
			.sort(() => Math.random() - 0.5);
		// Where all of it can be seen, if there is such a spot.
		const whole = stops.filter(({ x, y, side }) => inSight({ x: x + side * 90, y }));
		return whole.length ? whole : stops;
	}

	/** The plant it eats from, and how many mouthfuls it has taken. */
	meal(now: number): { plant: Spot; bites: number } | null {
		const { plant, legs } = this.party[0] ?? {};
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
			// Not so far up that the hills begin. There it stands on the same edge, a little farther down.
			const y = Math.max(HILLS_END, cy + Math.sin(turn) * (ry + 45));
			const x = cx + side * Math.sqrt(1 - ((y - cy) / (ry + 45)) ** 2) * (rx + 60);
			return { x, y, side };
		}).filter(({ x, y }) => Math.hypot(x - gate.x, y - gate.y) > 230);
	}

	/** Spots beside the water, just far enough from it for the trunk to hang in. */
	private banks(land: Land, water: Water): (Spot & { side: number })[] {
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
			const reach = 118 * sizeAt(y) + (water === "outside" ? 50 : 6);
			return { x: (water === "outside" ? pool.x : streamX(y)) + side * reach, y, side };
		});
	}

	get isDue(): (now: number) => boolean {
		return (now) => !this.isHere && now >= this.nextAt;
	}

	wait(now: number): number {
		return this.isHere ? 0 : this.nextAt - now;
	}

	get isHere(): boolean {
		return this.party.length > 0;
	}

	/** Who is there, the one that leads first. */
	get kinds(): ElephantKind[] {
		return this.party.map(({ kind }) => kind);
	}

	/** When the last of them has gone. */
	private get isGoneAt(): number {
		return Math.max(...this.party.map(({ legs }) => legs[legs.length - 1].until));
	}

	/** What the first one has come for. Without either, it has something to hide. */
	get comesTo(): "eat" | "drink" | null {
		const [leader] = this.party;
		return leader?.plant ? "eat" : leader?.sprays ? "drink" : null;
	}

	/** Seen! They turn at once. */
	startle(now: number, ways: Ways): void {
		const [leader] = this.party;
		if (!leader || this.comesTo || now >= leader.legs[leader.legs.length - 1].at) return;
		for (const member of this.party) {
			const { kind, home, legs } = member;
			const at = placeOf(member, now);
			// The other one follows a moment later.
			const from = member === leader ? now : now + 350;
			const way = ways.find("elephant", at, home) ?? [at, home];
			const going = { hurries: true, size: SIZES[kind], calf: kind === "calf" };
			const { phase } = at.motion;
			const flees = legOf(ways, way, from, member === leader && at.walks ? { ...going, phase } : going);
			const waits = {
				...legs[0],
				to: at,
				at: now - 1,
				until: now,
				walk: new Walk("elephant", [at, at], at.walks ? { ...going, phase } : going),
			};
			member.legs = member === leader ? [flees] : [waits, flees];
		}
		this.nextAt = this.isGoneAt + between(GROVE_SETTINGS.sneakAgainAfter);
	}

	/** Where the first one is now, or null. */
	at(now: number): (Place & { stands: boolean }) | null {
		if (!this.isHere) return null;
		if (now > this.isGoneAt) {
			this.party = [];
			return null;
		}
		return placeOf(this.party[0], now);
	}

	/** Where each of them is that has set off. */
	places(now: number): Place[] {
		return this.party.filter(({ legs }) => now >= legs[0].at).map((member) => placeOf(member, now));
	}

	/** Whether (x, y) is on one of them. */
	isOn(x: number, y: number, now: number): boolean {
		return (
			this.at(now) !== null &&
			this.party.some((member) => {
				const at = placeOf(member, now);
				const [wide, tall] = member.kind === "calf" ? [50, 90] : [110, 160];
				return Math.abs(x - at.x) < wide && y < at.y + 20 && y > at.y - tall;
			})
		);
	}

	actors(now: number): Actor[] {
		if (!this.at(now)) return [];
		return this.party
			.filter(({ legs }) => now >= legs[0].at)
			.map((member) => {
				const at = placeOf(member, now);
				const { kind, legs, sprays, plant } = member;
				const size = SIZES[kind] * sizeAt(at.y);
				if (kind === "calf" && at.stands) return this.playing(at, size, member, now);
				if (sprays && at.stands) return this.drinker(at, size, member, now);
				if (plant && at.stands) return this.eater(at, size, member, now);
				if (at.walks) this.leavePrint(at, kind, size, now);
				const since = legs.filter(({ until }) => until <= now).at(-1)?.until ?? now;
				const until = legs.find(({ at: begins }) => begins > now)?.at ?? now;
				const looking = at.stands ? Math.min(1, (now - since - 300) / 1200, (until - now) / 900) : 0;
				return {
					y: at.y,
					draw: (g) =>
						drawElephant(g, at.x, at.y, {
							kind,
							size,
							motion: at.motion,
							now,
							// It stretches its trunk towards the leaves, slowly, and smells the air.
							reach: smooth(looking) * 0.5,
							curl: Math.sin(now / 800) * smooth(looking),
							right: at.right,
						}),
				};
			});
	}

	/** One foot after the other, to either side of its way. */
	private leavePrint({ x, y, right }: Place, kind: ElephantKind, size: number, now: number): void {
		const own = this.prints.filter((print) => print.kind === kind);
		const last = own[own.length - 1];
		const foot = kind === "calf" ? size * 0.55 : size;
		if (last && now - last.at < 4000 && gap({ x, y }, last) < 52 * foot) return;
		const side = own.length % 2 ? 7 : -5;
		this.prints.push({ x, y: y + side * foot, at: now, size: foot, right, kind });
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

	private eater(at: Place, size: number, { legs, kind }: Member, now: number): Actor {
		const { right, motion } = at;
		const time = (now - legs[0].until) % EAT_MS;
		const lifting = time - EAT.pull;
		const eat = smooth(
			Math.min(1, Math.max(0, lifting / EAT.lift), Math.max(0, (EAT_MS - time) / EAT.lower)),
		);
		// It tugs at the leaves, and later chews.
		const curl = lifting < 0 ? Math.sin(now / 210) * 0.9 : Math.sin(now / 160) * 0.25 * eat;
		const leaves = lifting > 0 && lifting < EAT.lift + 350;
		return {
			y: at.y,
			draw: (g) => drawElephant(g, at.x, at.y, { kind, size, motion, now, eat, curl, leaves, right }),
		};
	}

	/** A calf dips its trunk in, puts it to its mouth, swings it about, and looks at its mother. */
	private playing(at: Place, size: number, { legs }: Member, now: number): Actor {
		const { right, motion } = at;
		const leg = legs.filter(({ until }) => until <= now).at(-1) ?? legs[0];
		const settles = smooth((now - leg.until) / 900);
		const time = (now - leg.until) % 7400;
		const eat = settles * smooth(Math.min((time - 1300) / 700, (3300 - time) / 600));
		const reach = settles * smooth(Math.min((time - 4200) / 800, (6600 - time) / 700)) * 0.62;
		const curl = settles * Math.sin(now / 310) * (1 - eat) * 1.7;
		return {
			y: at.y,
			draw: (g) =>
				drawElephant(g, at.x, at.y, {
					kind: "calf",
					size,
					motion,
					now: now * 1.3,
					reach,
					eat,
					curl,
					right,
				}),
		};
	}

	private drinker(at: Place, size: number, { legs, sprays, kind }: Member, now: number): Actor {
		const { right, motion } = at;
		const since = now - legs[0].until;
		const time = since % DRINK_MS;
		const up = time - DRINK.low;
		const lifted = smooth(
			Math.min(1, Math.max(0, up / DRINK.lift), Math.max(0, (DRINK_MS - time) / DRINK.lift)),
		);
		const sprayed = sprays?.[Math.floor(since / DRINK_MS)];
		const part = (up - DRINK.lift * 0.8) / DRINK.high;
		return {
			y: at.y,
			draw: (g) => {
				// Without a spray the trunk only goes halfway, to the mouth.
				const reach = lifted * (sprayed ? 1 : 0.35);
				drawElephant(g, at.x, at.y, {
					kind,
					size,
					motion,
					now,
					reach,
					curl: Math.sin(now / 700) * (1 - lifted),
					right,
				});
				if (sprayed && part > 0 && part < 1) drawSpray(g, at.x, at.y, size, right, part);
			},
		};
	}
}

/** How long it eats from the tree, and when the branch breaks. */
const TAKES_MS = 3600;
const BREAKS_MS = 1500;
const FALLS_MS = 2100;

/** Elephants came, or a stray ox, while nobody looked in: one walks up to a tree, takes a branch, and leaves. */
export class Raid {
	private readonly comesBy: Walk;
	private readonly goesBy: Walk;
	private readonly size: number;
	/** It is already on its way when the learner first sees it. */
	private readonly begins: number;

	constructor(
		readonly tree: Spot & { id: string },
		private readonly by: "elephant" | "cattle",
		private readonly side: number,
		ways: Ways,
		private readonly isSeen: (spot: Spot) => boolean,
		now: number,
	) {
		const { x, y } = tree;
		const isOx = by === "cattle";
		this.size = isOx ? 1.1 * sizeFor(by, y) : 1.32 * sizeFor(by, y);
		const beside = x + side * (isOx ? 105 : 160) * this.size;
		// Where a seat stands in its place, it stands in front of it.
		const down = [24, 52, 80].find((far) =>
			ways.isFree(by, [
				{ x: beside, y: y + far },
				{ x: beside + side, y: y + far },
			]),
		);
		const stand = { x: beside, y: y + (down ?? 24) };
		const beyond = side > 0 ? FIELD.right + 170 : FIELD.left - 170;
		const home = { x: beyond, y: Math.min(FIELD.height - 160, Math.max(330, stand.y + 30)) };
		const going = (way: Spot[]): Going => ({
			pace: isOx ? 1.7 : 1.55,
			size: this.size / sizeFor(by, y),
			hurdles: ways.hurdles(way),
		});
		const way = ways.find(by, home, stand) ?? [home, stand];
		this.comesBy = new Walk(by, way, { ...going(way), ends: side < 0 });
		const back = ways.find(by, stand, home) ?? [stand, home];
		this.goesBy = new Walk(by, back, going(back));
		this.begins = now - this.comesBy.firstSeen(isSeen);
	}

	private get stands(): number {
		return this.begins + this.comesBy.lasts;
	}

	/** Until then the tree is whole. */
	isBroken(now: number): boolean {
		return now > this.stands + BREAKS_MS;
	}

	/** It has what it came for, and turns to go. */
	isLeaving(now: number): boolean {
		return now > this.stands + TAKES_MS;
	}

	/** It has walked out of sight. */
	isOver(now: number): boolean {
		const since = now - this.stands - TAKES_MS;
		return since > 0 && (since > this.goesBy.lasts || !this.isSeen(this.goesBy.at(since)));
	}

	actor(now: number): Actor {
		const { by, size, tree } = this;
		const since = now - this.stands;
		const leaves = since > TAKES_MS;
		const { x, y, motion, right } = leaves
			? this.goesBy.at(since - TAKES_MS)
			: this.comesBy.at(now - this.begins);
		const reach = smooth(Math.min((since - 200) / 900, (TAKES_MS - 150 - since) / 900));
		// It pulls at the branch until it gives.
		const pulls = since > 900 && since < BREAKS_MS ? Math.sin(now / 70) * 0.05 : 0;
		return {
			y,
			draw: (g) => {
				const pose = { size, motion, now, right, reach: reach + pulls * reach };
				if (by === "cattle") drawCow(g, x, y, { ...pose, coat: "grey" });
				else
					drawElephant(g, x, y, {
						...pose,
						reach: Math.min(1, pose.reach),
						leaves: since > BREAKS_MS && !leaves,
					});
				this.drawFalling(g, tree, (since - BREAKS_MS) / FALLS_MS);
			},
		};
	}

	private drawFalling(g: Ctx, tree: Spot, part: number): void {
		if (part <= 0 || part > 1.4) return;
		const random = rng(5);
		const { size, side } = this;
		for (let i = 0; i < 26; i++) {
			const fall = Math.min(1, Math.max(0, part * 1.25 - random() * 0.3));
			const x = tree.x + side * (20 + random() * 130);
			const y = tree.y - 170 * size * (1 - fall) - random() * 40 * (1 - fall) + random() * 24;
			g.globalAlpha = Math.min(1, (1.4 - part) * 3) * (fall ? 1 : 0);
			oval(g, x + Math.sin(fall * 8 + i) * 12, y, 7, 4, i % 3 ? "#5f9a5a" : "#8b6a48", fall * 6 + i);
		}
		g.globalAlpha = 1;
	}
}

type Visit = {
	kind: "butterfly" | "bird";
	flower: Placed;
	comes: Flight;
	goes: Flight;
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
		if (this.visit && now > this.visit.goes.until) {
			this.visit = null;
			this.nextAt = now + between(GROVE_SETTINGS.visitorAgainAfter);
		}
		if (this.visit || now < this.nextAt || !flowers.length) return;
		const seen = flowers.filter(inSight);
		const from = seen.length ? seen : flowers;
		const flower =
			Math.random() < 0.5 ? from[from.length - 1] : from[Math.floor(Math.random() * from.length)];
		this.send(Math.random() < 0.65 ? "butterfly" : "bird", flower, now);
	}

	/** It comes in over one edge of the field, and goes on over the other. */
	send(kind: Visit["kind"], flower: Placed, now: number): void {
		const side = Math.random() < 0.5 ? -1 : 1;
		const isBird = kind === "bird";
		const spot = { x: flower.x + (isBird ? side * 24 : 0), y: flower.y + (isBird ? 4 : 1) };
		const flight = isBird ? { pace: 300, climb: 250 } : { pace: 92, climb: 190 };
		const comes = new Flight(spot, side, now, "in", flight);
		const goes = new Flight(spot, -side, comes.until + 7000 + Math.random() * 6000, "out", flight);
		this.visit = { kind, flower, comes, goes };
	}

	get present(): boolean {
		return this.visit !== null;
	}

	/** The flower that a bird has come to, once it is there. */
	birdAt(now: number): Placed | null {
		const { kind, flower, comes } = this.visit ?? {};
		return kind === "bird" && flower && comes && now > comes.until ? flower : null;
	}

	wait(now: number): number {
		return this.visit ? 0 : this.nextAt - now;
	}

	actor(now: number, depth: Depth): Actor | null {
		const visit = this.visit;
		if (!visit) return null;
		const { kind, flower, comes, goes } = visit;
		const flight = now > goes.at ? goes : comes;
		const { x, up, away } = flight.placeAt(now);
		const flies = away > 0;
		const size = depth(flower.y);
		const { y } = flight.spot;
		if (kind === "butterfly") {
			const flutter = Math.min(1, away / 70);
			const lift = 21 * size + up + (Math.sin(now / 260) * 18 + Math.sin(now / 173) * 9) * flutter;
			const open = flies ? Math.abs(Math.sin(now / 75)) : 0.5 + 0.5 * Math.sin(now / 620);
			const sway = Math.sin(now / 420) * 24 * flutter;
			return { y, draw: (g) => drawButterfly(g, x + sway, y - lift, open, 1.15 * size, flower.at) };
		}
		const beat = share(now / 3200);
		const peck = flies || beat < 0.55 ? 0 : Math.abs(Math.sin((beat - 0.55) * 14));
		// A small bird beats its wings a few times, then shuts them and drops a little.
		const bound = share(now / 820);
		const near = Math.min(1, away / 120);
		const shut = near === 1 && bound > 0.62;
		const wave = -Math.sin(bound * Math.PI * 2) * 11 * near;
		return {
			y,
			draw: (g) =>
				drawBird(g, x, y - up + wave * size, {
					flap: flies ? (shut ? "shut" : Math.sin(now / 24)) : null,
					tilt: flies ? flight.slope(away) * (now > goes.at ? 1 : -0.6) : 0,
					peck,
					right: flight.right,
					size: 1.25 * size,
				}),
		};
	}
}
