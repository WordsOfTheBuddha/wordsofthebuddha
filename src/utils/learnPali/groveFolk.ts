/** The people on the road: the learner, and those who are met there. */
import type { RoadFolk } from "../../data/learnPali/roadMeetings";
import { oval, type Ctx } from "./groveTrees";

export type Look = {
	cloth?: string;
	edge?: string;
	staff?: boolean;
	/** With a shaven head. */
	shaven?: boolean;
	/** Looks left. */
	left?: boolean;
	/** Curled up on the ground. */
	lies?: boolean;
	/** Cross-legged on the ground, or on hands and feet like an ox. */
	pose?: "sit" | "weep" | "bow" | "fours";
	/** Long hair, as the women wear it. */
	long?: boolean;
	size?: number;
};

const SKIN = "#8d5b3c";
const HAIR = "#2c1f18";
export const ROBE: Look = { cloth: "#c0702c", edge: "#8f4d1d", shaven: true };

/** The learner, with a staff and a bundle. */
export const LEARNER: Look = { cloth: "#f3ead2", staff: true, size: 1.2 };

/** `step` is how far the walk has come, in radians. Left out, the person stands. */
export function drawPerson(g: Ctx, x: number, y: number, look: Look, step?: number): void {
	const { cloth = "#efe6d2", edge = "#a99b78", staff, shaven, left, lies, pose, long, size = 1.15 } = look;
	const walks = step !== undefined;
	const swing = walks ? Math.sin(step) : 0.15;
	const lift = walks ? Math.abs(Math.cos(step)) * 2.5 : 0;
	const line = (color: string, width: number, points: [number, number][]) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.beginPath();
		for (const [px, py] of points) g.lineTo(px, py);
		g.stroke();
	};
	g.save();
	g.translate(x, y);
	g.scale(left ? -size : size, size);
	g.lineCap = "round";
	g.lineJoin = "round";
	if (lies) {
		oval(g, 0, 2, 32, 7, "rgba(20,50,30,.25)");
		oval(g, -2, -10, 25, 12, SKIN);
		oval(g, -12, -8, 15, 10, "#7d4f33");
		line(SKIN, 7, [[-16, -3], [4, 0], [14, -3]]);
		oval(g, 21, -9, 9, 8.5, SKIN);
		oval(g, 22, -14, 9.5, 7, "#4a382b");
		g.restore();
		return;
	}
	if (pose === "fours") {
		oval(g, 0, 2, 38, 6, "rgba(20,50,30,.25)");
		for (const at of [-22, -14, 16, 24]) line(SKIN, 6, [[at * 0.85, -26], [at, -12], [at + 1, 0]]);
		line(SKIN, 15, [[-20, -30], [18, -32]]);
		line(cloth, 14, [[-20, -30], [-6, -31]]);
		oval(g, 33, -36, 9, 9, SKIN);
		oval(g, 31, -41, 9.5, 6.5, HAIR);
		g.restore();
		return;
	}
	if (pose) {
		const low = pose === "weep" ? 8 : pose === "bow" ? 3 : 0;
		oval(g, 0, 2, 28, 6, "rgba(20,50,30,.25)");
		g.fillStyle = cloth;
		g.strokeStyle = edge;
		g.lineWidth = 1.6;
		const lap = new Path2D("M-26 -3 Q-24 -15 -8 -17 L8 -17 Q24 -15 26 -3 Q14 4 0 2 Q-14 4 -26 -3 Z");
		const back = new Path2D(`M-10 -13 Q-13 -34 ${-9 + low} -46 Q${low} -52 ${9 + low} -46 Q13 -30 11 -13 Z M${-6 + low} -47 Q6 -32 9 -20`);
		for (const part of [back, lap]) {
			g.fill(part);
			g.stroke(part);
		}
		if (pose === "sit") line(SKIN, 5, [[9, -40], [13, -26], [1, -15]]);
		oval(g, 1 + low * 1.4, -59 + low, 8.5, 9.5, SKIN);
		if (!shaven) oval(g, -1 + low * 1.2, -63 + low, 9, 7, HAIR);
		if (pose === "weep") line(SKIN, 5, [[14, -38], [24, -36], [19, -48]]);
		if (pose === "bow") line(SKIN, 5, [[10, -40], [19, -32], [20, -45]]);
		g.restore();
		return;
	}
	oval(g, 0, 2, 20, 5, "rgba(20,50,30,.25)");
	for (const side of [swing, -swing]) {
		line(SKIN, 6, [[0, -32 - lift], [side * 7, -16 - lift], [side * 14, -2 - Math.max(0, -side) * 3]]);
	}
	g.translate(0, -lift);
	g.fillStyle = cloth;
	g.strokeStyle = edge;
	g.lineWidth = 1.6;
	const robe = new Path2D(`M-9 -62 Q0 -70 9 -62 L${13 + swing * 3} -20 Q0 -14 ${-13 + swing * 3} -20 Z M-6 -62 Q6 -46 11 -30`);
	g.fill(robe);
	g.stroke(robe);
	line(SKIN, 5, [[3, -56], staff ? [17, -44] : [6 - swing * 8, -34]]);
	if (staff) {
		line("#7a4a22", 3, [[17, -76], [20 + swing * 5, 2]]);
		oval(g, -13, -54, 9, 8, "#c0702c");
	}
	oval(g, 1, -76, 8.5, 9.5, SKIN);
	if (long) line(HAIR, 6, [[-6, -80], [-8, -66], [-7, -54]]);
	if (!shaven) oval(g, -1, -80, 9, 7, HAIR);
	g.restore();
}

type Standing = Look & { x: number; y: number };

const CLOTHS = ["#e9b949", "#c9574a", "#6f9fb0", "#e8dcc0", "#a9b665", "#d98a4e", "#b77fa0"];

/** Where they stand, seen from the middle of the group. */
export const FOLK: Record<RoadFolk, Standing[]> = {
	company: Array.from({ length: 13 }, (_, i) => ({
		x: -160 + (i % 7) * 60 + (i > 6 ? 30 : 0) + ((i * 37) % 13),
		y: -64 + (i > 6 ? 34 : 0) + ((i * 13) % 7),
		...ROBE,
		pose: "sit" as const,
		left: i % 7 > 3,
		size: 0.95,
	})),
	pair: [
		{ x: -20, y: -30, ...ROBE, pose: "sit" },
		{ x: 66, y: -34, cloth: "#f3ead2", pose: "sit", left: true },
	],
	wanderers: ["#d9c7a0", "#cbb38a", "#e3d6b8"].map((cloth, i) => ({
		x: -20 + i * 70,
		y: [-15, -36, -10][i],
		cloth,
		staff: i === 1,
		left: true,
	})),
	wanderer: [{ x: 6, y: -14, cloth: "#d2b98c", left: true, pose: "sit" }],
	brahmin: [{ x: 6, y: -12, cloth: "#fbf7ea", left: true }],
	traveller: [{ x: 0, y: -4, cloth: "#a9b665", staff: true, left: true }],
	bathers: [
		{ x: -14, y: -10, cloth: "#9fb4b8", edge: "#6f868b", long: true, left: true },
		{ x: 58, y: -24, cloth: "#8ea6ab", edge: "#6f868b", long: true, left: true },
	],
	merchants: [
		{ x: -10, y: -20, cloth: "#c9574a", staff: true, left: true },
		{ x: 75, y: -6, cloth: "#6f9fb0", left: true },
	],
	upaka: [{ x: 0, y: -4, cloth: "#d8c39a", staff: true, left: true }],
	bhikkhu: [{ x: 0, y: 0, ...ROBE, left: true }],
	bhikkhus: [
		{ x: -10, y: 0, ...ROBE, left: true },
		{ x: 60, y: -14, ...ROBE, left: true },
	],
	headman: [{ x: 10, y: -18, cloth: "#e9d9b0", left: false }],
};
