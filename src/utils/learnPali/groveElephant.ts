/** The elephant that visits the grove. */
import { dot, oval, rng, type Ctx } from "./groveTrees";

const HIDE = "#8b8a8c";
const SHADE = "#75747a";
const LIGHT = "#a19fa0";

/** The trunk hanging, reaching out, and lifted: four points of a curve each, from the head to the tip. */
const TRUNK = [
	[[-112, -124], [-142, -100], [-138, -46], [-118, -18]],
	[[-112, -124], [-146, -112], [-158, -62], [-186, -62]],
	[[-112, -124], [-150, -128], [-172, -170], [-140, -212]],
];

/** The trunk curled under, with its tip at the mouth. */
const TO_MOUTH = [[-112, -124], [-162, -98], [-140, -38], [-104, -90]];

type ElephantPose = {
	size?: number;
	/** Runs on as it walks. */
	step?: number;
	/** From 0 to 1, lifts the trunk to a branch. */
	reach?: number;
	/** From -1 to 1, moves the tip of the trunk a little. */
	curl?: number;
	/** From 0 to 1, brings the tip of the hanging trunk to the mouth. */
	eat?: number;
	/** It holds some leaves. */
	leaves?: boolean;
	right?: boolean;
};

/** Feet at (x, y), looking left. */
export function drawElephant(
	g: Ctx,
	x: number,
	y: number,
	{ size = 1, step = 0, reach = 0, curl = 0, eat = 0, leaves = false, right = false }: ElephantPose = {},
): void {
	oval(g, x, y + 3, 112 * size, 20 * size, "rgba(20,50,30,.28)");
	g.save();
	g.translate(x, y);
	g.scale(right ? -size : size, size);
	g.lineCap = "round";
	const leg = (at: number, phase: number, color: string) => {
		const swing = Math.sin(step + phase) * 13;
		g.strokeStyle = color;
		g.lineWidth = 27;
		g.beginPath();
		g.moveTo(at, -72);
		g.quadraticCurveTo(at + swing * 0.3, -40, at + swing, -13);
		g.stroke();
		for (const toe of [-8, 0, 8]) oval(g, at + swing + toe - 2, -2, 3.4, 2.6, "#e4ddd0");
	};
	leg(-34, 0, SHADE);
	leg(62, Math.PI, SHADE);
	// Tail.
	g.strokeStyle = SHADE;
	g.lineWidth = 5;
	g.beginPath();
	g.moveTo(92, -112);
	g.quadraticCurveTo(110 + Math.sin(step * 0.7) * 6, -84, 102, -58);
	g.stroke();
	oval(g, 102, -53, 4, 8, "#55545a");
	const body = new Path2D("M-62 -92 C-70 -146 -28 -166 20 -162 C74 -160 104 -132 98 -86 C94 -54 60 -48 14 -48 C-30 -48 -58 -58 -62 -92 Z");
	g.fillStyle = HIDE;
	g.fill(body);
	leg(-52, Math.PI, HIDE);
	leg(42, 0, HIDE);
	// Trunk, in one curve that narrows to the end. On its way up it passes through reaching out in front.
	const half = reach < 0.5 ? 0 : 1;
	const part = reach * 2 - half;
	const sway = (Math.sin(step * 0.5) * 7 + curl * 6) * (1 - reach);
	const curve = TRUNK[half].map(([hx, hy], k) => {
		const [nx, ny] = TRUNK[half + 1][k];
		const [px, py] = [hx + (TO_MOUTH[k][0] - hx) * eat, hy + (TO_MOUTH[k][1] - hy) * eat];
		const loose = k / 3;
		return [px + (nx - px) * part + sway * loose, py + (ny - py) * part + curl * 5 * loose];
	});
	for (let i = 0; i <= 26; i++) {
		const t = i / 26;
		const [a, b, c, d] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
		const [px, py] = [0, 1].map((k) => a * curve[0][k] + b * curve[1][k] + c * curve[2][k] + d * curve[3][k]);
		dot(g, px, py, 14 - 8.5 * t, HIDE);
	}
	if (leaves) {
		const [tipX, tipY] = curve[3];
		for (let i = 0; i < 9; i++) {
			const turn = i * 2.4;
			oval(g, tipX + Math.cos(turn) * 11, tipY + Math.sin(turn) * 9, 10, 5, ["#467550", "#5f8d58", "#7ea566"][i % 3], turn);
		}
	}
	oval(g, -92, -132, 38, 42, HIDE);
	oval(g, -88, -166, 25, 14, LIGHT);
	// Tusk, ear and eye.
	g.strokeStyle = "#f6eedb";
	g.lineWidth = 7;
	g.beginPath();
	g.moveTo(-112, -106);
	g.quadraticCurveTo(-128, -92, -142, -98);
	g.stroke();
	g.save();
	g.translate(-66, -148);
	g.rotate(Math.sin(step * 0.6) * 0.09);
	g.fillStyle = SHADE;
	g.fill(new Path2D("M-8 -12 C22 -26 42 -6 34 28 C28 58 2 60 -6 34 C-12 16 -16 -2 -8 -12 Z"));
	g.fillStyle = "#a98f8b";
	g.fill(new Path2D("M-2 -3 C16 -12 30 2 25 26 C20 46 4 46 0 28 C-4 14 -6 4 -2 -3 Z"));
	g.restore();
	dot(g, -106, -140, 4, "#2d2b2e");
	dot(g, -107, -141.4, 1.3, "#fff");
	g.restore();
}

/** Water thrown up from the lifted trunk of an elephant at (x, y), falling over its back. `part` runs from 0 to 1. */
export function drawSpray(g: Ctx, x: number, y: number, size: number, right: boolean, part: number): void {
	const random = rng(31);
	const [tipX, tipY] = TRUNK[2][3];
	g.save();
	g.translate(x, y);
	g.scale(right ? -size : size, size);
	for (let i = 0; i < 90; i++) {
		// Each drop has its own moment, and the last ones fall at the end.
		const age = (part - random() * 0.6) / 0.4;
		const [ahead, up, wide, tall] = [40 + random() * 170, 150 + random() * 90, 3 + random() * 3.4, 4 + random() * 4];
		if (age <= 0 || age >= 1) continue;
		g.globalAlpha = 0.9 * (1 - age * 0.55);
		const color = ["#7cc3d6", "#b9e4ee", "#ffffff"][i % 3];
		oval(g, tipX + ahead * age, tipY - up * age + 260 * age * age, wide, tall, color, -0.4);
	}
	g.restore();
}

/** One footprint, with the toes in front. It walks on to the left, or to the right. */
export function drawFootprint(g: Ctx, x: number, y: number, size: number, right: boolean, dark: boolean): void {
	const color = dark ? "rgba(255,218,146,.45)" : "rgba(112,70,36,.42)";
	oval(g, x, y, 13 * size, 8 * size, color);
	for (const toe of [-6, 0, 6])
		dot(g, x + (right ? 1 : -1) * (15 - Math.abs(toe) * 0.45) * size, y + toe * 0.85 * size, 2.7 * size, color);
}

/** Round tracks leading up to a tree that elephants may visit. */
export function drawPrints(g: Ctx, x: number, y: number, dark: boolean): void {
	const color = dark ? "rgba(255,218,146,.45)" : "rgba(112,70,36,.42)";
	for (let i = 0; i < 7; i++) {
		const px = x + 70 + i * 27;
		const py = y + 22 + Math.sin(i * 0.8) * 9 + (i % 2 ? 9 : -5);
		oval(g, px, py, 10, 6, color);
		for (const toe of [-5, 0, 5]) dot(g, px - 10 + Math.abs(toe) * 0.4, py + toe * 0.8, 2, color);
	}
}
