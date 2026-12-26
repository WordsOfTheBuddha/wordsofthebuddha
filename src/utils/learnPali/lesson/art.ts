/** Flat 2D drawing of the grove, seen from above at an angle. Draws only what it is given. */
import type { SeedId, SitKind } from "./groveChoices";
import type { TreeState } from "./rules";

export type Elephant = { x: number; y: number; step: number; reach: number; away: boolean };

export type Scene = {
	now: number;
	spot: number;
	seed?: SeedId;
	tree: TreeState;
	stream: number;
	sit?: SitKind;
	elephant?: Elephant;
};

export const WIDTH = 780;
export const HEIGHT = 900;
export const SPOTS: [number, number][] = [[185, 450], [545, 465], [240, 660]];
export const WHEEL: [number, number] = [600, 690];

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];
const TAU = Math.PI * 2;

function rng(seed: number) {
	let s = (seed % 2147483646) + 1;
	return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function dot(g: Ctx, x: number, y: number, r: number, color: string | CanvasGradient) {
	g.beginPath();
	g.arc(x, y, r, 0, TAU);
	g.fillStyle = color;
	g.fill();
}
function oval(g: Ctx, x: number, y: number, rx: number, ry: number, color: string, rot = 0) {
	g.beginPath();
	g.ellipse(x, y, rx, ry, rot, 0, TAU);
	g.fillStyle = color;
	g.fill();
}
function fill(g: Ctx, d: string, color: string) {
	g.fillStyle = color;
	g.fill(new Path2D(d));
}

/* ---------- trees ---------- */
const KINDS: Record<SeedId, { greens: string[]; sx: number; sy: number }> = {
	bodhi: { greens: ["#2f6b46", "#4f8a5d", "#78ab7c", "#5f9a5a", "#8dbb7f"], sx: 1, sy: 1 },
	mango: { greens: ["#24573a", "#2f6b46", "#437f4c", "#5a9455", "#6fa45f"], sx: 1.02, sy: 0.92 },
	sal: { greens: ["#4a7f4f", "#6a9c5c", "#8cb56d", "#a8c97f", "#5b8f55"], sx: 0.78, sy: 1.16 },
};
const LIMBS: [Pt, Pt, Pt][] = [
	[[193, 188], [150, 178], [104, 138]],
	[[197, 176], [240, 168], [292, 128]],
	[[194, 150], [160, 128], [138, 82]],
	[[197, 140], [232, 118], [254, 74]],
	[[195, 120], [192, 90], [196, 46]],
];
const along = (p: [Pt, Pt, Pt], t: number) =>
	[0, 1].map((i) => (1 - t) ** 2 * p[0][i] + 2 * (1 - t) * t * p[1][i] + t * t * p[2][i]) as Pt;

/** Points scattered round one limb: x, y, turn, shade. */
function cloud(rnd: () => number, count: number, spread: number, from: number, limb: [Pt, Pt, Pt]) {
	return Array.from({ length: count }, () => {
		const [x, y] = along(limb, from + (1 - from) * rnd());
		const a = rnd() * TAU;
		const r = Math.sqrt(rnd()) * spread;
		return [x + r * Math.cos(a), y + r * Math.sin(a) * 0.75 - 6, rnd() * Math.PI, rnd()];
	});
}

const cache = new Map<string, HTMLCanvasElement>();

function sprite(seed: SeedId, size: number, fruit: TreeState["fruit"], broken: boolean) {
	const key = [seed, size, fruit, broken].join();
	const hit = cache.get(key);
	if (hit) return hit;
	const canvas = document.createElement("canvas");
	canvas.width = 600;
	canvas.height = 540;
	const g = canvas.getContext("2d") as Ctx;
	const kind = KINDS[seed];
	const rnd = rng(1234 + seed.length * 71 + seed.charCodeAt(0));
	g.translate(300, 520);
	g.scale(2 * kind.sx, 2 * kind.sy);
	g.translate(-196, -250);
	if (size <= 1) {
		g.fillStyle = "#4f8a5d";
		g.fillRect(194.5, 220, 3, 30);
		oval(g, 188, 220, 9, 5, "#78ab7c", 0.3);
		oval(g, 204, 216, 9, 5, "#5f9a5a", -0.3);
	} else {
		if (size === 2) {
			g.translate(196, 250);
			g.scale(0.66, 0.66);
			g.translate(-196, -250);
		}
		const wood = "#7d5c3f";
		fill(g, "M180 250 C190 236 191 200 192 165 C193 140 192 125 194 112 L198 112 C200 135 199 170 200 200 C201 228 204 240 212 250 Z", wood);
		LIMBS.forEach(([a, b, d], i) => {
			g.strokeStyle = wood;
			g.lineCap = "round";
			g.beginPath();
			g.moveTo(...a);
			if (broken && i === 1) {
				const stump: Pt = [a[0] + (b[0] - a[0]) * 0.5, a[1] + (b[1] - a[1]) * 0.5];
				g.lineWidth = 7;
				g.lineTo(...stump);
				g.stroke();
				dot(g, stump[0] + 2, stump[1] - 1, 3, "#d9b98c");
				return;
			}
			g.quadraticCurveTo(...b, ...d);
			g.lineWidth = i < 2 ? 6 : 4.5;
			g.stroke();
		});
		LIMBS.forEach((limb, i) => {
			if (broken && i === 1) return;
			for (const [x, y, turn, shade] of cloud(rnd, 74, 31, 0.35, limb))
				oval(g, x, y, 7.5, 3.9, kind.greens[Math.floor(shade * 5)], turn);
		});
		if (fruit === "bloom")
			for (const limb of LIMBS)
				for (const [x, y] of cloud(rnd, 7, 24, 0.45, limb)) {
					dot(g, x, y, 4.6, "#fbe9e4");
					dot(g, x, y, 1.7, "#c9785a");
				}
		if (fruit === "fruit" || fruit === "eaten")
			LIMBS.flatMap((limb) => cloud(rnd, 4, 22, 0.55, limb)).forEach(([x, y], i) => {
				if (fruit === "eaten" && (i < 8 || i % 4 !== 0)) return;
				dot(g, x, y + 6, 7, "#d9822b");
				dot(g, x - 2, y + 4, 2, "#f6c27a");
			});
	}
	cache.set(key, canvas);
	return canvas;
}

/* ---------- time of day, from the viewer's own clock ---------- */
type Time = "dawn" | "day" | "dusk" | "night";
const TIMES: Record<Time, { sky: [string, string]; tint?: string; orb: [string, number, number] }> = {
	dawn: { sky: ["#f6d9d0", "#f7ecd8"], tint: "rgba(255,214,200,.35)", orb: ["#f7a878", 125, 108] },
	day: { sky: ["#fbf2dc", "#eef0dc"], orb: ["#efd08a", 640, 96] },
	dusk: { sky: ["#e7a67f", "#f4d9ae"], tint: "rgba(240,160,100,.42)", orb: ["#e9764a", 660, 112] },
	night: { sky: ["#1d2a4a", "#3d4c6c"], tint: "rgba(58,78,132,.62)", orb: ["#f4f0dc", 640, 100] },
};
function timeOf(now: number): Time {
	const h = new Date(now).getHours();
	if (h >= 5 && h < 8) return "dawn";
	if (h >= 8 && h < 17) return "day";
	return h >= 17 && h < 20 ? "dusk" : "night";
}

/** 0 is new moon, 0.5 is full; counted from a known new moon, good to about a day. */
function moon(g: Ctx, now: number, x: number, y: number, r: number) {
	const days = (now - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000 / 29.530589;
	const f = ((days % 1) + 1) % 1;
	const k = Math.cos(f * TAU);
	dot(g, x, y, r, "#2d3a5c");
	g.save();
	g.translate(x, y);
	if (f >= 0.5) g.scale(-1, 1);
	g.beginPath();
	g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
	g.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
	g.fillStyle = "#f4f0dc";
	g.fill();
	g.restore();
}

/* ---------- ground and the things on it ---------- */
const LAND = "M40 500 C30 330 190 225 400 232 C620 228 760 330 748 500 C770 690 610 800 390 795 C170 808 20 690 40 500 Z";

function flower(g: Ctx, x: number, y: number, color: string) {
	for (let p = 0; p < 5; p++) dot(g, x + Math.cos(p * 1.257) * 4.5, y + Math.sin(p * 1.257) * 3.2, 3.2, color);
	dot(g, x, y, 2.3, "#f3d27a");
}

function ground(g: Ctx, scene: Scene) {
	const T = TIMES[timeOf(scene.now)];
	const sky = g.createLinearGradient(0, 0, 0, HEIGHT);
	sky.addColorStop(0, T.sky[0]);
	sky.addColorStop(1, T.sky[1]);
	g.fillStyle = sky;
	g.fillRect(0, 0, WIDTH, HEIGHT);
	if (!T.tint) dot(g, T.orb[1], T.orb[2], 48, T.orb[0]);
	fill(g, "M0 250 C110 150 240 205 340 176 C470 128 600 205 780 150 V900 H0 Z", "#d6e3c2");
	fill(g, "M0 300 C140 232 300 292 430 248 C560 214 680 270 780 236 V900 H0 Z", "#c7dbb4");
	for (const [dy, color] of [[26, "#8a9d66"], [12, "#b59a72"], [0, "#b4cf98"]] as const) {
		g.save();
		g.translate(0, dy);
		fill(g, LAND, color);
		g.restore();
	}
	g.save();
	g.clip(new Path2D(LAND));
	fill(g, "M0 470 C160 420 330 500 500 455 C620 425 710 465 780 440 V900 H0 Z", "#aac894");
	fill(g, "M0 660 C170 610 360 690 540 645 C650 620 720 650 780 630 V900 H0 Z", "#a0c08a");
	if (scene.stream) {
		const course = new Path2D("M330 225 C380 330 330 420 400 500 C490 590 410 700 470 830");
		const layers: [number, string][] =
			scene.stream === 1 ? [[20, "rgba(190,165,115,.55)"]]
			: scene.stream === 2 ? [[26, "#cbb98c"], [10, "#8fc0c9"]]
			: [[46, "#d9c89c"], [30, "#7cb6c4"], [9, "#bfe0e2"]];
		g.lineCap = "round";
		if (scene.stream === 1) g.setLineDash([34, 26]);
		for (const [width, color] of layers) {
			g.lineWidth = width;
			g.strokeStyle = color;
			g.stroke(course);
		}
		g.setLineDash([]);
		if (scene.stream >= 4) {
			const rnd = rng(21);
			const bank: Pt[] = [[340, 260], [358, 370], [362, 440], [410, 515], [452, 600], [443, 690], [462, 790]];
			for (let i = 0; i < 70; i++) {
				const j = i % (bank.length - 1);
				const t = rnd();
				const off = (i % 2 ? 1 : -1) * (32 + rnd() * 28);
				flower(g, bank[j][0] + (bank[j + 1][0] - bank[j][0]) * t + off, bank[j][1] + (bank[j + 1][1] - bank[j][1]) * t, ["#f7eede", "#e79ab0", "#e0a93c", "#9d8fd0"][i % 4]);
			}
		}
	}
	const rnd = rng(9);
	for (let i = 0; i < 260; i++) {
		const x = 40 + rnd() * 700;
		const y = 250 + rnd() * 540;
		g.strokeStyle = rnd() > 0.5 ? "rgba(62,105,58,.45)" : "rgba(236,244,196,.7)";
		g.lineWidth = 2;
		g.beginPath();
		g.moveTo(x - 5, y - 8);
		g.lineTo(x, y);
		g.lineTo(x + 1, y - 11);
		g.moveTo(x, y);
		g.lineTo(x + 6, y - 7);
		g.stroke();
	}
	for (let i = 0; i < 12 + scene.stream * 7; i++)
		flower(g, 60 + rnd() * 660, 280 + rnd() * 490, ["#c9785a", "#e0a93c", "#f7eede", "#b0567a"][i % 4]);
	g.restore();
}

function sala(g: Ctx, x: number, y: number) {
	oval(g, x, y + 4, 82, 26, "rgba(40,70,30,.25)");
	oval(g, x, y - 4, 72, 23, "#d9c7a2");
	oval(g, x, y - 12, 66, 20, "#eadcbc");
	g.fillStyle = "#8a5f3d";
	for (const dx of [-46, -16, 16, 46]) g.fillRect(x + dx - 4, y - 82 + (Math.abs(dx) > 30 ? 0 : 6), 8, 70);
	g.save();
	g.translate(x, y);
	fill(g, "M-86 -74 C-50 -92 -18 -112 0 -148 C18 -112 50 -92 86 -74 C40 -62 -40 -62 -86 -74 Z", "#c0633c");
	fill(g, "M0 -148 C18 -112 50 -92 86 -74 C60 -68 32 -66 12 -65 Z", "#9d4b30");
	g.restore();
	dot(g, x, y - 152, 8, "#e8b84a");
}

function seat(g: Ctx, x: number, y: number) {
	oval(g, x, y + 8, 66, 20, "rgba(40,70,30,.25)");
	oval(g, x, y, 56, 22, "#8f8a7c");
	oval(g, x, y - 10, 52, 19, "#c4beae");
	oval(g, x, y - 16, 32, 12, "#c0633c");
	oval(g, x, y - 20, 26, 9, "#d98a5c");
}

function wheel(g: Ctx) {
	const [x, y] = WHEEL;
	oval(g, x, y + 4, 34, 11, "rgba(40,70,30,.28)");
	g.fillStyle = "#b9ab92";
	g.fillRect(x - 7, y - 58, 14, 60);
	oval(g, x, y, 18, 7, "#a2937a");
	oval(g, x, y - 58, 13, 5, "#d2c5aa");
	const cy = y - 86;
	const r = 23;
	g.strokeStyle = "#b98a3e";
	g.lineWidth = r * 0.2;
	g.beginPath();
	g.arc(x, cy, r, 0, TAU);
	g.stroke();
	g.lineWidth = r * 0.1;
	g.beginPath();
	for (let i = 0; i < 8; i++) {
		g.moveTo(x, cy);
		g.lineTo(x + Math.cos((i * TAU) / 8) * r * 1.18, cy + Math.sin((i * TAU) / 8) * r * 1.18);
	}
	g.stroke();
	dot(g, x, cy, r * 0.24, "#b98a3e");
}

function drawElephant(g: Ctx, e: Elephant) {
	g.save();
	g.translate(e.x, e.y);
	if (e.away) g.scale(-1, 1);
	const body = "#9b9a9e";
	const shade = "#87868c";
	oval(g, 6, 6, 76, 16, "rgba(40,60,30,.25)");
	for (const [x, f, color] of [[-20, 1, shade], [36, 0, shade], [-2, 0, body], [52, 1, body]] as const) {
		g.fillStyle = color;
		g.beginPath();
		g.roundRect(x - 11, -44, 22, 46 - Math.max(0, Math.sin(e.step + f * Math.PI)) * 8, 9);
		g.fill();
	}
	g.translate(0, -Math.abs(Math.sin(e.step)) * 4);
	oval(g, 20, -64, 58, 42, body);
	g.strokeStyle = shade;
	g.lineWidth = 4;
	g.lineCap = "round";
	g.beginPath();
	g.moveTo(76, -72);
	g.quadraticCurveTo(90, -56, 86, -40);
	g.stroke();
	oval(g, -32, -84, 33, 31, body);
	oval(g, -12, -84, 19, 27, shade, 0.2);
	oval(g, -14, -84, 13, 20, "#b9a7a6", 0.2);
	const tx = -72 - e.reach * 20;
	const ty = -40 - e.reach * 92;
	g.strokeStyle = body;
	g.lineWidth = 17;
	g.beginPath();
	g.moveTo(-54, -80);
	g.quadraticCurveTo(-82, -70 - e.reach * 30, tx, ty);
	g.stroke();
	g.strokeStyle = "#f4ecd8";
	g.lineWidth = 6;
	g.beginPath();
	g.moveTo(-50, -66);
	g.quadraticCurveTo(-60, -52, -74, -58);
	g.stroke();
	dot(g, -44, -92, 3.4, "#2c2622");
	if (e.reach > 0.7) dot(g, tx - 4, ty - 6, 9, "#d9822b");
	g.restore();
}

function drawTree(g: Ctx, scene: Scene) {
	const [x, y] = SPOTS[scene.spot] ?? SPOTS[1];
	const { size, fruit, branchBroken, evergreen } = scene.tree;
	if (!scene.seed || size === 0) {
		oval(g, x, y, 44, 16, "#9a7756");
		oval(g, x, y - 8, 11, 15, "#7d5c3f", 0.4);
		return;
	}
	if (evergreen) oval(g, x, y + 2, 120, 40, "rgba(255,226,140,.45)");
	oval(g, x + 8, y + 4, 24 + size * 20, 8 + size * 6, "rgba(40,70,30,.26)");
	const s = 0.55;
	g.drawImage(sprite(scene.seed, size, fruit, branchBroken), x - 300 * s, y - 520 * s, 600 * s, 540 * s);
	if (branchBroken) {
		g.save();
		g.translate(x + 66, y + 22);
		g.rotate(0.18);
		g.fillStyle = "#7d5c3f";
		g.fillRect(-42, -3, 84, 7);
		for (let i = 0; i < 16; i++) oval(g, -30 + i * 4.6, (i % 2 ? -11 : 9) + (i % 3) * 2, 9, 4.6, KINDS[scene.seed].greens[i % 3], i % 2 ? -0.6 : 0.6);
		g.restore();
	}
}

export function drawScene(g: Ctx, scene: Scene) {
	ground(g, scene);
	const [, treeY] = SPOTS[scene.spot] ?? SPOTS[1];
	const items: [number, () => void][] = [
		[treeY, () => drawTree(g, scene)],
		[WHEEL[1], () => wheel(g)],
	];
	// The place to sit goes on the side away from the tree.
	const sitX = (SPOTS[scene.spot] ?? SPOTS[1])[0] > WIDTH / 2 ? 190 : 590;
	if (scene.sit === "sala") items.push([350, () => sala(g, sitX, 355)]);
	if (scene.sit === "seat") items.push([350, () => seat(g, sitX, 355)]);
	const elephant = scene.elephant;
	if (elephant) items.push([elephant.y, () => drawElephant(g, elephant)]);
	// Warning signs stay outside the grove.
	if (scene.tree.atRisk) {
		for (let i = 0; i < 7; i++) {
			const x = 760 - i * 30;
			const y = 872 - i * 11 + (i % 2) * 18;
			oval(g, x, y, 12, 9, "rgba(80,66,46,.55)");
			for (let t = 0; t < 3; t++) dot(g, x - 13, y - 6 + t * 6, 2.8, "rgba(80,66,46,.55)");
		}
		items.push([290, () => {
			g.save();
			g.translate(712, 280);
			g.scale(0.5, 0.5);
			drawElephant(g, { x: 0, y: 0, step: 0, reach: 0, away: false });
			g.restore();
		}]);
	}
	items.sort((a, b) => a[0] - b[0]).forEach(([, draw]) => draw());

	const time = timeOf(scene.now);
	const T = TIMES[time];
	if (!T.tint) return;
	g.globalCompositeOperation = "multiply";
	g.fillStyle = T.tint;
	g.fillRect(0, 0, WIDTH, HEIGHT);
	g.globalCompositeOperation = "source-over";
	if (time !== "night") return dot(g, T.orb[1], T.orb[2], 46, T.orb[0]);
	moon(g, scene.now, T.orb[1], T.orb[2], 44);
	const rnd = rng(77);
	for (let i = 0; i < 46; i++) dot(g, rnd() * WIDTH, rnd() * 165, 1 + rnd() * 1.8, "#f7f3df");
	const glow = (x: number, y: number, r: number, a: number) => {
		const light = g.createRadialGradient(x, y, 0, x, y, r);
		light.addColorStop(0, `rgba(255,214,120,${a})`);
		light.addColorStop(1, "rgba(255,214,120,0)");
		dot(g, x, y, r, light);
	};
	for (let i = 0; i < 16; i++) {
		const x = 80 + rnd() * 620;
		const y = 320 + rnd() * 400;
		glow(x, y, 12, 0.8);
		dot(g, x, y, 2, "#fff3b8");
	}
	glow(WHEEL[0], WHEEL[1] - 40, 100, 0.45);
}
