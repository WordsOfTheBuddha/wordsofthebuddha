/** The elephants that visit the grove: a tusker, a mother without tusks, and her calf. */
import { GAITS, STANDING, feetOf, legOn, pathOf, type Leg, type Motion } from "./groveGait";
import { dot, oval, rng, type Ctx } from "./groveTrees";

export type ElephantKind = "tusker" | "mother" | "calf";

const GREY = { hide: "#8b8a8c", shade: "#75747a", light: "#a19fa0" };

/** The trunk hanging, reaching out, and lifted: four points of a curve each, from the head to the tip. */
const TRUNK = [
	[
		[-112, -124],
		[-142, -100],
		[-138, -46],
		[-118, -18],
	],
	[
		[-112, -124],
		[-146, -112],
		[-158, -62],
		[-186, -62],
	],
	[
		[-112, -124],
		[-150, -128],
		[-172, -170],
		[-140, -212],
	],
];

/** The trunk curled under, with its tip at the mouth. */
const TO_MOUTH = [
	[-112, -124],
	[-162, -98],
	[-140, -38],
	[-104, -90],
];

type Round = readonly [x: number, y: number, rx: number, ry: number];
type Build = {
	colors: typeof GREY;
	/** Half the length and the height of its shadow. */
	shadow: readonly [number, number];
	/** Near hind, near fore, far hind, far fore. */
	legs: readonly Leg[];
	/** How wide a leg is, and how big its toes are beside those of a grown one. */
	leg: number;
	body: string;
	/** The tail from its root over its bend to its tip. */
	tail: readonly [number, number, number, number, number, number];
	/** The trunk is drawn as that of a grown one, so much smaller, from this spot. */
	trunk: { at: readonly [number, number]; size: number; thick: readonly [number, number] };
	/** Where the head turns, the head itself, and the light on its crown. */
	neck: readonly [number, number];
	head: Round;
	crown: Round;
	tusk: boolean;
	ear: { at: readonly [number, number]; size: number };
	eye: { at: readonly [number, number]; r: number };
	gait: "elephant" | "elephantCalf";
};

const legsOf = (
	at: readonly [number, number, number, number],
	[hip, knee, ankle]: readonly number[],
): Leg[] =>
	at.map((x) => ({
		line: [
			[x, hip],
			[x, knee],
			[x, ankle],
		],
		ahead: true,
	}));

const TUSKER: Build = {
	colors: GREY,
	shadow: [112, 20],
	legs: legsOf([42, -52, 62, -34], [-72, -40, -13]),
	leg: 27,
	body: "M-62 -92 C-70 -146 -28 -166 20 -162 C74 -160 104 -132 98 -86 C94 -54 60 -48 14 -48 C-30 -48 -58 -58 -62 -92 Z",
	tail: [92, -112, 110, -84, 102, -58],
	trunk: { at: [-112, -124], size: 1, thick: [14, 5.5] },
	neck: [-60, -122],
	head: [-92, -132, 38, 42],
	crown: [-88, -166, 25, 14],
	tusk: true,
	ear: { at: [-66, -148], size: 1 },
	eye: { at: [-106, -140], r: 4 },
	gait: "elephant",
};

/** She has no tusks to see. */
const MOTHER: Build = { ...TUSKER, tusk: false };

/** A calf is mostly head and belly, on short thick legs, with a short trunk and a big eye. */
const CALF: Build = {
	// A shade lighter and warmer than its mother, so that it stands out before her.
	colors: { hide: "#a09a98", shade: "#867f80", light: "#b3adaa" },
	shadow: [50, 10],
	legs: legsOf([20, -20, 29, -11], [-36, -21, -7]),
	leg: 15,
	body: "M-30 -46 C-35 -74 -14 -86 9 -85 C33 -84 47 -68 44 -46 C42 -30 27 -25 8 -25 C-14 -25 -28 -30 -30 -46 Z",
	tail: [41, -58, 51, -46, 46, -33],
	trunk: { at: [-58, -58], size: 0.38, thick: [7.6, 3.4] },
	neck: [-26, -60],
	head: [-45, -64, 23, 24.5],
	crown: [-43, -83.5, 14.5, 8],
	tusk: false,
	ear: { at: [-29, -72], size: 0.5 },
	eye: { at: [-54, -67], r: 2.9 },
	gait: "elephantCalf",
};

const BUILDS: Record<ElephantKind, Build> = { tusker: TUSKER, mother: MOTHER, calf: CALF };

type ElephantPose = {
	kind?: ElephantKind;
	size?: number;
	/** How it walks just then. */
	motion?: Motion;
	/** Milliseconds, for what goes on while it stands: the ear, the tail and the trunk. */
	now?: number;
	/** From 0 to 1, lifts the trunk to a branch. */
	reach?: number;
	/** From -1 to 1, moves the tip of the trunk a little. */
	curl?: number;
	/** From 0 to 1, brings the tip of the hanging trunk to the mouth. */
	eat?: number;
	/** It holds some leaves. */
	leaves?: boolean;
	right?: boolean;
};

/** Feet at (x, y), looking left. */
export function drawElephant(
	g: Ctx,
	x: number,
	y: number,
	{
		kind = "tusker",
		size = 1,
		motion = STANDING,
		now = 0,
		reach = 0,
		curl = 0,
		eat = 0,
		leaves = false,
		right = false,
	}: ElephantPose = {},
): void {
	const build = BUILDS[kind];
	const { hide, shade, light } = build.colors;
	/** How thick its legs are beside those of a grown one. */
	const s = build.leg / TUSKER.leg;
	const { phase, go } = motion;
	const round = phase * Math.PI * 2;
	oval(g, x, y + 3, build.shadow[0] * size, build.shadow[1] * size, "rgba(20,50,30,.28)");
	g.save();
	g.translate(x, y);
	g.scale(right ? -size : size, size);
	g.lineCap = "round";
	const feet = feetOf(GAITS[build.gait], motion);
	const leg = (i: number, color: string) => {
		const [hip, knee, foot] = legOn(build.legs[i], feet[i]);
		g.strokeStyle = color;
		g.lineWidth = build.leg;
		g.beginPath();
		g.moveTo(...hip);
		g.quadraticCurveTo(...knee, ...foot);
		g.stroke();
		// Its toes hang as it is carried.
		g.save();
		g.translate(...foot);
		g.rotate(-feet[i].tip * 0.6);
		for (const toe of [-8, 0, 8]) oval(g, (toe - 2) * s, 11 * s, 3.4 * s, 2.6 * s, "#e4ddd0");
		g.restore();
	};
	leg(3, shade);
	leg(2, shade);
	// The body rises over each pair of legs as it passes them.
	const rise = Math.cos(round * 2) * 1.8 * s * go;
	g.translate(0, -rise);
	// Tail. It swings with the walk, and slowly while it stands.
	const [rootX, rootY, bendX, bendY, tipX, tipY] = build.tail;
	const wag = (Math.sin(round) * go + Math.sin(now / 900) * (1 - go)) * 6 * s;
	g.strokeStyle = shade;
	g.lineWidth = 5 * s;
	g.beginPath();
	g.moveTo(rootX, rootY);
	g.quadraticCurveTo(bendX + wag, bendY, tipX, tipY);
	g.stroke();
	oval(g, tipX, tipY + 5 * s, 4 * s, 8 * s, "#55545a");
	g.fillStyle = hide;
	g.fill(pathOf(build.body));
	g.translate(0, rise);
	leg(1, hide);
	leg(0, hide);
	// The head nods with the steps, from the neck.
	const [neckX, neckY] = build.neck;
	g.translate(neckX, neckY - rise);
	g.rotate(Math.sin(round * 2 + 1.1) * (kind === "calf" ? 0.05 : 0.025) * go);
	g.translate(-neckX, -neckY);
	// Trunk, in one curve that narrows to the end. On its way up it passes through reaching out in front.
	const half = reach < 0.5 ? 0 : 1;
	const part = reach * 2 - half;
	// It swings a little later than the step.
	const swing = Math.sin(round - 0.9) * 8 * go + Math.sin(now / 1300) * 3 * (1 - go);
	const sway = (swing + curl * 6) * (1 - reach);
	const { at, size: short, thick } = build.trunk;
	const curve = TRUNK[half].map(([hx, hy], k) => {
		const [nx, ny] = TRUNK[half + 1][k];
		const [px, py] = [hx + (TO_MOUTH[k][0] - hx) * eat, hy + (TO_MOUTH[k][1] - hy) * eat];
		const loose = k / 3;
		return [
			at[0] + (px + (nx - px) * part + sway * loose - TRUNK[0][0][0]) * short,
			at[1] + (py + (ny - py) * part + curl * 5 * loose - TRUNK[0][0][1]) * short,
		];
	});
	for (let i = 0; i <= 26; i++) {
		const t = i / 26;
		const [a, b, c, d] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
		const [px, py] = [0, 1].map(
			(k) => a * curve[0][k] + b * curve[1][k] + c * curve[2][k] + d * curve[3][k],
		);
		dot(g, px, py, thick[0] + (thick[1] - thick[0]) * t, hide);
	}
	if (leaves) {
		const [tipX, tipY] = curve[3];
		for (let i = 0; i < 9; i++) {
			const turn = i * 2.4;
			const color = ["#467550", "#5f8d58", "#7ea566"][i % 3];
			oval(g, tipX + Math.cos(turn) * 11, tipY + Math.sin(turn) * 9, 10, 5, color, turn);
		}
	}
	oval(g, ...build.head, hide);
	oval(g, ...build.crown, light);
	// Tusk, ear and eye.
	if (build.tusk) {
		g.strokeStyle = "#f6eedb";
		g.lineWidth = 7;
		g.beginPath();
		g.moveTo(-112, -106);
		g.quadraticCurveTo(-128, -92, -142, -98);
		g.stroke();
	}
	g.save();
	g.translate(...build.ear.at);
	g.rotate(Math.sin(round) * 0.07 * go + Math.sin(now / 700) * 0.06 * (1 - go));
	g.scale(build.ear.size, build.ear.size);
	g.fillStyle = shade;
	g.fill(pathOf("M-8 -12 C22 -26 42 -6 34 28 C28 58 2 60 -6 34 C-12 16 -16 -2 -8 -12 Z"));
	g.fillStyle = "#a98f8b";
	g.fill(pathOf("M-2 -3 C16 -12 30 2 25 26 C20 46 4 46 0 28 C-4 14 -6 4 -2 -3 Z"));
	g.restore();
	const [eyeX, eyeY] = build.eye.at;
	const { r } = build.eye;
	dot(g, eyeX, eyeY, r, "#2d2b2e");
	dot(g, eyeX - r * 0.25, eyeY - r * 0.35, r * 0.325, "#fff");
	g.restore();
}

/** Water thrown up from the lifted trunk of an elephant at (x, y), falling over its back. `part` runs from 0 to 1. */
export function drawSpray(g: Ctx, x: number, y: number, size: number, right: boolean, part: number): void {
	const random = rng(31);
	const [tipX, tipY] = TRUNK[2][3];
	g.save();
	g.translate(x, y);
	g.scale(right ? -size : size, size);
	for (let i = 0; i < 90; i++) {
		// Each drop has its own moment, and the last ones fall at the end.
		const age = (part - random() * 0.6) / 0.4;
		const [ahead, up, wide, tall] = [
			40 + random() * 170,
			150 + random() * 90,
			3 + random() * 3.4,
			4 + random() * 4,
		];
		if (age <= 0 || age >= 1) continue;
		g.globalAlpha = 0.9 * (1 - age * 0.55);
		const color = ["#7cc3d6", "#b9e4ee", "#ffffff"][i % 3];
		oval(g, tipX + ahead * age, tipY - up * age + 260 * age * age, wide, tall, color, -0.4);
	}
	g.restore();
}

/** One footprint, with the toes in front. It walks on to the left, or to the right. */
export function drawFootprint(
	g: Ctx,
	x: number,
	y: number,
	size: number,
	right: boolean,
	dark: boolean,
): void {
	const color = dark ? "rgba(255,218,146,.45)" : "rgba(112,70,36,.42)";
	oval(g, x, y, 13 * size, 8 * size, color);
	for (const toe of [-6, 0, 6])
		dot(
			g,
			x + (right ? 1 : -1) * (15 - Math.abs(toe) * 0.45) * size,
			y + toe * 0.85 * size,
			2.7 * size,
			color,
		);
}

/** Round tracks leading up to a tree that elephants may visit. */
export function drawPrints(g: Ctx, x: number, y: number, dark: boolean): void {
	const color = dark ? "rgba(255,218,146,.45)" : "rgba(112,70,36,.42)";
	for (let i = 0; i < 7; i++) {
		const px = x + 70 + i * 27;
		const py = y + 22 + Math.sin(i * 0.8) * 9 + (i % 2 ? 9 : -5);
		oval(g, px, py, 10, 6, color);
		for (const toe of [-5, 0, 5]) dot(g, px - 10 + Math.abs(toe) * 0.4, py + toe * 0.8, 2, color);
	}
}
