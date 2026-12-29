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

/** The rocky hill of Gayāsīsa, with others behind it and the river at its foot. */
function paintRidge(g: Ctx, dark: boolean): void {
	const [behind, front, shade, rock] = dark
		? ["#2b4a4b", "#38524a", "#2c443f", "#5b6f63"]
		: ["#cbd0c0", "#c2b795", "#ab9f7e", "#ded3b4"];
	g.save();
	g.translate(0, -34);
	hill(
		g,
		[
			[-800, 222],
			[-690, 176],
			[-540, 160],
			[-400, 194],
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
			[1860, 128],
			[2020, 176],
			[2200, 158],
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
	g.restore();
	paintRiver(g, dark);
}

/** Between these heights the Nerañjarā runs along the foot of the hills. */
export const RIVER = { top: 196, low: 240 };

/** The wide, shallow river, with sand on both its banks and in the middle of it. */
function paintRiver(g: Ctx, dark: boolean): void {
	const [sand, wet, water, deep, shine] = dark
		? ["#5a6350", "#4a5648", "#3f8492", "#2f6d7c", "#7fb6bf"]
		: ["#eadfbd", "#d6c79c", "#86c0cc", "#69adbd", "#dcf0f1"];
	const bank = (x: number, by: number) => Math.sin(x / 170 + by) * 4 + Math.sin(x / 61 + by * 2) * 1.6;
	const band = (top: number, low: number, by: number, color: string) => {
		g.fillStyle = color;
		g.beginPath();
		for (let x = FIELD.left; x <= FIELD.right; x += 12) g.lineTo(x, top + bank(x, by));
		for (let x = FIELD.right; x >= FIELD.left; x -= 12) g.lineTo(x, low + bank(x, by + 1.7));
		g.fill();
	};
	const { top, low } = RIVER;
	band(top - 14, 300, 0.4, sand);
	band(top - 2, low + 3, 1, wet);
	band(top, low, 1, water);
	band(top + 13, low - 9, 2.2, deep);
	const random = rng(31);
	for (let i = 0; i < 12; i++) {
		const x = FIELD.left + 90 + i * 245 + random() * 90;
		const y = top + 11 + random() * 20;
		oval(g, x, y + 1.6, 62 + random() * 34, 4.6, wet);
		oval(g, x, y, 58 + random() * 30, 3.8, sand);
	}
	g.strokeStyle = shine;
	g.lineCap = "round";
	for (let i = 0; i < 101; i++) {
		const x = FIELD.left + random() * (FIELD.right - FIELD.left);
		const y = top + 6 + random() * (low - top - 12);
		g.lineWidth = 1.2 + ((y - top) / (low - top)) * 1.6;
		g.beginPath();
		g.moveTo(x, y);
		g.lineTo(x + 14 + random() * 34, y);
		g.stroke();
	}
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

type Look = { dark: boolean; ripe?: boolean };

/** Where the rice begins, at the foot of the town. */
const RICE_TOP = 206;

/** Every palm and house of the town, from back to front. */
const TOWN = (() => {
	const random = rng(21);
	const palms = Array.from({ length: 17 }, () => [
		250 + random() * 880,
		200 + random() * 8,
		44 + random() * 34,
	]);
	const houses = Array.from({ length: 11 }, (_, i) => [
		360 + i * 66 + random() * 26,
		200 + random() * 14,
		0.72 + random() * 0.36,
	]);
	return { palms, houses: houses.sort((a, b) => a[1] - b[1]) };
})();

/** The rice while it grows, and when it is ripe. */
const RICE = {
	light: { green: ["#b9d58a", "#a6cb80", "#c9dc95"], ripe: ["#ecd280", "#e2c169", "#f1de98"] },
	dark: { green: ["#2f5c46", "#3d6a48", "#386349"], ripe: ["#6f6a3e", "#7d7545", "#625f3a"] },
};

/** The town of the Kālāmas behind its rice fields. */
function paintFields(g: Ctx, { dark, ripe }: Look): void {
	const crops = RICE[dark ? "dark" : "light"][ripe ? "ripe" : "green"];
	const bank = dark ? "#1f443a" : "#a9bd7d";
	const palms = dark ? ["#4a4a3a", "#2f5f49"] : ["#a08a66", "#7fa468"];
	const walls = dark ? ["#6d6450", "#4e4a36", "#2c2a22"] : ["#e9d6ae", "#b8935c", "#8b6b45"];
	for (const [x, y, tall] of TOWN.palms) palm(g, x, y, tall, palms);
	for (const [x, y, size] of TOWN.houses) house(g, x, y, size, walls);
	const random = rng(5);
	for (let line = 0; line < 3; line++) {
		const [top, low] = [RICE_TOP + line * 20, 227 + line * 24];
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
	for (const x of [-650, -590, -310, -240, 1300, 1390, 1640, 1910, 2090]) palm(g, x, 224, 74, palms);
}

export function paintHorizon(g: Ctx, scene: Scene, look: Look): void {
	if (scene === "ridge") paintRidge(g, look.dark);
	if (scene === "fields") paintFields(g, look);
}

/** The lamps of the town. They are painted over the dark, so that they shine. */
export function paintLamps(g: Ctx): void {
	for (const [x, y, size] of TOWN.houses) {
		const middle = Math.min(y - 6 * size, RICE_TOP - 4);
		const glow = g.createRadialGradient(x, middle, 1, x, middle, 40 * size);
		glow.addColorStop(0, "rgba(255,200,100,.75)");
		glow.addColorStop(0.35, "rgba(255,200,100,.28)");
		glow.addColorStop(1, "rgba(255,200,100,0)");
		g.fillStyle = glow;
		g.fillRect(x - 40 * size, middle - 40 * size, 80 * size, 80 * size);
		const top = y - 12 * size;
		g.fillStyle = "#ffe3a0";
		g.fillRect(x - 4 * size, top, 8 * size, Math.min(12 * size, RICE_TOP - top));
	}
}

/** The ripe fields and the lamps of the town, for a menu. */
export function paintTown(g: Ctx, width: number, height: number): void {
	const scale = width / 330;
	g.save();
	g.fillStyle = "#3d5f6e";
	g.fillRect(0, 0, width, height);
	g.scale(scale, scale);
	g.translate(-420, height / scale - 262);
	paintFields(g, { dark: false, ripe: true });
	paintLamps(g);
	g.restore();
}
