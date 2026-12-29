/** How each thing in the grove is drawn, how large it is to tap, and its picture in the menus. */
import {
	FLOWERS,
	drawBench,
	drawDeer,
	drawJars,
	drawWell,
	drawFlowers,
	drawGarland,
	drawGate,
	drawHut,
	drawLotus,
	drawScrub,
	drawStone,
	drawTreeSeat,
	drawWaysideSeat,
} from "./groveItems";
import { paintTown } from "./groveHorizon";
import { IMAGE_TALL, buddhaOf } from "./groveImages";
import { drawStupa } from "./groveStupa";
import { streamX } from "./groveRules";
import { TREE_KINDS, isThing, type ThingId, type TreeKind } from "./groveState";
import {
	SPRITE,
	drawBuddha,
	drawHall,
	drawStoneSeat,
	drawWheel,
	oval,
	treeSprite,
	type Ctx,
} from "./groveTrees";

type Look = { lamps?: boolean; garland?: boolean; relief?: HTMLImageElement; placeId?: string; well?: number };

type Art = {
	/** Half its width and its height, for a tap. */
	wide: number;
	tall: number;
	/** Room round the foot for the kept drawing: to each side, above and below. */
	room: [side: number, up: number, down: number];
	draw: (g: Ctx, look: Look) => void;
};

const flower = (kind: (typeof FLOWERS)[number]): Art => ({
	wide: 46,
	tall: 48,
	room: [60, 60, 24],
	draw: (g) => drawFlowers(g, kind, 0, 0),
});

export const THING_ART: Record<ThingId, Art> = {
	seat: { wide: 62, tall: 45, room: [80, 50, 30], draw: (g) => drawStoneSeat(g, 0, 0) },
	bench: { wide: 62, tall: 45, room: [80, 50, 30], draw: (g) => drawBench(g, 0, 0) },
	"seat-wayside": {
		wide: 78,
		tall: 118,
		room: [110, 130, 36],
		draw: (g) => drawWaysideSeat(g, 0, 0),
	},
	"seat-bodhi": { wide: 78, tall: 52, room: [100, 64, 34], draw: (g) => drawTreeSeat(g, 0, 0) },
	buddha: {
		wide: 90,
		tall: IMAGE_TALL + 20,
		room: [180, 260, 60],
		draw: (g, { relief, lamps, garland, placeId = "" }) => {
			if (relief) drawBuddha(g, relief, 0, 0, { ...buddhaOf(placeId), lamps });
			if (garland) drawGarland(g, 0, -44, 146, 20);
		},
	},
	stupa: {
		wide: 160,
		tall: 235,
		room: [225, 245, 90],
		draw: (g, { lamps }) => drawStupa(g, 0, 0, lamps),
	},
	wheel: { wide: 46, tall: 122, room: [50, 130, 25], draw: (g) => drawWheel(g, 0, 0) },
	hut: { wide: 95, tall: 135, room: [130, 150, 40], draw: (g, { lamps }) => drawHut(g, 0, 0, lamps) },
	well: { wide: 60, tall: 125, room: [100, 135, 36], draw: (g, { well = 1 }) => drawWell(g, 0, 0, well) },
	hall: { wide: 90, tall: 160, room: [100, 175, 40], draw: (g) => drawHall(g, 0, 0) },
	"flower-jasmine": flower("jasmine"),
	"flower-flax": flower("flax"),
	"flower-noon": flower("noon"),
	"flower-tagara": flower("tagara"),
	"flower-champa": flower("champa"),
};

const SHARP = 2;
const kept = new Map<string, HTMLCanvasElement>();

/** A drawing with many strokes is painted once and then copied. */
function still(
	g: Ctx,
	key: string,
	[x, y]: readonly [number, number],
	[side, up, down]: Art["room"],
	draw: (g: Ctx) => void,
): void {
	let canvas = kept.get(key);
	if (!canvas) {
		canvas = document.createElement("canvas");
		canvas.width = side * 2 * SHARP;
		canvas.height = (up + down) * SHARP;
		const painter = canvas.getContext("2d");
		if (!painter) return;
		painter.scale(SHARP, SHARP);
		painter.translate(side, up);
		draw(painter);
		kept.set(key, canvas);
	}
	g.drawImage(canvas, x - side, y - up, side * 2, up + down);
}

export function drawThing(g: Ctx, id: ThingId, x: number, y: number, look: Look = {}): void {
	const { room, draw } = THING_ART[id];
	const loaded = !look.relief || look.relief.complete;
	const key = [id, look.lamps, look.garland, loaded, look.relief && look.placeId, look.well].join();
	still(g, key, [x, y], room, (painter) => draw(painter, look));
}

export function drawTheGate(g: Ctx, x: number, y: number, open: boolean): void {
	still(g, `gate ${open}`, [x, y], [95, 175, 50], (painter) => drawGate(painter, 0, 0, open));
}

/* ---------- pictures for the menus ---------- */

const PICTURE = { width: 132, height: 104 };
const middle = PICTURE.width / 2;
const foot = 88;

function patch(g: Ctx, rx = 56, color = "#a9c98b"): void {
	oval(g, middle, foot - 6, rx, rx * 0.3, "#8f7a55");
	oval(g, middle, foot - 9, rx, rx * 0.3, color);
}

function water(g: Ctx, level: number): void {
	patch(g, 60);
	g.save();
	g.beginPath();
	g.ellipse(middle, foot - 9, 60, 18, 0, 0, Math.PI * 2);
	g.clip();
	const course = (width: number, color: string) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.beginPath();
		for (let i = 0; i <= 12; i++) g.lineTo(middle + (streamX(i * 26) - 700) * 0.5, foot - 30 + i * 4);
		g.stroke();
	};
	course(26, "#d9c89c");
	if (level > 1) course(level === 2 ? 7 : 19, "#7cb6c4");
	if (level > 2) course(4, "#d5edef");
	g.restore();
}

function well(g: Ctx, level: number): void {
	patch(g, 60);
	g.save();
	g.translate(middle, foot - 10);
	g.scale(0.8, 0.8);
	drawWell(g, 0, 0, level);
	g.restore();
}

const OTHERS: Record<string, (g: Ctx) => void> = {
	deer: (g) => {
		patch(g);
		drawDeer(g, 52, foot - 8, { kind: "stag", size: 0.72 });
		drawDeer(g, 98, foot - 2, { kind: "fawn", graze: 1, size: 0.72, right: true });
	},
	"deer-stay": (g) => {
		water(g, 3);
		drawDeer(g, 34, foot - 8, { graze: 1, size: 0.62, right: true });
		drawDeer(g, 102, foot - 4, { lie: 1, size: 0.68 });
	},
	"stream-path": (g) => water(g, 1),
	"stream-trickle": (g) => water(g, 2),
	"stream-water": (g) => water(g, 3),
	"well-wall": (g) => well(g, 2),
	"well-water": (g) => well(g, 3),
	"well-jars": (g) => {
		patch(g, 60);
		drawJars(g, middle, foot - 10, 1.25);
	},
	lotus: (g) => {
		oval(g, middle, foot - 12, 58, 20, "#7cb6c4");
		drawLotus(g, 44, foot - 8, "red", 1.3);
		drawLotus(g, 88, foot - 14, "white", 1.15);
		drawLotus(g, 68, foot + 1, "blue", 1.05);
	},
	garland: (g) => drawGarland(g, middle, 34, 104, 36),
	harvest: (g) => paintTown(g, PICTURE.width, PICTURE.height),
	path: (g) => {
		patch(g, 60);
		[
			[24, -16],
			[48, -7],
			[76, -12],
			[106, -4],
		].forEach(([x, dy], i) => drawStone(g, x, foot + dy, i, 0.52));
	},
	gate: (g) => {
		g.scale(0.66, 0.66);
		drawGate(g, 108, 122, true);
	},
};

const ground = (step: number) => (g: Ctx) => {
	for (const [x, y, n] of [
		[18, 62, 0],
		[40, 52, 3],
		[92, 52, 5],
		[116, 62, 2],
	])
		drawScrub(g, x, y, n, 0.62);
	patch(g, 26 + step * 9);
	for (const [x, y, n] of [
		[10, 98, 1],
		[122, 98, 6],
	])
		if (step < 3) drawScrub(g, x, y, n, 0.6);
};
OTHERS["ground-2"] = ground(1);
OTHERS["ground-3"] = ground(2);
OTHERS["ground-4"] = ground(3);
OTHERS["ground-5"] = ground(4);

const kindOf = (id: string) => TREE_KINDS.find((kind) => `tree-${kind.id}` === id)?.id;

/** Whether the grove can show this item yet. */
export const hasPicture = (id: string): boolean => Boolean(isThing(id) || OTHERS[id] || kindOf(id));

/** Fills a small canvas with a picture of the grown tree. */
export function paintTreePicture(canvas: HTMLCanvasElement, kind: TreeKind): void {
	canvas.width = SPRITE.width / 2;
	canvas.height = SPRITE.height / 2;
	const sprite = treeSprite(kind, { size: 3, fruit: "fruit", broken: false });
	canvas.getContext("2d")?.drawImage(sprite, 0, 0, canvas.width, canvas.height);
}

/** Fills a small canvas with a picture of something that can come to the grove. */
export function paintItemPicture(canvas: HTMLCanvasElement, id: string, look: Look = {}): void {
	canvas.width = PICTURE.width * SHARP;
	canvas.height = PICTURE.height * SHARP;
	const g = canvas.getContext("2d");
	if (!g) return;
	g.scale(SHARP, SHARP);
	const kind = kindOf(id);
	if (kind) {
		const height = PICTURE.height;
		const width = (height * SPRITE.width) / SPRITE.height;
		g.drawImage(
			treeSprite(kind, { size: 3, fruit: "fruit", broken: false }),
			middle - width / 2,
			0,
			width,
			height,
		);
	} else if (isThing(id)) {
		const { wide, tall, draw } = THING_ART[id];
		const size = Math.min(1.25, 92 / (tall + 14), 116 / (wide * 2));
		g.translate(middle, foot);
		g.scale(size, size);
		draw(g, look);
	} else {
		OTHERS[id]?.(g);
	}
}
