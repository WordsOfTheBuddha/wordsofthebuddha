/**
 * The wall of stones round the clearing: one place for each word of the grove,
 * up to three stones high. Only the words and their stones are saved. Where they
 * lie is worked out here from the size of the clearing, so the wall moves
 * outward with it.
 */
import { GATE_SLANT } from "./groveItems";
import { gateAt, gateSize, streamX, type Land } from "./groveRules";
import { oval, type Ctx } from "./groveTrees";

export type RingSpot = { x: number; y: number; size: number };

/** One word in the wall. `from` is the passage that brings it. */
export type RingWord = { id: string; from: string; met: boolean; stones: number; loose: boolean };

/** How far apart stones lie in a row, at the least and when there is room. */
const CLOSEST = 19;
const ROOMY = 27;
/** From one row to the next one outside it. */
const ROW = 21;

/** Between these heights the gate stands in the wall. The stones begin right at its posts. */
export function gateGap(land: Land): [top: number, bottom: number] {
	const gate = gateAt(land);
	const post = -46 * GATE_SLANT[1] * gateSize(gate);
	return [gate.y - post - 4, gate.y + post + 10];
}

/** The edge of the clearing clockwise from the gate, without the gate and the stream, if there is one. */
function edge([cx, cy, rx, ry]: Land, out: number, stream: boolean): { x: number; y: number; at: number }[] {
	const gate = gateAt([cx, cy, rx, ry]);
	const [top, bottom] = gateGap([cx, cy, rx, ry]);
	const start = Math.atan2((gate.y - cy) / ry, (gate.x - cx) / rx);
	const points = [];
	let at = 0;
	let last: { x: number; y: number } | null = null;
	for (let i = 0; i <= 3000; i++) {
		const turn = start + (i / 3000) * Math.PI * 2;
		const x = cx + Math.cos(turn) * (rx + out);
		// Seen at a slant, a row lies closer to the next one at the front and the back.
		const y = cy + 6 + Math.sin(turn) * (ry + out * 0.8);
		const open = (x < cx || y < top || y > bottom) && (!stream || Math.abs(x - streamX(y)) > 46);
		if (open) {
			if (last) at += Math.hypot(x - last.x, y - last.y);
			points.push({ x, y, at });
		}
		last = open ? { x, y } : null;
	}
	return points;
}

/** One spot for each of `count` words, in their order. A crowded ring gets more rows, outside the first. */
export function ringSpots(land: Land, count: number, stream = true): RingSpot[] {
	const spots: RingSpot[] = [];
	const first = edge(land, 0, stream);
	const rows = Math.max(1, Math.ceil((count * CLOSEST) / (first[first.length - 1]?.at || 1)));
	for (let row = 0; row < rows; row++) {
		const points = row ? edge(land, row * ROW, stream) : first;
		const here = Math.round((count * (row + 1)) / rows) - spots.length;
		// The first and the last stone lie at the two posts of the gate.
		const gap = points[points.length - 1].at / Math.max(1, here - 1);
		const size = Math.min(1, Math.max(0.72, gap / ROOMY));
		let next = 0;
		for (let i = 0; i < here; i++) {
			while (next < points.length - 1 && points[next].at < i * gap) next++;
			spots.push({ x: points[next].x, y: points[next].y, size });
		}
	}
	return spots;
}

const STONES = {
	light: [
		["#8b8272", "#b9ae98", "#d9d0bb"],
		["#837a6c", "#aca18d", "#cfc5b0"],
		["#93877a", "#c1b4a2", "#dfd5c4"],
	],
	dark: [
		["#4f5650", "#79806f", "#9a9f8a"],
		["#4a524e", "#70786b", "#8f9683"],
		["#555a54", "#828674", "#a3a690"],
	],
};

/** The same number always gives the same stone. */
const vary = (n: number) => {
	const value = Math.sin(n * 127.1 + 3) * 43758.5;
	return value - Math.floor(value);
};

type Look = { depth: number; dark: boolean };

function drawStoneAt(g: Ctx, x: number, y: number, size: number, n: number, { depth, dark }: Look): void {
	const wide = (13.5 + vary(n) * 3) * (0.8 + 0.28 * depth) * size;
	const tall = (10 + vary(n + 50) * 4) * depth * size;
	const turn = (vary(n + 9) - 0.5) * 0.3;
	const [low, middle, top] = STONES[dark ? "dark" : "light"][n % 3];
	oval(g, x, y, wide, tall, low, turn);
	oval(g, x, y - tall * 0.22, wide * 0.97, tall * 0.8, middle, turn);
	oval(g, x - wide * 0.2, y - tall * 0.45, wide * 0.55, tall * 0.34, top, turn);
}

/**
 * The stones of one word, one on another, or the pebble of a word that has none.
 * `lift` is how high its top stone still is while it comes down. A stone that
 * elephants knocked loose lies on the ground in front.
 */
export function drawRingWord(
	g: Ctx,
	{ x, y, size }: RingSpot,
	n: number,
	{ stones, loose }: RingWord,
	{ lift, ...look }: Look & { lift: number },
): void {
	const { depth, dark } = look;
	const shadow = (at: number, wide: number) =>
		oval(g, at + 2, y + 7 * depth * size, wide, 7 * depth * size, dark ? "#0c201d" : "#5f7044");
	if (!stones) oval(g, x, y + 4, 6 * size, 3.4 * depth * size, dark ? "#5f6a58" : "#a3977b");
	else if (stones > 1 || !lift) shadow(x, 17 * size);
	for (let layer = 0; layer < stones; layer++) {
		const isTop = layer === stones - 1;
		// Each layer sits a little to one side, as stones do.
		const shift = layer ? (vary(n + layer * 31) - 0.5) * 7 * size : 0;
		const up = layer * 11 * depth * size;
		drawStoneAt(g, x + shift, y - up - (isTop ? lift : 0), size * (1 - layer * 0.06), n + layer * 7, look);
	}
	if (loose) {
		const side = vary(n + 3) < 0.5 ? -1 : 1;
		const at = { x: x + side * 7 * size, y: y + 17 * depth };
		oval(g, at.x + 2, at.y + 5 * depth, 13 * size, 5 * depth, dark ? "#0c201d" : "#5f7044");
		drawStoneAt(g, at.x, at.y, size * 0.8, n + 5, look);
	}
}
