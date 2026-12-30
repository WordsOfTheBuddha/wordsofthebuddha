/** The five-striped palm squirrel, and the fruit it finds under a tree. */
import { GAITS, drawLegs, feetOf, pathOf, type Leg, type Motion } from "./groveGait";
import type { TreeKind } from "./groveState";
import { dot, oval, type Ctx } from "./groveTrees";

/** The trees whose fallen fruit a squirrel eats. The karira has too few leaves for one to live in. */
export type FruitKind = Extract<TreeKind, "mango" | "jambu" | "bodhi" | "banyan">;

const FRUITS: Record<FruitKind, { dark: string; light: string; shine: string; rx: number; ry: number }> = {
	mango: { dark: "#d9822b", light: "#f2a93b", shine: "#fbd27a", rx: 4.9, ry: 6.3 },
	jambu: { dark: "#cf5574", light: "#e98199", shine: "#f7c8cd", rx: 3.8, ry: 4.8 },
	bodhi: { dark: "#6d2c48", light: "#96455f", shine: "#c98a9f", rx: 3.3, ry: 3.3 },
	banyan: { dark: "#a83324", light: "#d0523a", shine: "#f0a08a", rx: 3.3, ry: 3.3 },
};
export const isFruitKind = (kind: TreeKind): kind is FruitKind => Object.hasOwn(FRUITS, kind);

/** One fruit with its middle at (x, y). */
export function drawFruit(g: Ctx, kind: FruitKind, x: number, y: number, size: number): void {
	const { dark, light, shine, rx, ry } = FRUITS[kind];
	oval(g, x, y, rx * size, ry * size, dark, 0.3);
	oval(g, x - 0.7 * size, y - 0.6 * size, rx * 0.78 * size, ry * 0.8 * size, light, 0.3);
	oval(g, x - 1.5 * size, y - ry * 0.4 * size, rx * 0.3 * size, ry * 0.3 * size, shine, 0.3);
}

/** A fruit in the grass, on its side. */
export function drawFallen(g: Ctx, kind: FruitKind, x: number, y: number, size: number): void {
	oval(g, x + size, y + 1, 5.4 * size, 1.9 * size, "rgba(20,50,30,.3)");
	g.save();
	g.translate(x, y - 3 * size);
	g.rotate(1.2);
	drawFruit(g, kind, 0, 0, size);
	g.restore();
}

const FUR = {
	back: "#8c7558",
	dark: "#5b4833",
	stripe: "#f4e6c4",
	belly: "#f1e6cf",
	tail: "#a58c6b",
	tip: "#dccbab",
	eye: "#1f1713",
};

type P = readonly [x: number, y: number];

function stroke(g: Ctx, color: string, width: number, outline: string): void {
	g.strokeStyle = color;
	g.lineWidth = width;
	g.lineCap = "round";
	g.lineJoin = "round";
	g.stroke(pathOf(outline));
}

function drawHead(g: Ctx, chew = 0): void {
	dot(g, 3.4, -5.2, 2.5, FUR.dark);
	dot(g, 3.2, -4.9, 1.4, "#cf9c84");
	oval(g, 0, 0, 7, 5.4, FUR.back, 0.1);
	oval(g, -4.8, 1.8 + chew * 0.4, 4, 3, FUR.belly, 0.2);
	oval(g, 0, 3, 4.6, 2.3, FUR.belly);
	dot(g, -8.2, 0.9, 1.1, "#4a3329");
	dot(g, -2.6, -1.3, 2.3, FUR.stripe);
	dot(g, -2.7, -1.3, 1.6, FUR.eye);
	dot(g, -3.2, -1.9, 0.6, "#fff");
}

/** A brush of hair along a curve, fullest past its middle. */
function drawTail(g: Ctx, [a, b, c, d]: readonly [P, P, P, P], wide: number): void {
	const on = (t: number, i: 0 | 1) =>
		(1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i];
	const last = 16;
	const spots = Array.from({ length: last + 1 }, (_, i) => {
		const t = i / last;
		return [
			on(t, 0),
			on(t, 1),
			wide * (0.42 + 0.58 * Math.sin(Math.min(1, t * 1.15 + 0.1) * 2.5)),
		] as const;
	});
	g.lineCap = "round";
	for (const [color, part] of [
		[FUR.dark, 1.14],
		[FUR.tip, 1],
		[FUR.tail, 0.62],
	] as const) {
		g.strokeStyle = color;
		g.lineWidth = 1.7;
		g.beginPath();
		spots.forEach(([x, y, w], i) => {
			const [px, py] = spots[Math.max(0, i - 1)];
			const [qx, qy] = spots[Math.min(last, i + 1)];
			const long = Math.hypot(qx - px, qy - py) || 1;
			const [ux, uy] = [(qx - px) / long, (qy - py) / long];
			for (const side of [-part, part]) {
				g.moveTo(x, y);
				g.lineTo(x + ux * w * 0.75 - uy * w * side, y + uy * w * 0.75 + ux * w * side);
			}
		});
		g.stroke();
		g.lineWidth = wide * part * 1.25;
		g.beginPath();
		for (const [x, y] of spots) g.lineTo(x, y);
		g.stroke();
	}
}

/** The near hind, near fore, far hind and far fore leg, as it stands. */
const LEGS: readonly Leg[] = [
	{
		line: [
			[10, -8],
			[5.4, -4.4],
			[11, -0.8],
		],
		ahead: true,
	},
	{
		line: [
			[-9, -7.4],
			[-5.6, -4.2],
			[-10, -0.8],
		],
		ahead: false,
	},
	{
		line: [
			[12.6, -8],
			[8, -4.4],
			[13.6, -0.8],
		],
		ahead: true,
	},
	{
		line: [
			[-6.4, -7.4],
			[-3, -4.2],
			[-7.4, -0.8],
		],
		ahead: false,
	},
];
const PAW = { color: FUR.dark, width: 2.6, from: -0.6, to: 0.2 };

export type SquirrelPose = {
	size: number;
	right: boolean;
	/** How far it is turned, to climb: a quarter turn with its feet on a trunk. */
	turn?: number;
	motion: Motion;
	/** What it has in its mouth. */
	carries?: FruitKind | null;
	/** From 0 to 1, how high it flicks its tail. */
	flick?: number;
	shadow?: boolean;
};

/** On all fours, with its feet at (x, y), looking left. */
export function drawSquirrel(
	g: Ctx,
	x: number,
	y: number,
	{ size, right, turn = 0, motion, carries, flick = 0, shadow = true }: SquirrelPose,
): void {
	const feet = feetOf(GAITS.squirrel, motion);
	const goes = 1 - (motion.gathers ?? 0);
	// Stretched out once its hind feet have pushed off, and rounded when they come up behind the front ones.
	const wave = Math.cos((motion.phase - 0.45) * Math.PI * 2) * goes;
	const up = Math.max(0, wave) * 3.6;
	const arch = Math.max(0, -wave) * 3.4;
	if (shadow) oval(g, x, y + 1, (20 - Math.max(0, wave) * 3) * size, 4 * size, "rgba(20,50,30,.28)");
	g.save();
	g.translate(x, y);
	g.scale(right ? -size : size, size);
	g.rotate(turn);
	g.save();
	g.translate(0, -up);
	drawTail(
		g,
		[
			[13, -9],
			[22, -12 - flick * 9],
			[29, -11 + wave * 4 - flick * 13],
			[40, -9 + wave * 7 - flick * 8],
		],
		5.4,
	);
	g.restore();
	drawLegs(g, LEGS, feet, [2, 3], FUR.dark, 3.2, PAW, -up);
	g.save();
	g.translate(0, -up);
	const top = -15.5 - arch;
	g.fillStyle = FUR.back;
	g.beginPath();
	g.moveTo(-14, -7);
	g.bezierCurveTo(-14, -14, -5, -15, 3, top);
	g.bezierCurveTo(13, -16, 18, -12, 17, -7);
	g.bezierCurveTo(16, -2, 8, -3, 0, -3);
	g.bezierCurveTo(-8, -2.6, -13, -3, -14, -7);
	g.fill();
	g.fillStyle = FUR.belly;
	g.fill(pathOf("M-12 -5 C-4 -2 8 -2 14 -5 C8 -0.6 -8 -0.6 -12 -5 Z"));
	g.strokeStyle = FUR.stripe;
	g.lineWidth = 1.7;
	g.lineCap = "round";
	g.beginPath();
	g.moveTo(-9, -12.6);
	g.bezierCurveTo(-2, -14.4 - arch, 8, -14.4 - arch * 0.7, 14, -11.4);
	g.moveTo(-10, -10);
	g.bezierCurveTo(-2, -11.6 - arch * 0.6, 9, -11.4, 15.6, -8.2);
	g.moveTo(-10, -7.2);
	g.bezierCurveTo(-2, -8.6, 8, -8.4, 14, -5.8);
	g.stroke();
	oval(g, 10.5, -7.4, 5.4, 4.6, FUR.back, 0.2);
	g.restore();
	drawLegs(g, LEGS, feet, [0, 1], FUR.back, 3.6, PAW, -up);
	g.translate(-17, -12 - up);
	g.rotate(-0.06 - wave * 0.05);
	if (carries) drawFruit(g, carries, -10, 3.4, 0.85);
	drawHead(g);
	g.restore();
}

export type EatingPose = {
	size: number;
	right: boolean;
	kind: FruitKind;
	/** How much of the fruit is left, from 1 to 0. */
	left: number;
	chew: number;
	flick: number;
	/** From 0 to 1 as it sits up. */
	rise: number;
};

/** Sitting up with a fruit in its front paws. */
export function drawSquirrelEating(
	g: Ctx,
	x: number,
	y: number,
	{ size, right, kind, left, chew, flick, rise }: EatingPose,
): void {
	oval(g, x + (right ? -3 : 3) * size, y + 1, 18 * size, 4.4 * size, "rgba(20,50,30,.28)");
	g.save();
	g.translate(x, y);
	g.scale(right ? -size : size, size * (0.62 + 0.38 * rise));
	drawTail(
		g,
		[
			[9, -3],
			[34, -4],
			[2 + flick * 3, -34],
			[27 + flick * 3, -38],
		],
		5.8,
	);
	g.fillStyle = FUR.back;
	g.fill(pathOf("M-7 -1 C-10 -11 -10 -21 -3 -25 C6 -26 14 -14 13 -4 C12 1 0 1 -7 -1 Z"));
	stroke(g, FUR.stripe, 1.7, "M1 -23.4 C8 -19 11 -12 10.6 -5");
	stroke(g, FUR.stripe, 1.7, "M-1.6 -21.6 C4.6 -17.6 7.2 -12 7 -6");
	g.fillStyle = FUR.belly;
	g.fill(pathOf("M-7 -2 C-10 -10 -10 -19 -5 -23 C-3 -15 -3 -8 -3 -1 Z"));
	oval(g, 5, -5, 7, 5.4, FUR.back);
	stroke(g, FUR.dark, 3, "M3 -1 L-7 -0.6");
	if (left > 0) drawFruit(g, kind, -11.6, -18.5 + chew * 0.5, 0.9 * (0.4 + 0.6 * left));
	stroke(g, FUR.back, 3, "M-4 -16 L-10.4 -16.4");
	stroke(g, FUR.dark, 2.4, "M-10.4 -16.4 L-11.4 -17.4");
	g.translate(-5.6, -28 + chew * 0.4);
	drawHead(g, chew);
	g.restore();
}
