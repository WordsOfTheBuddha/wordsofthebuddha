/** The elephant that visits the grove. */
import { dot, oval, type Ctx } from "./groveTrees";

const HIDE = "#8b8a8c";
const SHADE = "#75747a";
const LIGHT = "#a19fa0";

/**
 * Feet at (x, y), looking left. `step` runs on as it walks; `reach` from 0 to 1
 * lifts the trunk to a branch.
 */
export function drawElephant(
	g: Ctx,
	x: number,
	y: number,
	{ size = 1, step = 0, reach = 0, right = false }: { size?: number; step?: number; reach?: number; right?: boolean } = {},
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
	// Trunk, hanging or lifted.
	const mix = (a: number, b: number) => a + (b - a) * reach;
	const sway = Math.sin(step * 0.5) * 6 * (1 - reach);
	g.strokeStyle = HIDE;
	for (const [t, width] of [[0, 24], [1, 17], [2, 12]] as const) {
		const points = [
			[-104, -118],
			[mix(-128, -146), mix(-84, -128)],
			[mix(-126, -160), mix(-48, -172)],
			[mix(-134, -146) + sway, mix(-24, -208)],
		];
		g.lineWidth = width;
		g.beginPath();
		g.moveTo(points[t][0], points[t][1]);
		g.lineTo(points[t + 1][0], points[t + 1][1]);
		g.stroke();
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
