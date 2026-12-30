/**
 * How the animals of the grove put their feet. A foot that is down stays where it is while the
 * body goes on over it, so nothing slides. All lengths are in the units an animal is drawn in.
 */

/** One way of going, such as a walk or a trot. */
export type Gait = {
	/** How far the body goes while each foot is put down once. */
	stride: number;
	/** The share of that during which a foot is on the ground. */
	down: number;
	/** How high a foot is carried. */
	lift: number;
	/** When each foot comes down: near hind, near fore, far hind, far fore. */
	beats: readonly [number, number, number, number];
};

/** A walk: hind, then fore on the same side, then the other side. Two or three feet are always down. */
const WALK = [0, 0.25, 0.5, 0.75] as const;
/** A trot: the feet go two and two, crosswise. */
const TROT = [0, 0.5, 0.5, 0] as const;
/** A bound: the hind feet together, then the fore feet, the far ones a moment later. */
const BOUND = [0, 0.5, 0.06, 0.56] as const;

type Gaits = { walk: Gait; fast: Gait };

export const GAITS: Record<"elephant" | "elephantCalf" | "cow" | "deer" | "squirrel", Gaits> = {
	// An elephant never trots. In a hurry it takes the same steps, only longer.
	elephant: {
		walk: { stride: 94, down: 0.7, lift: 12, beats: [0, 0.22, 0.5, 0.72] },
		fast: { stride: 146, down: 0.52, lift: 17, beats: [0, 0.22, 0.5, 0.72] },
	},
	// A calf takes quick short steps, and picks its feet up more.
	elephantCalf: {
		walk: { stride: 46, down: 0.64, lift: 6, beats: [0, 0.22, 0.5, 0.72] },
		fast: { stride: 70, down: 0.48, lift: 9, beats: [0, 0.3, 0.5, 0.8] },
	},
	cow: {
		walk: { stride: 68, down: 0.64, lift: 8, beats: WALK },
		fast: { stride: 96, down: 0.48, lift: 11, beats: TROT },
	},
	deer: {
		walk: { stride: 56, down: 0.62, lift: 8, beats: WALK },
		fast: { stride: 96, down: 0.4, lift: 13, beats: TROT },
	},
	// A squirrel never walks far. It bounds: both hind feet push off, then both front feet land.
	squirrel: {
		walk: { stride: 46, down: 0.4, lift: 4, beats: BOUND },
		fast: { stride: 46, down: 0.4, lift: 4, beats: BOUND },
	},
};

/** How an animal moves at one moment. */
export type Motion = {
	/** Counts strides. It runs on with the ground covered, never with the time. */
	phase: number;
	/** 0 standing, 1 going at its pace. */
	go: number;
	/** 0 at a walk, 1 at its fast gait. */
	fast?: number;
	/** From 0 to 1 while it leaps over something, and how high it is off the ground, in the units of the field. */
	leap?: number;
	up?: number;
	/** From 0 to 1, how much higher it lifts its feet, to step over a stone. */
	over?: number;
	/** From 0, in full stride, to 1, with its feet side by side as they are when it stands. */
	gathers?: number;
	/** For each unit of ground: how far that leads it ahead on the screen, and how far down. */
	ahead?: number;
	sinks?: number;
};

export const STANDING: Motion = { phase: 0, go: 0, gathers: 1 };

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const share = (n: number) => n - Math.floor(n);
export const smooth = (t: number): number => {
	const part = Math.min(1, Math.max(0, t));
	return part * part * (3 - 2 * part);
};

export const strideOf = ({ walk, fast }: Gaits, how = 0): number => mix(walk.stride, fast.stride, how);

/**
 * Where a foot is, from where it is when the animal stands: `x` to the back, `y` down the field, `up` off
 * the ground, and how far its toes point down.
 */
export type Foot = { x: number; y: number; up: number; tip: number };

/** The near hind, near fore, far hind and far fore foot. */
export function feetOf(
	{ walk, fast }: Gaits,
	{ phase, go, fast: how = 0, over = 0, gathers = 0, ahead = 1, sinks = 0 }: Motion,
): Foot[] {
	const down = mix(walk.down, fast.down, how);
	const sweep = mix(walk.stride, fast.stride, how) * down;
	const lift = mix(walk.lift, fast.lift, how) * (1 + over * 1.6);
	return walk.beats.map((beat, i) => {
		let apart = fast.beats[i] - beat;
		if (apart > 0.5) apart -= 1;
		const part = share(phase - beat - apart * how);
		const swing = Math.max(0, (part - down) / (1 - down));
		// On the ground it goes back as fast as the body goes on. In the air it is brought forward again.
		const back = sweep * (swing ? 0.5 - smooth(swing) : part / down - 0.5);
		// It is picked up quickly, and set down gently.
		const high = Math.sin(Math.PI * swing ** 0.8) * go;
		// Once it has stopped, it brings its feet together, one after the other.
		const gathered = smooth(gathers * 2.2 - i * 0.4);
		if (gathered === 1) return { x: 0, y: 0, up: 0, tip: 0 };
		const steps = Math.sin(Math.PI * gathered) * Math.min(1, Math.abs(back) / 12) * 0.5;
		const far = back * (1 - gathered);
		return {
			x: far * ahead,
			y: -far * sinks,
			up: lift * Math.max(high, steps),
			tip: high * (1 - swing),
		};
	});
}

type Point = readonly [x: number, y: number];

const paths = new Map<string, Path2D>();
/** The same outline is only read once. */
export function pathOf(outline: string): Path2D {
	let path = paths.get(outline);
	if (!path) paths.set(outline, (path = new Path2D(outline)));
	return path;
}

/** Where the joint of a leg is, `above` and `below` being the lengths of its two bones. It bends ahead or back. */
export function jointOf(
	[hx, hy]: Point,
	[fx, fy]: Point,
	above: number,
	below: number,
	ahead: boolean,
): Point {
	const [dx, dy] = [fx - hx, fy - hy];
	const far = Math.max(1, Math.hypot(dx, dy));
	const reach = Math.min(far, above + below - 0.01);
	const along = (above * above - below * below + reach * reach) / (2 * reach);
	const out = Math.sqrt(Math.max(0, above * above - along * along)) * (ahead ? 1 : -1);
	const part = along / reach;
	// All animals are drawn looking left.
	return [hx + dx * part - (dy / far) * out, hy + dy * part + (dx / far) * out];
}

/** One leg as the animal stands: its hip, its joint and its foot. The joint bends ahead, or back. */
export type Leg = { line: readonly [Point, Point, Point]; ahead: boolean };

/** From the hip on up to where the leg really turns, inside the body. */
const INSIDE = 0.24;

/** Where a leg runs with its foot there, and its body so much lower. */
export function legOn(
	{ line: [hip, joint, sole], ahead }: Leg,
	{ x, y, up }: Foot,
	low = 0,
): [Point, Point, Point] {
	const top = [hip[0] + x * INSIDE, hip[1] + low] as const;
	const foot = [sole[0] + x, sole[1] + y - up] as const;
	const long = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
	if (!x && !y && !up && !low) return [hip, joint, sole];
	return [top, jointOf(top, foot, long(hip, joint), long(joint, sole), ahead), foot];
}

type Hoof = { color: string; width: number; from: number; to: number };

/** Some of its legs, each one line of the same width, with a hoof. */
export function drawLegs(
	g: CanvasRenderingContext2D,
	legs: readonly Leg[],
	feet: readonly Foot[],
	which: readonly number[],
	color: string,
	width: number,
	hoof: Hoof,
	low = 0,
): void {
	g.lineCap = "round";
	g.lineJoin = "round";
	const lines = which.map((i) => legOn(legs[i], feet[i], low));
	const stroke = (color: string, width: number, draw: () => void) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.beginPath();
		draw();
		g.stroke();
	};
	stroke(color, width, () => {
		for (const [hip, joint, foot] of lines) {
			g.moveTo(...hip);
			g.lineTo(...joint);
			g.lineTo(...foot);
		}
	});
	stroke(hoof.color, hoof.width, () => {
		lines.forEach(([, , [x, y]], n) => {
			// Its toes hang as it is carried.
			const back = feet[which[n]].tip * 0.8;
			g.moveTo(x + Math.sin(back) * hoof.from, y + Math.cos(back) * hoof.from);
			g.lineTo(x + Math.sin(back) * hoof.to, y + Math.cos(back) * hoof.to);
		});
	});
}
