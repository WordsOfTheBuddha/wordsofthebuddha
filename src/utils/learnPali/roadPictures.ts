/**
 * The pictures of the stories told on the road. The Buddha is never drawn. As in the oldest Buddhist
 * art, an empty seat under a tree shows where he sits, and footprints where he walked.
 */
import type { RoadPicture } from "../../data/learnPali/roadMeetings";
import { LEARNER, ROBE, drawPerson, type Look } from "./groveFolk";
import { drawElephant } from "./groveElephant";
import { drawThing } from "./groveThings";
import type { TreeKind } from "./groveState";
import { SPRITE, oval, rng, treeSprite, type Ctx } from "./groveTrees";

export const PICTURE = { width: 640, height: 320 };

/** Where the ground begins, and where most people stand. */
const LAND = 176;
const FLOOR = 270;

type Time = "day" | "dusk" | "night";
type Person = Look & { x: number; y?: number; walks?: number };

const SKY: Record<Time, { light: [string, string]; dark: [string, string] }> = {
	day: { light: ["#f6e3c0", "#fbf1da"], dark: ["#3d4a5c", "#6a6660"] },
	dusk: { light: ["#efb98f", "#f8dcb4"], dark: ["#3b3450", "#8a5f58"] },
	night: { light: ["#3a4a6b", "#7d86a0"], dark: ["#161d31", "#38425c"] },
};
const GROUND: Record<Time, { light: [string, string, string]; dark: [string, string, string] }> = {
	day: { light: ["#c9cf9c", "#b9c48a", "#a9b77c"], dark: ["#3f5a4b", "#35503f", "#2c4536"] },
	dusk: { light: ["#c4b98b", "#b3ad7c", "#a39f6f"], dark: ["#4a5146", "#3f493d", "#343f34"] },
	night: { light: ["#5f7a72", "#506b62", "#435d54"], dark: ["#22372f", "#1d3029", "#182923"] },
};

const SENIYA: Look = { cloth: "#9a6a48", edge: "#6f4527" };
const PUNNA: Look = { cloth: "#a38a63", edge: "#76623f" };
const LAY: Look = { cloth: "#f3ead2" };
const WOMAN: Look = { cloth: "#c9574a", edge: "#93392f", long: true, size: 1.05 };
const HEADMAN: Look = { cloth: "#e9d9b0" };
const CLOTHS = ["#e9b949", "#6f9fb0", "#e8dcc0", "#a9b665", "#d98a4e", "#b77fa0"];
const WANDERERS = ["#d9c7a0", "#cbb38a", "#e3d6b8"];

function land(g: Ctx, time: Time, dark: boolean): void {
	const { width, height } = PICTURE;
	const theme = dark ? "dark" : "light";
	const [top, low] = SKY[time][theme];
	const sky = g.createLinearGradient(0, 0, 0, LAND + 20);
	sky.addColorStop(0, top);
	sky.addColorStop(1, low);
	g.fillStyle = sky;
	g.fillRect(0, 0, width, height);
	if (time === "night") {
		const random = rng(11);
		for (let i = 0; i < 46; i++) {
			const size = 0.8 + random() * 0.9;
			oval(g, random() * width, random() * 160, size, size, "rgba(255,250,225,.8)");
		}
		oval(g, 520, 56, 24, 24, "#f7efce");
	} else oval(g, time === "dusk" ? 108 : 540, time === "dusk" ? 140 : 56, 24, 24, time === "dusk" ? "#e8804f" : "#f0b85a");
	const [far, middle, near] = GROUND[time][theme];
	const roll = (y: number, rise: number, shift: number, color: string) => {
		g.fillStyle = color;
		g.beginPath();
		g.moveTo(0, height);
		for (let x = 0; x <= width; x += 16) g.lineTo(x, y - Math.sin((x + shift) / 120) * rise);
		g.lineTo(width, height);
		g.fill();
	};
	roll(LAND, 10, 40, far);
	roll(LAND + 30, 7, 200, middle);
	roll(LAND + 84, 5, 90, near);
}

function tree(g: Ctx, kind: TreeKind, x: number, y: number, size: number): void {
	const sprite = treeSprite(kind, { size: 3, fruit: "none", broken: false });
	g.drawImage(sprite, x - SPRITE.footX * size, y - SPRITE.footY * size, SPRITE.width * size, SPRITE.height * size);
}

/** Where the Buddha sits. The light around the seat is all that is drawn of him. */
function seat(g: Ctx, x = 484, y = 262, kind: TreeKind = "banyan"): void {
	tree(g, kind, x + 14, y - 26, 0.6);
	const glow = g.createRadialGradient(x, y - 44, 4, x, y - 44, 84);
	glow.addColorStop(0, "rgba(255,232,160,.75)");
	glow.addColorStop(1, "rgba(255,232,160,0)");
	g.fillStyle = glow;
	g.fillRect(x - 90, y - 134, 180, 180);
	drawThing(g, "seat-bodhi", x, y);
}

function people(g: Ctx, all: readonly Person[]): void {
	for (const one of [...all].sort((a, b) => (a.y ?? FLOOR) - (b.y ?? FLOOR))) {
		drawPerson(g, one.x, one.y ?? FLOOR, { ...one, size: (one.size ?? 1.15) * 1.05 }, one.walks);
	}
}

/** Several people in two rows. */
const crowd = (count: number, x: number, gap: number, look: (i: number) => Look): Person[] =>
	Array.from({ length: count }, (_, i) => {
		const half = Math.ceil(count / 2);
		const back = i < half;
		return { ...look(i), size: 0.86, x: x + (back ? i : i - half + 0.5) * gap, y: back ? 238 : 274 };
	});

function road(g: Ctx, dark: boolean, fork = false): void {
	g.lineCap = "butt";
	const way = (color: string, width: number, path: string) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.stroke(new Path2D(path));
	};
	const paths = ["M-10 282 Q200 262 340 278 T660 270", ...(fork ? ["M300 276 Q420 250 470 206 T560 168"] : [])];
	for (const [color, more] of [[dark ? "#5d5138" : "#b99a63", 6], [dark ? "#7d6d4b" : "#dcc08a", 0]] as const) {
		paths.forEach((path, i) => way(color, (i ? 22 : 40) + more, path));
	}
}

/** Footprints along the road, two by two. */
function steps(g: Ctx, from: number, to: number, dark: boolean): void {
	const color = dark ? "#4b3f28" : "#a37f47";
	for (let x = from, i = 0; x < to; x += 40, i++) {
		const side = i % 2 ? 1 : -1;
		const y = 275 + Math.sin(x / 90) * 3 + side * 9;
		oval(g, x - 5, y, 6, 4.4, color);
		oval(g, x + 3, y, 8, 5.4, color);
		// The big toe is on the inner side.
		[2.4, 1.9, 1.7, 1.5, 1.3].forEach((size, toe) => oval(g, x + 13.5 - toe * 1.1, y - side * (4.6 - toe * 2.4), size, size * 0.9, color));
	}
}

function wheel(g: Ctx, x: number, y: number, r: number): void {
	g.save();
	g.translate(x, y);
	g.strokeStyle = "#c98a2e";
	g.lineWidth = r / 8;
	g.beginPath();
	g.arc(0, 0, r, 0, Math.PI * 2);
	g.stroke();
	for (let i = 0; i < 8; i++) {
		g.rotate(Math.PI / 4);
		g.beginPath();
		g.moveTo(0, r * 0.2);
		g.lineTo(0, r);
		g.stroke();
	}
	oval(g, 0, 0, r * 0.22, r * 0.22, "#c98a2e");
	g.restore();
}

function hut(g: Ctx, x: number, y: number, size: number): void {
	g.fillStyle = "#c79a63";
	g.fillRect(x - 24 * size, y - 30 * size, 48 * size, 30 * size);
	g.fillStyle = "#5e3d22";
	g.fillRect(x - 7 * size, y - 22 * size, 14 * size, 22 * size);
	g.fillStyle = "#8f6233";
	g.fill(new Path2D(`M${x - 34 * size} ${y - 28 * size} L${x} ${y - 60 * size} L${x + 34 * size} ${y - 28 * size} Z`));
}

const bowl = (g: Ctx, x: number, y: number, color = "#7b7f83") => {
	g.fillStyle = color;
	g.beginPath();
	g.arc(x, y, 13, 0, Math.PI);
	g.fill();
	oval(g, x, y, 13, 3.6, "#4c5054");
};

/** A disc for each of the four kinds of deeds: dark, bright, both, and neither. */
function deeds(g: Ctx): void {
	[0, 1, 2, 3].forEach((kind) => {
		const [x, y, r] = [62 + kind * 74, 130, 26];
		const half = (color: string, start: number, end: number) => {
			g.fillStyle = color;
			g.beginPath();
			g.arc(x, y, r, start, end);
			g.fill();
		};
		if (kind === 0 || kind === 2) half("#33302e", kind ? Math.PI / 2 : 0, kind ? Math.PI * 1.5 : Math.PI * 2);
		if (kind === 1 || kind === 2) half("#fff8e2", kind === 2 ? -Math.PI / 2 : 0, kind === 2 ? Math.PI / 2 : Math.PI * 2);
		g.strokeStyle = "#a8792f";
		g.lineWidth = 2.5;
		g.setLineDash(kind === 3 ? [5, 6] : []);
		g.beginPath();
		g.arc(x, y, r, 0, Math.PI * 2);
		g.stroke();
		g.setLineDash([]);
	});
}

/** Grass and sticks, with a flame or only smoke. */
function fire(g: Ctx, x: number, y: number, burns: boolean): void {
	oval(g, x, y + 4, 50, 9, "rgba(40,30,20,.3)");
	g.strokeStyle = burns ? "#6b4a2d" : "#4b433c";
	g.lineCap = "round";
	g.lineWidth = 8;
	g.stroke(new Path2D(`M${x - 38} ${y + 2} L${x + 26} ${y - 12} M${x + 38} ${y + 2} L${x - 26} ${y - 12} M${x - 20} ${y + 5} H${x + 22}`));
	if (!burns) {
		g.strokeStyle = "rgba(225,222,214,.6)";
		g.lineWidth = 7;
		g.stroke(new Path2D(`M${x} ${y - 20} q-16 -24 0 -46 t0 -46 t4 -34`));
		return;
	}
	const glow = g.createRadialGradient(x, y - 30, 6, x, y - 30, 120);
	glow.addColorStop(0, "rgba(255,190,90,.55)");
	glow.addColorStop(1, "rgba(255,190,90,0)");
	g.fillStyle = glow;
	g.fillRect(x - 120, y - 150, 240, 240);
	// The wind leans on it, and carries some of it away.
	for (const [color, size] of [["#e8702a", 1], ["#f7a63c", 0.68], ["#ffe08a", 0.36]] as const) {
		g.fillStyle = color;
		g.fill(new Path2D(`M${x - 26 * size} ${y - 6} Q${x - 34 * size} ${y - 44 * size} ${x + 6 * size} ${y - 60 * size} Q${x + 22 * size} ${y - 76 * size} ${x + 52 * size} ${y - 88 * size} Q${x + 30 * size} ${y - 52 * size} ${x + 30 * size} ${y - 30 * size} Q${x + 30 * size} ${y - 12} ${x + 16 * size} ${y - 6} Z`));
	}
	for (const [dx, dy, r] of [[84, 104, 7], [124, 122, 5], [166, 132, 3.5]]) oval(g, x + dx, y - dy, r * 1.7, r, "#f7a63c", -0.4);
}

/** A stretch of water across the picture. */
function water(g: Ctx, top: number, dark: boolean): void {
	const [low, high, shine] = dark ? ["#2f6d7c", "#3f8492", "#7fb6bf"] : ["#69adbd", "#86c0cc", "#dcf0f1"];
	const fall = g.createLinearGradient(0, top, 0, PICTURE.height);
	fall.addColorStop(0, high);
	fall.addColorStop(1, low);
	g.fillStyle = fall;
	g.fillRect(0, top, PICTURE.width, PICTURE.height - top);
	const random = rng(17);
	g.strokeStyle = shine;
	g.lineCap = "round";
	g.lineWidth = 2;
	for (let i = 0; i < 26; i++) {
		const [x, y] = [random() * PICTURE.width, top + 8 + random() * (PICTURE.height - top - 12)];
		g.stroke(new Path2D(`M${x} ${y} h${14 + random() * 26}`));
	}
}

const WANDERER: Look = { cloth: "#d2b98c" };
type Paint = (g: Ctx, dark: boolean) => void;
type Picture = { time?: Time; paint: Paint };

const robed = (): Look => ({ ...ROBE, pose: "sit" });
const PICTURES: Record<RoadPicture, Picture> = {
	beasts: { paint: (g) => {
		tree(g, "simsapa", 110, 226, 0.6);
		people(g, [{ ...SENIYA, lies: true, x: 250, y: 278, size: 1.35 }, { ...PUNNA, pose: "fours", left: true, x: 470, y: 262, size: 1.35 }]);
		// Food on the bare ground.
		for (const [x, y] of [[302, 286], [310, 288], [306, 283], [316, 285]]) oval(g, x, y, 5, 3, "#fff6dc");
		for (const x of [400, 408, 415]) {
			g.strokeStyle = "#7f9a52";
			g.lineWidth = 2.5;
			g.stroke(new Path2D(`M${x} 270 q-3 -12 ${x - 408} -18`));
		}
	} },
	ask: { paint: (g) => {
		seat(g);
		people(g, [{ ...PUNNA, pose: "bow", x: 330 }, { ...SENIYA, lies: true, x: 200, y: 280, size: 1.25 }]);
	} },
	curled: { time: "dusk", paint: (g) => {
		tree(g, "flame", 500, 230, 0.55);
		people(g, [{ ...SENIYA, lies: true, x: 300, y: 278, size: 1.6 }]);
	} },
	weep: { time: "dusk", paint: (g) => {
		seat(g);
		people(g, [{ ...PUNNA, pose: "weep", x: 330 }, { ...SENIYA, pose: "weep", x: 210, y: 276 }]);
	} },
	faith: { paint: (g) => {
		seat(g);
		people(g, [{ ...PUNNA, pose: "bow", x: 344 }, { ...SENIYA, pose: "sit", x: 226, y: 276 }]);
	} },
	kamma: { paint: (g) => {
		seat(g, 510);
		deeds(g);
		people(g, [{ ...PUNNA, pose: "sit", x: 330 }, { ...SENIYA, pose: "sit", x: 210, y: 276 }]);
	} },
	ways: { paint: (g) => {
		seat(g);
		people(g, [{ ...LAY, pose: "bow", x: 344 }, { ...ROBE, pose: "bow", x: 226, y: 276 }]);
	} },
	arahant: { time: "night", paint: (g) => {
		tree(g, "banyan", 330, 244, 0.66);
		people(g, [{ ...robed(), x: 316, y: 274, size: 1.4 }]);
	} },
	outing: { paint: (g) => {
		tree(g, "mango", 90, 226, 0.6);
		tree(g, "jambu", 380, 214, 0.5);
		people(g, [
			...crowd(9, 120, 62, (i) => (i % 3 === 1 ? { ...WOMAN, cloth: CLOTHS[(i * 2) % 6], edge: "#8a6a4a" } : { cloth: CLOTHS[i % 6], left: i % 2 === 0 })),
			{ ...WOMAN, staff: false, x: 586, y: 252, walks: 0.9 },
		]);
		oval(g, 572, 200, 13, 11, "#a8622a");
	} },
	search: { paint: (g) => {
		seat(g);
		people(g, crowd(8, 90, 66, (i) => ({ cloth: CLOTHS[i % 6] })));
	} },
	listen: { paint: (g) => {
		seat(g);
		people(g, crowd(9, 90, 62, (i) => ({ cloth: CLOTHS[i % 6], pose: "sit" })));
	} },
	cloth: { paint: (g) => {
		seat(g, 530);
		g.strokeStyle = "#7a4a22";
		g.lineWidth = 5;
		g.stroke(new Path2D("M96 262 V118 M372 262 V118 M90 122 H378"));
		const cloth = g.createLinearGradient(0, 124, 0, 232);
		cloth.addColorStop(0, "#fffaf0");
		cloth.addColorStop(0.45, "#fbe7bd");
		cloth.addColorStop(1, "#d98a35");
		g.fillStyle = cloth;
		g.fill(new Path2D("M112 122 H356 V226 Q316 238 276 226 T194 226 T112 228 Z"));
		oval(g, 234, 272, 54, 13, "#8a5a30");
		oval(g, 234, 269, 46, 9, "#c97a2a");
	} },
	forth: { paint: (g) => {
		seat(g);
		people(g, crowd(9, 90, 62, () => ({ ...ROBE, pose: "bow" })));
	} },
	headman: { paint: (g) => {
		seat(g);
		people(g, [{ ...HEADMAN, pose: "bow", x: 320, size: 1.25 }]);
	} },
	town: { paint: (g) => {
		for (const [x, y, size] of [[90, 210, 1], [190, 198, 0.8], [470, 200, 0.85], [570, 214, 1.05]]) hut(g, x, y, size);
		const near = [0, 1, 2].map((i): Person => ({ cloth: CLOTHS[i], x: 90 + i * 62, y: 270 }));
		const far = [3, 4, 5].map((i): Person => ({ cloth: "#b9b3a2", edge: "#8f8a7c", x: 268 + i * 62, y: 258, size: 0.95 }));
		people(g, [...near, { ...HEADMAN, left: true, x: 316, y: 284, size: 1.3 }, ...far]);
		// What ties him to some of them.
		g.strokeStyle = "#c9574a";
		g.lineWidth = 2.5;
		for (const { x } of near) g.stroke(new Path2D(`M300 214 Q${(x + 300) / 2} 176 ${x + 4} 212`));
	} },
	root: { paint: (g) => {
		g.fillStyle = "#6b4a2d";
		g.fillRect(0, 236, PICTURE.width, 90);
		tree(g, "simsapa", 320, 240, 0.72);
		g.strokeStyle = "#c79a63";
		g.lineCap = "round";
		for (const [x, y, wide] of [[-150, 58, 5], [-84, 74, 6], [0, 80, 8], [84, 72, 6], [150, 56, 5]]) {
			g.lineWidth = wide;
			g.stroke(new Path2D(`M320 236 Q${320 + x * 0.3} ${236 + y * 0.75} ${320 + x} ${236 + y}`));
		}
	} },
	son: { time: "dusk", paint: (g, dark) => {
		hut(g, 110, 236, 1.5);
		road(g, dark);
		people(g, [{ ...HEADMAN, x: 210, y: 280, size: 1.3 }, { ...LAY, left: true, x: 560, y: 262, size: 0.8, walks: 0.9 }]);
	} },
	merchants: { paint: (g, dark) => {
		tree(g, "palm", 560, 226, 0.5);
		road(g, dark);
		people(g, [{ cloth: "#c9574a", staff: true, x: 250, y: 284, size: 1.25, walks: 0.8 }, { cloth: "#6f9fb0", x: 160, y: 278, size: 1.25, walks: 2.2 }]);
		const light = g.createRadialGradient(380, 90, 4, 380, 90, 70);
		light.addColorStop(0, "rgba(255,240,185,.95)");
		light.addColorStop(1, "rgba(255,240,185,0)");
		g.fillStyle = light;
		g.fillRect(300, 10, 160, 160);
	} },
	bowls: { paint: (g) => {
		seat(g, 320, 256);
		for (const [x, y] of [[150, 214], [490, 214], [196, 286], [444, 286]]) bowl(g, x, y);
	} },
	refuge: { paint: (g) => {
		seat(g);
		bowl(g, 420, 274);
		people(g, [{ cloth: "#c9574a", pose: "bow", x: 330 }, { cloth: "#6f9fb0", pose: "bow", x: 226, y: 276 }]);
	} },
	steps: { paint: (g, dark) => {
		tree(g, "palm", 90, 222, 0.5);
		road(g, dark);
		steps(g, 60, 400, dark);
		people(g, [{ cloth: "#d8c39a", staff: true, left: true, x: 480, y: 282, size: 1.3 }]);
	} },
	wheel: { time: "dusk", paint: (g, dark) => {
		road(g, dark);
		steps(g, 40, 620, dark);
		wheel(g, 320, 152, 56);
	} },
	sideroad: { paint: (g, dark) => {
		tree(g, "simsapa", 170, 224, 0.5);
		road(g, dark, true);
		steps(g, 330, 630, dark);
		people(g, [{ cloth: "#d8c39a", staff: true, x: 480, y: 212, size: 0.85, walks: 0.8 }]);
	} },
	freed: { paint: (g) => {
		seat(g);
		people(g, crowd(9, 90, 62, robed));
		// A snare lies open on the grass.
		g.strokeStyle = "#7a4a22";
		g.lineWidth = 3.5;
		g.beginPath();
		g.ellipse(440, 296, 24, 7, 0, 0.5, Math.PI * 1.9);
		g.stroke();
	} },
	wander: { paint: (g, dark) => {
		road(g, dark, true);
		people(g, [
			{ ...ROBE, x: 90, y: 282, walks: 0.9, left: true },
			{ ...ROBE, x: 250, y: 280, walks: 2.2 },
			{ ...ROBE, x: 560, y: 278, walks: 0.8 },
			{ ...ROBE, x: 486, y: 212, walks: 2, size: 0.75 },
			{ ...ROBE, x: 380, y: 200, walks: 0.7, size: 0.6, left: true },
		]);
	} },
	alone: { time: "dusk", paint: (g, dark) => {
		tree(g, "palm", 520, 224, 0.5);
		road(g, dark);
		people(g, [{ ...ROBE, x: 290, y: 282, size: 1.35, walks: 0.8 }]);
	} },
	leave: { paint: (g) => {
		// Golden shower trees.
		for (const [x, size] of [[420, 0.5], [560, 0.6]]) {
			tree(g, "simsapa", x, 236, size);
			const random = rng(x);
			for (let i = 0; i < 15; i++) {
				const [dx, dy] = [(random() - 0.5) * 300 * size, -330 * size + random() * 150 * size];
				for (let k = 0; k < 6; k++) oval(g, x + dx + (k % 2 ? 2.5 : -2.5), 236 + dy + k * 4.5, 4.2 - k * 0.5, 3.2, k % 2 ? "#f3cc45" : "#e6b022");
			}
		}
		people(g, [{ ...robed(), left: true, x: 484, y: 268, size: 1.25 }, { ...ROBE, x: 150, y: 278, walks: 0.8 }, { ...ROBE, x: 230, y: 270, walks: 2.2 }]);
	} },
	sariputta: { paint: (g) => {
		tree(g, "jambu", 440, 236, 0.6);
		people(g, [{ ...robed(), left: true, x: 410, y: 268, size: 1.3 }, { cloth: WANDERERS[1], pose: "sit", x: 250, y: 274, size: 1.25 }]);
	} },
	west: { time: "dusk", paint: (g) => {
		for (const [x, y, size] of [[70, 208, 0.9], [150, 200, 0.7]]) hut(g, x, y, size);
		people(g, [
			{ ...ROBE, left: true, x: 460, y: 278, size: 1.25 },
			{ ...ROBE, left: true, x: 540, y: 270, size: 1.25 },
			...[0, 1, 2, 3].map((i): Person => ({ cloth: CLOTHS[i], staff: i === 3, x: 120 + i * 64, y: i % 2 ? 268 : 282 })),
		]);
	} },
	heap: { paint: (g) => {
		// Five heaps, for the five aggregates.
		["#c98a4b", "#c9574a", "#6f9fb0", "#b77fa0", "#e2c15a"].forEach((color, i) => {
			const x = 100 + i * 110;
			oval(g, x, 272, 50, 9, "rgba(20,50,30,.22)");
			g.fillStyle = color;
			g.fill(new Path2D(`M${x - 46} 270 Q${x - 24} 256 ${x - 14} 214 Q${x} 186 ${x + 14} 214 Q${x + 24} 256 ${x + 46} 270 Z`));
		});
	} },
	change: { time: "dusk", paint: (g) => {
		tree(g, "mango", 110, 246, 0.42);
		tree(g, "flame", 320, 246, 0.5);
		g.strokeStyle = "#6b4a2d";
		g.lineCap = "round";
		g.lineWidth = 9;
		g.stroke(new Path2D("M530 246 V160"));
		g.lineWidth = 5;
		g.stroke(new Path2D("M530 190 L492 140 M530 176 L572 128 M530 160 L520 112 M508 160 L480 156 M556 146 L586 150"));
		for (let i = 0; i < 12; i++) oval(g, 470 + ((i * 41) % 120), 256 + ((i * 17) % 30), 6, 3, i % 2 ? "#c9812f" : "#a8622a");
	} },
	wanderers: { paint: (g) => {
		tree(g, "jambu", 480, 232, 0.55);
		people(g, [
			...WANDERERS.map((cloth, i): Person => ({ cloth, pose: "sit", x: 110 + i * 78, y: i % 2 ? 260 : 276 })),
			{ ...robed(), left: true, x: 430, y: 276 },
			{ ...robed(), left: true, x: 510, y: 264 },
		]);
	} },
	path: { paint: (g, dark) => {
		// Eight stones across the ground, for the eight factors.
		const far = dark ? "#7d6d4b" : "#dcc08a";
		g.fillStyle = far;
		g.fill(new Path2D("M210 320 Q330 262 330 186 L346 186 Q392 262 470 320 Z"));
		for (let i = 0; i < 8; i++) {
			const part = (i / 7) ** 1.35;
			oval(g, 339 + Math.sin(i * 1.4) * 6, 308 - part * 116, 40 - part * 32, 9 - part * 7, dark ? "#b8a57c" : "#fff4d6");
		}
		people(g, [{ ...LEARNER, x: 170, y: 288 }]);
	} },
	asks: { paint: (g) => {
		seat(g);
		people(g, [{ ...WANDERER, pose: "sit", x: 320, size: 1.3 }]);
	} },
	fan: { paint: (g) => {
		seat(g, 430);
		people(g, [{ ...WANDERER, pose: "sit", x: 270, size: 1.3 }, { ...ROBE, left: true, x: 530, y: 262, size: 1.15 }]);
		g.strokeStyle = "#7a4a22";
		g.lineWidth = 3;
		g.stroke(new Path2D("M518 214 L494 180"));
		oval(g, 488, 168, 15, 19, "#dcbf7a", -0.5);
	} },
	flame: { time: "dusk", paint: (g) => {
		fire(g, 330, 276, true);
		people(g, [{ ...WANDERER, pose: "sit", x: 170, y: 276, size: 1.35 }]);
	} },
	embers: { time: "night", paint: (g) => {
		fire(g, 350, 276, false);
		people(g, [{ ...WANDERER, pose: "sit", x: 190, y: 276, size: 1.35 }]);
	} },
	journey: { time: "dusk", paint: (g, dark) => {
		tree(g, "palm", 560, 222, 0.42);
		road(g, dark);
		people(g, [{ cloth: "#a9b665", staff: true, x: 300, y: 282, size: 1.35, walks: 0.8 }]);
	} },
	elephant: { paint: (g) => {
		drawElephant(g, 330, 276, { size: 1.18 });
		people(g, [
			{ cloth: CLOTHS[0], x: 128, y: 284, size: 1.05 },
			{ cloth: CLOTHS[1], x: 262, y: 292, size: 1.05 },
			{ cloth: CLOTHS[3], x: 404, y: 292, size: 1.05, left: true },
			{ cloth: CLOTHS[4], x: 500, y: 282, size: 1.05, left: true },
		]);
	} },
	boulder: { paint: (g, dark) => {
		people(g, crowd(10, 70, 104, (i) => ({ cloth: CLOTHS[i % 6], pose: "bow", left: i % 5 > 2 })).map((one) => ({ ...one, y: (one.y ?? 0) - 42 })));
		water(g, 240, dark);
		g.globalAlpha = 0.55;
		oval(g, 330, 298, 56, 24, "#5d6a6b");
		oval(g, 322, 290, 38, 12, "#7c8a8a");
		g.globalAlpha = 1;
		g.strokeStyle = "#dcf0f1";
		g.lineWidth = 2;
		for (const wide of [54, 88, 122]) {
			g.beginPath();
			g.ellipse(330, 262, wide, wide / 6, 0, 0, Math.PI * 2);
			g.stroke();
		}
	} },
	ascetics: { paint: (g, dark) => {
		road(g, dark);
		people(g, [
			...[0, 1, 2, 3].map((i): Person => ({ cloth: ["#d9c7a0", "#b8a07a", "#cbb38a", "#c2a98a"][i], long: true, staff: i % 2 === 0, x: 360 + i * 66, y: 276 + (i % 2) * 8, walks: 0.8 + i })),
			{ cloth: "#c9574a", edge: "#e2b23c", pose: "bow", x: 150, y: 270, size: 1.3 },
		]);
	} },
	bathing: { time: "night", paint: (g, dark) => {
		people(g, [{ cloth: "#9fb4b8", long: true, x: 560, y: 236, left: true }]);
		const inWater = [[130, 290], [250, 300], [380, 286]];
		people(g, inWater.map(([x, y], i): Person => ({ cloth: "#9a6a48", edge: "#6f4527", long: true, x, y, size: 1.15, left: i === 2 })));
		// The river hides them from the waist down.
		g.save();
		g.beginPath();
		g.rect(0, 244, PICTURE.width, 80);
		g.clip();
		water(g, 244, dark);
		g.fillStyle = "rgba(24,34,60,.45)";
		g.fillRect(0, 244, PICTURE.width, 80);
		g.restore();
		const random = rng(29);
		for (let i = 0; i < 70; i++) oval(g, random() * PICTURE.width, random() * PICTURE.height, 2, 2, "rgba(255,255,255,.75)");
	} },
	banyan: { paint: (g) => {
		tree(g, "banyan", 320, 272, 0.86);
	} },
};

export const PICTURE_IDS = Object.keys(PICTURES);

/** Paints one picture. It is sharp at twice its size on the page. */
export function paintPicture(canvas: HTMLCanvasElement, id: RoadPicture, dark: boolean): void {
	const { width, height } = PICTURE;
	canvas.width = width * 2;
	canvas.height = height * 2;
	const g = canvas.getContext("2d");
	if (!g) return;
	g.scale(2, 2);
	const { time = "day", paint } = PICTURES[id];
	land(g, time, dark);
	g.save();
	paint(g, dark);
	g.restore();
	// Looking back in time: the edges fade a little.
	const edge = g.createRadialGradient(width / 2, height / 2, height * 0.5, width / 2, height / 2, width * 0.6);
	edge.addColorStop(0, "rgba(90,55,20,0)");
	edge.addColorStop(1, dark ? "rgba(20,12,4,.5)" : "rgba(120,75,30,.3)");
	g.fillStyle = edge;
	g.fillRect(0, 0, width, height);
}
