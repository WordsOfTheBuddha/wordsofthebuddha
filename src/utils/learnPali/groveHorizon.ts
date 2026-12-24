/** What lies at the foot of the sky, so that each grove is somewhere of its own. */
import type { LearnPaliPlace } from "../../data/learnPali/places";
import { FIELD } from "./groveState";
import { oval, rng, type Ctx } from "./groveTrees";

export type Scene = LearnPaliPlace["scene"];

/** The grass of the clearing, from back to front. Left out, that of the Deer Park. */
export const SCENE_GRASS: Record<NonNullable<Scene>, Record<"light" | "dark", string[]>> = {
	fields: { light: ["#b4d68c", "#a6cb7f", "#99c072"], dark: ["#2f6146", "#386d4a", "#306042"] },
	ridge: { light: ["#ccd097", "#c0c78a", "#b3bc7d"], dark: ["#44573f", "#4d6145", "#43563c"] },
};

/** The same scene always gets the same undergrowth, and no two the same. */
export const sceneSeed = (scene: Scene): number => ({ none: 4, fields: 17, ridge: 29 })[scene ?? "none"];

/** One long hill: a smooth line through its tops, down to the ground at both ends. */
function hill(g: Ctx, line: [x: number, y: number][], color: string): void {
	g.fillStyle = color;
	g.beginPath();
	g.moveTo(line[0][0], 300);
	g.lineTo(...line[0]);
	for (let i = 1; i < line.length - 1; i++) {
		const [x, y] = line[i];
		g.quadraticCurveTo(x, y, (x + line[i + 1][0]) / 2, (y + line[i + 1][1]) / 2);
	}
	g.lineTo(...line[line.length - 1]);
	g.lineTo(line[line.length - 1][0], 300);
	g.fill();
}

/** The rocky hill of Gayāsīsa, with others behind it and the wide sand of the river at its foot. */
function paintRidge(g: Ctx, dark: boolean): void {
	const [behind, front, shade, rock, sand, water] = dark
		? ["#2b4a4b", "#38524a", "#2c443f", "#5b6f63", "#4f5a4a", "#3f7f8b"]
		: ["#cbd0c0", "#c2b795", "#ab9f7e", "#ded3b4", "#e8dcb8", "#9cc9cf"];
	hill(
		g,
		[
			[-400, 190],
			[-250, 150],
			[-90, 168],
			[80, 120],
			[260, 172],
			[430, 150],
			[640, 205],
			[760, 230],
		],
		behind,
	);
	hill(
		g,
		[
			[900, 230],
			[1060, 176],
			[1230, 142],
			[1400, 178],
			[1560, 120],
			[1720, 150],
			[1800, 140],
		],
		behind,
	);
	const tops: [number, number][] = [
		[-160, 240],
		[-60, 196],
		[60, 150],
		[170, 118],
		[300, 104],
		[400, 134],
		[500, 142],
		[610, 196],
		[730, 246],
	];
	hill(g, tops, front);
	// Its far side lies in the shade.
	hill(
		g,
		[
			[330, 240],
			[350, 150],
			[400, 140],
			[500, 146],
			[610, 198],
			[730, 246],
		],
		shade,
	);
	const random = rng(8);
	for (let i = 0; i < 46; i++) {
		const x = -70 + random() * 700;
		const top = 112 + Math.abs(x - 300) * 0.3;
		const y = top + 14 + random() * Math.max(8, 226 - top);
		const size = 5 + random() * 11;
		oval(g, x, y, size * 1.5, size * 0.72, shade, -0.12);
		oval(g, x - 1, y - size * 0.2, size * 1.3, size * 0.5, rock, -0.12);
	}
	g.fillStyle = sand;
	g.fillRect(FIELD.left, 214, FIELD.right - FIELD.left, 90);
	g.strokeStyle = water;
	g.lineWidth = 9;
	g.beginPath();
	for (let x = FIELD.left; x <= FIELD.right; x += 20) g.lineTo(x, 230 + Math.sin(x / 260) * 5);
	g.stroke();
}

function palm(g: Ctx, x: number, y: number, tall: number, [trunk, leaf]: string[]): void {
	g.strokeStyle = trunk;
	g.lineWidth = 4;
	g.lineCap = "round";
	g.beginPath();
	g.moveTo(x, y);
	g.quadraticCurveTo(x + 3, y - tall * 0.5, x, y - tall);
	g.stroke();
	for (let i = 0; i < 9; i++) {
		const turn = Math.PI * (0.92 + (i / 8) * 1.16);
		oval(g, x + Math.cos(turn) * 12, y - tall + Math.sin(turn) * 10, 13, 3.6, leaf, turn);
	}
}

function house(g: Ctx, x: number, y: number, size: number, [wall, roof, door]: string[]): void {
	g.fillStyle = wall;
	g.fillRect(x - 20 * size, y - 17 * size, 40 * size, 17 * size);
	g.fillStyle = door;
	g.fillRect(x - 4 * size, y - 12 * size, 8 * size, 12 * size);
	g.fillStyle = roof;
	g.beginPath();
	g.moveTo(x - 28 * size, y - 14 * size);
	g.quadraticCurveTo(x - 12 * size, y - 36 * size, x, y - 38 * size);
	g.quadraticCurveTo(x + 12 * size, y - 36 * size, x + 28 * size, y - 14 * size);
	g.fill();
}

/** The town of the Kālāmas behind its rice fields. */
function paintFields(g: Ctx, dark: boolean): void {
	const crops = dark ? ["#2f5c46", "#3d6a48", "#4b7247"] : ["#d6dc93", "#bfd68a", "#e6dc9a"];
	const bank = dark ? "#1f443a" : "#a9bd7d";
	const palms = dark ? ["#4a4a3a", "#2f5f49"] : ["#a08a66", "#7fa468"];
	const walls = dark ? ["#6d6450", "#4e4a36", "#2c2a22"] : ["#e9d6ae", "#b8935c", "#8b6b45"];
	const random = rng(21);
	for (let i = 0; i < 17; i++) palm(g, 250 + random() * 880, 200 + random() * 8, 44 + random() * 34, palms);
	const row = Array.from({ length: 11 }, (_, i) => [360 + i * 66 + random() * 26, 200 + random() * 14]);
	for (const [x, y] of row.sort((a, b) => a[1] - b[1])) house(g, x, y, 0.72 + random() * 0.36, walls);
	for (let line = 0; line < 3; line++) {
		const [top, low] = [206 + line * 20, 227 + line * 24];
		const lean = 46;
		for (let x = FIELD.left - 80, i = line; x < FIELD.right + 80; i++) {
			const wide = 120 + random() * 110;
			g.fillStyle = crops[i % 3];
			g.strokeStyle = bank;
			g.lineWidth = 3;
			g.beginPath();
			g.moveTo(x + lean * ((x - 700) / -900), top);
			g.lineTo(x + wide + lean * ((x + wide - 700) / -900), top);
			g.lineTo(x + wide, low);
			g.lineTo(x, low);
			g.closePath();
			g.fill();
			g.stroke();
			x += wide;
		}
	}
	for (const x of [-310, -240, 1300, 1390, 1640]) palm(g, x, 224, 74, palms);
}

export function paintHorizon(g: Ctx, scene: Scene, dark: boolean): void {
	if (scene === "ridge") paintRidge(g, dark);
	if (scene === "fields") paintFields(g, dark);
}
