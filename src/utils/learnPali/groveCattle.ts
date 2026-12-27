/** The humped cattle of the villages. */
import { GAITS, STANDING, drawLegs, feetOf, pathOf, type Leg, type Motion } from "./groveGait";
import { dot, oval, type Ctx } from "./groveTrees";

const SHADOW = "rgba(20,50,30,.28)";
const COATS = {
	white: { hide: "#e9e2d3", shade: "#c9bfad", hump: "#d6ccba", muzzle: "#8d8079" },
	red: { hide: "#a9653c", shade: "#86492a", hump: "#985632", muzzle: "#e0c3a6" },
	grey: { hide: "#a7a29b", shade: "#827d77", hump: "#8e8983", muzzle: "#57524f" },
} as const;

export type Cow = {
	coat?: keyof typeof COATS;
	size?: number;
	right?: boolean;
	/** How it walks just then. */
	motion?: Motion;
	/** Milliseconds, for the tail. */
	now?: number;
	/** From 0 to 1, lowers the head to the grass. */
	graze?: number;
	calf?: boolean;
	/** From 0 to 1, lifts the head to a low branch. */
	reach?: number;
};

/** Near hind, near fore, far hind, far fore: hip, joint and foot. A hind leg bends back at the hock. */
const LEGS: readonly Leg[] = [
	{
		line: [
			[42, -44],
			[42, -22],
			[42, -5],
		],
		ahead: false,
	},
	{
		line: [
			[-24, -44],
			[-24, -22],
			[-24, -5],
		],
		ahead: true,
	},
	{
		line: [
			[31, -44],
			[31, -22],
			[31, -5],
		],
		ahead: false,
	},
	{
		line: [
			[-13, -44],
			[-13, -22],
			[-13, -5],
		],
		ahead: true,
	},
];

/** Feet at (x, y), looking left. */
export function drawCow(
	g: Ctx,
	x: number,
	y: number,
	{
		coat = "white",
		size = 1,
		right = false,
		motion = STANDING,
		now = 0,
		calf,
		graze = 0,
		reach = 0,
	}: Cow = {},
): void {
	const s = size * (calf ? 0.58 : 1);
	const { hide, shade, hump, muzzle } = COATS[coat];
	const shape = (color: string, path: string) => {
		g.fillStyle = color;
		g.fill(pathOf(path));
	};
	const line = (color: string, width: number, path: string) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.stroke(pathOf(path));
	};
	const { phase, go } = motion;
	const round = phase * Math.PI * 2;
	oval(g, x, y + 2, 66 * s, 12 * s, SHADOW);
	g.save();
	g.translate(x, y);
	g.scale(right ? -s : s, s);
	g.lineCap = "round";
	g.lineJoin = "round";
	const feet = feetOf(GAITS.cow, motion);
	const legs = (which: readonly number[], color: string) =>
		drawLegs(g, LEGS, feet, which, color, 9, { color: "#3f332c", width: 7.5, from: 1, to: 2.5 });
	legs([2, 3], shade);
	/** It rises over its legs as it passes them. */
	const rise = Math.cos(round * 2) * 1.2 * go;
	g.translate(0, -rise);
	// Tail, with its tuft. It swings with the walk, and slowly while it stands.
	const flick = Math.sin(round) * 3 * go + Math.sin(now / 1100) * 4 * (1 - go);
	g.strokeStyle = shade;
	g.lineWidth = 3;
	g.beginPath();
	g.moveTo(49, -76);
	g.bezierCurveTo(58, -68, 57, -50, 54 + flick, -36);
	g.stroke();
	oval(g, 54 + flick, -31, 3.4, 7, "#4a3b33");
	shape(
		hide,
		"M-34 -60 C-36 -76 -28 -84 0 -83 C22 -82 44 -88 51 -74 C57 -58 51 -42 42 -38 C16 -31 -14 -31 -28 -39 C-34 -44 -34 -52 -34 -60 Z",
	);
	shape(shade, "M-24 -41 C-4 -34 20 -34 42 -41 C28 -30 -10 -29 -24 -41 Z");
	if (!calf)
		shape(hump, "M-31 -78 C-28 -92 -20 -101 -12 -98 C-6 -95 -5 -86 3 -82 C-8 -78 -22 -76 -31 -78 Z");
	g.translate(0, rise);
	legs([0, 1], hide);
	// The head nods with every step, and a little while it stands.
	const nod = Math.sin(round * 2 + 1.2) * 0.045 * go + Math.sin(now / 900) * 0.03 * (1 - go);
	g.translate(-26, -64 - rise);
	g.rotate(-1.5 * graze + reach * 0.42 + nod);
	shape(hide, "M8 -18 C-8 -22 -20 -27 -30 -28 L-33 -10 C-24 2 -14 16 6 22 Z");
	// The loose skin under the neck.
	if (!calf) shape(hump, "M-29 -9 C-26 8 -14 24 5 26 L7 16 C-8 12 -20 2 -29 -9 Z");
	g.translate(-31, -20);
	g.rotate(0.62 * graze + reach * 0.3);
	if (!calf) line("#6b5a4a", 4, "M4 -10 C3 -20 8 -27 16 -31");
	shape(shade, "M6 -7 C15 -11 23 -8 26 -3 C20 3 11 3 5 0 Z");
	shape(hide, "M9 -8 C3 -14 -6 -13 -10 -6 C-15 2 -24 11 -25 17 C-23 23 -15 23 -9 18 C-2 14 9 9 11 1 Z");
	shape(muzzle, "M-20 9 C-24 13 -26 17 -24 20 C-21 24 -15 22 -12 19 C-13 14 -16 11 -20 9 Z");
	if (!calf) line("#8a7764", 4, "M-2 -12 C-5 -21 -2 -29 5 -34");
	dot(g, -5, -2, 2.2, "#2b211d");
	dot(g, -5.6, -2.8, 0.8, "#fff");
	dot(g, -21, 17, 1.4, "#2b211d");
	g.restore();
}

/** Split hoofprints leading up to a tree that stray cattle may visit. */
export function drawHoofprints(g: Ctx, x: number, y: number, dark: boolean): void {
	const color = dark ? "rgba(255,218,146,.45)" : "rgba(112,70,36,.42)";
	for (let i = 0; i < 9; i++) {
		const px = x + 62 + i * 21;
		const py = y + 20 + Math.sin(i * 0.8) * 7 + (i % 2 ? 7 : -4);
		for (const half of [-2.6, 2.6]) oval(g, px, py + half, 5.4, 2, color, half * 0.05);
	}
}
