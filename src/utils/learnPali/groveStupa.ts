/**
 * The stupa of Kesamutta: brick, in round terraces, with the Buddha seated in niches that look out on
 * every side. It is drawn after the great stupa at Kesariya, smaller and with fewer niches, so that
 * they can be seen on a phone. How the top of that one looked is not known, so this one is a guess.
 */
import { dot, oval, rng, type Ctx } from "./groveTrees";

/** How flat a circle lies in the grove. */
const FLAT = 0.25;
/** The brick of the lowest terrace, and the sand round its foot. */
const WIDE = 120;
const PAD = WIDE + 14;

const BRICK = {
	light: "#c4765a",
	mid: "#b2614a",
	dark: "#8a4431",
	joint: "rgba(74,30,18,.3)",
	top: "#d29474",
	edge: "#e6b795",
	hollow: "#43211a",
};
const STONE = { light: "#d9c8a9", mid: "#c9b697", dark: "#a08b70" };
const PLASTER = { light: "#fbf1dc", mid: "#efdfc1", shade: "#cfb58d", hair: "#8a6a49", halo: "#d9a75c" };

/** A niche in the wall of a terrace. It is turned this far from the front, in radians. */
type Niche = { turn: number; wide: number; tall: number };

const niches = (turns: number[], wide: number, tall: number): Niche[] =>
	turns.map((turn) => ({ turn, wide, tall }));

function arch(g: Ctx, x: number, foot: number, wide: number, tall: number): void {
	const half = wide / 2;
	g.beginPath();
	g.moveTo(x - half, foot);
	g.lineTo(x - half, foot - tall + half);
	g.quadraticCurveTo(x - half, foot - tall, x, foot - tall - half * 0.16);
	g.quadraticCurveTo(x + half, foot - tall, x + half, foot - tall + half);
	g.lineTo(x + half, foot);
	g.closePath();
}

/** The Buddha seated in meditation, in pale plaster, 54 high. */
function drawSeated(g: Ctx): void {
	const shape = (color: string, path: string) => {
		g.fillStyle = color;
		g.fill(new Path2D(path));
	};
	dot(g, 0, -40, 12.5, PLASTER.halo);
	shape(PLASTER.shade, "M-19 0 L19 0 L17 -5 L-17 -5 Z");
	/* the crossed legs, the body, and the hands that lie in the lap */
	shape(PLASTER.mid, "M-19 -5 C-21 -13 -10 -15 0 -13 C10 -15 21 -13 19 -5 Z");
	shape(PLASTER.light, "M-11 -12 C-14 -20 -13 -31 -5 -33 L5 -33 C13 -31 14 -20 11 -12 Q0 -8 -11 -12 Z");
	g.strokeStyle = PLASTER.shade;
	g.lineWidth = 1.5;
	g.lineCap = "round";
	g.stroke(new Path2D("M4 -32.5 Q2 -22 -9 -16 M-8 -27 Q-9 -18 -5 -13.5 M8 -27 Q9 -18 5 -13.5"));
	oval(g, 0, -12, 6, 2.6, PLASTER.shade);
	oval(g, 0, -12.8, 5, 1.8, PLASTER.light);
	g.fillStyle = PLASTER.mid;
	g.fillRect(-2.6, -36, 5.2, 5);
	oval(g, 0, -40, 6.2, 7.4, PLASTER.light);
	shape(PLASTER.hair, "M-6.6 -40.5 C-7.6 -49 7.6 -49 6.6 -40.5 C4 -45 -4 -45 -6.6 -40.5 Z");
	dot(g, 0, -48.4, 2.7, PLASTER.hair);
	g.strokeStyle = PLASTER.hair;
	g.lineWidth = 0.9;
	g.stroke(new Path2D("M-3.9 -39.6 Q-2.5 -38.7 -1.1 -39.6 M1.1 -39.6 Q2.5 -38.7 3.9 -39.6 M-1.6 -36 Q0 -35.1 1.6 -36"));
}

function drawNiche(g: Ctx, x: number, y: number, wall: number, { turn, wide, tall }: Niche): void {
	/* one that looks to the side is seen from the side, so it is narrower */
	const narrow = Math.max(0.45, Math.cos(turn));
	const foot = y - (wall - tall) * 0.4;
	arch(g, x, foot + 2, wide * narrow + 7, tall + 6);
	g.fillStyle = BRICK.edge;
	g.fill();
	arch(g, x, foot, wide * narrow, tall);
	g.fillStyle = BRICK.hollow;
	g.fill();
	g.save();
	g.translate(x, foot);
	const size = Math.min(tall / 57, wide / 41);
	g.scale(size * narrow, size);
	drawSeated(g);
	g.restore();
}

/** One round terrace, with the middle of its foot at (x, y). */
function terrace(g: Ctx, x: number, y: number, r: number, tall: number, cells: Niche[] = []): void {
	const ry = r * FLAT;
	const wall = () => {
		g.beginPath();
		g.moveTo(x - r, y - tall);
		g.lineTo(x - r, y);
		g.ellipse(x, y, r, ry, 0, Math.PI, 0, true);
		g.lineTo(x + r, y - tall);
		g.ellipse(x, y - tall, r, ry, 0, 0, Math.PI);
		g.closePath();
	};
	const side = g.createLinearGradient(x - r, 0, x + r, 0);
	side.addColorStop(0, BRICK.mid);
	side.addColorStop(0.3, BRICK.light);
	side.addColorStop(0.62, BRICK.mid);
	side.addColorStop(1, BRICK.dark);
	wall();
	g.fillStyle = side;
	g.fill();
	/* courses of brick, and the joints between them */
	g.save();
	wall();
	g.clip();
	g.strokeStyle = BRICK.joint;
	g.lineWidth = 1.1;
	const course = 8;
	const step = 20 / r;
	g.beginPath();
	for (let i = 0; i * course < tall; i++) {
		const low = y - i * course;
		g.moveTo(x + r, low);
		g.ellipse(x, low, r, ry, 0, 0, Math.PI);
		for (let a = (i % 2) * step * 0.5; a < Math.PI; a += step) {
			const px = x + Math.cos(a) * r;
			const py = low + Math.sin(a) * ry;
			g.moveTo(px, py);
			g.lineTo(px, py - course);
		}
	}
	g.stroke();
	g.restore();
	for (const cell of cells)
		drawNiche(g, x + Math.sin(cell.turn) * r, y + Math.cos(cell.turn) * ry, tall, cell);
	/* the walk on top, with a lighter edge */
	oval(g, x, y - tall, r + 2.5, ry + 1.5, BRICK.edge);
	oval(g, x, y - tall - 1.5, r, ry, BRICK.top);
}

/** The round body, and above it a small railing and two parasols of stone. */
function dome(g: Ctx, x: number, y: number, r: number, tall: number): void {
	const top = y - tall;
	const body = () => {
		g.beginPath();
		g.moveTo(x - r, y);
		g.bezierCurveTo(x - r * 1.04, y - tall * 0.72, x - r * 0.6, top, x, top);
		g.bezierCurveTo(x + r * 0.6, top, x + r * 1.04, y - tall * 0.72, x + r, y);
		g.ellipse(x, y, r, r * FLAT, 0, 0, Math.PI);
		g.closePath();
	};
	const shade = g.createRadialGradient(x - r * 0.35, y - tall * 0.75, r * 0.1, x, y - tall * 0.3, r * 1.25);
	shade.addColorStop(0, "#d6957a");
	shade.addColorStop(0.5, BRICK.light);
	shade.addColorStop(1, BRICK.dark);
	body();
	g.fillStyle = shade;
	g.fill();
	g.save();
	body();
	g.clip();
	g.strokeStyle = "rgba(74,30,18,.2)";
	g.lineWidth = 1;
	g.beginPath();
	for (let i = 1; i < 8; i++) {
		const up = i / 8;
		const wide = r * Math.sqrt(1 - up ** 2.4);
		g.moveTo(x + wide, y - tall * up);
		g.ellipse(x, y - tall * up, wide, wide * FLAT * (1 - up * 0.4), 0, 0, Math.PI);
	}
	g.stroke();
	g.restore();
	g.fillStyle = STONE.dark;
	g.fillRect(x - 11, top - 9, 22, 12);
	g.fillStyle = STONE.mid;
	g.fillRect(x - 13, top - 12, 26, 4.5);
	g.fillStyle = STONE.dark;
	g.fillRect(x - 1.6, top - 29, 3.2, 18);
	for (const [up, wide] of [
		[19, 14],
		[27, 9.5],
	]) {
		oval(g, x, top - up, wide, wide * 0.27, STONE.dark);
		oval(g, x, top - up - 1.4, wide, wide * 0.26, STONE.light);
	}
}

function drawLamp(g: Ctx, x: number, y: number, lit: boolean): void {
	if (lit) {
		const shine = g.createRadialGradient(x, y - 14, 2, x, y - 14, 66);
		shine.addColorStop(0, "rgba(255,206,110,.7)");
		shine.addColorStop(1, "rgba(255,206,110,0)");
		g.fillStyle = shine;
		g.fillRect(x - 66, y - 80, 132, 132);
		oval(g, x, y - 15, 3.6, 8, "#ffd873");
		oval(g, x, y - 12, 1.8, 4, "#fff7dc");
	}
	oval(g, x, y, 12, 6, "#8a4b30");
	oval(g, x, y - 3, 11, 4, "#b56a45");
}

/** Grass against the foot, a row of flowers in front, and a lamp on each side. */
function offerings(g: Ctx, x: number, y: number, lamps: boolean): void {
	const round = (turn: number, out: number) =>
		[x + Math.cos(turn) * (WIDE + out), y + Math.sin(turn) * (WIDE * FLAT + 2) + out * 0.2] as const;
	const random = rng(77);
	g.lineWidth = 2.2;
	g.lineCap = "round";
	for (let i = 0; i < 46; i++) {
		const turn = 0.12 + random() * 2.9;
		const tall = 7 + random() * 9;
		/* the flowers stay in sight */
		if (Math.abs(turn - Math.PI / 2) < 0.42) continue;
		const [gx, gy] = round(turn, 11);
		g.strokeStyle = ["#5d8a4b", "#79a45c", "#4d7a45"][i % 3];
		g.beginPath();
		for (const lean of [-5, 0, 5]) {
			g.moveTo(gx, gy);
			g.quadraticCurveTo(gx, gy - tall * 0.6, gx + lean, gy - tall);
		}
		g.stroke();
	}
	for (let i = 0; i < 9; i++) {
		const [fx, fy] = round(Math.PI * (0.62 - i * 0.03), 7);
		const color = ["#fdf4e4", "#e6b143", "#f3c4b4"][i % 3];
		for (let p = 0; p < 5; p++) dot(g, fx + Math.cos(p * 1.257) * 4, fy + Math.sin(p * 1.257) * 2.8, 3.2, color);
		dot(g, fx, fy, 2, "#d97d5c");
	}
	for (const turn of [0.86, 0.14]) drawLamp(g, ...round(Math.PI * turn, 6), lamps);
}

/** The whole of it, about 230 high. The lamps at its foot are lit after dark. */
export function drawStupa(g: Ctx, x: number, y: number, lamps = false): void {
	oval(g, x + 12, y + 9, PAD + 8, (PAD + 8) * 0.26, "rgba(20,50,30,.3)");
	oval(g, x, y + 3, PAD, PAD * FLAT, "#b79a70");
	oval(g, x, y - 3, PAD, PAD * FLAT, "#e3cfa6");
	terrace(g, x, y - 6, WIDE, 66, niches([-1.14, -0.39, 0.39, 1.14], 43, 56));
	terrace(g, x, y - 74, 88, 55, niches([-0.94, 0, 0.94], 37, 47));
	terrace(g, x, y - 131, 57, 15);
	dome(g, x, y - 147, 47, 47);
	offerings(g, x, y, lamps);
}
