/**
 * The ways animals take through a grove: round trees and bushes, in by an opening of the wall, and
 * over the stones only where an animal of that kind can.
 */
import type { Bush } from "./groveGround";
import { GATE_SLANT, isPlant } from "./groveItems";
import { RIVER } from "./groveHorizon";
import { depth, gateAt, gateSize, roadY, streamX, type Land } from "./groveRules";
import { FIELD } from "./groveState";

export type Spot = { x: number; y: number };
export type Walker = "deer" | "cattle" | "elephant";

/** A stretch of the wall from one stone to the next, and how many stones high it is. */
export type Stretch = { from: Spot; to: Spot; high: number };

/** Something to walk round, and how far off. */
export type Solid = Spot & { room: number };

export type Terrain = {
	land: Land;
	/** The stones that lie there, in their order round the clearing. */
	stones: (Spot & { high: number; gap?: number })[];
	/** Nothing gets through the gate. */
	closed: boolean;
	/** Posts stand in the stream where it passes the wall. Only a deer slips between them. */
	posts: boolean;
	/** The road to the gate is clear. */
	road: boolean;
	solids: Solid[];
	bushes: Bush[];
};

/**
 * How high a wall each of them still gets over: a deer leaps it, cattle step over a single
 * stone, and an elephant over two. Anything higher they go round.
 */
export const GETS_OVER: Record<Walker, number> = { deer: 3, cattle: 1, elephant: 2 };

/** Going up or down the field covers more ground than it seems to. It is how an animal lies on it, too. */
export const STEEP = 2.2;
export const gap = (a: Spot, b: Spot): number => Math.hypot(b.x - a.x, (b.y - a.y) * STEEP);

/**
 * Animals are drawn from the side. Straight up or down the field they would seem to be pushed along, so they
 * take a gentle slope, and turn back on another where the way is too short for one.
 */
const SLOPES: readonly Walker[] = ["cattle", "elephant", "deer"];
/** How much more it costs to go that way, for one that keeps to gentle slopes. */
const steepness = (dx: number, dy: number): number => {
	const slope = Math.abs(dy) / Math.max(0.001, Math.abs(dx));
	return slope <= 0.34 ? 1 : slope <= 0.62 ? 2 : slope <= 1.05 ? 5 : 16;
};
/** Turning round is worth going this much farther for. */
const TURNS_ROUND = 150;
const turnsBack = (a: Spot, b: Spot, c: Spot): boolean => (b.x - a.x) * (c.x - b.x) < 0;

const CELL = 14;
const EDGE = 190;
const LEFT = FIELD.left - EDGE;
const TOP = RIVER.low - 28;
const WIDE = Math.ceil((FIELD.right + EDGE - LEFT) / CELL);
const TALL = Math.ceil((FIELD.height - TOP) / CELL);
/** Stones that lie closer than this have no room between them, nor have neighbours in a row of few words. */
const JOINED = 44;

const cellOf = ({ x, y }: Spot): number => {
	const across = Math.min(WIDE - 1, Math.max(0, Math.floor((x - LEFT) / CELL)));
	const down = Math.min(TALL - 1, Math.max(0, Math.floor((y - TOP) / CELL)));
	return down * WIDE + across;
};
const middleOf = (cell: number): Spot => ({
	x: LEFT + ((cell % WIDE) + 0.5) * CELL,
	y: TOP + (Math.floor(cell / WIDE) + 0.5) * CELL,
});

/** The stretches of the wall, with single stones as stretches of no length. */
export function wallOf(stones: Terrain["stones"]): Stretch[] {
	const laid = stones.filter(({ high }) => high > 0);
	return laid.flatMap((stone) => {
		const near = laid.filter(
			(other) =>
				other !== stone &&
				Math.hypot(other.x - stone.x, other.y - stone.y) < Math.max(JOINED, 1.2 * (stone.gap ?? 0)),
		);
		const alone = { from: stone, to: stone, high: stone.high };
		// Between two stones the lower one counts.
		return [
			alone,
			...near
				.filter((other) => other.x > stone.x || (other.x === stone.x && other.y > stone.y))
				.map((other) => ({ from: stone, to: other, high: Math.min(stone.high, other.high) })),
		];
	});
}

/** Where two lines cross, as a part of the first, or null. */
function crossing(a: Spot, b: Spot, c: Spot, d: Spot): number | null {
	const [rx, ry, sx, sy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
	const turn = rx * sy - ry * sx;
	if (!turn) return null;
	const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / turn;
	const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / turn;
	return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

export class Ways {
	private readonly wall: Stretch[];
	private readonly costs = new Map<Walker, Float32Array>();

	constructor(private readonly terrain: Terrain) {
		this.wall = wallOf(terrain.stones);
	}

	/** The bushes and the high grass round the clearing. */
	get plants(): Bush[] {
		return this.terrain.bushes.filter(({ kind }) => isPlant(kind));
	}

	/** What a step costs in each cell of the field. Where nothing gets through, it has no end. */
	private costOf(who: Walker): Float32Array {
		const known = this.costs.get(who);
		if (known) return known;
		const { land, closed, posts, road, solids, bushes } = this.terrain;
		const cost = new Float32Array(WIDE * TALL).fill(1);
		/** Every cell round a spot. */
		const mark = (at: Spot, rx: number, ry: number, set: (cell: number) => void) => {
			for (let y = at.y - ry; y <= at.y + ry + CELL; y += CELL) {
				for (let x = at.x - rx; x <= at.x + rx + CELL; x += CELL) {
					const cell = cellOf({ x, y });
					const middle = middleOf(cell);
					if (((middle.x - at.x) / rx) ** 2 + ((middle.y - at.y) / ry) ** 2 <= 1) set(cell);
				}
			}
		};
		for (let cell = 0; cell < cost.length; cell++) {
			// Only what comes to the river to drink goes down to it.
			if (middleOf(cell).y < RIVER.low + 24) cost[cell] = who === "elephant" ? 1.6 : 6;
		}
		for (const { x, y, size } of bushes) {
			mark({ x, y: y - 8 }, 26 * size, 17 * size, (cell) => {
				cost[cell] = Math.min(4.5, cost[cell] + 1.6);
			});
		}
		const gate = gateAt(land);
		if (road) {
			for (let x = gate.x; x < FIELD.right + EDGE; x += CELL / 2) {
				mark({ x, y: roadY(gate, x) }, CELL, 16, (cell) => {
					cost[cell] = who === "cattle" ? 0.6 : 0.9;
				});
			}
		}
		const body = { deer: [24, 12], cattle: [30, 14], elephant: [44, 20] }[who];
		for (const { x, y, room } of solids) {
			mark({ x, y }, room + body[0] * 0.5, room * 0.55 + body[1] * 0.4, (cell) => {
				cost[cell] = Infinity;
			});
		}
		for (const { from, to, high } of this.wall) {
			const over = high <= GETS_OVER[who];
			// It looks odd to get over the wall head-on, where it runs across.
			const across = Math.abs(to.x - from.x) > Math.abs(to.y - from.y) ? 5 : 0;
			const parts = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 6));
			for (let i = 0; i <= parts; i++) {
				const at = {
					x: from.x + ((to.x - from.x) * i) / parts,
					y: from.y + ((to.y - from.y) * i) / parts,
				};
				mark(at, body[0], 14, (cell) => {
					cost[cell] = over ? Math.max(cost[cell], 3 + high + across) : Infinity;
				});
			}
		}
		const shut = (at: Spot, rx: number, ry: number) =>
			mark(at, rx, ry, (cell) => {
				cost[cell] = Infinity;
			});
		if (posts && who !== "deer") {
			const [, cy, , ry] = land;
			for (const y of [cy - ry + 6, cy + ry + 6]) shut({ x: streamX(y), y }, 70, 16);
		}
		// Between its posts, the way is free or barred, however close the stones come to them.
		const post = 46 * gateSize(gate);
		if (closed)
			for (const k of [-1, -0.5, 0, 0.5, 1])
				shut({ x: gate.x + k * post * GATE_SLANT[0], y: gate.y + k * post * GATE_SLANT[1] }, 30, 16);
		else {
			for (let x = gate.x - 70; x <= gate.x + 80; x += CELL / 2) {
				cost[cellOf({ x, y: x > gate.x ? roadY(gate, x) + 1 : gate.y + 1 })] = 0.7;
			}
		}
		this.costs.set(who, cost);
		return cost;
	}

	/** Whether an animal can stand here, clear of the wall and of whatever else stands there. */
	isOpen(who: Walker, spot: Spot): boolean {
		return this.costOf(who)[cellOf(spot)] < 2.5;
	}

	/** The way from one spot to the other, or null when there is none. `others` are walked round where there is room. */
	find(who: Walker, from: Spot, to: Spot, others: readonly Spot[] = []): Spot[] | null {
		const base = this.costOf(who);
		let cost = base;
		if (others.length) {
			cost = base.slice();
			for (let cell = 0; cell < cost.length; cell++) {
				const at = middleOf(cell);
				if (others.some((other) => gap(at, other) < 62)) cost[cell] += 5;
			}
		}
		const gentle = SLOPES.includes(who);
		const cells = search(cost, cellOf(from), cellOf(to), gentle);
		if (!cells) return null;
		const way = [from, ...cells.slice(1, -1).map(middleOf), to];
		return rounded(straightened(way, cost, gentle), cost, gentle);
	}

	/** Whether nothing stands in this way. */
	isFree(who: Walker, way: readonly Spot[]): boolean {
		const cost = this.costOf(who);
		return way.every((spot, i) => !i || costBetween(cost, way[i - 1], spot) < Infinity);
	}

	/** Where a way leads over the wall, as the ground covered until there, and how high it is there. */
	hurdles(way: readonly Spot[]): { at: number; high: number; wide: number }[] {
		const found: { at: number; high: number; wide: number }[] = [];
		let since = 0;
		for (let i = 1; i < way.length; i++) {
			const [a, b] = [way[i - 1], way[i]];
			const far = gap(a, b);
			for (const { from, to, high } of this.wall) {
				if (from === to) continue;
				const part = crossing(a, b, from, to);
				if (part !== null) found.push({ at: since + part * far, high, wide: 0 });
			}
			since += far;
		}
		found.sort((a, b) => a.at - b.at);
		// Two rows close together are taken in one.
		return found.reduce<typeof found>((all, next) => {
			const last = all[all.length - 1];
			if (last && next.at - last.at - last.wide / 2 < 70) {
				const [start, end] = [last.at - last.wide / 2, next.at];
				Object.assign(last, {
					at: (start + end) / 2,
					wide: end - start,
					high: Math.max(last.high, next.high),
				});
			} else all.push(next);
			return all;
		}, []);
	}
}

const AROUND = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy])).filter(([dx, dy]) => dx || dy);
const SLOPING = [-1, 1].flatMap((dy) => [-3, -2, 2, 3].map((dx) => [dx, dy]));

/** The cheapest way over the cells, or null. */
function search(cost: Float32Array, start: number, goal: number, gentle: boolean): number[] | null {
	// One that keeps to slopes is at a cell either on its way to the left or to the right.
	const count = cost.length;
	const spent = new Float32Array(gentle ? count * 2 : count).fill(Infinity);
	const before = new Int32Array(spent.length).fill(-1);
	const moves = gentle ? [...AROUND, ...SLOPING] : AROUND;
	const lengths = moves.map(([dx, dy]) => Math.hypot(dx, dy * STEEP) * (gentle ? steepness(dx, dy) : 1));
	const round = TURNS_ROUND / CELL;
	// The nearest cells come first. Kept in two plain lists, so that a phone finds a way in a few milliseconds.
	const guesses: number[] = [];
	const cells: number[] = [];
	const push = (guess: number, cell: number) => {
		let i = cells.length;
		for (; i;) {
			const up = (i - 1) >> 1;
			if (guesses[up] <= guess) break;
			guesses[i] = guesses[up];
			cells[i] = cells[up];
			i = up;
		}
		guesses[i] = guess;
		cells[i] = cell;
	};
	const drop = () => {
		const guess = guesses.pop() as number;
		const cell = cells.pop() as number;
		const { length } = cells;
		if (!length) return;
		let i = 0;
		for (;;) {
			let next = i * 2 + 1;
			if (next >= length) break;
			if (next + 1 < length && guesses[next + 1] < guesses[next]) next++;
			if (guesses[next] >= guess) break;
			guesses[i] = guesses[next];
			cells[i] = cells[next];
			i = next;
		}
		guesses[i] = guess;
		cells[i] = cell;
	};
	const [gx, gy] = [goal % WIDE, Math.floor(goal / WIDE)];
	const guess = (at: number) => {
		const cell = at % count;
		return Math.hypot((cell % WIDE) - gx, (Math.floor(cell / WIDE) - gy) * STEEP);
	};
	spent[start] = 0;
	push(guess(start), start);
	if (gentle) {
		spent[start + count] = 0;
		push(guess(start), start + count);
	}
	while (cells.length) {
		const [total, at] = [guesses[0], cells[0]];
		drop();
		const cell = at % count;
		if (cell === goal) {
			const way = [];
			for (let back = at; back >= 0; back = before[back]) way.push(back % count);
			return way.reverse();
		}
		if (total > spent[at] + guess(at) + 1e-3) continue;
		const [x, y] = [cell % WIDE, Math.floor(cell / WIDE)];
		const wasRight = at >= count;
		const spentHere = spent[at];
		for (let i = 0; i < moves.length; i++) {
			const dx = moves[i][0];
			const nx = x + dx;
			const ny = y + moves[i][1];
			if (nx < 0 || ny < 0 || nx >= WIDE || ny >= TALL) continue;
			const next = ny * WIDE + nx;
			// Whoever stands at the end of the way may stand close to something.
			let price = next === goal ? Math.min(cost[next], 3) : cost[next];
			// A longer step passes over the cells between.
			const ahead = dx > 0 ? 1 : -1;
			for (let k = dx * ahead - 1; k > 0; k--)
				price = Math.max(price, cost[cell + k * ahead], cost[next - k * ahead]);
			if (price === Infinity) continue;
			let now = spentHere + lengths[i] * price;
			let to = next;
			if (gentle) {
				const right = dx ? dx > 0 : wasRight;
				if (right !== wasRight) now += round;
				if (right) to += count;
			}
			// Rounding alone must not make a cell look cheaper, or the search would go over it again.
			if (now >= spent[to] - 1e-3) continue;
			spent[to] = now;
			before[to] = at;
			push(now + guess(to), to);
		}
	}
	return null;
}

/** What it costs to go straight from one spot to the other. */
function costBetween(cost: Float32Array, a: Spot, b: Spot, gentle = false): number {
	const far = gap(a, b);
	const parts = Math.max(1, Math.ceil(far / 7));
	let sum = 0;
	for (let i = 0; i <= parts; i++) {
		sum += cost[cellOf({ x: a.x + ((b.x - a.x) * i) / parts, y: a.y + ((b.y - a.y) * i) / parts })];
	}
	return (sum / (parts + 1)) * far * (gentle ? steepness(b.x - a.x, b.y - a.y) : 1);
}

/** Leaves out every turn that isn't needed. */
function straightened(way: Spot[], cost: Float32Array, gentle: boolean): Spot[] {
	const sums = [0];
	for (let i = 1; i < way.length; i++) {
		// From one cell to the next it may brush the corner of a third.
		const price = costBetween(cost, way[i - 1], way[i], gentle);
		const back = gentle && i > 1 && turnsBack(way[i - 2], way[i - 1], way[i]) ? TURNS_ROUND : 0;
		sums.push(sums[i - 1] + back + (price < Infinity ? price : 2 * gap(way[i - 1], way[i])));
	}
	const kept = [way[0]];
	for (let i = 0; i < way.length - 1;) {
		let next = i + 1;
		for (let j = Math.min(way.length - 1, i + 46); j > next; j--) {
			if (costBetween(cost, way[i], way[j], gentle) <= (sums[j] - sums[i]) * 1.04 + 2) {
				next = j;
				break;
			}
		}
		kept.push(way[next]);
		i = next;
	}
	return kept;
}

/** Cuts the corners, so that it walks in curves, but not where that would lead into something. */
function rounded(way: Spot[], cost: Float32Array, gentle: boolean): Spot[] {
	let line = way;
	for (let round = 0; round < 3; round++) {
		line = line.flatMap((spot, i) => {
			if (!i || i === line.length - 1) return [spot];
			// Where it turns back, it stops and turns. A curve there would lead straight up or down.
			if (gentle && turnsBack(line[i - 1], spot, line[i + 1])) return [spot];
			const cut = (other: Spot, by: number) => {
				const part = Math.min(0.25, by / (gap(spot, other) || 1));
				return { x: spot.x + (other.x - spot.x) * part, y: spot.y + (other.y - spot.y) * part };
			};
			for (const by of [60, 22]) {
				const [one, two] = [cut(line[i - 1], by), cut(line[i + 1], by)];
				const around = costBetween(cost, one, spot) + costBetween(cost, spot, two);
				if (costBetween(cost, one, two) <= around * 1.15) return [one, two];
			}
			return [spot];
		});
	}
	return line;
}

/** How deep in the field a spot lies, for the size of whoever stands there. */
export const sizeFor = (who: Walker, y: number): number =>
	who === "elephant" ? 0.62 * depth(y) + 0.12 : 1.05 * depth(y);
