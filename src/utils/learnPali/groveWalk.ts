/**
 * One walk along a way: when the animal is where, how fast it goes there, which way it faces, and
 * where it steps or leaps over a wall. All of it is worked out once, when it sets off.
 */
import { GAITS, smooth, strideOf, type Motion } from "./groveGait";
import { depth } from "./groveRules";
import { gap, sizeFor, type Spot, type Walker } from "./groveWays";

/** How each kind goes, in field units a second, and over how much ground it gets to its pace. */
const KINDS = {
	deer: { gait: GAITS.deer, walk: 42, fast: 112, starts: 45 },
	cattle: { gait: GAITS.cow, walk: 36, fast: 62, starts: 26 },
	elephant: { gait: GAITS.elephant, walk: 62, fast: 142, starts: 34 },
} as const;

export type Hurdle = { at: number; high: number; wide: number };

export type Going = {
	/** A share of the usual pace. */
	pace?: number;
	/** It trots or hurries, but for the first and the last stretch. */
	hurries?: boolean;
	/** A calf or a fawn takes shorter steps. */
	size?: number;
	/** The calf of an elephant has a gait of its own. */
	calf?: boolean;
	hurdles?: readonly Hurdle[];
	/** Where it stands still for a while: at which part of the way, and for how many milliseconds. */
	rests?: readonly { part: number; ms: number }[];
	/** It sets off from another walk, in full stride: where its feet were. */
	phase?: number;
	/** Whether it looks right once it is there. */
	ends?: boolean;
};

type Point = Spot & {
	/** Milliseconds since it set off, and the ground covered. */
	time: number;
	far: number;
	phase: number;
	fast: number;
	/** Whether it looks right. */
	right: boolean;
	/** For each unit of ground, how far that leads it to the right on the screen, and how far down. */
	across: number;
	sinks: number;
	leap: number;
	up: number;
	over: number;
	/** So long it stands here before it goes on. */
	waits: number;
};

export type Place = Spot & { right: boolean; motion: Motion; walks: boolean };

/** Ground covered between two points of the walk. */
const STEP = 5;
/** Once it has stopped, it brings its feet together, and then looks where it wants to. In milliseconds. */
export const GATHERS = 550;

export class Walk {
	private readonly points: Point[];
	/** How long it takes, in milliseconds. */
	readonly lasts: number;
	/** From when until when it stands. */
	private readonly stops: (readonly [number, number])[];

	constructor(
		who: Walker,
		way: readonly Spot[],
		private readonly going: Going = {},
	) {
		const kind = KINDS[who];
		const { pace = 1, hurries = false, size = 1, hurdles = [], rests = [], calf } = going;
		const gait = calf ? GAITS.elephantCalf : kind.gait;
		const ends = [0];
		for (let i = 1; i < way.length; i++) ends.push(ends[i - 1] + gap(way[i - 1], way[i]));
		const long = ends[ends.length - 1];
		const steps = Math.max(1, Math.ceil(long / STEP));
		let leg = 1;
		const spots = Array.from({ length: steps + 1 }, (_, i) => {
			const far = (long * i) / steps;
			while (leg < way.length - 1 && ends[leg] < far) leg++;
			const [a, b] = [way[leg - 1] ?? way[0], way[leg] ?? way[0]];
			const part = ends[leg] > ends[leg - 1] ? (far - ends[leg - 1]) / (ends[leg] - ends[leg - 1]) : 1;
			return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, far };
		});
		const rights = sidesOf(spots);
		const turns =
			who !== "deer"
				? rights.flatMap((right, i) => ((rights[i + 1] ?? right) !== right ? [i] : []))
				: [];
		let phase = going.phase ?? 0;
		let time = 0;
		this.points = spots.map((spot, i): Point => {
			const { far } = spot;
			const left = long - far;
			// It breaks into a trot once it is on its way, and out of it before it gets there.
			// Cattle and elephants stop before they turn back.
			const stops = turns.reduce((near, at) => Math.min(near, Math.abs(far - spots[at].far)), Infinity);
			const fast = hurries ? smooth((far - 30) / 70) * smooth((left - 40) / 110) : 0;
			let speed = (kind.walk + (kind.fast - kind.walk) * fast) * pace;
			speed *= Math.min(
				1,
				0.28 + 0.72 * smooth(far / kind.starts),
				0.28 + 0.72 * smooth(left / kind.starts),
				0.28 + 0.72 * smooth(stops / kind.starts),
			);
			let [leap, up, over] = [-1, 0, 0];
			const tall = sizeFor(who, spot.y) * size;
			for (const { at, high, wide } of hurdles) {
				const off = far - at;
				if (who === "deer") {
					const half = 62 * depth(spot.y) + wide / 2;
					// A short run, the leap, and a few quick steps after it.
					speed = Math.max(speed, 42 + 96 * smooth(1 - (Math.abs(off) - half) / 60));
					if (Math.abs(off) < half) {
						leap = (off + half) / (2 * half);
						up = 4 * leap * (1 - leap) * (high * 11 * depth(spot.y) + 20 * tall);
					}
				} else {
					// One foot after the other is lifted over the stones, and carefully.
					const near = smooth(1.5 - Math.abs(off) / (62 * tall));
					speed *= 1 - 0.45 * near;
					over = Math.max(over, near * (high > 1 ? 1 : 0.8));
				}
			}
			if (i) {
				const ground = far - spots[i - 1].far;
				time += (ground / speed) * 1000;
				phase += ground / (strideOf(gait, fast) * tall);
			}
			const rest = rests.find(({ part }) => i && spots[i - 1].far < part * long && far >= part * long);
			const waits = turns.includes(i) ? GATHERS + 150 : (rest?.ms ?? 0);
			const [a, b] = [spots[Math.max(0, i - 2)], spots[Math.min(steps, i + 2)]];
			const ground = b.far - a.far || 1;
			const [across, sinks] = [(b.x - a.x) / ground, (b.y - a.y) / ground];
			const point = {
				...spot,
				time,
				phase,
				fast,
				right: rights[i],
				across,
				sinks,
				leap,
				up,
				over,
				waits,
			};
			// While it stands, the next points wait.
			time += waits;
			return point;
		});
		this.lasts = time;
		this.stops = [
			[-Infinity, going.phase === undefined ? 0 : -Infinity],
			...this.points
				.filter(({ waits }) => waits)
				.map(({ time, waits }) => [time, time + waits] as const),
			[time, Infinity],
		];
	}

	/** Where it is after so many milliseconds. */
	at(time: number): Place {
		const { points } = this;
		const last = points.length - 1;
		let [low, high] = [0, last];
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (points[middle].time <= time) low = middle;
			else high = middle;
		}
		const [a, b] = [points[low], points[high]];
		const starts = a.time + a.waits;
		const part = Math.min(1, Math.max(0, (time - starts) / Math.max(1, b.time - starts)));
		const mix = (one: number, two: number) => one + (two - one) * part;
		const rests = a.waits > 0 && time < starts;
		const walks = time >= 0 && time < this.lasts && !rests;
		// Its feet come to rest over a moment, and not all at once.
		const go = walks
			? Math.min(1, time / 260, (this.lasts - time) / 260)
			: rests
				? Math.max(0, 1 - (time - a.time) / 300, 1 - (starts - time) / 300)
				: 0;
		const { ends } = this.going;
		// Its feet are side by side when it sets off, and again soon after it has stopped.
		const gathers = Math.max(
			...this.stops.map(([from, until]) =>
				time < until ? (time - from) / GATHERS : 1 - (time - until) / 420,
			),
		);
		const right = ends !== undefined && time > this.lasts + GATHERS ? ends : (rests ? a : b).right;
		const leaps = a.leap >= 0 && b.leap >= 0;
		return {
			x: mix(a.x, b.x),
			y: mix(a.y, b.y),
			right,
			walks,
			motion: {
				phase: mix(a.phase, b.phase),
				go: Math.max(0, go),
				fast: mix(a.fast, b.fast),
				over: mix(a.over, b.over),
				gathers: Math.min(1, Math.max(0, gathers)),
				ahead: mix(a.across, b.across) * (right ? 1 : -1),
				sinks: mix(a.sinks, b.sinks),
				...(leaps ? { leap: mix(a.leap, b.leap), up: mix(a.up, b.up) } : {}),
			},
		};
	}

	/** When it first comes into sight, if it does, in milliseconds. */
	firstSeen(isSeen: (spot: Spot) => boolean): number {
		return this.points.find(isSeen)?.time ?? 0;
	}
}

/** Whether it looks right at each point: always the way it goes, but it doesn't turn for a step or two. */
function sidesOf(spots: readonly (Spot & { far: number })[]): boolean[] {
	const last = spots.length - 1;
	/** Stretches that lead one way. */
	const runs: { from: number; to: number; dx: number }[] = [];
	for (let i = 1; i <= last; i++) {
		const dx = spots[i].x - spots[i - 1].x;
		const run = runs[runs.length - 1];
		if (run && (!dx || !run.dx || dx > 0 === run.dx > 0)) Object.assign(run, { to: i, dx: run.dx + dx });
		else runs.push({ from: i - 1, to: i, dx });
	}
	// The shortest stretches go with those beside them.
	for (;;) {
		const least = runs.reduce((a, b) => (Math.abs(b.dx) < Math.abs(a.dx) ? b : a), runs[0]);
		if (runs.length < 2 || Math.abs(least.dx) >= 12) break;
		const i = runs.indexOf(least);
		const near = runs.slice(Math.max(0, i - 1), i + 2);
		const all = {
			from: near[0].from,
			to: near[near.length - 1].to,
			dx: near.reduce((sum, { dx }) => sum + dx, 0),
		};
		runs.splice(Math.max(0, i - 1), near.length, all);
	}
	return spots.map((_, i) => (runs.find(({ to }) => i <= to)?.dx ?? 0) > 0);
}
