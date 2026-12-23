/** Drawings of the things that stand in the grove. Each kind of tree has its own shape. */
import { drawBranching } from "./groveBranching";
import { lifeOf, momentOf, type LifeMoment } from "./groveGrowing";
import type { TreeState } from "./groveRules";
import type { TreeKind } from "./groveState";

export type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Repeatable random numbers, so a drawing is the same every time. */
export function rng(seed: number): () => number {
	let s = (seed % 2147483646) + 1;
	return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function dot(g: Ctx, x: number, y: number, r: number, color: string): void {
	g.beginPath();
	g.arc(x, y, r, 0, TAU);
	g.fillStyle = color;
	g.fill();
}

export function oval(g: Ctx, x: number, y: number, rx: number, ry: number, color: string, turn = 0): void {
	g.beginPath();
	g.ellipse(x, y, rx, ry, turn, 0, TAU);
	g.fillStyle = color;
	g.fill();
}

/** A clump of canes. */
function drawBamboo(g: Ctx, tall: number, shape: number): void {
	const random = rng(41 + shape * 9);
	const canes = Array.from({ length: 13 }, (_, i) => ({
		x: 196 + (i - 6) * 5.6 + (random() - 0.5) * 4,
		lean: (i - 6) * 7 + (random() - 0.5) * 12,
		top: 26 + Math.abs(i - 6) * 9 + random() * 26,
		back: i % 2 === 0,
	}));
	for (const cane of canes.sort((a, b) => Number(b.back) - Number(a.back))) {
		const base = 249 - (cane.back ? 6 : 0);
		const top = base - (base - cane.top) * tall;
		const at = (t: number) => [cane.x + cane.lean * tall * t * t, base + (top - base) * t] as const;
		g.lineCap = "butt";
		for (let k = 0; k < 11; k++) {
			const [ax, ay] = at(k / 11),
				[bx, by] = at((k + 0.93) / 11);
			g.strokeStyle = cane.back ? "#7f9a4c" : "#a3bb5c";
			g.lineWidth = 5.4 - k * 0.3;
			g.beginPath();
			g.moveTo(ax, ay);
			g.lineTo(bx, by);
			g.stroke();
			g.strokeStyle = cane.back ? "#97b160" : "#c9d98a";
			g.lineWidth = 1.4;
			g.beginPath();
			g.moveTo(ax - 1.3, ay);
			g.lineTo(bx - 1.3, by);
			g.stroke();
		}
		for (let k = 0; k < 26; k++) {
			const [lx, ly] = at(0.42 + random() * 0.58);
			const side = random() > 0.5 ? 1 : -1;
			oval(
				g,
				lx + side * (6 + random() * 13),
				ly + random() * 9,
				10,
				2.3,
				["#4f8a45", "#6aa552", "#8cc065", "#b3d67e"][Math.floor(random() * 4)],
				side * (0.35 + random() * 0.6),
			);
		}
	}
}

/** The palmyra: one bare trunk with a round head of fans. */
function drawPalm(g: Ctx, tall: number, fruit: number): void {
	const top = 250 - 172 * tall;
	g.fillStyle = "#6e5d50";
	g.beginPath();
	g.moveTo(182, 250);
	g.quadraticCurveTo(190, 236, 190, top);
	g.lineTo(203, top);
	g.quadraticCurveTo(203, 236, 211, 250);
	g.fill();
	g.strokeStyle = "rgba(30,18,12,.3)";
	g.lineWidth = 1.4;
	for (let y = 244; y > top; y -= 7) {
		g.beginPath();
		g.moveTo(189, y);
		g.quadraticCurveTo(196, y + 3, 204, y);
		g.stroke();
	}
	g.fillStyle = "rgba(255,235,205,.2)";
	g.fillRect(191, top, 3.5, 250 - top - 8);
	const fans = [
		[2.35, 0],
		[0.8, 0],
		[2.85, 0],
		[0.3, 0],
		[3.35, 1],
		[-0.2, 1],
		[4.25, 1],
		[5.17, 1],
		[3.8, 2],
		[5.62, 2],
		[4.71, 2],
	] as const;
	for (const [turn, tone] of fans) {
		const cx = 196 + Math.cos(turn) * 23 * (0.6 + tall * 0.4),
			cy = top + Math.sin(turn) * 21 * (0.6 + tall * 0.4);
		g.strokeStyle = "#8b9a55";
		g.lineWidth = 3;
		g.beginPath();
		g.moveTo(196, top);
		g.lineTo(cx, cy);
		g.stroke();
		for (let k = -8; k <= 8; k++) {
			const a = turn + k * 0.16,
				r = 40 * (1 - Math.abs(k) * 0.025);
			oval(
				g,
				cx + Math.cos(a) * r * 0.5,
				cy + Math.sin(a) * r * 0.5,
				r * 0.54,
				3.1,
				[
					["#2f6340", "#3b744a"],
					["#478550", "#5a9a5b"],
					["#74ae66", "#8cc276"],
				][tone][k & 1],
				a,
			);
		}
	}
	if (fruit)
		for (const [dx, dy] of [
			[-15, 8],
			[14, 9],
			[-6, 15],
			[6, 16],
			[0, 7],
		]) {
			dot(g, 196 + dx, top + dy, 7.4 * Math.min(1, fruit * 1.6), fruit < 0.6 ? "#6f8a4a" : "#4a3040");
			dot(g, 194 + dx, top + dy - 2.4, 2.4 * fruit, fruit < 0.6 ? "#a9bf74" : "#8b6680");
		}
}

export const SPRITE = { width: 660, height: 570, footX: 330, footY: 550 };

/** One moment in the life of a tree, on a canvas that fits it. */
export function drawMoment(
	canvas: HTMLCanvasElement | OffscreenCanvas,
	kind: TreeKind,
	moment: LifeMoment,
	scale: number,
): void {
	canvas.width = Math.round(SPRITE.width * scale);
	canvas.height = Math.round(SPRITE.height * scale);
	const g = canvas.getContext("2d") as Ctx | null;
	if (!g) return;
	g.scale(scale, scale);
	g.translate(SPRITE.footX, SPRITE.footY);
	if (kind !== "bamboo" && kind !== "palm") return drawBranching(g, kind, moment);
	const { a, fruit, shape = 0 } = moment;
	if (a < 0.2) drawBranching(g, "mango", { a: Math.min(0.1, a) });
	if (a <= 0.1) return;
	// These two have no branches. They come up beside the seedling and outgrow it.
	const up = (a - 0.1) / 0.9;
	const size = 0.25 + 0.75 * Math.sqrt(up);
	g.scale(2 * size, 2 * size);
	g.translate(-196, -250);
	if (kind === "bamboo") drawBamboo(g, 0.4 + 0.6 * up, shape);
	else drawPalm(g, 0.25 + 0.75 * up, fruit);
}

/** A seed under fresh earth, with the tip just showing. */
function drawSeed(g: Ctx): void {
	g.scale(2, 2);
	g.translate(-196, -250);
	oval(g, 196, 250, 27, 7, "#8f6f4b");
	oval(g, 194, 247, 20, 5, "#a98660");
	oval(g, 190, 245.5, 9, 2, "#bf9c74");
	g.fillStyle = "#6fae58";
	g.fill(new Path2D("M192 246 C189 238 193 231 199 229 C202 235 201 242 197 246 Z"));
	g.fillStyle = "#a1cf78";
	g.fill(new Path2D("M194 245 C192 238 195 233 199 230 C199 236 198 241 196 245 Z"));
}

const Q = 2;
export type Look = Pick<TreeState, "size" | "fruit" | "broken">;
const cache = new Map<string, HTMLCanvasElement>();

/** A tree as it stands at one stage, for the menus and the map. */
export function treeSprite(kind: TreeKind, look: Look): HTMLCanvasElement {
	const key = look.size ? [kind, look.size, look.fruit, look.broken].join() : "seed";
	const hit = cache.get(key);
	if (hit) return hit;
	const canvas = document.createElement("canvas");
	cache.set(key, canvas);
	const { stage, torn } = lifeOf(look);
	drawMoment(canvas, kind, momentOf(stage, Number(torn)), Q);
	if (!look.size) {
		const g = canvas.getContext("2d");
		g?.clearRect(-SPRITE.footX, -SPRITE.footY, SPRITE.width, SPRITE.height);
		if (g) drawSeed(g);
	}
	return canvas;
}

export function drawWheel(g: Ctx, x: number, y: number): void {
	oval(g, x, y + 4, 34, 11, "rgba(20,50,30,.3)");
	g.fillStyle = "#b9ab92";
	g.fillRect(x - 7, y - 58, 14, 60);
	oval(g, x, y, 18, 7, "#a2937a");
	oval(g, x, y - 58, 13, 5, "#d2c5aa");
	const cy = y - 86;
	g.strokeStyle = "#c4933f";
	g.lineWidth = 5;
	g.beginPath();
	g.arc(x, cy, 23, 0, TAU);
	g.stroke();
	g.lineWidth = 2.4;
	g.beginPath();
	for (let i = 0; i < 8; i++) {
		g.moveTo(x, cy);
		g.lineTo(x + Math.cos((i * TAU) / 8) * 27, cy + Math.sin((i * TAU) / 8) * 27);
	}
	g.stroke();
	dot(g, x, cy, 5.5, "#c4933f");
}

/** A stone seat with a cushion. */
export function drawStoneSeat(g: Ctx, x: number, y: number): void {
	oval(g, x, y + 8, 60, 18, "rgba(20,50,30,.3)");
	oval(g, x, y, 52, 20, "#8f8a7c");
	oval(g, x, y - 10, 48, 17, "#c4beae");
	oval(g, x, y - 16, 30, 11, "#c0633c");
	oval(g, x, y - 20, 24, 8, "#d98a5c");
}

/** An open hall on four posts. */
export function drawHall(g: Ctx, x: number, y: number): void {
	oval(g, x, y + 4, 82, 26, "rgba(20,50,30,.3)");
	oval(g, x, y - 4, 72, 23, "#d9c7a2");
	oval(g, x, y - 12, 66, 20, "#eadcbc");
	g.fillStyle = "#8a5f3d";
	for (const dx of [-46, -16, 16, 46]) {
		g.fillRect(x + dx - 4, y - 82 + (Math.abs(dx) > 30 ? 0 : 6), 8, 70);
	}
	g.save();
	g.translate(x, y);
	g.fillStyle = "#c0633c";
	g.fill(new Path2D("M-86 -74 C-50 -92 -18 -112 0 -148 C18 -112 50 -92 86 -74 C40 -62 -40 -62 -86 -74 Z"));
	g.fillStyle = "#9d4b30";
	g.fill(new Path2D("M0 -148 C18 -112 50 -92 86 -74 C60 -68 32 -66 12 -65 Z"));
	g.restore();
	dot(g, x, y - 152, 8, "#e8b84a");
}

/**
 * The Buddha teaching, a carving from Sarnath of about 475. Made from a photo by Tevaprapas, recoloured and
 * cut out, and shared under the photo's own licence, CC BY-SA 3.0. Wherever it shows large, credit it.
 */
export const RELIEF_SRC = "/images/learn-pali/buddha-sarnath.webp";
export const RELIEF_CREDIT = {
	carving: "The Buddha teaching, Sarnath, about 475 CE. Sarnath Museum.",
	photographer: "Tevaprapas",
	photo: "https://commons.wikimedia.org/wiki/File:Buddha_in_Sarnath_Museum_(Dhammajak_Mutra).jpg",
	license: "CC BY-SA 3.0",
	licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
};
export const RELIEF_SIZE = { width: 158, height: 214 };

/** The Buddha on a stone base. The lamps at his feet are lit after dark. */
export function drawBuddha(
	g: Ctx,
	image: HTMLImageElement,
	x: number,
	y: number,
	{
		light = 0,
		lamps = false,
		width = 150,
		height = 192,
		round = width / 2,
	}: { light?: number; lamps?: boolean; width?: number; height?: number; round?: number } = {},
): void {
	const foot = y - 26;
	if (light > 0) {
		const middle = foot - height * 0.55;
		const glow = g.createRadialGradient(x, middle, 20, x, middle, 300);
		glow.addColorStop(0, `rgba(255,236,170,${light * 0.7})`);
		glow.addColorStop(1, "rgba(255,236,170,0)");
		g.fillStyle = glow;
		g.fillRect(x - 350, middle - 350, 700, 700);
	}
	/* a shadow on the grass, then two round steps in the same stone as the hall's floor */
	oval(g, x + 12, y + 10, 132, 33, "rgba(20,50,30,.3)");
	oval(g, x, y + 2, 116, 30, "#b79a70");
	oval(g, x, y - 7, 116, 30, "#e3cfa6");
	oval(g, x, y - 13, 95, 23, "#b79a70");
	oval(g, x, y - 22, 95, 23, "#eddcb8");
	oval(g, x + 5, foot + 2, 80, 13, "rgba(90,60,35,.35)");
	/* the side of the slab, so it stands in the round */
	const slab = (dx: number, fill: string) => {
		g.fillStyle = fill;
		g.beginPath();
		g.moveTo(x - width / 2 + dx, foot);
		g.lineTo(x - width / 2 + dx, foot - height + round);
		g.ellipse(x + dx, foot - height + round, width / 2, round, 0, Math.PI, 0);
		g.lineTo(x + width / 2 + dx, foot);
		g.closePath();
		g.fill();
	};
	slab(8, "#a98459");
	slab(4, "#c39d6d");
	if (image.complete && image.naturalWidth) g.drawImage(image, x - width / 2, foot - height, width, height);
	/* moss along the foot of the slab */
	const random = rng(77);
	for (let i = 0; i < 26; i++)
		oval(
			g,
			x - width / 2 + random() * (width + 6),
			foot + 1 + random() * 3,
			3 + random() * 5,
			2 + random() * 2,
			i % 3 ? "#7d9a58" : "#94ad68",
		);
	/* grass and flowers growing up against the steps */
	for (let i = 0; i < 46; i++) {
		const a = 0.12 + random() * 2.9,
			gx = x + Math.cos(a) * 117,
			gy = y + 5 + Math.sin(a) * 28,
			tall = 8 + random() * 13;
		g.strokeStyle = ["#5d8a4b", "#79a45c", "#4d7a45"][i % 3];
		g.lineWidth = 2.2;
		g.lineCap = "round";
		g.beginPath();
		for (const lean of [-5, 0, 5]) {
			g.moveTo(gx, gy);
			g.quadraticCurveTo(gx, gy - tall * 0.6, gx + lean, gy - tall);
		}
		g.stroke();
		if (i % 5 === 0) {
			for (let p = 0; p < 5; p++)
				dot(
					g,
					gx + Math.cos(p * 1.257) * 3.4,
					gy - tall - 1 + Math.sin(p * 1.257) * 3,
					2.7,
					i % 2 ? "#fdf4e4" : "#f0c266",
				);
			dot(g, gx, gy - tall - 1, 1.8, "#d97d5c");
		}
	}
	for (const side of [-1, 1]) {
		const lx = x + side * 94;
		const ly = y - 8;
		if (lamps) {
			const shine = g.createRadialGradient(lx, ly - 14, 2, lx, ly - 14, 60);
			shine.addColorStop(0, "rgba(255,206,110,.7)");
			shine.addColorStop(1, "rgba(255,206,110,0)");
			g.fillStyle = shine;
			g.fillRect(lx - 60, ly - 74, 120, 120);
			oval(g, lx, ly - 15, 3.6, 8, "#ffd873");
			oval(g, lx, ly - 12, 1.8, 4, "#fff7dc");
		}
		oval(g, lx, ly, 12, 6, "#8a4b30");
		oval(g, lx, ly - 3, 11, 4, "#b56a45");
	}
	/* an offering of flowers on the step */
	for (let i = 0; i < 9; i++) {
		const fx = x - 48 + i * 12,
			fy = y - 4 + Math.sin((i / 8) * Math.PI) * 6;
		for (let p = 0; p < 5; p++)
			dot(
				g,
				fx + Math.cos(p * 1.257) * 4,
				fy + Math.sin(p * 1.257) * 2.8,
				3.2,
				["#fdf4e4", "#e6b143", "#f3c4b4"][i % 3],
			);
		dot(g, fx, fy, 2, "#d97d5c");
	}
}

/** One of the five, seated. */
export function drawMonk(g: Ctx, x: number, y: number, lit: boolean): void {
	if (lit) {
		const glow = g.createRadialGradient(x, y - 24, 4, x, y - 24, 52);
		glow.addColorStop(0, "rgba(255,226,150,.95)");
		glow.addColorStop(1, "rgba(255,226,150,0)");
		g.fillStyle = glow;
		g.fillRect(x - 52, y - 76, 104, 104);
	}
	oval(g, x, y + 2, 25, 8, "rgba(20,50,30,.3)");
	g.save();
	g.translate(x, y);
	g.scale(1.3, 1.3);
	g.fillStyle = "#c0702c";
	g.fill(new Path2D("M-18 0 C-18 -9 -11 -10 -10 -20 C-9 -30 9 -30 10 -20 C11 -10 18 -9 18 0 Q0 6 -18 0 Z"));
	g.strokeStyle = "#8f4d1d";
	g.lineWidth = 2;
	g.beginPath();
	g.moveTo(-8, -24);
	g.quadraticCurveTo(4, -14, 9, -4);
	g.stroke();
	dot(g, 0, -34, 8, "#9a6543");
	g.restore();
}
