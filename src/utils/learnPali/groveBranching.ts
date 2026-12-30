/**
 * Trees drawn the way they grow: a trunk, limbs, branches and twigs that bend under their own weight, with
 * every leaf, flower and fruit held by a twig. The first three come from the homepage film. A tree is drawn for any
 * moment between a seedling and a full tree, so the grove can show it growing.
 */
import { dot, oval, rng, type Ctx } from "./groveTrees";

/** The kinds that are drawn this way. */
export type Branching = "mango" | "jambu" | "flame" | "bodhi" | "sal" | "karira" | "banyan" | "simsapa";
type Kind = Branching;
/** A moment in a tree's life. */
export type Moment = {
	a: number;
	bloom?: number;
	fruit?: number;
	/** How much of one branch is torn off. */ torn?: number;
	/** Which of a few natural shapes it has. */ shape?: number;
};

type P = [number, number];
/** A branch, from where it leaves its parent. `line` starts at (0, 0), and is drawn longer as the branch grows. `limb` is the limb that carries it. */
type Branch = {
	parent: number;
	on: number;
	line: P[];
	thick: number;
	thin: number;
	born: number;
	full: number;
	level: number;
	limb: number;
};
type Leaf = { on: number; turn: number; long: number; wide: number; bend: number; tone: number };
type Twig = {
	branch: number;
	mass: number;
	back: boolean;
	leaves: Leaf[];
	light: number;
	fresh: boolean;
	high: number;
	order: number;
};
type Mass = { x: number; y: number; r: number; depth: number; from: number; on: number; stem: number };
type Tree = { branches: Branch[]; twigs: Twig[]; masses: Mass[] };
type Limb = { on: number; to: P; lift: number; born: number };
type Spec = {
	wood: string;
	ramp: string[];
	fresh: string;
	trunk: P[];
	thick: number;
	thin: number;
	limbs: Limb[];
	/** Rounded masses of leaves, each on its own branch: [x, y, size, depth, limb, where on the limb]. */
	masses: [number, number, number, number, number, number][];
	twigs: number;
	behind: number;
	leaves: number;
	/** How far a leaf turns from its twig, how much it hangs, how long and wide it is, and how much it bends. */
	open: number;
	hang: number;
	long: number;
	wide: number;
	bend: number;
	/** How strongly the twigs droop. */ droop: number;
};
const TAU = Math.PI * 2,
	DOWN = Math.PI / 2;

/** The last limb of each tree carries the trunk on upward. */
const SPECS: Record<Kind, Spec> = {
	/* a broad dome on wide limbs, with long hanging leaves */
	mango: {
		wood: "#6b4b38",
		ramp: ["#143f30", "#1f5a3a", "#317845", "#4f9852", "#86bb66"],
		fresh: "#c67a58",
		trunk: [
			[0, 0],
			[-2, -40],
			[2, -78],
			[5, -112],
		],
		thick: 36,
		thin: 27,
		twigs: 13,
		behind: 6,
		leaves: 6,
		open: 0.5,
		hang: 0.42,
		long: 1,
		wide: 5.3,
		bend: 6.5,
		droop: 0.2,
		limbs: [
			{ on: 0.78, to: [-128, -86], lift: 22, born: 0.05 },
			{ on: 0.9, to: [132, -104], lift: 26, born: 0.09 },
			{ on: 0.97, to: [-72, -166], lift: 16, born: 0.17 },
			{ on: 1, to: [80, -186], lift: 18, born: 0.22 },
			{ on: 1, to: [-6, -226], lift: -24, born: -1 },
		],
		masses: [
			[-26, -222, 62, 0, 4, 0.3],
			[70, -232, 60, 0.05, 3, 0.35],
			[-122, -246, 62, 0.12, 2, 0.5],
			[140, -262, 60, 0.15, 3, 0.6],
			[14, -304, 60, 0.2, 4, 0.55],
			[-86, -334, 58, 0.35, 2, 1],
			[86, -348, 60, 0.38, 3, 1],
			[-2, -378, 58, 0.42, 4, 1],
			[-184, -196, 58, 0.5, 0, 1],
			[188, -218, 58, 0.52, 1, 1],
			[-148, -272, 50, 0.6, 2, 0.7],
			[152, -296, 48, 0.62, 3, 0.75],
			[-52, -286, 52, 0.75, 4, 0.6],
			[54, -290, 50, 0.8, 4, 0.7],
			[-114, -190, 54, 0.86, 0, 0.5],
			[118, -204, 54, 0.9, 1, 0.5],
			[4, -232, 48, 0.95, 4, 0.36],
		],
	},
	/* the rose apple stands taller than it is wide, its limbs reaching up, with broad leaves in pairs */
	jambu: {
		wood: "#a08770",
		ramp: ["#17594a", "#267458", "#41946a", "#6db57f", "#a9d795"],
		fresh: "#e59a8a",
		trunk: [
			[0, 0],
			[3, -45],
			[-3, -88],
			[1, -128],
		],
		thick: 27,
		thin: 20,
		twigs: 11,
		behind: 6,
		leaves: 7,
		open: 0.85,
		hang: 0.24,
		long: 0.86,
		wide: 6.6,
		bend: 3,
		droop: 0.12,
		limbs: [
			{ on: 0.84, to: [-84, -112], lift: 16, born: 0.06 },
			{ on: 0.92, to: [86, -126], lift: 18, born: 0.1 },
			{ on: 1, to: [-50, -198], lift: 12, born: 0.2 },
			{ on: 1, to: [54, -208], lift: 12, born: 0.25 },
			{ on: 1, to: [4, -268], lift: 12, born: -1 },
		],
		masses: [
			[-20, -236, 56, 0, 4, 0.25],
			[48, -250, 54, 0.05, 3, 0.3],
			[-78, -272, 54, 0.12, 2, 0.45],
			[86, -290, 54, 0.15, 3, 0.55],
			[0, -330, 56, 0.2, 4, 0.55],
			[-58, -362, 52, 0.35, 2, 1],
			[62, -376, 50, 0.38, 3, 1],
			[4, -426, 48, 0.45, 4, 1],
			[-120, -230, 52, 0.5, 0, 1],
			[122, -250, 52, 0.55, 1, 1],
			[-98, -316, 44, 0.62, 2, 0.75],
			[104, -332, 42, 0.65, 3, 0.8],
			[-28, -300, 46, 0.8, 4, 0.5],
			[34, -286, 46, 0.86, 4, 0.42],
			[-66, -218, 46, 0.9, 0, 0.5],
			[70, -226, 46, 0.94, 1, 0.5],
		],
	},
	/* the flame of the forest is small and crooked, with few leaves, each of three round leaflets */
	flame: {
		wood: "#8a7d6f",
		ramp: ["#35603a", "#4a7843", "#66944f", "#84ad5c", "#a9c873"],
		fresh: "#c9b06a",
		trunk: [
			[0, 0],
			[-10, -34],
			[8, -74],
			[-4, -112],
		],
		thick: 30,
		thin: 21,
		twigs: 10,
		behind: 3,
		leaves: 4,
		open: 0.7,
		hang: 0.25,
		long: 1,
		wide: 8,
		bend: 1,
		droop: 0.08,
		limbs: [
			{ on: 0.7, to: [-138, -62], lift: -20, born: 0.06 },
			{ on: 0.9, to: [142, -92], lift: 30, born: 0.1 },
			{ on: 1, to: [-82, -152], lift: -18, born: 0.2 },
			{ on: 1, to: [92, -170], lift: -16, born: 0.25 },
			{ on: 1, to: [10, -208], lift: 30, born: -1 },
		],
		masses: [
			[20, -232, 52, 0, 4, 0.4],
			[-60, -250, 54, 0.1, 2, 0.5],
			[92, -256, 54, 0.15, 3, 0.6],
			[-108, -290, 54, 0.35, 2, 1],
			[104, -314, 52, 0.38, 3, 1],
			[8, -352, 56, 0.42, 4, 1],
			[-190, -176, 50, 0.5, 0, 1],
			[196, -214, 52, 0.55, 1, 1],
			[-30, -300, 46, 0.75, 4, 0.7],
			[-114, -200, 46, 0.85, 0, 0.55],
			[122, -206, 48, 0.9, 1, 0.55],
		],
	},
	/* the bodhi spreads wide on a stout trunk, with heart-shaped leaves on long stalks */
	bodhi: {
		wood: "#9c8a76",
		ramp: ["#235842", "#37764a", "#57964f", "#7db35e", "#b0d384"],
		fresh: "#cf8f62",
		trunk: [
			[0, 0],
			[3, -34],
			[-3, -70],
			[0, -104],
		],
		thick: 46,
		thin: 35,
		twigs: 12,
		behind: 5,
		leaves: 5,
		open: 0.8,
		hang: 0.5,
		long: 0.78,
		wide: 9,
		bend: 2,
		droop: 0.12,
		limbs: [
			{ on: 0.8, to: [-158, -78], lift: 26, born: 0.05 },
			{ on: 0.88, to: [164, -92], lift: 28, born: 0.09 },
			{ on: 1, to: [-96, -178], lift: 18, born: 0.17 },
			{ on: 1, to: [104, -190], lift: 18, born: 0.22 },
			{ on: 1, to: [8, -248], lift: 18, born: -1 },
		],
		masses: [
			[-20, -226, 58, 0, 4, 0.3],
			[76, -236, 58, 0.05, 3, 0.35],
			[-126, -244, 58, 0.12, 2, 0.5],
			[146, -262, 58, 0.15, 3, 0.6],
			[8, -308, 60, 0.2, 4, 0.55],
			[-108, -332, 58, 0.35, 2, 1],
			[116, -348, 58, 0.38, 3, 1],
			[8, -398, 60, 0.42, 4, 1],
			[-214, -186, 56, 0.5, 0, 1],
			[220, -204, 56, 0.52, 1, 1],
			[-180, -266, 46, 0.6, 2, 0.75],
			[190, -286, 44, 0.62, 3, 0.8],
			[-52, -290, 50, 0.76, 4, 0.55],
			[62, -296, 48, 0.8, 4, 0.65],
			[-132, -186, 48, 0.88, 0, 0.55],
			[136, -200, 48, 0.9, 1, 0.55],
		],
	},
	/* the sal is tall and straight, with short limbs high on the trunk and broad light leaves */
	sal: {
		wood: "#7a5a44",
		ramp: ["#3f7440", "#5c9147", "#7dad50", "#9fc766", "#cbe08e"],
		fresh: "#d79a6a",
		trunk: [
			[0, 0],
			[1, -86],
			[-2, -176],
			[0, -262],
		],
		thick: 29,
		thin: 18,
		twigs: 12,
		behind: 6,
		leaves: 6,
		open: 0.75,
		hang: 0.34,
		long: 0.9,
		wide: 7.6,
		bend: 3,
		droop: 0.1,
		limbs: [
			{ on: 0.72, to: [-74, -58], lift: 12, born: 0.05 },
			{ on: 0.8, to: [76, -62], lift: 12, born: 0.1 },
			{ on: 0.94, to: [-58, -106], lift: 10, born: 0.2 },
			{ on: 1, to: [58, -104], lift: 10, born: 0.25 },
			{ on: 1, to: [2, -190], lift: 6, born: -1 },
		],
		masses: [
			[0, -268, 48, 0, 4, 0.2],
			[-44, -300, 46, 0.1, 2, 0.5],
			[46, -308, 46, 0.12, 3, 0.45],
			[0, -352, 50, 0.2, 4, 0.5],
			[-62, -364, 46, 0.35, 2, 1],
			[62, -376, 46, 0.38, 3, 1],
			[0, -416, 48, 0.42, 4, 0.8],
			[2, -464, 42, 0.48, 4, 1],
			[-82, -252, 46, 0.55, 0, 1],
			[84, -274, 46, 0.6, 1, 1],
			[-22, -318, 42, 0.8, 4, 0.35],
			[28, -330, 42, 0.84, 4, 0.42],
			[-44, -244, 38, 0.9, 0, 0.6],
			[44, -256, 38, 0.92, 1, 0.6],
		],
	},
	/* the karira is a low tangle of green twigs, and hardly has any leaves */
	karira: {
		wood: "#7a7455",
		ramp: ["#4b6a44", "#5f7f4a", "#789658", "#93ad69", "#b9ca8b"],
		fresh: "#b98a62",
		trunk: [
			[0, 0],
			[-4, -20],
			[5, -40],
			[0, -58],
		],
		thick: 27,
		thin: 20,
		twigs: 24,
		behind: 9,
		leaves: 4,
		open: 0.5,
		hang: 0.05,
		long: 0.34,
		wide: 1.8,
		bend: 0.5,
		droop: 0.02,
		limbs: [
			{ on: 0.7, to: [-128, -70], lift: 22, born: 0.05 },
			{ on: 0.85, to: [132, -78], lift: 22, born: 0.09 },
			{ on: 1, to: [-74, -132], lift: 12, born: 0.17 },
			{ on: 1, to: [80, -140], lift: 12, born: 0.22 },
			{ on: 1, to: [4, -176], lift: 14, born: -1 },
		],
		masses: [
			[-16, -140, 54, 0, 4, 0.35],
			[54, -150, 52, 0.05, 3, 0.4],
			[-74, -150, 52, 0.12, 2, 0.55],
			[4, -202, 54, 0.2, 4, 0.7],
			[-84, -214, 54, 0.35, 2, 1],
			[88, -222, 54, 0.38, 3, 1],
			[4, -258, 54, 0.42, 4, 1],
			[-160, -132, 52, 0.5, 0, 1],
			[166, -144, 52, 0.52, 1, 1],
			[-104, -120, 44, 0.86, 0, 0.6],
			[108, -128, 44, 0.9, 1, 0.6],
		],
	},
	/* the banyan is the widest, dark and heavy, and lets down roots that become trunks */
	banyan: {
		wood: "#83715f",
		ramp: ["#163c30", "#24563a", "#397048", "#578d54", "#8fb56c"],
		fresh: "#b9b765",
		trunk: [
			[0, 0],
			[-4, -30],
			[3, -60],
			[0, -90],
		],
		thick: 62,
		thin: 48,
		twigs: 12,
		behind: 6,
		leaves: 6,
		open: 0.75,
		hang: 0.25,
		long: 0.86,
		wide: 8.4,
		bend: 2,
		droop: 0.12,
		limbs: [
			{ on: 0.8, to: [-160, -84], lift: 30, born: 0.05 },
			{ on: 0.88, to: [164, -92], lift: 30, born: 0.09 },
			{ on: 1, to: [-97, -146], lift: 18, born: 0.17 },
			{ on: 1, to: [101, -154], lift: 18, born: 0.22 },
			{ on: 1, to: [2, -196], lift: 14, born: -1 },
		],
		masses: [
			[-19, -196, 60, 0, 4, 0.35],
			[61, -204, 60, 0.05, 3, 0.4],
			[-90, -210, 60, 0.12, 2, 0.55],
			[139, -232, 58, 0.15, 3, 0.7],
			[3, -270, 62, 0.2, 4, 0.7],
			[-110, -276, 60, 0.35, 2, 1],
			[113, -286, 60, 0.38, 3, 1],
			[2, -324, 60, 0.42, 4, 1],
			[-205, -178, 54, 0.5, 0, 1],
			[209, -186, 54, 0.52, 1, 1],
			[-165, -234, 50, 0.6, 2, 0.8],
			[174, -248, 46, 0.62, 3, 0.85],
			[-52, -250, 54, 0.76, 4, 0.6],
			[56, -256, 52, 0.8, 4, 0.7],
			[-130, -172, 50, 0.88, 0, 0.6],
			[134, -180, 50, 0.9, 1, 0.6],
		],
	},
	/* the rosewood is light and open, with small round leaves along thin twigs */
	simsapa: {
		wood: "#7d6350",
		ramp: ["#3c7141", "#568c48", "#76a854", "#9ac468", "#c9dd8f"],
		fresh: "#d8cf78",
		trunk: [
			[0, 0],
			[8, -44],
			[-4, -92],
			[4, -138],
		],
		thick: 25,
		thin: 18,
		twigs: 13,
		behind: 4,
		leaves: 6,
		open: 0.95,
		hang: 0.2,
		long: 0.52,
		wide: 6.8,
		bend: 0.6,
		droop: 0.16,
		limbs: [
			{ on: 0.8, to: [-104, -78], lift: 18, born: 0.06 },
			{ on: 0.9, to: [116, -98], lift: 20, born: 0.1 },
			{ on: 1, to: [-66, -168], lift: 14, born: 0.2 },
			{ on: 1, to: [72, -182], lift: 14, born: 0.25 },
			{ on: 1, to: [-6, -240], lift: -16, born: -1 },
		],
		masses: [
			[-14, -240, 50, 0, 4, 0.3],
			[62, -262, 52, 0.08, 3, 0.5],
			[-70, -276, 52, 0.12, 2, 0.6],
			[2, -326, 52, 0.2, 4, 0.65],
			[-72, -336, 50, 0.35, 2, 1],
			[84, -352, 50, 0.38, 3, 1],
			[-4, -410, 50, 0.42, 4, 1],
			[-140, -206, 50, 0.5, 0, 1],
			[154, -246, 50, 0.52, 1, 1],
			[-30, -292, 42, 0.78, 4, 0.5],
			[-78, -198, 40, 0.88, 0, 0.6],
			[84, -218, 40, 0.9, 1, 0.6],
		],
	},
};
/** The shorter way from one heading to another. */
const toward = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** A smooth line from (0, 0) to `to`, pulled toward `by` on the way. */
const bow = ([x, y]: P, [mx, my]: P, n = 10): P[] =>
	Array.from({ length: n + 1 }, (_, i) => {
		const t = i / n;
		return [2 * (1 - t) * t * mx + t * t * x, 2 * (1 - t) * t * my + t * t * y];
	});
const at = (line: P[], t: number): P => {
	const v = Math.max(0, Math.min(1, t)) * (line.length - 1),
		i = Math.min(line.length - 2, Math.floor(v)),
		k = v - i;
	return [line[i][0] * (1 - k) + line[i + 1][0] * k, line[i][1] * (1 - k) + line[i + 1][1] * k];
};
const heading = (line: P[], t: number) => {
	const a = at(line, t - 0.06),
		b = at(line, t + 0.06);
	return Math.atan2(b[1] - a[1], b[0] - a[0]);
};
/** A smooth line through a few points. */
function through(points: P[], n = 14): P[] {
	return Array.from({ length: n + 1 }, (_, s) => {
		const v = (s / n) * (points.length - 1),
			i = Math.min(points.length - 2, Math.floor(v)),
			t = v - i,
			p = (k: number) => points[Math.max(0, Math.min(points.length - 1, k))];
		return [0, 1].map((c) => {
			const [a, b, d, e] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]];
			return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
		}) as P;
	});
}
/** Points spread evenly in a mass. */
function spread(random: () => number, count: number, rx: number, ry: number, inner = 0): P[] {
	const out: P[] = [];
	for (let n = 0; n < count; n++) {
		let best: P = [0, 0],
			far = -1;
		for (let i = 0; i < 24; i++) {
			const a = random() * TAU,
				r = Math.sqrt(inner + (1 - inner) * random()),
				p: P = [Math.cos(a) * r * rx, Math.sin(a) * r * ry - ry * 0.1];
			const d = Math.min(1e6, ...out.map((o) => Math.hypot(o[0] - p[0], (o[1] - p[1]) * 1.2)));
			if (d > far) {
				far = d;
				best = p;
			}
		}
		out.push(best);
	}
	return out;
}
function build(kind: Kind, shape: number): Tree {
	const s = SPECS[kind],
		m1 = shape % 2 ? -1 : 1,
		random = rng(41 + shape * 16 + kind.length),
		branches: Branch[] = [],
		/** The first shape is as designed, and the others differ a little. */
		vary = (by: number) => (shape ? 1 + (random() - 0.5) * 2 * by : 1),
		twigs: Twig[] = [];
	/* where every branch starts in the grown tree */
	const start: P[] = [],
		tipOf = (i: number, t: number): P => {
			const [x, y] = at(branches[i].line, t);
			return [start[i][0] + x, start[i][1] + y];
		};
	const add = (b: Branch, from: P) => {
		start.push(from);
		return branches.push(b) - 1;
	};
	const widthAt = (i: number, t: number) => branches[i].thick + (branches[i].thin - branches[i].thick) * t;
	add(
		{
			parent: -1,
			on: 0,
			line: through(s.trunk.map(([x, y]): P => [x * m1, y])),
			thick: s.thick,
			thin: s.thin,
			born: -1,
			full: 0,
			level: 0,
			limb: -1,
		},
		[0, 0],
	);
	s.limbs.forEach((l, i) => {
		const to: P = [l.to[0] * m1 * vary(0.08), l.to[1] * vary(0.05)],
			long = Math.hypot(...to),
			side = (l.to[0] < 0 ? -1 : 1) * l.lift * m1;
		add(
			{
				parent: 0,
				on: l.on,
				line: bow(to, [to[0] / 2 + (to[1] / long) * side, to[1] / 2 - (to[0] / long) * side]),
				thick: s.thick * (l.born < 0 ? 0.6 : 0.47),
				thin: 4.6,
				born: l.born,
				full: l.born + 0.78,
				level: 1,
				limb: i,
			},
			tipOf(0, l.on),
		);
	});
	/** Where on `parents` a branch should leave to reach `end` at a slant, never straight out from the side. */
	const leave = (parents: number[], end: P, least: number): [number, number] => {
		let best: [number, number] = [parents[0], 1],
			cost = 1e9;
		for (const i of parents)
			for (let t = least; t <= 1.001; t += 0.08) {
				const [x, y] = tipOf(i, t),
					dx = end[0] - x,
					dy = end[1] - y,
					long = Math.hypot(dx, dy),
					slant = Math.abs(toward(heading(branches[i].line, t), Math.atan2(dy, dx)));
				const c = long + Math.max(0, slant - 0.75) * 46 + (long < 12 ? 40 : 0);
				if (c < cost) {
					cost = c;
					best = [i, Math.min(1, t)];
				}
			}
		return best;
	};
	/** It sets out in the direction of its parent and bends away, and thin ones come over under their own weight. */
	const link = (
		parent: number,
		on: number,
		end: P,
		thick: number,
		thin: number,
		born: number,
		long: number,
		level: number,
		droop: number,
	) => {
		const from = tipOf(parent, on),
			d: P = [end[0] - from[0], end[1] - from[1]],
			far = Math.hypot(...d),
			h = heading(branches[parent].line, on);
		const c: P = [
				d[0] * 0.27 + Math.cos(h) * far * 0.25,
				d[1] * 0.27 + Math.sin(h) * far * 0.25 - far * droop,
			],
			wide = Math.min(thick, widthAt(parent, on) * 0.86);
		return add(
			{
				parent,
				on,
				line: bow(d, c, level > 2 ? 8 : 10),
				thick: wide,
				thin: Math.min(thin, wide),
				born,
				full: born + long,
				level,
				limb: branches[parent].limb,
			},
			from,
		);
	};
	const masses = s.masses.map(([x, y, r, depth, limb, on]): Mass => ({
		x: x * m1 * vary(0.12),
		y: y * vary(0.05),
		r: r * vary(0.08),
		depth,
		from: limb + 1,
		on,
		stem: 0,
	}));
	masses.forEach((m, n) => {
		const limb = branches[m.from],
			tip = m.on === 1,
			lead = limb.born < 0;
		/* a limb always carries leaves at its tip; the other branches come out behind it as it lengthens */
		const born = lead
			? tip
				? -0.3
				: 0.62 * m.on - 0.26
			: tip
				? limb.born - 0.04
				: limb.born + 0.16 + 0.12 * (n % 3);
		m.stem = link(m.from, m.on, [m.x, m.y + m.r * 0.22], tip ? 5 : 7, 3, born, 0.34, 2, 0.06);
		const shoots = spread(random, 5, m.r * 0.62, m.r * 0.46, 0.35).map((p, i) => {
			const end: P = [m.x + p[0], m.y + p[1]],
				[, on] = leave([m.stem], end, 0.25);
			return link(m.stem, on, end, 3.6, 1.9, born + 0.05 + 0.03 * i, 0.26, 3, 0.07);
		});
		const twig = (p: P, back: boolean, order: number) => {
			const end: P = [m.x + p[0], m.y + p[1]],
				[near, on] = leave(shoots, end, 0.35);
			const from = born + 0.06 + (lead && !tip ? 0.3 : 0.4) * random(),
				id = link(near, on, end, 2.2, 1.2, from, 0.22, 4, s.droop),
				line = branches[id].line;
			const lean = (p[0] / m.r) * -0.35 + (random() - 0.5) * 0.25,
				count = back ? Math.max(3, s.leaves - 1) : s.leaves;
			const leaves = Array.from({ length: count }, (_, j): Leaf => {
				const end = j === count - 1,
					side = j % 2 ? 1 : -1;
				/* rose apple leaves sit in pairs; the others are set one after another, closer toward the tip */
				const step =
					kind === "jambu"
						? Math.floor((count - 1 - j + 1) / 2) * 2
						: count - 1 - j + (end ? 0 : (random() - 0.5) * 0.6);
				const t = 1 - (step / count) ** 1.1 * 0.86,
					h = heading(line, t),
					loose = h + (end ? 0 : side * (s.open + random() * (kind === "mango" ? 0.75 : 0.3))),
					turn =
						loose + toward(loose, DOWN + lean) * (s.hang + 0.3 * random() * (kind === "mango" ? 1 : 0.6));
				return {
					on: t,
					turn,
					long: (24 + 11 * t) * s.long * (0.74 + random() * 0.46),
					wide: s.wide * (1 + random() * 0.22),
					bend: s.bend * Math.sign(toward(turn, DOWN) || 1),
					tone: random(),
				};
			});
			const up = -p[1] / m.r,
				left = -p[0] / m.r;
			twigs.push({
				branch: id,
				mass: n,
				back,
				leaves,
				high: up,
				order,
				fresh: false,
				light:
					0.34 +
					0.46 * up +
					0.16 * left +
					0.2 * ((-end[1] - 170) / 250) +
					0.1 * m.depth -
					end[0] / 2600 +
					(random() - 0.5) * 0.08,
			});
		};
		spread(random, s.behind, m.r * 0.6, m.r * 0.42).forEach((p, i) => {
			twig([p[0], p[1] + m.r * 0.06], true, i);
		});
		spread(random, s.twigs, m.r * 0.98, m.r * 0.72).forEach((p, i) => {
			twig(p, false, i);
		});
	});
	const young = twigs.filter((w) => !w.back && masses[w.mass].depth > 0.25 && w.light > 0.5);
	for (let i = 0; i < 5; i++)
		if (young.length) young[Math.floor(((i + 0.5) / 5) * young.length)].fresh = true;
	/* leaves higher on a mass lie over the lower ones */
	twigs.sort((p, q) => p.high - q.high);
	return { branches, twigs, masses };
}
const made = new Map<string, Tree>();

function wood(g: Ctx, line: P[], t0: number, t1: number, color: string): void {
	const n = line.length - 1,
		left: P[] = [],
		right: P[] = [];
	for (let i = 0; i <= n; i++) {
		const a = heading(line, i / n),
			w = (t0 + (t1 - t0) * (i / n)) / 2;
		left.push([line[i][0] + Math.sin(a) * w, line[i][1] - Math.cos(a) * w]);
		right.push([line[i][0] - Math.sin(a) * w, line[i][1] + Math.cos(a) * w]);
	}
	g.fillStyle = color;
	g.beginPath();
	for (const p of [...left, ...right.reverse()]) g.lineTo(...p);
	g.fill();
	g.beginPath();
	g.arc(line[n][0], line[n][1], t1 / 2, 0, TAU);
	g.fill();
}
/** One leaf from its stalk at (x, y): smooth, widest in the middle, bending a little, with a lit half and a midrib. */
function leaf(
	g: Ctx,
	x: number,
	y: number,
	turn: number,
	long: number,
	wide: number,
	bend: number,
	base: string,
	plain: boolean,
): void {
	const mid = bend * 0.35;
	g.save();
	g.translate(x, y);
	g.rotate(turn);
	g.fillStyle = base;
	g.beginPath();
	g.moveTo(0, 0);
	g.bezierCurveTo(long * 0.22, -wide + mid * 0.3, long * 0.66, -wide * 0.9 + mid, long, bend);
	g.bezierCurveTo(long * 0.7, wide * 0.9 + mid, long * 0.24, wide + mid * 0.3, 0, 0);
	g.fill();
	if (!plain) {
		const up = Math.cos(turn) > 0 ? -1 : 1;
		g.fillStyle = blend(base, "#eef0a4", 0.17);
		g.beginPath();
		g.moveTo(0, 0);
		g.bezierCurveTo(long * 0.22, up * wide + mid * 0.3, long * 0.66, up * wide * 0.9 + mid, long, bend);
		g.quadraticCurveTo(long * 0.5, mid * 0.5, 0, 0);
		g.fill();
		g.strokeStyle = blend(base, "#f2f3b8", 0.42);
		g.lineWidth = 0.9;
		g.lineCap = "round";
		g.beginPath();
		g.moveTo(0, 0);
		g.quadraticCurveTo(long * 0.5, mid * 0.5, long * 0.92, bend * 0.9);
		g.stroke();
	}
	g.restore();
}
/** A heart on a thin stalk, running out into a long tip. */
function heart(g: Ctx, x: number, y: number, l: Leaf, k: number, base: string, plain: boolean): void {
	const long = l.long * k * 0.92,
		wide = l.wide * k * 1.25,
		stalk = 6 * k,
		half = (up: number) => {
			g.moveTo(long * 0.08, 0);
			g.bezierCurveTo(-long * 0.12, up * wide * 0.7, long * 0.1, up * wide * 1.35, long * 0.36, up * wide);
			g.bezierCurveTo(long * 0.62, up * wide * 0.66, long * 0.68, up * wide * 0.12, long * 1.12, 0);
		};
	g.save();
	g.translate(x, y);
	g.rotate(l.turn);
	g.strokeStyle = base;
	g.lineWidth = 1.1;
	g.beginPath();
	g.moveTo(0, 0);
	g.lineTo(stalk + long * 0.1, 0);
	g.stroke();
	g.translate(stalk, 0);
	g.fillStyle = base;
	for (const up of [-1, 1]) {
		if (up > 0 && !plain) g.fillStyle = blend(base, "#eef0a4", 0.2);
		g.beginPath();
		half(Math.cos(l.turn) > 0 ? -up : up);
		g.fill();
	}
	g.restore();
}
/** Three round leaflets on one stalk. */
function trio(g: Ctx, x: number, y: number, l: Leaf, k: number, base: string, plain: boolean): void {
	const stalk = 7 * k,
		sx = x + Math.cos(l.turn) * stalk,
		sy = y + Math.sin(l.turn) * stalk;
	g.strokeStyle = base;
	g.lineWidth = 1.4;
	g.beginPath();
	g.moveTo(x, y);
	g.lineTo(sx, sy);
	g.stroke();
	for (const [side, size] of [
		[-1.35, 0.86],
		[1.35, 0.86],
		[0, 1],
	]) {
		const r = 8.6 * k * size * (0.85 + l.tone * 0.3),
			a = l.turn + side,
			up = Math.cos(a) > 0 ? -1 : 1;
		g.save();
		g.translate(sx, sy);
		g.rotate(a);
		g.fillStyle = base;
		g.beginPath();
		g.moveTo(0, 0);
		g.bezierCurveTo(r * 0.3, -r * 1.15, r * 1.9, -r * 1.05, r * 1.85, 0);
		g.bezierCurveTo(r * 1.9, r * 1.05, r * 0.3, r * 1.15, 0, 0);
		g.fill();
		if (!plain) {
			g.fillStyle = blend(base, "#eef0a4", 0.2);
			g.beginPath();
			g.moveTo(0, 0);
			g.bezierCurveTo(r * 0.3, up * r * 1.15, r * 1.9, up * r * 1.05, r * 1.85, 0);
			g.closePath();
			g.fill();
		}
		g.restore();
	}
}
type Spray = {
	long: number;
	lean: number;
	bow: number;
	sides: { on: number; turn: number; long: number }[];
	flowers: { side: number; on: number; off: number; r: number; tone: number }[];
	sets: number;
};
const sprays = new Map<number, Spray>();
/** The shape of one flower spray: a stalk with side stalks, longest at the foot, and tiny flowers all along them. */
function sprayOf(seed: number): Spray {
	const known = sprays.get(seed);
	if (known) return known;
	const random = rng(seed * 7 + 11),
		sides = Array.from({ length: 10 }, (_, i) => {
			const on = 0.2 + 0.075 * i + random() * 0.03;
			return {
				on,
				turn: (i % 2 ? 1 : -1) * (0.72 + random() * 0.45),
				long: (1.06 - on) * (0.5 + random() * 0.16),
			};
		});
	const flowers = Array.from({ length: 100 }, (_, i) => {
		const side = i % 12 > 9 ? -1 : Math.floor(random() * 10);
		return {
			side,
			on: side < 0 ? 0.55 + random() * 0.47 : 0.3 + random() * 0.76,
			off: (random() - 0.5) * 7,
			r: 1 + random() * 0.65,
			tone: random(),
		};
	});
	const made = {
		long: 40 + random() * 12,
		lean: (random() - 0.5) * 0.5,
		bow: (random() - 0.5) * 0.3,
		sides,
		flowers,
		sets: random(),
	};
	sprays.set(seed, made);
	return made;
}
/** A mango where it hangs: long and narrow while it is small and green, then full, then golden. */
function mango(g: Ctx, x: number, y: number, size: number, ripe: number, tilt: number): void {
	const body = blend("#79a548", "#eda337", ripe),
		shade = blend("#557f35", "#d4782a", ripe),
		light = blend("#b5cf78", "#fbdc93", ripe),
		wide = 0.72 + 0.28 * size;
	g.save();
	g.translate(x, y);
	g.rotate(tilt);
	g.scale(size * 1.5, size * 1.5);
	oval(g, 0.5, 9, 7.8 * wide, 10.2, shade, 0.22);
	oval(g, -0.4, 8, 6.8 * wide, 9.2, body, 0.22);
	oval(g, -2.6 * wide, 4.6, 2, 3.4, light, 0.22);
	g.restore();
}
/** What one twig bears. `bloom` opens the spray. `crop` then carries it on: flowers fall, small green mangoes set, the stalk bends under them, they fill out, and at last turn golden. */
function bear(g: Ctx, seed: number, out: number, bloom: number, crop: number): void {
	const s = sprayOf(seed),
		up = Math.max(bloom, ease(crop / 0.12)),
		heavy = ease((crop - 0.1) / 0.5),
		sets = s.sets < 0.62;
	const stay = sets ? 1 : 1 - ease((crop - 0.18) / 0.25);
	if (up < 0.03 || stay < 0.03) return;
	const first = -Math.PI / 2 + out * 0.75 + s.lean,
		turn = first + toward(first, DOWN + out * 0.12) * heavy * 0.94,
		long = s.long * up * stay * (1 - 0.42 * heavy);
	const tip: P = [Math.cos(turn) * long, Math.sin(turn) * long],
		spine = bow(
			tip,
			[Math.cos(first) * long * (0.45 + 0.1 * heavy), Math.sin(first) * long * (0.45 - 0.2 * heavy)],
			8,
		);
	const rest = 1 - ease((crop - 0.1) / 0.26),
		flowering = bloom * (1 - ease((crop - 0.02) / 0.28));
	g.strokeStyle = blend("#b9574c", "#7f8a4c", heavy);
	g.lineCap = "round";
	g.lineWidth = 1.7 + 0.5 * heavy;
	g.beginPath();
	spine.forEach(([x, y]) => g.lineTo(x, y));
	g.stroke();
	const ends = s.sides.map((b): [P, P] => {
		const from = at(spine, b.on),
			h = heading(spine, b.on) + b.turn,
			l = b.long * long * rest * ease(up * 1.5 - b.on * 0.5);
		return [from, [from[0] + Math.cos(h) * l, from[1] + Math.sin(h) * l]];
	});
	if (rest > 0.03) {
		g.lineWidth = 1.05;
		g.beginPath();
		for (const [a, b] of ends) {
			g.moveTo(...a);
			g.lineTo(...b);
		}
		g.stroke();
	}
	if (flowering > 0.02)
		for (const [color, from, to] of [
			["#eec27c", 0, 0.22],
			["#f0b5a0", 0.22, 0.36],
			["#fbeebc", 0.36, 1],
		] as const) {
			g.fillStyle = color;
			g.beginPath();
			s.flowers.forEach((f, i) => {
				if (f.tone < from || f.tone >= to) return;
				const k = Math.max(0, Math.min(1, flowering * 2.2 - (i / s.flowers.length) * 1.2));
				if (!k) return;
				const [a, b] = f.side < 0 ? [spine[0], tip] : ends[f.side],
					on =
						f.side < 0
							? at(spine, Math.min(1, f.on))
							: [a[0] + (b[0] - a[0]) * f.on, a[1] + (b[1] - a[1]) * f.on],
					x = on[0] + f.off * 0.5 * up,
					y = on[1] + f.off * (i % 2 ? 0.45 : -0.45) * up,
					r = f.r * k;
				g.moveTo(x + r, y);
				g.arc(x, y, r, 0, TAU);
			});
			g.fill();
		}
	const set = ease((crop - 0.03) / 0.13);
	if (!set) return;
	/* many set, and most of them drop while they are small */
	const few = set * (1 - ease((crop - 0.3) / 0.22));
	if (few > 0.03)
		for (const i of [1, 4, 6, 9]) {
			const [x, y] = ends[i][1];
			mango(g, x, y, 0.23 * few, 0, 0);
		}
	if (!sets) return;
	const size = set * (0.24 + 0.76 * ease((crop - 0.12) / 0.6)),
		ripe = ease((crop - 0.72) / 0.28);
	if (s.sets < 0.12) {
		const [x, y] = at(spine, 0.62);
		mango(g, x + (out < 0 ? 5 : -5) * size, y, size * 0.84, ripe * 0.9, 0.12);
	}
	mango(g, tip[0], tip[1], size, ripe, out * -0.08);
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const STEM = "#5d8a4c";
const BROAD = "M0 0 C2 -7 13 -8.6 20 0 C13 8.6 2 7 0 0 Z",
	BROAD_LIT = "M0 0 C2 -7 13 -8.6 20 0 C13 -1.1 6 -1.1 0 0 Z";
const ease = (v: number) => {
	const c = clamp(v);
	return c * c * (3 - 2 * c);
};
const blends = new Map<string, string>();
/** Between two colours. There are thousands of leaves in a tree, so a colour is worked out once. */
const blend = (a: string, b: string, k: number): string => {
	const step = Math.round(k * 48);
	const key = a + b + step;
	const hit = blends.get(key);
	if (hit) return hit;
	const mix = (p: number) => {
		const [from, to] = [a, b].map((hex) => parseInt(hex.slice(p, p + 2), 16));
		return Math.round(from + ((to - from) * step) / 48)
			.toString(16)
			.padStart(2, "0");
	};
	const color = `#${mix(1)}${mix(3)}${mix(5)}`;
	blends.set(key, color);
	return color;
};
/** The bare soil around a young tree. The grass closes over it as `k` goes from 1 to 0. */
function soilOn(g: Ctx, k: number): void {
	oval(g, 196, 250, 26 * k, 6.4 * k, "#8f6f4b");
	oval(g, 196 - 1.5 * k, 250 - 1.8 * k, 19 * k, 4.2 * k, "#a98660");
}
/** A seedling's stem and its leaves in three pairs. The young tree keeps them while `old` goes from 0 to 1: they climb with the stem and shrink away one by one, as its own leaves open. */
function seedling(g: Ctx, k: number, old = 0, tall = 0): void {
	if (k <= 0) return;
	const h = tall || 49 * ease(k * 1.15);
	if (!old) {
		g.lineCap = "round";
		g.strokeStyle = STEM;
		g.lineWidth = 2.8;
		g.beginPath();
		g.moveTo(196, 249);
		g.quadraticCurveTo(195, 249 - h * 0.5, 196.5, 249 - h);
		g.stroke();
	}
	const blade = (up: number, turn: number, long: number, base: string, lit: string) => {
		const open = ease((k - up * 0.55) / 0.38) * (1 - ease((old - up * 0.45) / 0.55));
		if (open < 0.02) return;
		g.save();
		g.translate(196, 249 - h * (0.4 + 0.6 * up));
		g.rotate(turn);
		g.scale((long / 30) * open, (long / 30) * open);
		g.fillStyle = base;
		g.fill(new Path2D("M0 0 C6 -10 22 -10 32 0 C22 8 6 7 0 0 Z"));
		g.fillStyle = lit;
		g.fill(new Path2D("M0 0 C6 -10 22 -10 32 0 C20 -2 10 -2 0 0 Z"));
		g.strokeStyle = "rgba(240,250,215,.55)";
		g.lineWidth = 0.9;
		g.beginPath();
		g.moveTo(1, 0);
		g.lineTo(29, 0);
		for (const v of [8, 14, 20]) {
			g.moveTo(v, 0);
			g.lineTo(v + 4, -4.5);
			g.moveTo(v, 0);
			g.lineTo(v + 4, 4);
		}
		g.stroke();
		g.restore();
	};
	blade(0, -0.35, 24, "#3f7d4a", "#5b9c56");
	blade(0, Math.PI + 0.3, 25, "#3a7446", "#549351");
	blade(0.5, -0.6, 31, "#4c8f50", "#74b562");
	blade(0.5, Math.PI + 0.55, 32, "#458549", "#69aa5b");
	blade(1, -1.15, 25, "#6fae58", "#a1cf78");
	blade(1, Math.PI + 1.2, 22, "#b27a50", "#d39a69");
}
function panicle(g: Ctx, kind: Kind, k: number, seed: number): void {
	const random = rng(seed + 9);
	g.save();
	g.scale(k, k);
	if (kind === "jambu") {
		for (const [x, y] of [
			[-7, 2],
			[7, 1],
			[0, -6],
		]) {
			g.strokeStyle = "#fffdf0";
			g.lineWidth = 1.5;
			g.lineCap = "round";
			g.beginPath();
			for (let i = 0; i < 12; i++) {
				const a = (i / 12) * TAU;
				g.moveTo(x, y);
				g.lineTo(x + Math.cos(a) * 7.2, y + Math.sin(a) * 6.6);
			}
			g.stroke();
			dot(g, x, y, 2.6, "#f0cf7a");
		}
	} else if (kind === "sal") {
		/* small cream stars along a loose spray */
		g.strokeStyle = "#a9a35c";
		g.lineWidth = 1.2;
		g.beginPath();
		g.moveTo(0, 6);
		g.quadraticCurveTo(2, -6, 0, -20);
		g.stroke();
		for (let i = 0; i < 13; i++) {
			const y = 4 - i * 2,
				x = (i % 2 ? 1 : -1) * (9 - i * 0.55) * (0.6 + random() * 0.5);
			dot(g, x, y, 2.5, i % 3 ? "#fff1bf" : "#f3dc92");
			dot(g, x, y, 0.9, "#dca63a");
		}
	} else if (kind === "simsapa") {
		for (let i = 0; i < 12; i++)
			oval(g, (random() - 0.5) * 20, 6 - i * 1.7, 2.3, 1.7, i % 3 ? "#fbf3dc" : "#ecd3a8", random() * 3);
	} else if (kind === "karira") {
		/* four brick-red petals, the upper one hooded, and long stamens */
		for (const [x, y, k] of [
			[-5, 0, 1],
			[6, -5, 0.8],
		]) {
			for (const turn of [-2.4, -0.8, 0.7, 2.3])
				oval(
					g,
					x + Math.cos(turn) * 4 * k,
					y + Math.sin(turn) * 4 * k,
					4.4 * k,
					2.5 * k,
					turn < 0 ? "#d9583a" : "#b93d29",
					turn,
				);
			g.strokeStyle = "#f3c9a0";
			g.lineWidth = 0.8;
			g.beginPath();
			for (const turn of [-0.5, 0, 0.5]) {
				g.moveTo(x, y);
				g.lineTo(x + 8 * k, y + turn * 8 * k);
			}
			g.stroke();
		}
	} else {
		for (let i = 0; i < 7; i++) {
			const a = -2.7 + i * 0.38,
				x = Math.cos(a) * 9,
				y = Math.sin(a) * 9 + 3;
			g.save();
			g.translate(x, y);
			g.rotate(a + 0.5);
			g.fillStyle = "#d8481f";
			g.fill(new Path2D(BROAD));
			g.scale(0.94, 0.8);
			g.fillStyle = i % 2 ? "#f58a3c" : "#ef6a2c";
			g.fill(new Path2D(BROAD_LIT));
			g.restore();
		}
		oval(g, 0, 5, 6, 2.6, "#6b3a26");
	}
	g.restore();
}
/** What hangs from one twig: small and green at first, then its own colour. */
function fruitOn(g: Ctx, kind: Kind, k: number, ripe: number): void {
	const color = (green: string, own: string) => blend(green, own, ripe);
	g.save();
	g.scale(k, k);
	if (kind === "jambu")
		for (const [x, y] of [
			[-6, 9],
			[6, 11],
		]) {
			oval(g, x, y, 5.6, 7.4, color("#6d9a4c", "#cf5574"));
			oval(g, x - 1, y - 0.6, 4.4, 6, color("#94b968", "#e98199"));
			oval(g, x, y + 6, 3.2, 2, color("#c2d79a", "#f7c8cd"));
		}
	else if (kind === "bodhi" || kind === "banyan" || kind === "karira") {
		/* figs sit in pairs at the leaves, and the karira's berries look much the same */
		const [shade, body] = {
			bodhi: ["#6d2c48", "#96455f"],
			banyan: ["#a83324", "#d0523a"],
			karira: ["#b04a48", "#d97a6c"],
		}[kind];
		for (const [x, y] of [
			[-4.6, 3],
			[4.6, 4],
		]) {
			dot(g, x, y, 4.6, color("#a3ad55", shade));
			dot(g, x - 0.8, y - 0.8, 3.4, color("#e3e5a0", body));
		}
	} else if (kind === "sal")
		/* a nut with long wings that will carry it off */
		for (const turn of [-0.75, -0.35, 0, 0.35, 0.75])
			oval(
				g,
				turn * 11,
				9 - Math.abs(turn) * 5,
				2.4,
				8.5,
				color("#a9c56c", Math.abs(turn) === 0.35 ? "#d98f5c" : "#c4714a"),
				-turn,
			);
	else if (kind === "simsapa")
		for (const turn of [-0.4, 0, 0.35])
			oval(g, turn * 18, 12, 2.2, 10, color("#a8c26c", turn ? "#c0a066" : "#a98650"), -turn * 0.7);
	/* the flame's flat silky pods, with one seed at the end */ else
		for (const [x, turn] of [
			[-4, 0.2],
			[5, -0.12],
		]) {
			oval(g, x, 13, 3.6, 12, color("#9db46a", "#b59058"), turn);
			dot(g, x - turn * 8, 20, 2.4, color("#7f9a50", "#7d5c36"));
		}
	g.restore();
}
/**
 * One side of a full-grown trunk, from the ground up to where the crown begins: -1 left, 1 right. In the units the
 * tree is drawn in, with its foot at (0, 0), and the way out over its roots as `trunk` in drawBranching paints them.
 */
export function trunkSide(kind: Kind, shape: number, side: -1 | 1): P[] {
	const { trunk, thick, thin } = SPECS[kind];
	const line = through(trunk.map(([x, y]): P => [shape % 2 ? -x : x, y]));
	const last = line.length - 1;
	const f = 0.47 * thick;
	const [from, by, to]: P[] = [
		[side * f * 1.8, 3],
		[side * f * 0.95, -f * 0.5],
		[line[4][0] + side * f * 0.9, line[4][1]],
	];
	const roots = Array.from({ length: 6 }, (_, i): P => {
		const t = i / 6;
		return [0, 1].map((c) => (1 - t) ** 2 * from[c] + 2 * (1 - t) * t * by[c] + t * t * to[c]) as P;
	});
	const up = line.slice(4).map(([x, y], i): P => {
		const part = (i + 4) / last;
		return [x + (side * (thick + (thin - thick) * part)) / 2, y];
	});
	return [...roots, ...up];
}

/** Foot at (0, 0), about 430 high when grown. `a` runs from the seed in the ground (0) over the seedling (0.1) to the full tree (1). */
export function drawBranching(
	g: Ctx,
	kind: Kind,
	{ a, bloom = 0, fruit = 0, torn = 0, shape = 0 }: Moment,
): void {
	const s = SPECS[kind],
		soil = 1 - ease((a - 0.14) / 0.2);
	const small = (draw: () => void) => {
		g.save();
		g.scale(2, 2);
		g.translate(-196, -250);
		draw();
		g.restore();
	};
	if (soil > 0) small(() => soilOn(g, soil));
	if (a <= 0.1) {
		small(() => seedling(g, a / 0.1));
		return;
	}
	const key = kind + shape,
		tree = made.get(key) ?? build(kind, shape);
	made.set(key, tree);
	const { branches, twigs, masses } = tree;
	const size = 0.3 + 0.7 * a,
		thick = 0.09 + 0.91 * a,
		tone = (l: number) => {
			const v = Math.max(0, Math.min(0.999, l)) * 4,
				i = Math.floor(v);
			return blend(s.ramp[i], s.ramp[i + 1], v - i);
		};
	/* the elephant breaks the lower limb on the right; what it carried is gone until it has grown again */
	const hurt = shape % 2 ? 0 : 1,
		broken = (b: Branch) => torn > 0 && b.limb === hurt && b.level > 0;
	const reach = branches.map((b) => {
		const grown =
			b.level === 0
				? size
				: ease((a - b.born) / (b.full - b.born)) *
					(b.level > 2 ? 0.5 + 0.5 * a : b.born === -1 ? 0.1 + 0.9 * a : size);
		return broken(b) ? grown * (b.level === 1 ? 1 - 0.66 * torn : 1 - ease(torn * 1.4)) : grown;
	});
	/* where each branch is now */
	const lines: P[][] = [];
	branches.forEach((b, i) => {
		const [x, y]: P = b.parent < 0 ? [0, 0] : at(lines[b.parent], b.on);
		lines.push(b.line.map(([dx, dy]): P => [x + dx * reach[i], y + dy * reach[i]]));
	});
	const green = 1 - ease((a - 0.1) / 0.35),
		bark = blend(s.wood, "#5d8a4c", green),
		dark = blend(bark, "#1c100c", 0.32),
		lit = blend(bark, "#ffe0b0", 0.24),
		twigBark = blend(bark, "#4f7a45", 0.35);
	const draw = (i: number, color: string, k = 1, dx = 0) => {
		const b = branches[i];
		if (reach[i] > 0.03)
			wood(
				g,
				dx ? lines[i].map(([x, y]): P => [x + dx, y]) : lines[i],
				Math.max(1, b.thick * thick) * k,
				Math.max(0.9, b.thin * thick) * k,
				color,
			);
	};
	/* the flame of the forest flowers on bare twigs */
	const leafy = ease((a - 0.1) / 0.07) * (kind === "flame" ? 1 - 0.75 * bloom * (1 - ease(fruit / 0.6)) : 1);
	const foliage = (w: Twig) => {
		const line = lines[w.branch],
			k = Math.min(1, reach[w.branch] * 1.25) * leafy * (0.8 + 0.2 * a);
		if (k < 0.14) return;
		const own = w.fresh ? blend(s.fresh, tone(w.light), 0.12) : tone(w.light),
			shade = blend(s.ramp[0], s.ramp[1], 0.1 + 0.35 * masses[w.mass].depth);
		for (const l of w.leaves) {
			const [x, y] = at(line, l.on),
				base = w.back
					? shade
					: blend(own, l.tone < 0.5 ? "#12382c" : "#b2d67c", Math.abs(l.tone - 0.5) * 0.34);
			if (kind === "flame") trio(g, x, y, l, k, base, w.back);
			else if (kind === "bodhi") heart(g, x, y, l, k, base, w.back);
			else leaf(g, x, y, l.turn, l.long * k, l.wide * k, l.bend * k, base, w.back);
		}
	};
	const trunk = () => {
		const f = 0.47 * s.thick * thick,
			l = lines[0];
		for (let i = 1; i <= s.limbs.length; i++) {
			draw(i, dark);
			draw(i, bark, 0.72, -1.4 * thick);
		}
		draw(0, bark);
		g.fillStyle = bark;
		g.beginPath();
		g.moveTo(-f * 1.75, 3 * thick);
		g.quadraticCurveTo(-f * 0.95, -f * 0.5, l[4][0] - f * 0.9, l[4][1]);
		g.lineTo(l[4][0] + f * 0.9, l[4][1]);
		g.quadraticCurveTo(f * 0.95, -f * 0.5, f * 1.8, 3 * thick);
		g.quadraticCurveTo(f * 0.8, -1, f * 0.2, 4 * thick);
		g.quadraticCurveTo(-f * 0.7, 0, -f * 1.75, 3 * thick);
		g.fill();
		/* shade on one side and light on the other, both running out before the limbs begin */
		const strip = (dx: number, w: number, c: string) =>
			wood(
				g,
				l.map(([x, y], i): P => [x + dx * s.thick * (1 - 0.25 * (i / (l.length - 1))) * thick, y * 0.97]),
				w * s.thick * thick,
				0.4,
				c,
			);
		strip(0.33, 0.3, dark);
		strip(-0.32, 0.14, lit);
		if (torn > 0.05) {
			const b = lines[1 + hurt],
				[x, y] = b[b.length - 1],
				r = s.thick * 0.17 * thick * Math.min(1, torn * 3);
			dot(g, x, y, r, dark);
			dot(g, x, y, r * 0.72, "#e3c59a");
		}
	};
	/* the banyan's roots come down from its long limbs, and the oldest have become trunks */
	const roots = () => {
		const down = ease((a - 0.45) / 0.55);
		if (!down) return;
		for (const [limb, on, wide, reachDown] of [
			[1, 0.5, 5, 1],
			[1, 0.68, 12, 1],
			[1, 0.82, 3, 0.55],
			[1, 0.95, 4, 0.8],
			[1, 0.38, 2.4, 0.5],
			[2, 0.46, 4, 0.7],
			[2, 0.64, 13, 1],
			[2, 0.78, 3, 0.5],
			[2, 0.93, 6, 1],
			[2, 0.34, 2.4, 0.45],
		] as const) {
			if (broken(branches[limb])) continue;
			const [x, y] = at(lines[limb], on),
				long = -y * reachDown * (wide > 10 ? Math.min(1, down * 1.2) : down);
			wood(
				g,
				bow([(on * 10 - 6) * down, long], [3, long / 2]).map(([dx, dy]): P => [x + dx, y + dy]),
				wide * 0.8 * thick,
				wide * thick * (reachDown < 1 ? 0.4 : 1.15),
				wide > 5 ? bark : dark,
			);
		}
	};
	const one = (m: Mass, i: number) => {
		const own = twigs.filter((w) => w.mass === i);
		for (const w of own) if (w.back) foliage(w);
		draw(m.stem, blend(bark, dark, 0.35));
		branches.forEach((b, n) => {
			if (b.level === 3 && b.parent === m.stem) draw(n, blend(bark, dark, 0.2));
		});
		for (const w of own) if (!w.back) draw(w.branch, twigBark);
		for (const w of own) if (!w.back) foliage(w);
		for (const w of own) {
			const k = Math.min(1, reach[w.branch] * 1.25);
			if (w.back || k < 0.2) continue;
			const late = (v: number) => ease(v * 1.6 - (w.order / s.twigs) * 0.6) * k,
				line = lines[w.branch],
				[x, y] = at(line, 1);
			if (kind === "mango") {
				/* flowers and fruit come from the same twigs, so the one can be followed into the other */
				if (w.order % 4 !== 0 || w.high < -0.62 || (w.high < -0.1 && x < -150)) continue;
				const rank = ((w.order * 5 + i * 3) % 11) / 10,
					open = ease(bloom * 1.6 - rank * 0.6),
					crop = Math.max(0, Math.min(1, fruit * 1.3 - rank * 0.3));
				g.save();
				g.translate(x, y);
				g.scale(k, k);
				bear(g, w.order + i * 20, Math.max(-1, Math.min(1, (x - masses[i].x * 0.4) / 170)), open, crop);
				g.restore();
				continue;
			}
			/* what a twig bears stays in its place: the flower gives way to the fruit */
			const bears = kind === "flame" || (w.high > -0.35 && w.order % (kind === "karira" ? 3 : 4) === 0);
			if (!bears) continue;
			const set = fruit ? late(fruit) : 0,
				figs = kind === "bodhi" || kind === "banyan",
				open = late(bloom) * (1 - ease(set / 0.4));
			if (figs) {
				/* a fig keeps its flowers inside, so what shows are the young figs */
				const k = Math.max(late(bloom) * 1.1, set * 1.35);
				if (k < 0.05) continue;
				g.save();
				g.translate(x, y);
				fruitOn(g, kind, k, ease((fruit - 0.45) / 0.5));
				g.restore();
				continue;
			}
			if (open > 0.05) {
				if (kind === "flame" && w.order % 2) {
					const [mx, my] = at(line, 0.35);
					g.save();
					g.translate(mx, my);
					panicle(g, kind, open * 0.95, w.order);
					g.restore();
				}
				g.save();
				g.translate(x, y);
				panicle(g, kind, open * (kind === "flame" ? 1.15 : kind === "karira" ? 1 : 1.3), w.order + i * 20);
				g.restore();
			}
			if (set > 0.05 && w.high < 0.75 && (kind !== "flame" || w.order % 3 === 0)) {
				const hang = (kind === "karira" ? 3 : 10) * set;
				g.strokeStyle = "#7f9150";
				g.lineWidth = 1.5;
				g.beginPath();
				g.moveTo(x, y);
				g.lineTo(x, y + hang);
				g.stroke();
				g.save();
				g.translate(x, y + hang);
				fruitOn(g, kind, set * 1.4, ease((fruit - 0.45) / 0.5));
				g.restore();
			}
		}
	};
	const order = masses.map((m, i) => ({ m, i })).sort((p, q) => p.m.depth - q.m.depth);
	for (const { m, i } of order) if (m.depth < 0.3) one(m, i);
	trunk();
	if (kind === "banyan") roots();
	for (const { m, i } of order) if (m.depth >= 0.3) one(m, i);
	/* the seedling's own leaves, until the young tree's leaves have replaced them */
	if (a < 0.26) small(() => seedling(g, 1, (a - 0.1) / 0.16, 49 + (a - 0.1) * 130));
}
