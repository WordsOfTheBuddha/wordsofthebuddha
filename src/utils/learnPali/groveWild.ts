/** The small wildflowers round the clearing, and what comes to visit them. */
import { dot, oval, rng, type Ctx } from "./groveTrees";

type Bloom = { petal: string; heart: string; petals: number; long: number };
const BLOOMS: readonly Bloom[] = [
	{ petal: "#fffaf0", heart: "#e8b23c", petals: 6, long: 4.2 },
	{ petal: "#f4c93f", heart: "#b9791f", petals: 5, long: 3.8 },
	{ petal: "#f0a3bb", heart: "#fff1c9", petals: 5, long: 4 },
	{ petal: "#b9a3e3", heart: "#fdf0b8", petals: 5, long: 4 },
	{ petal: "#f28d64", heart: "#7c3d24", petals: 6, long: 3.8 },
];

const flowerRandom = (seed: number) => rng((seed % 1_000_003) + 1);

/** The kind and colours of the flower that opened at this time. */
export function bloomOf(seed: number): Bloom {
	const random = flowerRandom(seed);
	random();
	return BLOOMS[Math.floor(random() * BLOOMS.length)];
}

/** One flower on its stem, rooted at (x, y). The same seed always gives the same flower. */
export function drawWildflower(g: Ctx, x: number, y: number, seed: number, size: number): void {
	const random = flowerRandom(seed);
	// The first two numbers choose the kind.
	random();
	random();
	const { petal, heart, petals, long } = bloomOf(seed);
	const tall = 14 + random() * 6;
	const lean = (random() - 0.5) * 7;
	const turned = random() * Math.PI;
	g.save();
	g.translate(x, y);
	g.scale(size, size);
	oval(g, 0, 1, 6, 1.8, "rgba(30,60,35,.22)");
	g.strokeStyle = "#4f8748";
	g.lineWidth = 1.6;
	g.lineCap = "round";
	g.beginPath();
	g.moveTo(0, 0);
	g.quadraticCurveTo(0, -tall * 0.6, lean, -tall);
	g.stroke();
	oval(g, -3.4, -4, 4.2, 1.6, "#5f9a55", 0.6);
	oval(g, 3.6, -6, 4, 1.5, "#6ba65f", -0.6);
	for (let i = 0; i < petals; i++) {
		const turn = turned + (i / petals) * Math.PI * 2;
		oval(
			g,
			lean + Math.cos(turn) * long,
			-tall + Math.sin(turn) * long * 0.86,
			long * 0.78,
			long * 0.5,
			petal,
			turn,
		);
	}
	dot(g, lean, -tall, 1.9, heart);
	g.restore();
}

/** `open` from 0, wings closed, to 1, wings spread. */
export function drawButterfly(g: Ctx, x: number, y: number, open: number, size: number, seed: number): void {
	const [wing, edge] = [
		["#f0a03c", "#7a3f1c"],
		["#f6e27a", "#8a7430"],
		["#8fb7ea", "#3d5688"],
	][seed % 3];
	g.save();
	g.translate(x, y);
	g.scale(size, size);
	for (const side of [-1, 1]) {
		g.save();
		g.scale(side * (0.18 + 0.82 * open), 1);
		oval(g, 6.2, -4.4, 6.6, 5, edge, -0.6);
		oval(g, 5, 3.2, 4.6, 3.8, edge, 0.5);
		oval(g, 5.6, -4, 4.9, 3.5, wing, -0.6);
		oval(g, 4.6, 2.9, 3.2, 2.5, wing, 0.5);
		g.restore();
	}
	oval(g, 0, 0, 1.2, 5, "#3a2c25");
	g.restore();
}

type BirdPose = {
	/** From -1, wings down, to 1, wings up. Null when they are folded. */
	flap: number | null;
	/** 0 upright, 1 head to the ground. */
	peck?: number;
	right?: boolean;
	size?: number;
};

/** A small robin with its feet at (x, y), looking left. */
export function drawBird(
	g: Ctx,
	x: number,
	y: number,
	{ flap, peck = 0, right = false, size = 1 }: BirdPose,
): void {
	g.save();
	g.translate(x, y);
	g.scale(right ? -size : size, size);
	if (flap === null) {
		oval(g, 0, 1, 10, 2.4, "rgba(30,60,35,.24)");
		g.strokeStyle = "#5b4636";
		g.lineWidth = 1.2;
		for (const leg of [-1.6, 2]) {
			g.beginPath();
			g.moveTo(leg, -6);
			g.lineTo(leg, 0);
			g.stroke();
		}
	}
	g.translate(0, -10);
	g.rotate(-0.5 * peck);
	oval(g, 12, -1, 8, 2.4, "#3a4a5e", flap === null ? -0.25 : 0);
	oval(g, 0, 0, 9.4, 6.2, "#4d6179", 0.12);
	oval(g, -3.4, 1.6, 6, 4.4, "#e08a4c", 0.2);
	dot(g, -8, -5.4, 4.6, "#4d6179");
	oval(g, -9, -3.6, 3, 2.4, "#e08a4c");
	g.fillStyle = "#3b3029";
	g.beginPath();
	g.moveTo(-12, -6.6);
	g.lineTo(-16.4, -5);
	g.lineTo(-12, -4);
	g.fill();
	dot(g, -9.4, -6.4, 1, "#1d1a18");
	if (flap === null) oval(g, 3.4, -0.8, 7, 3.6, "#3a4a5e", 0.2);
	else oval(g, 2.4, -2 - flap * 7, 4.6, 3 + Math.abs(flap) * 7, "#3a4a5e", 0.3);
	g.restore();
}
