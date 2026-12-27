/** The things that stand in the grove, each drawn with its foot at (x, y). */
import { GAITS, STANDING, drawLegs, feetOf, mix, pathOf, smooth, type Foot, type Leg, type Motion } from "./groveGait";
import { dot, oval, rng, type Ctx } from "./groveTrees";

const TAU = Math.PI * 2;
const SHADOW = "rgba(20,50,30,.28)";
const at = (g: Ctx, x: number, y: number, sx: number, sy: number, draw: () => void) => {
	g.save();
	g.translate(x, y);
	g.scale(sx, sy);
	draw();
	g.restore();
};
const line = (g: Ctx, color: string, width: number, path: string) => {
	g.strokeStyle = color;
	g.lineWidth = width;
	g.lineCap = "round";
	g.lineJoin = "round";
	g.stroke(pathOf(path));
};
const shape = (g: Ctx, color: string, path: string) => {
	g.fillStyle = color;
	g.fill(pathOf(path));
};

/* ---- deer ---- */
export type Deer = {
	kind?: "stag" | "doe" | "fawn";
	size?: number;
	right?: boolean;
	/** How it walks, trots or leaps just then. */
	motion?: Motion;
	/** Milliseconds, for the head and the tail. */
	now?: number;
	/** From 0 to 1, lowers the head to the grass. */
	graze?: number;
	/** From 0 to 1, lies down. */
	lie?: number;
};

/** Near hind, near fore, far hind, far fore: hip, joint and foot. A hind leg bends back at the hock. */
const DEER_LEGS: readonly Leg[] = [
	{ line: [[29, -42], [33, -22], [31, -2]], ahead: false },
	{ line: [[-19, -36], [-22, -18], [-20, -2]], ahead: true },
	{ line: [[23, -36], [27, -20], [24, -1]], ahead: false },
	{ line: [[-13, -34], [-11.5, -18], [-10, -1]], ahead: true },
];

/** Over a wall: the fore legs fold up and reach out, the hind legs push off, trail, and come under it. */
function leapingFeet(part: number): Foot[] {
	const up = Math.sin(Math.PI * part);
	const fore = { x: 9 - 26 * smooth(part * 1.25), y: 0, up: 5 + 19 * up, tip: up * (1 - part) };
	const hind = {
		x: 20 - 34 * smooth((part - 0.45) / 0.55),
		y: 0,
		up: 24 * smooth((part - 0.12) / 0.5) * (1.25 - part),
		tip: up,
	};
	return [hind, fore, { ...hind, x: hind.x - 5 }, { ...fore, x: fore.x + 5 }];
}

/** A spotted deer (chital), looking left. */
export function drawDeer(
	g: Ctx,
	x: number,
	y: number,
	{ kind = "doe", size = 1, right = false, motion = STANDING, now = 0, graze = 0, lie = 0 }: Deer = {},
): void {
	const s = size * (kind === "fawn" ? 0.62 : kind === "stag" ? 1.08 : 0.94);
	const coat = "#b87442",
		dark = "#8f5530",
		pale = "#f3e3c8";
	const { phase, go, leap, up: high = 0, fast = 0 } = motion;
	const round = phase * TAU;
	oval(g, x, y + 1, 42 * s, 9 * s, SHADOW);
	/** It lies on its folded legs. On the way down, the knees go first. */
	const rests = lie > 0.94;
	const rise = leap === undefined ? Math.cos(round * 2) * mix(0.9, 2.4, fast) * go : 0;
	const body = rests ? 0 : 25 * smooth(lie) - rise;
	const kneel = rests ? 0 : Math.sin(Math.PI * smooth(lie)) * 0.2;
	at(g, x, y - high, right ? -s : s, s, () => {
		// Up over the top, and down again.
		if (leap !== undefined) g.rotate(0.3 * Math.cos(Math.PI * leap));
		const inBody = (draw: () => void) =>
			at(g, 0, body, 1, 1, () => {
				g.rotate(kneel);
				draw();
			});
		if (rests) {
			shape(g, coat, "M-28 -4 C-34 -22 -14 -32 8 -30 C30 -28 40 -16 36 -4 C20 4 -16 4 -28 -4 Z");
			shape(g, pale, "M-24 -2 C-10 4 18 5 34 -2 C20 6 -14 6 -24 -2 Z");
			line(g, dark, 4.5, "M-22 -3 L-38 -1 M12 0 L-4 3");
		} else {
			const feet = leap === undefined ? feetOf(GAITS.deer, motion) : leapingFeet(leap);
			const legs = (which: readonly number[], color: string, width: number) =>
				drawLegs(g, DEER_LEGS, feet, which, color, width, { color: "#4a3026", width: 4.4, from: 0, to: 1 }, body);
			legs([2, 3], dark, 4.6);
			inBody(() => {
				shape(
					g,
					coat,
					"M-26 -52 C-20 -62 0 -58 16 -61 C30 -62 36 -52 33 -41 C28 -28 10 -30 -6 -29 C-20 -28 -30 -38 -26 -52 Z",
				);
				shape(g, pale, "M-16 -31 C-4 -27 14 -28 26 -34 C16 -24 -8 -23 -16 -31 Z");
			});
			legs([0, 1], coat, 5.2);
		}
		const lift = rests ? 24 : 0;
		g.translate(0, body);
		g.rotate(kneel);
		// The dark line of the back, then rows of white spots.
		line(g, dark, 2.2, rests ? "M-16 -30 C0 -33 20 -31 33 -19" : "M-18 -59 C0 -59 18 -63 33 -51");
		for (let i = 0; i < 15; i++) {
			const sx = -17 + (i % 6) * 8.4 + (i > 5 ? 3.5 : 0) + (i > 11 ? 5 : 0),
				sy = -53 + Math.floor(i / 6) * 7.4 + Math.sin(i * 2) * 1.4 + lift * 1.06;
			dot(g, sx, sy, 1.75, "#fbf0da");
		}
		// The tail stands up in a leap.
		at(g, 32, -54 + lift, 1, 1, () => {
			if (leap !== undefined) g.rotate(-1.5);
			shape(g, rests ? dark : coat, "M0 0 C8 2 8 12 5 17 C1 12 1 6 0 0 Z");
			line(g, "#fff6e4", 2, "M4 6 L5 14");
		});
		g.translate(-22, -50 + lift);
		// The head goes with the steps, and lies back a little in a leap.
		const nod =
			Math.sin(round * 2 + 1.1) * mix(0.05, 0.025, fast) * go + Math.sin(now / 900) * 0.03 * (1 - go);
		g.rotate(-1.92 * graze - 2 * kneel + nod - (leap === undefined ? 0 : 0.35 * Math.cos(Math.PI * leap)));
		shape(g, coat, "M-4 8 C-10 -6 -14 -18 -14 -28 L-3 -30 C0 -18 8 -8 12 0 C8 10 0 12 -4 8 Z");
		shape(g, pale, "M-5 8 C-10 -4 -14 -16 -14 -26 L-10 -25 C-9 -14 -5 -4 1 6 Z");
		g.translate(-10, -31);
		g.rotate(0.55 * graze);
		if (kind === "stag") {
			line(g, "#7a5636", 2.7, "M2 -5 C8 -16 14 -26 6 -42 M7 -14 L-2 -21 M10 -27 L18 -36");
			line(g, "#94704a", 2.7, "M-2 -5 C-4 -18 2 -28 -8 -42 M-3 -14 L-12 -20 M-1 -27 L6 -34");
		}
		shape(g, dark, "M4 -3 C12 -10 18 -9 20 -7 C16 0 10 3 4 1 Z");
		shape(g, coat, "M7 3 C4 -8 -8 -9 -13 -3 C-18 1 -25 3 -25 7 C-24 11 -14 11 -8 9 C-2 9 6 9 7 3 Z");
		shape(g, pale, "M-24 9 C-18 12 -8 10 -4 8 C-10 8 -18 7 -24 9 Z");
		shape(g, "#d99a78", "M7 -3 C12 -7 16 -7 17 -6 C14 -1 10 1 7 0 Z");
		dot(g, -24, 6, 2, "#33221c");
		dot(g, -8.5, 0, 2, "#2b1c18");
		dot(g, -9, -0.7, 0.7, "#fff");
	});
}

/* ---- seats, dwellings ---- */
export function drawBench(g: Ctx, x: number, y: number): void {
	oval(g, x + 4, y + 4, 66, 15, SHADOW);
	at(g, x, y, 1, 1, () => {
		shape(g, "#5c3d28", "M-46 -22 L-36 -22 L-37 2 L-45 2 Z M36 -22 L46 -22 L45 2 L37 2 Z");
		shape(g, "#6d4a30", "M-40 -30 L-32 -30 L-33 -8 L-39 -8 Z M32 -30 L40 -30 L39 -8 L33 -8 Z");
		shape(g, "#a8764a", "M-58 -24 L-48 -40 L48 -40 L58 -24 Z");
		shape(g, "#7c5435", "M-58 -24 L58 -24 L58 -17 L-58 -17 Z");
		line(g, "rgba(70,40,22,.5)", 1.3, "M-53 -31 L53 -31 M-50 -36 L50 -36 M-20 -28 L10 -28 M14 -34 L40 -34");
		line(g, "rgba(255,226,180,.55)", 1.6, "M-47 -39 L47 -39");
	});
}

/** A stone slab by the road, under a small roof of palm leaf. */
export function drawWaysideSeat(g: Ctx, x: number, y: number): void {
	oval(g, x + 6, y + 4, 84, 20, SHADOW);
	at(g, x, y, 1, 1, () => {
		line(g, "#6d4a30", 5, "M-56 -92 L-56 -2 M56 -92 L56 -2");
		shape(g, "#8f8a7c", "M-46 -24 L46 -24 L44 2 L-44 2 Z");
		shape(g, "#c4beae", "M-52 -34 L-40 -44 L42 -44 L52 -34 Z");
		shape(g, "#a9a394", "M-52 -34 L52 -34 L52 -25 L-52 -25 Z");
		line(g, "rgba(80,74,60,.45)", 1.4, "M-14 -24 L-16 2 M20 -24 L22 2 M-30 -39 L4 -39");
		line(g, "#7a5636", 5, "M-64 -92 L64 -92");
		shape(g, "#b8935c", "M-78 -84 C-46 -96 -26 -116 0 -118 C26 -116 46 -96 78 -84 C50 -90 -50 -90 -78 -84 Z");
		line(g, "rgba(100,68,36,.5)", 1.6, "M-52 -90 L-22 -110 M-24 -90 L-8 -115 M6 -90 L4 -116 M34 -90 L16 -113 M58 -88 L30 -106");
		line(g, "rgba(255,232,190,.6)", 1.8, "M-60 -92 C-34 -102 -20 -114 0 -115");
	});
}

/** A village well: 1 the pit with its pegs, 2 the brick wall round it, 3 water, with a rope and a pot. */
export function drawWell(g: Ctx, x: number, y: number, level: number): void {
	at(g, x, y, 1, 1, () => {
		if (level < 2) {
			oval(g, 0, 0, 62, 22, "#b08d5c");
			oval(g, 0, -2, 44, 14, "#6b4d30");
			oval(g, 3, 1, 34, 9, "#4b3521");
			oval(g, -66, 4, 24, 10, "#a27e4f");
			oval(g, -68, -2, 16, 8, "#bb9763");
			line(g, "#7a5636", 4, "M-46 -26 L-46 -8 M46 -26 L46 -8 M-34 26 L-34 10 M38 26 L38 10");
			line(g, "#d9c89c", 1.6, "M-46 -22 L46 -22 L38 14 L-34 14 Z");
			return;
		}
		oval(g, 6, 8, 82, 24, SHADOW);
		oval(g, 0, 4, 74, 23, "#c9b083");
		shape(g, "#a5563c", "M-54 -30 L-54 0 A54 17 0 0 0 54 0 L54 -30 Z");
		line(g, "rgba(70,28,16,.4)", 1.5, "M-54 -19 A54 17 0 0 0 54 -19 M-54 -9 A54 17 0 0 0 54 -9");
		line(g, "rgba(70,28,16,.4)", 1.5, "M-40 -18 L-40 -8 M-16 -13 L-16 -3 M12 -13 L12 -3 M36 -17 L36 -7 M-28 -5 L-28 5 M-2 -2 L-2 8 M25 -5 L25 5 M-28 -25 L-28 -15 M-2 -21 L-2 -12 M25 -25 L25 -15");
		oval(g, 0, -30, 56, 18, "#cd8261");
		oval(g, 0, -30, 43, 12.5, "#3a2a22");
		if (level < 3) return;
		oval(g, 0, -27.5, 38, 9, "#5b9fb0");
		oval(g, -9, -28, 15, 2.6, "#cbe7ea");
		line(g, "#6d4a30", 6, "M-49 -34 L-45 -112 M49 -34 L45 -112");
		line(g, "#8a623f", 6, "M-58 -108 L58 -108");
		oval(g, 0, -108, 10, 8, "#a87c50");
		line(g, "#e0cfa2", 2.2, "M2 -101 L2 -70 M-7 -110 C-26 -104 -44 -84 -45 -62");
		drawPot(g, 2, -46, 0.72);
	});
}

/** A round clay pot with a narrow neck, on its foot at (x, y). */
function drawPot(g: Ctx, x: number, y: number, size: number): void {
	at(g, x, y, size, size, () => {
		oval(g, 0, -15, 19, 16, "#b8683f");
		oval(g, -5, -20, 8, 7, "#d38a5c");
		shape(g, "#a3582f", "M-7 -28 L-10 -37 L10 -37 L7 -28 Z");
		oval(g, 0, -37, 11, 3.4, "#d38a5c");
		oval(g, 0, -37, 7, 2, "#4b2c1b");
	});
}

/** Pots of drinking water on a low ledge, with a cup, for whoever comes along the road. */
export function drawJars(g: Ctx, x: number, y: number, size = 1): void {
	oval(g, x + 4, y + 3, 54 * size, 13 * size, SHADOW);
	at(g, x, y, size, size, () => {
		shape(g, "#a9a394", "M-48 -12 L48 -12 L46 3 L-46 3 Z");
		shape(g, "#c4beae", "M-50 -12 L-40 -21 L40 -21 L50 -12 Z");
		drawPot(g, -26, -13, 0.86);
		drawPot(g, 6, -14, 0.98);
		shape(g, "#d8b070", "M27 -25 L41 -25 L39 -14 L29 -14 Z");
		oval(g, 34, -25, 7, 2.2, "#7fb9c6");
	});
}

/** A low slab of red sandstone, strewn with fresh grass, as under the tree at Uruvelā. */
export function drawTreeSeat(g: Ctx, x: number, y: number): void {
	oval(g, x + 5, y + 5, 84, 20, SHADOW);
	at(g, x, y, 1, 1, () => {
		shape(g, "#8d4f39", "M-66 -20 L66 -20 L62 4 L-62 4 Z");
		shape(g, "#a9634a", "M-72 -28 L72 -28 L72 -18 L-72 -18 Z");
		shape(g, "#c98567", "M-72 -28 L-54 -44 L54 -44 L72 -28 Z");
		line(g, "rgba(70,30,18,.4)", 1.4, "M-40 -18 L-38 4 M-6 -18 L-6 4 M30 -18 L29 4");
		line(g, "#8fae5c", 3, "M-48 -34 L-30 -40 M-34 -32 L-12 -39 M-16 -32 L8 -41 M2 -33 L24 -39 M18 -32 L42 -40 M32 -33 L50 -37");
		line(g, "#c3d087", 2, "M-42 -38 L-22 -34 M-24 -40 L-2 -34 M-4 -40 L16 -34 M16 -41 L36 -34 M34 -41 L52 -35");
	});
}

function panel(g: Ctx, points: readonly (readonly [number, number])[], color: string): void {
	g.beginPath();
	for (const [px, py] of points) g.lineTo(px, py);
	g.closePath();
	g.fillStyle = color;
	g.fill();
}

/** A hut of poles and palm leaf, with an open door and nobody inside. */
export function drawHut(g: Ctx, x: number, y: number, lamp = false): void {
	oval(g, x + 8, y + 2, 104, 24, SHADOW);
	at(g, x, y, 1, 1, () => {
		oval(g, 0, -5, 92, 21, "#b79a70");
		oval(g, 0, -11, 92, 21, "#dcc79c");
		// Woven walls.
		panel(
			g,
			[
				[-58, -70],
				[8, -70],
				[8, -8],
				[-58, -12],
			],
			"#c9a567",
		);
		panel(
			g,
			[
				[8, -70],
				[58, -74],
				[58, -18],
				[8, -8],
			],
			"#a98450",
		);
		g.lineWidth = 1.1;
		for (let r = 0; r < 9; r++)
			for (let c = 0; c < 9; c++) {
				g.strokeStyle = (r + c) % 2 ? "rgba(110,72,34,.42)" : "rgba(255,238,200,.4)";
				g.beginPath();
				g.moveTo(-57 + c * 7.2, -66 + r * 6.4);
				g.lineTo(-51.5 + c * 7.2, -66 + r * 6.4);
				g.stroke();
			}
		shape(g, "#3d2a22", "M-40 -10 L-40 -52 C-40 -60 -12 -60 -12 -52 L-12 -9 Z");
		if (lamp) {
			const glow = g.createRadialGradient(-26, -20, 2, -26, -20, 44);
			glow.addColorStop(0, "rgba(255,206,110,.95)");
			glow.addColorStop(1, "rgba(255,206,110,0)");
			g.fillStyle = glow;
			g.fillRect(-70, -64, 88, 88);
		}
		line(g, "#d9b77c", 3, "M-24 -14 L-14 -13 M-38 -12 L-26 -11.5"); // a mat just inside
		line(g, "#7a5636", 5, "M-58 -74 L-58 -10 M8 -74 L8 -6 M58 -76 L58 -17");
		line(g, "#7a5636", 3.4, "M-42 -56 L-42 -10 M-10 -56 L-10 -9");
		// Thatch in layers.
		shape(g, "#7d6034", "M8 -128 L78 -72 L70 -58 L10 -60 Z");
		shape(g, "#a9854a", "M-54 -124 L10 -130 L20 -60 L-80 -60 Z");
		const random = rng(15);
		for (let layer = 4; layer >= 0; layer--) {
			const top = -122 + layer * 13.5;
			for (let k = 0; k < 26; k++) {
				const f = k / 25,
					half = 1 - layer * 0.02;
				const px = (-54 - layer * 5.6) * half + f * (66 + layer * 7.2);
				line(
					g,
					["#8f6d39", "#b8944f", "#d2b06a", "#c4a05b"][Math.floor(random() * 4)],
					3.4,
					`M${px} ${top - f * 4} L${px - 2 + random() * 3} ${top + 15 + random() * 6}`,
				);
			}
			for (let k = 0; k < 14; k++) {
				const f = k / 13;
				line(
					g,
					["#6b5029", "#866636", "#977440"][Math.floor(random() * 3)],
					3.2,
					`M${12 + layer * 1.6 + f * (6 + layer * 12.5)} ${top - 4 + f * layer * 2.5} l${2 + random() * 3} ${15 + random() * 5}`,
				);
			}
		}
		line(g, "#6d4d2b", 6, "M-58 -125 L14 -131");
		line(g, "#a98455", 2.2, "M-58 -127 L14 -133");
	});
}

/* ---- flowers ---- */
export const FLOWERS = ["jasmine", "flax", "noon", "tagara", "champa"] as const;
export type Flower = (typeof FLOWERS)[number];
const petals = (
	g: Ctx,
	x: number,
	y: number,
	n: number,
	r: number,
	long: number,
	wide: number,
	color: string,
	turn = 0,
) => {
	for (let p = 0; p < n; p++) {
		const a = turn + (p * TAU) / n;
		oval(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.82, long, wide, color, a);
	}
};
function bloom(g: Ctx, kind: Flower, x: number, y: number, s: number, turn: number): void {
	if (kind === "jasmine") {
		petals(g, x, y, 6, 3.6 * s, 3.3 * s, 1.7 * s, "#fffdf3", turn);
		dot(g, x, y, 1.3 * s, "#e9d79a");
	} else if (kind === "flax") {
		petals(g, x, y, 5, 3.6 * s, 3.8 * s, 3 * s, "#5f86d6", turn);
		petals(g, x, y, 5, 2 * s, 2 * s, 0.8 * s, "#a8c0f0", turn);
		dot(g, x, y, 1.3 * s, "#f4e9b0");
	} else if (kind === "noon") {
		petals(g, x, y, 5, 4.4 * s, 4.5 * s, 3.7 * s, "#d6352f", turn);
		petals(g, x, y, 5, 2 * s, 1.6 * s, 1 * s, "#f08a5c", turn);
		dot(g, x, y, 1.8 * s, "#f6d37a");
	} else if (kind === "tagara") {
		petals(g, x, y, 5, 4.4 * s, 4.6 * s, 2.5 * s, "#fbfbf6", turn);
		petals(g, x, y, 5, 5 * s, 2.2 * s, 1 * s, "#dfe7dd", turn + 0.3);
		dot(g, x, y, 1.6 * s, "#e6c25a");
	} else {
		petals(g, x, y, 5, 5 * s, 5.4 * s, 1.9 * s, "#f2c230", turn);
		petals(g, x, y, 5, 3 * s, 2.6 * s, 1 * s, "#fae49a", turn + 0.6);
		dot(g, x, y, 1.7 * s, "#b8791f");
	}
}
/** A patch of one kind of flower. */
export function drawFlowers(g: Ctx, kind: (typeof FLOWERS)[number], x: number, y: number, size = 1): void {
	const shrub = kind === "tagara" || kind === "champa" || kind === "jasmine";
	const random = rng(kind.length * 31 + kind.charCodeAt(1));
	oval(g, x, y + 2, 46 * size, 13 * size, "rgba(20,50,30,.2)");
	at(g, x, y, size, size, () => {
		if (shrub) {
			const tall = kind === "jasmine" ? 30 : 44;
			for (let i = 0; i < 150; i++) {
				const a = random() * TAU,
					r = Math.sqrt(random());
				const lx = Math.cos(a) * r * 38,
					ly = -tall * 0.55 + Math.sin(a) * r * tall * 0.55;
				oval(
					g,
					lx,
					ly,
					6,
					3,
					["#2f6a40", "#3f7f49", "#569655", "#73ae62"][
						Math.max(0, Math.min(3, Math.floor((0.55 - (ly + tall * 0.55) / tall + random() * 0.4) * 4)))
					],
					random() * 3,
				);
			}
			for (let i = 0; i < 26; i++) {
				const a = random() * TAU,
					r = Math.sqrt(random());
				bloom(
					g,
					kind,
					Math.cos(a) * r * 34,
					-tall * 0.6 + Math.sin(a) * r * tall * 0.5,
					0.95 + random() * 0.3,
					random() * 6,
				);
			}
			return;
		}
		const stems = Array.from({ length: 24 }, () => ({
			x: (random() - 0.5) * 80,
			y: (random() - 0.5) * 18,
			tall: 20 + random() * 18,
			lean: (random() - 0.5) * 9,
		})).sort((a, b) => a.y - b.y);
		for (const s of stems) {
			line(
				g,
				kind === "flax" ? "#6f9b6a" : "#4d8449",
				1.7,
				`M${s.x} ${s.y} Q${s.x} ${s.y - s.tall * 0.6} ${s.x + s.lean} ${s.y - s.tall}`,
			);
			for (const f of [0.3, 0.5, 0.7])
				oval(
					g,
					s.x + s.lean * f * f + (f === 0.5 ? 3.4 : -3.4),
					s.y - s.tall * f,
					4.6,
					kind === "flax" ? 1.1 : 2,
					kind === "flax" ? "#83ad78" : "#5f9a55",
					f === 0.5 ? -0.6 : 0.6 + Math.PI,
				);
		}
		for (const s of stems) bloom(g, kind, s.x + s.lean, s.y - s.tall, 1.05, s.x);
	});
}
/** A lotus stands above the water on its stalk. A lily floats. */
export function drawLotus(
	g: Ctx,
	x: number,
	y: number,
	color: "red" | "white" | "blue" = "red",
	size = 1,
): void {
	const [back, mid, front] = {
		red: ["#d9688c", "#ec93ad", "#f9c9d3"],
		white: ["#dfe3d6", "#f4f3ea", "#fffef9"],
		blue: ["#5b77c4", "#8aa1de", "#bccaf2"],
	}[color];
	at(g, x, y, size, size, () => {
		oval(g, -11, 3, 14, 5, "#3f7f56");
		oval(g, 12, 5, 12, 4.4, "#54966a");
		oval(g, -11, 2.4, 10, 3.2, "#5f9f6c");
		line(g, "#4d8a52", 2.4, "M0 3 L0 -14");
		for (const [turn, color2, long] of [
			[-1.15, back, 13],
			[1.15, back, 13],
			[-0.75, mid, 15],
			[0.75, mid, 15],
			[-0.36, front, 16],
			[0.36, front, 16],
			[0, mid, 17],
		] as const) {
			g.save();
			g.translate(0, -13);
			g.rotate(turn);
			g.fillStyle = color2;
			g.fill(new Path2D(`M0 2 C-6 -4 -5 ${-long * 0.8} 0 ${-long} C5 ${-long * 0.8} 6 -4 0 2 Z`));
			g.restore();
		}
	});
}
/** Flowers strung together, hung across the foot of the image. */
export function drawGarland(g: Ctx, x: number, y: number, wide: number, drop: number): void {
	const kinds = [...FLOWERS];
	for (let i = 0; i <= 26; i++) {
		const f = i / 26;
		const px = x + (f - 0.5) * wide,
			py = y + Math.sin(f * Math.PI) * drop;
		oval(g, px + 2, py + 3, 5, 3, "#4d8449", 0.4);
		bloom(g, kinds[i % 5], px, py, 1.15, i);
	}
}

/* ---- the path, the gate, the monument ---- */
export function drawStone(g: Ctx, x: number, y: number, n: number, size = 1): void {
	const rx = (25 + (n % 3) * 3) * size,
		ry = (10.5 + (n % 2) * 1.5) * size,
		turn = Math.sin(n * 2.4) * 0.12;
	oval(g, x + 1, y + 5, rx + 2, ry + 1, "rgba(50,60,40,.4)", turn);
	oval(g, x, y + 3, rx, ry, "#9b907c", turn);
	oval(g, x, y, rx, ry, "#cdc2aa", turn);
	oval(g, x - 4 * size, y - 2 * size, rx * 0.6, ry * 0.5, "#dcd3bd", turn);
}

/** How one step along the gate looks from here: right and up, as the edge of the clearing runs there. */
export const GATE_SLANT = [0.56, -0.53] as const;

/** A gateway of two posts and curved bars, as on the old carvings, with two leaves of bamboo. */
export function drawGate(g: Ctx, x: number, y: number, open = true): void {
	// It stands along the edge of the clearing, which slants here, so it is seen from the side:
	// one post behind, one in front, and the way through leads right and a little down.
	const slant = GATE_SLANT;
	/** Draws in the plane of the gate, with -46 at the front post and 46 at the one behind. */
	const inPlane = (draw: () => void, [ax, ay]: readonly [number, number] = slant, from = 0) => {
		g.save();
		g.translate(from * slant[0], from * slant[1]);
		g.transform(ax, ay, 0, 1, 0, 0);
		draw();
		g.restore();
	};
	const post = (from: number) =>
		at(g, from * slant[0], from * slant[1], 1, 1, () => {
			g.fillStyle = "#b18a5c";
			g.fillRect(-7, -118, 14, 120);
			g.fillStyle = "#8c683f";
			g.fillRect(1, -118, 6, 120);
			g.fillStyle = "#c9a26c";
			for (const by of [-10, -78]) g.fillRect(-9, by - 6, 18, 6);
		});
	/** A leaf of split bamboo, from its post to its edge. */
	const leaf = (edge: number) => {
		for (let i = 0; i < 7; i++) {
			const sx = (edge * (i + 0.5)) / 7;
			line(g, i % 2 ? "#c49c66" : "#b38a56", 5.4, `M${sx} -80 L${sx} -4`);
		}
		for (const by of [-70, -16]) line(g, "#8c683f", 5, `M0 ${by} L${edge} ${by}`);
		line(g, "#8c683f", 4, `M0 -18 L${edge} -68`);
	};
	at(g, x, y, 1, 1, () => {
		g.save();
		g.transform(slant[0], slant[1], 0, 1, 0, 0);
		oval(g, 4, 3, 70, 13, SHADOW);
		g.restore();
		// Open, both leaves are folded back into the clearing, out of the way of the path.
		const inward = [-0.78, -0.3] as const;
		if (open) inPlane(() => leaf(36), inward, 40);
		post(46);
		if (!open) {
			inPlane(() => leaf(-37), slant, 38);
			inPlane(() => leaf(37), slant, -38);
			inPlane(() => {
				line(g, "#efe0bd", 4, "M-11 -45 L11 -41 M-11 -40 L11 -46");
				dot(g, 0, -43, 4.4, "#dcc697");
			});
		} else inPlane(() => leaf(36), inward, -40);
		post(-46);
		inPlane(() => {
			for (const by of [-96, -120]) {
				line(g, "#8c683f", 10, `M-74 ${by + 3} Q0 ${by - 14} 74 ${by + 3}`);
				line(g, "#c29a64", 6, `M-74 ${by} Q0 ${by - 17} 74 ${by}`);
			}
			for (const px of [-22, 0, 22]) line(g, "#a57d4e", 6, `M${px} -124 L${px} -106`);
		});
		for (const by of [-96, -120]) {
			for (const e of [76, -76]) {
				dot(g, e * slant[0], e * slant[1] + by + 1, 8, "#b18a5c");
				dot(g, e * slant[0], e * slant[1] + by + 1, 3.6, "#8c683f");
			}
		}
	});
}

/* ---- wild ground ---- */
/** After this many bites, elephants leave a plant alone. */
export const BITES = 3;
const vary = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

/** Not a log or a stone. */
export const isPlant = (n: number): boolean => n % 9 !== 4 && n % 9 !== 7;

/** A bush, a tall tuft, a fallen log or a stone of the ground that is not cleared yet. `eaten`: how often elephants took from it, up to BITES. */
export function drawScrub(g: Ctx, x: number, y: number, n: number, size = 1, eaten = 0): void {
	const random = rng(n * 97 + 5);
	const pick = n % 9;
	at(g, x, y, size, size, () => {
		if (pick === 4) {
			oval(g, 0, 3, 44, 9, SHADOW);
			line(g, "#6d5844", 17, "M-32 -6 L30 -11");
			line(g, "#8d745a", 7, "M-32 -10 L30 -15");
			oval(g, 32, -11, 5, 8.6, "#c0a27c");
			oval(g, 32, -11, 2.6, 4.6, "#8d6d4b");
			for (let i = 0; i < 6; i++) oval(g, -26 + i * 8, -14 + random() * 3, 6, 2.6, "#7d9a58");
			return;
		}
		if (pick === 7) {
			oval(g, 2, 3, 30, 8, SHADOW);
			shape(g, "#8d8879", "M-26 0 C-28 -20 -8 -28 8 -24 C24 -22 28 -8 26 0 C10 7 -12 7 -26 0 Z");
			shape(g, "#aaa594", "M-26 0 C-28 -20 -8 -28 8 -24 C2 -16 -12 -14 -16 2 Z");
			return;
		}
		if (pick % 3 === 1) {
			for (let i = 0; i < 17; i++) {
				const gx = (i - 8) * 3.4,
					tall = (24 + random() * 24) * (1 - eaten * (0.14 + vary(i) * 0.14));
				line(
					g,
					["#7f9a52", "#a5b366", "#64874a", "#c4bd78"][i % 4],
					2.4,
					`M${gx} 0 Q${gx} ${-tall * 0.6} ${gx + (i - 8) * 1.3} ${-tall}`,
				);
			}
			return;
		}
		oval(g, 3, 2, 38, 10, SHADOW);
		// Bare twigs stick out where the leaves are gone.
		for (let i = 0; eaten && i < 9; i++) {
			const lean = (i - 4) * 6.5;
			line(g, "#7a6248", 2.6, `M${lean * 0.3} 0 Q${lean * 0.5} -14 ${lean} ${-20 - vary(i + n) * 13}`);
		}
		for (let i = 0; i < 95; i++) {
			const a = random() * TAU,
				r = Math.sqrt(random()),
				lx = Math.cos(a) * r * 34,
				ly = -17 + Math.sin(a) * r * 18;
			const isGone = -ly > 35 - eaten * (6 + vary(i) * 5);
			const tone = Math.max(0, Math.min(3, Math.floor((0.62 - (ly + 17) / 34 + random() * 0.35) * 3.4)));
			const lies = random() * 3;
			if (!isGone) oval(g, lx, ly, 6.4, 3.4, ["#33604a", "#467550", "#5f8d58", "#7ea566"][tone], lies);
		}
	});
}
