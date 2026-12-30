/** What rain leaves on the ground of a grove: damp earth, small puddles that soak in, and a fuller stream. */
import { fillWater } from "./groveGround";
import { depth, streamX, type Land } from "./groveRules";
import { rng, type Ctx } from "./groveTrees";

type Spot = { x: number; y: number };

/** The ground under a tree is dry again this long after the rain began. */
export const WET_MS = 8000;
/** How far from the tree the ground gets wet, seen from the side and from front to back. */
const DAMP = [128, 42] as const;
/** Half as wide as the water of the stream is painted, once it trickles and once it runs. */
const WATER = [0, 0, 6.5, 18];
/** How much farther it reaches up either bank after rain, and how far up and down the stream from the tree. */
const FULLER = 6;
const FULLER_ALONG = 260;
/** Where puddles stand under a tree, on the side of the stream and in front, and half their width. */
const PUDDLES = [
	[44, 13, 21],
	[-38, 27, 16],
	[16, 32, 12],
] as const;

const ease = (part: number) => {
	const t = Math.min(1, Math.max(0, part));
	return t * t * (3 - 2 * t);
};
/** From 0 up to 1 and back to 0: it rises between the first two times, and falls between the last two. */
const comesAndGoes = (since: number, [a, b, c, d]: readonly [number, number, number, number]) =>
	ease((since - a) / (b - a)) * (1 - ease((since - c) / (d - c)));

/** How damp the ground is, from 0 to 1, so many milliseconds after the rain began. */
export const dampAt = (since: number): number => comesAndGoes(since, [200, 2800, 4200, WET_MS]);

/** How full the stream is, from 0 as always to 1. The water takes a while to reach it, and longer to run off. */
export const fullAt = (since: number): number => comesAndGoes(since, [1800, 4200, 5000, WET_MS]);

export type Puddle = Spot & { /** Half as wide as it gets. */ wide: number; /** When it begins to fill. */ after: number };

/** Where water gathers under a tree, at the same spots every time. None stands in the stream or on its bank. */
export function puddlesUnder({ x, y }: Spot): Puddle[] {
	const random = rng(Math.round(x * 31 + y * 17) + 1);
	const size = depth(y);
	const side = Math.sign(streamX(y) - x) || 1;
	return PUDDLES.map(([dx, dy, half], i) => ({
		x: x + side * (dx + random() * 14 - 7) * size,
		y: y + (dy + random() * 6 - 3) * size,
		wide: half * (0.85 + random() * 0.3) * size,
		after: 1000 + i * 450,
	})).filter((puddle) => Math.abs(streamX(puddle.y) - puddle.x) > 28 + puddle.wide);
}

/** The outline of the stream between two heights, this much to either side of its middle. */
function alongStream(g: Ctx, from: number, to: number, wideAt: (y: number) => number): void {
	const rows = Array.from({ length: Math.ceil((to - from) / 4) + 1 }, (_, i) => Math.min(to, from + i * 4));
	for (const [i, y] of rows.entries()) g[i ? "lineTo" : "moveTo"](streamX(y) - wideAt(y), y);
	for (const y of rows.reverse()) g.lineTo(streamX(y) + wideAt(y), y);
	g.closePath();
}

/** The damp under a tree. It darkens the ground as it is, by day and by night, but not the water. */
export function drawDamp(g: Ctx, { x, y }: Spot, damp: number, stream: number): void {
	const [wide, tall] = DAMP.map((reach) => reach * depth(y) * (0.72 + 0.28 * damp));
	g.save();
	if (WATER[stream]) {
		g.beginPath();
		g.rect(x - wide * 1.3, y - tall * 1.3, wide * 2.6, tall * 3);
		alongStream(g, y - tall * 1.4, y + tall * 1.8, () => WATER[stream] + FULLER);
		g.clip("evenodd");
	}
	g.globalCompositeOperation = "multiply";
	g.translate(x, y + 6);
	g.scale(1, tall / wide);
	for (const [dx, dy, size] of [
		[0, 0, 1],
		[-0.34, 0.2, 0.62],
		[0.38, 0.12, 0.66],
	]) {
		const shade = g.createRadialGradient(dx * wide, dy * wide, 0, dx * wide, dy * wide, size * wide);
		shade.addColorStop(0, `rgba(74,92,70,${0.24 * damp})`);
		shade.addColorStop(0.55, `rgba(74,92,70,${0.18 * damp})`);
		shade.addColorStop(1, "rgba(74,92,70,0)");
		g.fillStyle = shade;
		g.fillRect(-wide * 1.2, -wide * 1.2, wide * 2.4, wide * 2.4);
	}
	g.restore();
}

/** A puddle lies flat on the ground: wet earth round it, the sky in it, and rings while drops still fall. */
export function drawPuddle(g: Ctx, { x, y, wide, after }: Puddle, since: number, rains: number, dark: boolean): void {
	// The small ones are gone first.
	const water = comesAndGoes(since, [after, after + 1700, 4000, 5400 + wide * 90]);
	const damp = comesAndGoes(since, [after - 300, after + 900, 4800, WET_MS]);
	if (!damp) return;
	const random = rng(Math.round(x * 7 + y));
	const lean = (random() - 0.5) * 0.7;
	/** Two flat ovals that run into one another. No puddle is quite round. */
	const lies = (grow: number) => {
		g.beginPath();
		g.ellipse(x, y, wide * grow, wide * 0.26 * grow, 0, 0, Math.PI * 2);
		g.ellipse(x + wide * lean, y + wide * 0.13, wide * 0.72 * grow, wide * 0.2 * grow, 0, 0, Math.PI * 2);
		g.fill();
	};
	g.save();
	g.globalCompositeOperation = "multiply";
	g.fillStyle = `rgba(74,92,70,${0.2 * damp})`;
	lies(1.5);
	g.globalCompositeOperation = "source-over";
	if (water) {
		g.fillStyle = dark ? `rgba(104,152,160,${0.6 * Math.min(1, water * 2)})` : `rgba(176,212,212,${0.85 * Math.min(1, water * 2)})`;
		lies(0.25 + 0.75 * water);
		const ring = ((since + random() * 900) % 900) / 900;
		if (since < rains && water > 0.3) {
			g.strokeStyle = `rgba(255,255,255,${(dark ? 0.35 : 0.7) * (1 - ring)})`;
			g.lineWidth = 1.2;
			g.beginPath();
			g.ellipse(x + wide * lean * 0.6, y + 1, wide * 0.6 * ring * water, wide * 0.17 * ring * water, 0, 0, Math.PI * 2);
			g.stroke();
		}
	}
	g.restore();
}

/** The stream reaches a little farther up its banks for a while, most of all beside the tree. */
export function drawFuller(
	g: Ctx,
	{ land: [, cy, , ry], stream }: { land: Land; stream: number },
	{ y: at, full }: { y: number; full: number },
	dark: boolean,
	hour: number,
): void {
	const half = WATER[stream];
	const [top, foot] = [cy - ry + 26, cy + ry - 26];
	const [up, down] = [FULLER_ALONG, FULLER_ALONG * 1.6];
	const [from, to] = [Math.max(top, at - up), Math.min(foot, at + down)];
	if (!full || from >= to) return;
	const farther = (y: number) =>
		full * FULLER * (1 - ease(y < at ? (at - y) / up : (y - at) / down)) * ease((y - top) / 40) * ease((foot - y) / 40);
	g.save();
	g.beginPath();
	alongStream(g, from, to, (y) => half + farther(y));
	// The middle stays as it is painted, with its light and its pebbles. The two lap over, so that no seam shows.
	alongStream(g, from, to, () => half - 0.8);
	g.clip("evenodd");
	fillWater(g, dark, hour, from, to - from);
	g.restore();
}
