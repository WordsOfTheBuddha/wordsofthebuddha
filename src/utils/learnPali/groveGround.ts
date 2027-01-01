/** The sky and the land of a grove, painted once and reused until something changes. */
import { FIELD, type Placed } from "./groveState";
import { SCENE_GRASS, RIVER, paintHorizon, paintLamps, sceneSeed, type Scene } from "./groveHorizon";
import { GATE_SLANT, drawScrub } from "./groveItems";
import { gateAt, gateSize, poolAt, roadY, streamX, type Land } from "./groveRules";
import { dot, oval, rng, type Ctx } from "./groveTrees";
import { drawWildflower } from "./groveWild";

const TAU = Math.PI * 2;
const WIDTH = FIELD.right - FIELD.left;
/** Drawn larger than it is shown, so that it stays sharp. */
const SHARP = 1.5;
/** Local hours. The moon takes over when the sun has set. */
const SUNRISE = 5.5;
const SUNSET = 19;

/** Where the sun or the moon stands now: up in the east, on the right, and down in the west. */
export function orbAt(now: number): [number, number] {
	const date = new Date(now);
	const hour = date.getHours() + date.getMinutes() / 60;
	const isDay = hour >= SUNRISE && hour < SUNSET;
	const part = isDay
		? (hour - SUNRISE) / (SUNSET - SUNRISE)
		: ((hour - SUNSET + 24) % 24) / (24 - SUNSET + SUNRISE);
	return [Math.round(1240 - 1080 * part), Math.round(182 - 112 * Math.sin(Math.PI * part))];
}

export type Hour = "dawn" | "day" | "dusk" | "night";

export function hourOf(now: number): Hour {
	const hour = new Date(now).getHours();
	if (hour >= 5 && hour < 8) return "dawn";
	if (hour >= 8 && hour < 17) return "day";
	return hour >= 17 && hour < SUNSET ? "dusk" : "night";
}

type Sky = { top: string; low: string; orb: string; tint?: string };
const SKIES: Record<"light" | "dark", Record<Hour, Sky>> = {
	light: {
		dawn: { top: "#f3dcd3", low: "#fae9d0", orb: "#f2a579", tint: "rgba(255,205,185,.2)" },
		day: { top: "#e6eee3", low: "#f6e8c4", orb: "#f0c266" },
		dusk: { top: "#e9b796", low: "#f8dcae", orb: "#e67d50", tint: "rgba(236,160,100,.22)" },
		night: { top: "#aebccb", low: "#dcdfd3", orb: "#fbf7e6", tint: "rgba(80,105,150,.24)" },
	},
	dark: {
		dawn: { top: "#2b2f42", low: "#6b5058", orb: "#e09a78" },
		day: { top: "#2f6470", low: "#7ba79a", orb: "#f0cf80" },
		dusk: { top: "#38293a", low: "#85533f", orb: "#e08457" },
		night: { top: "#121d2c", low: "#1f4642", orb: "#f4f0dc" },
	},
};

const LAND = {
	light: {
		far: "#d3e0bb",
		near: "#c1d6a9",
		grass: ["#b6d198", "#abc98d", "#9fbf80"],
		edge: "#86985f",
		soil: "#b59a72",
		blade: ["rgba(62,105,58,.42)", "rgba(240,247,205,.75)"],
		bank: "#d9c89c",
		water: "#7cb6c4",
		shine: "#c4e3e6",
	},
	dark: {
		far: "#24504a",
		near: "#1f4540",
		grass: ["#2c5a4a", "#35664f", "#2d5a47"],
		edge: "#1b3a33",
		soil: "#3a3a2c",
		blade: ["rgba(20,50,40,.6)", "rgba(150,190,150,.3)"],
		bank: "#5a6a52",
		water: "#3f7f8b",
		shine: "#7fb2b8",
	},
};

/** The clearing that a tree outside the grove makes for itself. */
export function drawClearing(g: Ctx, x: number, y: number, grow: number, dark: boolean): void {
	const land = LAND[dark ? "dark" : "light"];
	oval(g, x, y + 9, 104 * grow, 36 * grow, land.soil);
	oval(g, x, y + 4, 102 * grow, 34 * grow, land.grass[dark ? 1 : 0]);
}

/** Tonight's moon, counted from a known new moon. Good to about a day. */
/** From 0 at a new moon, over 0.5 when it is full, to the next. */
function moonPhase(now: number): number {
	const months = (now - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000 / 29.530589;
	return ((months % 1) + 1) % 1;
}

/** How much of the moon is lit, from 0 to 1. */
export const moonlight = (now: number): number => (1 - Math.cos(moonPhase(now) * TAU)) / 2;

/** Stars in a stretch of sky. The faintest are lost in the light of a full moon. */
function drawStars(
	g: Ctx,
	{ from, height, count, seed, size }: Record<"from" | "height" | "count" | "seed" | "size", number>,
	dark: boolean,
	now: number,
): void {
	const random = rng(seed);
	const light = moonlight(now);
	for (let i = 0; i < count; i++) {
		const [x, y, bright] = [FIELD.left + random() * WIDTH, from + random() * height, random()];
		if (bright < light * 0.6) continue;
		g.globalAlpha = 0.55 + bright * 0.45;
		dot(g, x, y, size * (0.7 + bright), dark ? "#f7f3df" : "#fdfbf0");
	}
	g.globalAlpha = 1;
}

/** Brighter under a full moon, darker without one. It stays slight, so that all is easy to see. */
function paintMoonlight(g: Ctx, dark: boolean, now: number, top = 0, height = FIELD.height): void {
	const light = moonlight(now);
	const [glow, shade] = dark ? [0.09, 0.2] : [0.1, 0.1];
	g.fillStyle = `rgba(205,222,240,${(glow * light).toFixed(3)})`;
	g.fillRect(FIELD.left, top, WIDTH, height);
	g.fillStyle = `rgba(10,20,44,${(shade * (1 - light)).toFixed(3)})`;
	g.fillRect(FIELD.left, top, WIDTH, height);
}

/** The glow round the moon. It reaches above the land's own sky, so each stretch of sky paints its part. */
function paintHalo(g: Ctx, now: number): void {
	const [x, y] = orbAt(now);
	const r = MOON;
	const wide = r * 4;
	const halo = g.createRadialGradient(x, y, r, x, y, wide);
	halo.addColorStop(0, `rgba(240,244,250,${(0.3 * moonlight(now)).toFixed(3)})`);
	halo.addColorStop(1, "rgba(240,244,250,0)");
	g.fillStyle = halo;
	g.fillRect(x - wide, y - wide, wide * 2, wide * 2);
}

const MOON = 40;

function drawMoon(g: Ctx, now: number, x: number, y: number, r: number, lit: string): void {
	const phase = moonPhase(now);
	const bulge = Math.cos(phase * TAU);
	dot(g, x, y, r, "rgba(40,56,84,.55)");
	g.save();
	g.translate(x, y);
	if (phase >= 0.5) g.scale(-1, 1);
	g.beginPath();
	g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
	g.ellipse(0, 0, Math.abs(bulge) * r, r, 0, Math.PI / 2, -Math.PI / 2, bulge > 0);
	g.fillStyle = lit;
	g.fill();
	g.restore();
}

export type GroundLook = {
	/** What lies at the foot of the sky. */
	scene?: Scene;
	/** The rice is ripe, and the town lights its lamps after dark. */
	ripe?: boolean;
	/** Some ground is cleared. Before that, all of it is wild. */
	begun: boolean;
	/** The way in is kept clear, and the road beyond it. */
	way: boolean;
	road: boolean;
	/** 0 dry bed, 1 path, 2 trickle, 3 stream. */
	stream: number;
	/** Whether the stream runs on to a pool outside the clearing. */
	pool: boolean;
	/** 0 bare earth and little grass, 1 green all over. It grows with what is learned. */
	green: number;
	/** The small flowers in the wild ground. */
	wild: Placed[];
	/** How often elephants took from a bush. */
	eaten: (bush: Bush) => number;
	dark: boolean;
	now: number;
};

/** The sky above the painted land, for when the whole grove is seen on a tall screen. */
export function paintSkyAbove(g: Ctx, height: number, dark: boolean, now: number): void {
	const hour = hourOf(now);
	const { top, tint } = SKIES[dark ? "dark" : "light"][hour];
	g.save();
	g.beginPath();
	// It laps over the land's own sky, so that no seam shows between them.
	g.rect(FIELD.left, -height, WIDTH, height + 1);
	g.clip();
	g.fillStyle = top;
	g.fillRect(FIELD.left, -height, WIDTH, height + 2);
	const random = rng(31);
	if (hour === "night") {
		drawStars(g, { from: -height, height, count: height / 11, seed: 31, size: 1.9 }, dark, now);
		paintHalo(g, now);
	}
	const cloud = dark ? "rgba(255,255,255,.05)" : "rgba(255,255,255,.42)";
	for (let y = -170; hour !== "night" && y > 160 - height; y -= 430) {
		const x = FIELD.left + 260 + random() * (WIDTH - 520);
		const size = 0.8 + random() * 0.6;
		for (const [dx, dy, rx] of [
			[0, 0, 190],
			[-90, 22, 130],
			[110, 20, 150],
		]) {
			oval(g, x + dx * size, y + dy * size, rx * size, 26 * size, cloud);
		}
	}
	tintAll(g, tint, -height, height + 2);
	if (hour === "night") paintMoonlight(g, dark, now, -height, height + 2);
	g.restore();
}

/** The undergrowth goes on below the field, for whoever looks down past its edge. It hides nothing of the pool. */
export function paintFoot(
	deep: number,
	{ begun, pool, dark, now }: Pick<GroundLook, "begun" | "pool" | "dark" | "now">,
): { image: HTMLCanvasElement; from: number } {
	// The tallest bushes reach a little up over the edge.
	const from = FIELD.height - 80;
	const image = document.createElement("canvas");
	image.width = WIDTH;
	image.height = deep + 80;
	const g = image.getContext("2d");
	if (!g) return { image, from };
	g.translate(-FIELD.left, -from);
	const theme = dark ? "dark" : "light";
	const hour = hourOf(now);
	const random = rng(23);
	const bushes = Array.from({ length: Math.round((WIDTH * deep) / (begun ? 5200 : 3000)) }, () => ({
		x: FIELD.left + random() * WIDTH,
		y: FIELD.height - 18 + random() * (deep + 40),
		kind: Math.floor(random() * 9),
		size: 0.75 + random() * 0.55,
	})).filter(({ x, y }) => !(pool && Math.abs(x - 700) < 210 && y < FIELD.height + 50));
	for (const bush of bushes.sort((a, b) => a.y - b.y)) {
		// Those at the edge are as big as their neighbours in the field, and no more than that farther down.
		const size = bushScale({ ...bush, y: Math.min(bush.y, FIELD.height) });
		drawScrub(g, bush.x, bush.y, bush.kind, size, 0);
	}
	if (dark) {
		g.globalCompositeOperation = "source-atop";
		g.fillStyle = "rgba(16,40,38,.5)";
		g.fillRect(FIELD.left, from, WIDTH, deep + 80);
	}
	g.globalCompositeOperation = "destination-over";
	g.fillStyle = LAND[theme].near;
	g.fillRect(FIELD.left, FIELD.height, WIDTH, deep);
	// Only on what is painted, so that the field above keeps its own light.
	g.globalCompositeOperation = "source-atop";
	tintAll(g, SKIES[theme][hour].tint, from, deep + 80);
	if (hour === "night") paintMoonlight(g, dark, now, from, deep + 80);
	return { image, from };
}

/** The stream leaves the bank of the river and runs down to the clearing. */
function paintInlet(
	g: Ctx,
	to: number,
	stream: number,
	{ bank, water, shine }: Record<"bank" | "water" | "shine", string>,
): void {
	const from = RIVER.low - 8;
	const end = Math.max(to + 22, from + 14);
	/** Wide at the river, and as wide as the stream further on. */
	const course = (width: number, mouth: number, color: string) => {
		const half = (y: number) => width / 2 + (mouth * Math.max(0, 1 - (y - from) / 34) ** 2) / 2;
		const steps = Array.from({ length: Math.ceil((end - from) / 4) + 1 }, (_, i) => from + i * 4);
		g.fillStyle = color;
		g.beginPath();
		for (const y of steps) g.lineTo(streamX(y) - half(y), y);
		for (const y of steps.reverse()) g.lineTo(streamX(y) + half(y), y);
		g.fill();
	};
	course(52, 70, bank);
	if (stream === 2) course(13, 40, water);
	if (stream < 3) return;
	course(36, 74, water);
	course(8, 30, shine);
}

/** The last of the stream, out under the wall to a small pool. */
function paintPool(
	g: Ctx,
	cleared: Land,
	{ bank, water, shine }: Record<"bank" | "water" | "shine", string>,
): void {
	const { x, y } = poolAt(cleared);
	const from = cleared[1] + cleared[3] - 8;
	const course = (width: number, color: string) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.lineCap = "butt";
		g.beginPath();
		for (let at = from; at <= y; at += 4) g.lineTo(streamX(at), at);
		g.stroke();
	};
	course(52, bank);
	oval(g, x, y, 84, 30, bank);
	course(36, water);
	oval(g, x, y, 74, 23, water);
	course(8, shine);
	oval(g, x, y + 1, 40, 5, shine);
}

/** The road to the next grove. It begins between the posts of the gate, and both its edges run the same way. */
function paintRoad(g: Ctx, cleared: Land, color: string): void {
	const gate = gateAt(cleared);
	const size = gateSize(gate);
	const [acrossX, acrossY] = [42 * GATE_SLANT[0] * size, 42 * GATE_SLANT[1] * size];
	const edge = (side: number) => {
		const points: [number, number][] = [];
		for (let x = gate.x; x <= FIELD.right + 60; x += x < gate.x + 260 ? 6 : 20) {
			// A little wider once it is out of the gate.
			const wide = side * (1 + 0.2 * Math.min(1, (x - gate.x) / 200));
			points.push([x + acrossX * wide, roadY(gate, x) + acrossY * wide]);
		}
		return points;
	};
	g.fillStyle = color;
	g.beginPath();
	for (const [x, y] of [...edge(1), ...edge(-1).reverse()]) g.lineTo(x, y);
	g.fill();
}

type Spot = { x: number; y: number };
export type Bush = { x: number; y: number; kind: number; size: number };

/** Undergrowth, thick at the edge of the cleared ground and thinner farther out. */
export function bushesAround(
	[cx, cy, rx, ry]: Land,
	pool: boolean,
	way: boolean,
	road: boolean,
	scene?: Scene,
): Bush[] {
	const random = rng(sceneSeed(scene));
	const gate = gateAt([cx, cy, rx, ry]);
	const bushes: Bush[] = [];
	for (let i = 0; i < 620; i++) {
		const turn = random() * TAU;
		const out = 1.02 + random() ** 1.7 * 1.5;
		const x = cx + Math.cos(turn) * rx * out;
		const y = cy + Math.sin(turn) * ry * out;
		const kind = [0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 3, 5, 6, 8, 2][Math.floor(random() * 16)];
		const size = 0.75 + random() * 0.55;
		const below = y > cy ? 44 : 6;
		if (Math.hypot((x - cx) / (rx + 24), (y - cy) / (ry + below)) < 1) continue;
		if (y < 262 || y > FIELD.height - 20 || x < FIELD.left || x > FIELD.right) continue;
		// Room to stand and drink.
		if (pool && Math.abs(x - 700) < 210 && y > cy && y < poolAt([cx, cy, rx, ry]).y + 66) continue;
		// The stream comes this way from the river.
		if (scene === "ridge" && y < cy && Math.abs(x - streamX(y)) < 52) continue;
		// The road leaves through the gate.
		if (
			(way && Math.hypot(x - gate.x, (y - gate.y) * 1.8) < 100) ||
			(road && x > gate.x - 45 && Math.abs(y - roadY(gate, x) - 14) < 46)
		)
			continue;
		bushes.push({ x, y, kind, size });
	}
	// Far out on either side it grows as thick as in between.
	for (let i = 0; i < 260; i++) {
		const side = random() < 0.5 ? -1 : 1;
		const x = side < 0 ? FIELD.left + random() * 460 : FIELD.right - random() * 460;
		const y = 268 + random() * (FIELD.height - 290);
		const [kind, size] = [Math.floor(random() * 9), 0.75 + random() * 0.55];
		if (Math.hypot((x - cx) / (rx + 60), (y - cy) / (ry + 60)) < 1.08) continue;
		if (road && x > gate.x - 45 && Math.abs(y - roadY(gate, x) - 14) < 46) continue;
		if (bushes.some((bush) => Math.hypot(bush.x - x, (bush.y - y) * 1.6) < 62)) continue;
		bushes.push({ x, y, kind, size });
	}
	return bushes.sort((a, b) => a.y - b.y);
}

/** Before anything is cleared, it grows everywhere. */
function wildBushes(): Bush[] {
	const random = rng(12);
	return Array.from({ length: Math.round(WIDTH * 0.345) }, () => ({
		x: FIELD.left + random() * WIDTH,
		y: 262 + random() ** 0.8 * (FIELD.height - 282),
		kind: Math.floor(random() * 9),
		size: 0.75 + random() * 0.6,
	})).sort((a, b) => a.y - b.y);
}

/** How big a bush is painted, farther up or down the field. */
export const bushScale = ({ y, size }: Bush): number => size * (0.62 + 0.36 * ((y - 250) / 700));

/** Pebbles in the bed of a stream that is dry or only trickles. */
const pebblesIn = (stream: number): number => (stream === 1 || stream === 2 ? 70 : 0);

/** The blades of grass in the clearing, none of them in the stream. The greener it is, the more there are. */
export function grassIn([cx, cy, rx, ry]: Land, stream: number, green: number): (Spot & { tone: number })[] {
	const random = rng(9);
	for (let i = 0; i < pebblesIn(stream) * 4; i++) random();
	const grass: (Spot & { tone: number })[] = [];
	for (let i = 0; i < 260 + 900 * green; i++) {
		const x = FIELD.left + 60 + random() * (WIDTH - 120);
		const y = 250 + random() * 900;
		const tone = random() > 0.5 ? 0 : 1;
		if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
		if (!stream || Math.abs(x - streamX(y)) >= 34) grass.push({ x, y, tone });
	}
	return grass;
}

/** The light of the hour over everything. */
function tintAll(g: Ctx, tint?: string, top = 0, height = FIELD.height): void {
	if (!tint) return;
	g.fillStyle = tint;
	g.fillRect(FIELD.left, top, WIDTH, height);
}

/** The water of the stream at this hour, over whatever is clipped, so that it matches what is painted. */
export function fillWater(g: Ctx, dark: boolean, now: number, top: number, height: number): void {
	const theme = dark ? "dark" : "light";
	const hour = hourOf(now);
	g.fillStyle = LAND[theme].water;
	g.fillRect(FIELD.left, top, WIDTH, height);
	tintAll(g, SKIES[theme][hour].tint, top, height);
	if (hour === "night") paintMoonlight(g, dark, now, top, height);
}

function paintBushes(g: Ctx, bushes: Bush[], dark: boolean, eaten: (bush: Bush) => number): void {
	// Painted apart, so that the dark only falls on the bushes.
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH * SHARP;
	canvas.height = FIELD.height * SHARP;
	const p = canvas.getContext("2d");
	if (!p) return;
	p.scale(SHARP, SHARP);
	p.translate(-FIELD.left, 0);
	for (const bush of bushes) {
		drawScrub(p, bush.x, bush.y, bush.kind, bushScale(bush), eaten(bush));
	}
	if (dark) {
		p.globalCompositeOperation = "source-atop";
		p.fillStyle = "rgba(16,40,38,.5)";
		p.fillRect(FIELD.left, 0, WIDTH, FIELD.height);
	}
	g.drawImage(canvas, FIELD.left, 0, WIDTH, FIELD.height);
}

/** The foot of the sky at a place, across the whole of a small picture. */
export function paintView(canvas: HTMLCanvasElement, scene: Scene, dark: boolean): void {
	const look = {
		scene,
		begun: false,
		way: false,
		road: false,
		stream: 0,
		pool: false,
		green: 1,
		wild: [],
		eaten: () => 0,
	};
	const land = paintGround([0, 0, 0, 0], { ...look, dark, now: Date.now() });
	const wide = 1000 * SHARP;
	const from = (200 - FIELD.left) * SHARP;
	const { width, height } = canvas;
	canvas
		.getContext("2d")
		?.drawImage(land, from, 20 * SHARP, wide, (wide * height) / width, 0, 0, width, height);
}

/** Land that rises and falls, from there down to the foot of the field. */
function roll(g: Ctx, base: number, height: number, length: number, shift: number, color: string): void {
	g.fillStyle = color;
	g.beginPath();
	g.moveTo(FIELD.left, FIELD.height);
	for (let x = FIELD.left; x <= FIELD.right; x += 20) {
		g.lineTo(x, base + Math.sin(x / length + shift) * height);
	}
	g.lineTo(FIELD.right, FIELD.height);
	g.fill();
}

/** The sky, what lies at its foot, and the land before anything grows on it. */
function paintBehind(g: Ctx, { scene, ripe, dark, now }: Pick<GroundLook, "scene" | "ripe" | "dark" | "now">): void {
	const theme = dark ? "dark" : "light";
	const hour = hourOf(now);
	const sky = SKIES[theme][hour];
	const land = LAND[theme];
	const air = g.createLinearGradient(0, 0, 0, 300);
	air.addColorStop(0, sky.top);
	air.addColorStop(1, sky.low);
	g.fillStyle = air;
	g.fillRect(FIELD.left, 0, WIDTH, FIELD.height);
	if (hour === "night") {
		drawStars(g, { from: 20, height: 170, count: 150, seed: 77, size: 1.2 }, dark, now);
		paintHalo(g, now);
		drawMoon(g, now, ...orbAt(now), MOON, sky.orb);
	} else {
		dot(g, ...orbAt(now), 44, sky.orb);
	}
	const isRiver = scene === "ridge";
	if (!isRiver) roll(g, 192, 26, 190, 1, land.far);
	paintHorizon(g, scene, { dark, ripe });
	if (isRiver) roll(g, 266, 7, 230, 2.6, land.near);
	else roll(g, 270, 24, 230, 2.6, land.near);
}

/** How far a bush reaches to either side of where it stands. */
const BUSH_WIDE = 70;

/**
 * The wild land of a place between two points, as `paintGround` paints it before anything is cleared.
 * It stops after every few bushes, so that whoever asks can let the page move on in between.
 */
export function* paintWildLand(
	scene: Scene,
	dark: boolean,
	now: number,
	[from, to]: readonly [number, number],
	sharp: number,
): Generator<undefined, HTMLCanvasElement> {
	const sheet = () => {
		const canvas = document.createElement("canvas");
		canvas.width = Math.round((to - from) * sharp);
		canvas.height = Math.round(FIELD.height * sharp);
		const g = canvas.getContext("2d");
		g?.scale(sharp, sharp);
		g?.translate(-from, 0);
		return { canvas, g };
	};
	const { canvas, g } = sheet();
	if (!g) return canvas;
	paintBehind(g, { scene, dark, now });
	yield;
	// The dark falls on the bushes alone, so then they are painted apart.
	const apart = dark ? sheet() : null;
	const on = apart?.g ?? g;
	const bushes = wildBushes().filter(({ x }) => x > from - BUSH_WIDE && x < to + BUSH_WIDE);
	for (const [i, bush] of bushes.entries()) {
		drawScrub(on, bush.x, bush.y, bush.kind, bushScale(bush), 0);
		if (i % 3 === 2) yield;
	}
	if (apart?.g) {
		apart.g.globalCompositeOperation = "source-atop";
		apart.g.fillStyle = "rgba(16,40,38,.5)";
		apart.g.fillRect(from, 0, to - from, FIELD.height);
		g.drawImage(apart.canvas, from, 0, to - from, FIELD.height);
		apart.canvas.width = apart.canvas.height = 0;
	}
	const hour = hourOf(now);
	tintAll(g, SKIES[dark ? "dark" : "light"][hour].tint);
	if (hour === "night") paintMoonlight(g, dark, now);
	return canvas;
}

export function paintGround(cleared: Land, options: GroundLook): HTMLCanvasElement {
	const { scene, ripe, begun, way, road, stream, pool, green, wild, eaten, dark, now } = options;
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH * SHARP;
	canvas.height = FIELD.height * SHARP;
	const g = canvas.getContext("2d");
	if (!g) return canvas;
	g.scale(SHARP, SHARP);
	g.translate(-FIELD.left, 0);
	const theme = dark ? "dark" : "light";
	const hour = hourOf(now);
	const sky = SKIES[theme][hour];
	const land = scene ? { ...LAND[theme], grass: SCENE_GRASS[scene][theme] } : LAND[theme];
	const [cx, cy, rx, ry] = cleared;
	const isRiver = scene === "ridge";
	paintBehind(g, options);
	if (!begun) {
		paintBushes(g, wildBushes(), dark, () => 0);
		tintAll(g, sky.tint);
		if (hour === "night") paintMoonlight(g, dark, now);
		return canvas;
	}
	oval(g, cx, cy + 26, rx, ry, land.edge);
	oval(g, cx, cy + 12, rx, ry, land.soil);

	g.save();
	g.beginPath();
	g.ellipse(cx, cy, rx, ry, 0, 0, TAU);
	g.clip();
	g.fillStyle = land.grass[0];
	g.fillRect(FIELD.left, 0, WIDTH, FIELD.height);
	roll(g, 478, 20, 210, 0.4, land.grass[1]);
	roll(g, 665, 20, 240, 2, land.grass[2]);

	const random = rng(9);
	const course = (width: number, color: string) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.lineCap = "round";
		g.beginPath();
		for (let y = 230; y <= FIELD.height; y += 10) g.lineTo(streamX(y), y);
		g.stroke();
	};
	if (stream) course(52, land.bank);
	if (stream === 2) course(13, land.water);
	if (stream >= 3) {
		course(36, land.water);
		course(8, land.shine);
	}
	for (let i = 0; i < pebblesIn(stream); i++) {
		const y = 250 + random() * 900;
		oval(
			g,
			streamX(y) + (random() - 0.5) * 34,
			y,
			3 + random() * 5,
			2 + random() * 2,
			dark ? "#6f7762" : "#b9a883",
		);
	}

	g.lineWidth = 2;
	for (const { x, y, tone } of grassIn(cleared, stream, green)) {
		g.strokeStyle = land.blade[tone];
		g.beginPath();
		g.moveTo(x - 5, y - 8);
		g.lineTo(x, y);
		g.lineTo(x + 1, y - 11);
		g.moveTo(x, y);
		g.lineTo(x + 6, y - 7);
		g.stroke();
	}
	g.restore();
	if (isRiver && stream) paintInlet(g, cy - ry, stream, land);
	if (pool) paintPool(g, cleared, land);
	if (road) paintRoad(g, cleared, land.bank);
	paintBushes(g, bushesAround(cleared, pool, way, road, scene), dark, eaten);
	for (const { x, y, at } of [...wild].sort((a, b) => a.y - b.y)) {
		drawWildflower(g, x, y, at, 0.75 + 0.4 * ((y - 250) / 700));
	}
	tintAll(g, sky.tint);
	if (hour === "night") paintMoonlight(g, dark, now);
	if (scene === "fields" && ripe && (hour === "night" || hour === "dusk")) paintLamps(g);
	return canvas;
}
