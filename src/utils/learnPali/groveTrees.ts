/** Drawings of the things that stand in the grove. Each kind of tree has its own shape. */
import type { TreeState } from "./groveRules";
import type { TreeKind } from "./groveState";

type Leafy = Exclude<TreeKind, "bamboo" | "palm">;

export type Ctx = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Limb = readonly [Point, Point, Point];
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

type Kind = {
	wood: string;
	greens: string[];
	leaf: "heart" | "long" | "broad";
	count: number;
	spread: number;
	from: number;
	fork: number;
	trunk: string;
	limbs: Limb[];
};

const KINDS: Record<Leafy, Kind> = {
	// Broad and spreading on a thick pale trunk, with heart-shaped leaves, the young ones coppery.
	bodhi: {
		wood: "#9c8a76",
		greens: ["#4f8f52", "#6aa85a", "#86bd68", "#a3cf7c", "#c98a5a"],
		leaf: "heart",
		count: 44,
		spread: 27,
		from: 0.4,
		fork: 9,
		trunk:
			"M170 250 C184 238 184 206 183 176 L209 176 C208 206 210 238 224 250 C212 246 206 247 200 250 C194 246 184 246 170 250 Z",
		limbs: [
			[
				[188, 184],
				[140, 176],
				[74, 148],
			],
			[
				[204, 184],
				[252, 176],
				[318, 148],
			],
			[
				[190, 180],
				[150, 140],
				[110, 92],
			],
			[
				[202, 180],
				[242, 140],
				[282, 92],
			],
			[
				[196, 178],
				[190, 120],
				[172, 58],
			],
			[
				[197, 178],
				[206, 120],
				[226, 60],
			],
		],
	},
	// A low, dense, dark dome on a short trunk, with long hanging leaves.
	mango: {
		wood: "#5b4030",
		greens: ["#1d4a32", "#28603d", "#357646", "#478a4f", "#a8674a"],
		leaf: "long",
		count: 105,
		spread: 36,
		from: 0.25,
		fork: 7,
		trunk: "M178 250 C189 238 188 205 188 168 L204 168 C204 205 206 240 216 250 Z",
		limbs: [
			[
				[190, 178],
				[150, 166],
				[110, 146],
			],
			[
				[202, 178],
				[242, 166],
				[284, 146],
			],
			[
				[191, 172],
				[160, 134],
				[134, 98],
			],
			[
				[201, 172],
				[232, 134],
				[260, 98],
			],
			[
				[196, 170],
				[194, 126],
				[197, 78],
			],
		],
	},
	// Tall and straight, with a narrow crown high on a bare trunk and broad light leaves.
	sal: {
		wood: "#7a5a44",
		greens: ["#7fae4e", "#97c05c", "#afd06f", "#c5dd88", "#6a9a48"],
		leaf: "broad",
		count: 52,
		spread: 19,
		from: 0.2,
		fork: 4,
		trunk: "M186 250 C191 240 191 180 192 60 L200 60 C201 180 201 240 207 250 Z",
		limbs: [
			[
				[194, 142],
				[176, 132],
				[160, 122],
			],
			[
				[198, 132],
				[216, 122],
				[232, 112],
			],
			[
				[194, 106],
				[178, 94],
				[164, 82],
			],
			[
				[198, 94],
				[214, 82],
				[228, 70],
			],
			[
				[196, 72],
				[195, 44],
				[196, 16],
			],
		],
	},
	// Tall and airy on a pale leaning trunk, fresh green with pink new leaves.
	jambu: {
		wood: "#b39a80",
		greens: ["#4b9a68", "#66b27a", "#86c98a", "#abdc9c", "#e8a08e"],
		leaf: "broad",
		count: 70,
		spread: 27,
		from: 0.25,
		fork: 6,
		trunk: "M184 250 C194 234 176 196 190 140 L203 140 C194 196 206 236 214 250 Z",
		limbs: [
			[
				[193, 156],
				[156, 146],
				[128, 118],
			],
			[
				[200, 152],
				[238, 142],
				[266, 112],
			],
			[
				[194, 140],
				[166, 100],
				[146, 58],
			],
			[
				[200, 138],
				[226, 96],
				[248, 52],
			],
			[
				[197, 138],
				[196, 74],
				[198, 8],
			],
		],
	},
	// Flame of the forest: a crooked grey trunk, broad leaves, and orange blossom all over the crown.
	flame: {
		wood: "#8d8072",
		greens: ["#4c7a45", "#66944f", "#84ad5c", "#a5c573", "#c9b06a"],
		leaf: "broad",
		count: 40,
		spread: 28,
		from: 0.35,
		fork: 8,
		trunk:
			"M176 250 C190 238 178 214 186 196 C194 180 184 172 188 160 L204 160 C206 176 210 186 203 200 C196 216 208 238 218 250 Z",
		limbs: [
			[
				[190, 172],
				[150, 176],
				[104, 142],
			],
			[
				[202, 172],
				[238, 156],
				[290, 150],
			],
			[
				[192, 166],
				[150, 130],
				[138, 84],
			],
			[
				[201, 166],
				[236, 120],
				[256, 88],
			],
			[
				[196, 164],
				[206, 112],
				[194, 56],
			],
		],
	},
	// Banyan: very wide and dark, on many trunks, with roots hanging from the branches.
	banyan: {
		wood: "#83715f",
		greens: ["#2d5a3a", "#3c7046", "#528a52", "#74a763", "#a9b765"],
		leaf: "broad",
		count: 66,
		spread: 33,
		from: 0.2,
		fork: 10,
		trunk:
			"M158 250 C178 240 176 206 176 178 L216 178 C216 206 216 240 236 250 C224 245 216 248 210 250 C204 244 200 244 196 250 C190 244 186 245 182 250 C174 246 168 247 158 250 Z",
		limbs: [
			[
				[184, 186],
				[130, 172],
				[84, 154],
			],
			[
				[208, 186],
				[262, 172],
				[308, 154],
			],
			[
				[186, 182],
				[146, 138],
				[112, 104],
			],
			[
				[206, 182],
				[246, 138],
				[280, 104],
			],
			[
				[196, 180],
				[194, 120],
				[196, 72],
			],
		],
	},
	// Rosewood, the simsapa: a light, open crown of small round leaves on a leaning trunk.
	simsapa: {
		wood: "#7d6350",
		greens: ["#5c9148", "#78ab55", "#96c266", "#b7d680", "#d6cf7a"],
		leaf: "broad",
		count: 48,
		spread: 22,
		from: 0.3,
		fork: 5,
		trunk: "M184 250 C192 236 180 200 190 150 L202 150 C196 200 204 238 214 250 Z",
		limbs: [
			[
				[192, 172],
				[156, 160],
				[126, 128],
			],
			[
				[200, 164],
				[240, 150],
				[272, 116],
			],
			[
				[194, 156],
				[168, 110],
				[150, 70],
			],
			[
				[199, 154],
				[226, 104],
				[242, 58],
			],
			[
				[196, 152],
				[200, 90],
				[194, 34],
			],
		],
	},
	// Karira: a low tangle of green twigs with few leaves and brick-red flowers.
	karira: {
		wood: "#7a7455",
		greens: ["#5f7d4a", "#76955a", "#8dab6a", "#aac484", "#b98a62"],
		leaf: "long",
		count: 30,
		spread: 30,
		from: 0.35,
		fork: 5,
		trunk: "M180 250 C190 240 186 222 188 206 L204 206 C206 222 206 240 214 250 Z",
		limbs: [
			[
				[190, 214],
				[150, 206],
				[112, 172],
			],
			[
				[203, 214],
				[242, 206],
				[282, 172],
			],
			[
				[191, 210],
				[160, 170],
				[142, 128],
			],
			[
				[202, 210],
				[234, 170],
				[252, 128],
			],
			[
				[196, 208],
				[194, 160],
				[197, 112],
			],
		],
	},
};

const along = (limb: Limb, t: number, axis: 0 | 1) =>
	(1 - t) ** 2 * limb[0][axis] + 2 * (1 - t) * t * limb[1][axis] + t * t * limb[2][axis];

type Speck = { x: number; y: number; turn: number; shade: number };

/** Points scattered round one limb. */
function cloud(random: () => number, count: number, spread: number, from: number, limb: Limb): Speck[] {
	return Array.from({ length: count }, () => {
		const t = from + (1 - from) * random();
		const angle = random() * TAU;
		const r = Math.sqrt(random()) * spread;
		return {
			x: along(limb, t, 0) + r * Math.cos(angle),
			y: along(limb, t, 1) + r * Math.sin(angle) * 0.75 - 6,
			turn: random() * Math.PI,
			shade: random(),
		};
	});
}

function drawLeaf(g: Ctx, kind: Kind, { x, y, turn }: Speck, color: string): void {
	if (kind.leaf === "long") return oval(g, x, y, 2.9, 10, color, (turn - Math.PI / 2) * 0.42);
	if (kind.leaf === "broad") return oval(g, x, y, 7.6, 5, color, turn);
	g.save();
	g.translate(x, y);
	g.rotate((turn - Math.PI / 2) * 0.6);
	g.fillStyle = color;
	g.beginPath();
	g.moveTo(0, 9);
	g.bezierCurveTo(-2, 4, -8, 2, -7, -3);
	g.bezierCurveTo(-6, -7, -1, -6, 0, -3);
	g.bezierCurveTo(1, -6, 6, -7, 7, -3);
	g.bezierCurveTo(8, 2, 2, 4, 0, 9);
	g.fill();
	g.restore();
}

function drawFlowers(g: Ctx, id: Leafy, kind: Kind, random: () => number, limb: Limb): void {
	const heads = { sal: 10, flame: 34, karira: 16 }[id as string] ?? 6;
	for (const { x, y, turn, shade } of cloud(
		random,
		heads,
		kind.spread * 0.95,
		id === "flame" ? 0.3 : 0.4,
		limb,
	)) {
		if (id === "flame") {
			// Each flower is a curved beak, like a parrot's.
			const warm = ["#e8562a", "#f07a35", "#f59b45"][Math.floor(shade * 3)];
			oval(g, x, y, 8, 3.6, warm, turn - 0.6);
			oval(g, x + 3, y - 3.5, 6.5, 2.8, "#d9431f", turn + 0.5);
			dot(g, x - 2, y + 1.5, 1.7, "#5a3226");
			continue;
		}
		if (id === "karira") {
			for (let p = 0; p < 4; p++)
				oval(g, x + Math.cos(p * 1.57) * 3, y + Math.sin(p * 1.57) * 3, 3, 2, "#c8492f", p * 1.57);
			continue;
		}
		if (id === "mango") {
			for (let i = 0; i < 7; i++) {
				dot(g, x + (random() - 0.5) * 9, y - i * 2.2, 1.9, i % 2 ? "#f3dc9a" : "#e9a98f");
			}
		} else if (id === "jambu") {
			g.strokeStyle = "#fffbea";
			g.lineWidth = 1.1;
			g.lineCap = "round";
			g.beginPath();
			for (let i = 0; i < 14; i++) {
				const a = (i / 14) * TAU;
				g.moveTo(x, y);
				g.lineTo(x + Math.cos(a) * 7.5, y + Math.sin(a) * 7);
			}
			g.stroke();
			dot(g, x, y, 2.4, "#f0cf7a");
		} else {
			dot(g, x, y, 4.4, id === "sal" ? "#fff3c4" : "#fbe9e4");
			dot(g, x, y, 1.6, id === "sal" ? "#dca63a" : "#c9785a");
		}
	}
}

function drawFruit(g: Ctx, id: Leafy, kind: Kind, random: () => number, limb: Limb): void {
	for (const { x, y } of cloud(random, id === "mango" ? 4 : 6, kind.spread * 0.8, 0.45, limb)) {
		if (id === "flame") {
			oval(g, x, y + 8, 3.4, 11, "#a9854f", 0.15);
			dot(g, x + 1, y + 14, 2.2, "#7d5c36");
			continue;
		}
		if (id === "banyan" || id === "karira") {
			dot(g, x, y, 3.4, "#b8402f");
			dot(g, x + 6, y + 2, 3.4, "#cf5a3c");
			continue;
		}
		if (id === "simsapa") {
			for (const r of [-0.4, 0.2]) oval(g, x + r * 9, y + 6, 1.8, 7, "#c0a066", r);
			continue;
		}
		if (id === "mango") {
			oval(g, x, y + 7, 5.6, 8, "#e59a2c", 0.25);
			oval(g, x - 1.6, y + 4, 1.8, 3, "#f9d27c", 0.25);
		} else if (id === "bodhi") {
			dot(g, x - 3, y, 3.6, "#7e3550");
			dot(g, x + 3.4, y + 1, 3.6, "#a34a63");
		} else if (id === "jambu") {
			oval(g, x, y + 7, 5.4, 7.4, "#e4788e");
			oval(g, x, y + 13, 3.6, 2.4, "#f6c0c6");
		} else {
			for (const r of [-0.7, 0, 0.7]) oval(g, x + r * 6, y, 2.2, 7, "#d98f5c", r);
		}
	}
}

/** A clump of canes. */
function drawBamboo(g: Ctx, tall: number): void {
	const random = rng(41);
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
function drawPalm(g: Ctx, tall: number, fruit: boolean): void {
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
			dot(g, 196 + dx, top + dy, 7.4, "#4a3040");
			dot(g, 194 + dx, top + dy - 2.4, 2.4, "#8b6680");
		}
}

export const SPRITE = { width: 600, height: 540, footX: 300, footY: 520 };

const Q = 2;
export type Look = Pick<TreeState, "size" | "fruit" | "broken">;
const cache = new Map<string, HTMLCanvasElement>();

export function treeSprite(id: TreeKind, { size, fruit, broken }: Look): HTMLCanvasElement {
	const key = [id, size, fruit, broken].join();
	const hit = cache.get(key);
	if (hit) return hit;
	const canvas = document.createElement("canvas");
	canvas.width = SPRITE.width * Q;
	canvas.height = SPRITE.height * Q;
	cache.set(key, canvas);
	const g = canvas.getContext("2d");
	if (!g) return canvas;
	g.scale(Q, Q);
	const kind = id === "bamboo" || id === "palm" ? KINDS.simsapa : KINDS[id];
	const random = rng(1234 + id.charCodeAt(0));
	g.translate(SPRITE.footX, SPRITE.footY);
	g.scale(2, 2);
	g.translate(-196, -250);
	if (size === 0) {
		// A seed under fresh earth, with the tip just showing.
		oval(g, 196, 250, 27, 7, "#8f6f4b");
		oval(g, 194, 247, 20, 5, "#a98660");
		oval(g, 190, 245.5, 9, 2, "#bf9c74");
		g.fillStyle = "#6fae58";
		g.fill(new Path2D("M192 246 C189 238 193 231 199 229 C202 235 201 242 197 246 Z"));
		g.fillStyle = "#a1cf78";
		g.fill(new Path2D("M194 245 C192 238 195 233 199 230 C199 236 198 241 196 245 Z"));
		return canvas;
	}
	if (size === 1) {
		// A seedling: a low mound, a bending stem and leaves in pairs, each with its midrib.
		oval(g, 196, 250, 26, 6, "#8f6f4b");
		oval(g, 194, 248, 19, 4, "#a98660");
		g.lineCap = "round";
		g.strokeStyle = "#5d8a4c";
		g.lineWidth = 2.6;
		g.beginPath();
		g.moveTo(196, 249);
		g.quadraticCurveTo(193, 224, 197, 200);
		g.stroke();
		const blade = (x: number, y: number, turn: number, long: number, base: string, lit: string) => {
			g.save();
			g.translate(x, y);
			g.rotate(turn);
			g.scale(long / 30, long / 30);
			g.fillStyle = base;
			g.fill(new Path2D("M0 0 C6 -10 22 -10 32 0 C22 8 6 7 0 0 Z"));
			g.fillStyle = lit;
			g.fill(new Path2D("M0 0 C6 -10 22 -10 32 0 C20 -2 10 -2 0 0 Z"));
			g.strokeStyle = "rgba(240,250,215,.55)";
			g.lineWidth = 0.8;
			g.beginPath();
			g.moveTo(1, 0);
			g.lineTo(29, 0);
			for (const v of [8, 14, 20]) {
				g.moveTo(v, 0);
				g.lineTo(v + 4, -4.5);
				g.moveTo(v, 0);
				g.lineTo(v + 4, 4);
			}
			g.stroke();
			g.restore();
		};
		blade(195, 230, -0.35, 24, "#3f7d4a", "#5b9c56");
		blade(195, 231, Math.PI + 0.3, 25, "#3a7446", "#549351");
		blade(195, 215, -0.6, 31, "#4c8f50", "#74b562");
		blade(195, 216, Math.PI + 0.55, 32, "#458549", "#69aa5b");
		blade(197, 201, -1.15, 25, "#6fae58", "#a1cf78");
		blade(197, 201, Math.PI + 1.2, 22, "#b27a50", "#d39a69");
		return canvas;
	}
	if (id === "bamboo") {
		drawBamboo(g, size === 2 ? 0.62 : 1);
		return canvas;
	}
	if (id === "palm") {
		drawPalm(g, size === 2 ? 0.45 : 1, fruit === "fruit");
		return canvas;
	}
	if (size === 2) {
		g.translate(196, 250);
		g.scale(0.66, 0.66);
		g.translate(-196, -250);
	}
	g.fillStyle = kind.wood;
	g.fill(new Path2D(kind.trunk));
	g.strokeStyle = kind.wood;
	g.lineCap = "round";
	kind.limbs.forEach((limb, i) => {
		const [start, bend, end] = limb;
		g.lineWidth = i < 2 ? kind.fork : kind.fork * 0.75;
		g.beginPath();
		g.moveTo(...start);
		if (broken && i === 1) {
			const x = (start[0] + bend[0]) / 2;
			const y = (start[1] + bend[1]) / 2;
			g.lineTo(x, y);
			g.stroke();
			dot(g, x, y, kind.fork * 0.45, "#e3c59a");
			return;
		}
		g.quadraticCurveTo(...bend, ...end);
		g.stroke();
	});
	if (id === "banyan" && size === 3) {
		// Roots let down from the branches; the oldest have become trunks.
		for (const [x, y, w] of [
			[108, 164, 7],
			[136, 172, 4],
			[70, 162, 2.4],
			[86, 160, 1.8],
			[146, 176, 2.2],
			[284, 164, 7.5],
			[256, 172, 4],
			[322, 162, 2.4],
			[306, 160, 1.8],
			[246, 176, 2.2],
			[112, 168, 1.6],
			[282, 168, 1.6],
		] as const) {
			g.lineWidth = w;
			g.beginPath();
			g.moveTo(x, y);
			g.quadraticCurveTo(x + 3, y + 40, x, w > 3 ? 248 : y + 48 + w * 6);
			g.stroke();
		}
	}
	// Bark: a lit left edge, a dark right edge and a few seams.
	g.save();
	g.clip(new Path2D(kind.trunk));
	const barkLight = g.createLinearGradient(180, 0, 214, 0);
	barkLight.addColorStop(0, "rgba(255,235,200,.34)");
	barkLight.addColorStop(0.45, "rgba(255,235,200,0)");
	barkLight.addColorStop(1, "rgba(25,12,8,.42)");
	g.fillStyle = barkLight;
	g.fillRect(160, 0, 80, 260);
	g.strokeStyle = "rgba(30,15,10,.28)";
	g.lineWidth = 0.9;
	for (let k = 0; k < 9; k++) {
		const x = 182 + k * 3.4;
		g.beginPath();
		g.moveTo(x, 252);
		g.quadraticCurveTo(x + 3, 215, 189 + k * 1.7, 168);
		g.stroke();
	}
	g.restore();
	const whole = kind.limbs.filter((_, i) => !(broken && i === 1));
	const leafy = size === 2 ? 0.86 : 0.7;
	const more = size === 2 ? 1.25 : 2.1;
	const mix = (hex: string, to: string, k: number) => {
		const n = (h: string, p: number) => parseInt(h.slice(p, p + 2), 16);
		return `rgb(${[1, 3, 5].map((p) => Math.round(n(hex, p) * (1 - k) + n(to, p) * k)).join()})`;
	};
	const leaf = (speck: Speck, color: string) => {
		g.save();
		g.translate(speck.x, speck.y);
		g.scale(leafy, leafy);
		g.translate(-speck.x, -speck.y);
		drawLeaf(g, kind, speck, color);
		g.restore();
	};
	const crown = whole.flatMap((limb) =>
		cloud(random, Math.round(kind.count * more), kind.spread, kind.from, limb),
	);
	const midX = 196,
		top = Math.min(...crown.map((c) => c.y)),
		low = Math.max(...crown.map((c) => c.y));
	const lit = (c: Speck) =>
		0.62 * (1 - (c.y - top) / (low - top)) + 0.38 * (1 - Math.min(1, Math.max(0, (c.x - 60) / 270)));
	for (const c of crown)
		leaf({ ...c, x: midX + (c.x - midX) * 0.97 + 3, y: c.y + 5 }, mix(kind.greens[0], "#0c2420", 0.42));
	for (const c of [...crown].sort((p, q) => lit(p) - lit(q))) {
		const l = lit(c) + (c.shade - 0.5) * 0.34;
		const base =
			c.shade > 0.965 ? kind.greens[4] : kind.greens[Math.max(0, Math.min(3, Math.floor(l * 4.4)))];
		leaf(
			c,
			l > 0.72
				? mix(base, "#f4f3b4", (l - 0.72) * 0.75)
				: l < 0.3
					? mix(base, "#12302a", (0.3 - l) * 0.9)
					: base,
		);
	}
	for (const limb of whole) {
		if (fruit === "bloom") drawFlowers(g, id as Leafy, kind, random, limb);
		if (fruit === "fruit") drawFruit(g, id as Leafy, kind, random, limb);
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
