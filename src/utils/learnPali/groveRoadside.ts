/** The land beside the road between two groves, painted piece by piece just ahead of whoever walks there. */
import type { LearnPaliPlace } from "../../data/learnPali/places";
import { paintSkyAbove, paintWildLand } from "./groveGround";
import { FIELD, type TreeKind } from "./groveState";
import { rng, treeSprite } from "./groveTrees";

/** The picture of the road, in the units of the field. */
export const LONG = 5600;
export const TALL = FIELD.height;
/** Where the road runs in it, and where someone is met. */
export const ROAD = 690;
export const MEETS = 3050;

/** How long a piece is, and by how much it laps over the next one, so that no seam shows. */
const PIECE = 700;
const LAP = 3;
/** The land of the first grove runs over into the land of the next. */
const TURNS = LONG - (FIELD.right - FIELD.left);
const FADES = 400;
/** So much of the road ahead is painted before it comes into sight. */
const AHEAD = 900;
/** Milliseconds of a frame for painting: while there is enough to see, and while the walk waits for it. */
const EASY = 5;
const HASTE = 24;

const KINDS: TreeKind[] = ["mango", "jambu", "flame", "simsapa", "palm"];

export const bend = (x: number): number => Math.sin(x / 260) * 10;

export type RoadTree = { kind: TreeKind; x: number; y: number };
/** The trees nearest to the eye go by faster than the road, so they are spread wider. */
export const NEARER = 1.25;

/** How every tree beside the road looks. */
export const roadTree = (kind: TreeKind): HTMLCanvasElement => treeSprite(kind, { size: 3, fruit: "none", broken: false });

/** Draws the trees beforehand, one at a time while the learner looks at the map, so that the walk can begin at once. */
export function readyTrees(): void {
	// Not every browser tells when it is idle.
	const idle: typeof window.requestIdleCallback | undefined = window.requestIdleCallback;
	const later = (next: () => void) => void (idle ? idle(next, { timeout: 700 }) : setTimeout(next, 120));
	const waiting: TreeKind[] = [...KINDS, "banyan"];
	const draw = () => {
		const kind = waiting.shift();
		if (!kind) return;
		roadTree(kind);
		later(draw);
	};
	later(draw);
}

/** Trees along both sides of the road. No two roads have the same. */
function treesOf(name: string): { far: RoadTree[]; near: RoadTree[] } {
	const random = rng([...name].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 99991);
	const far: RoadTree[] = [{ kind: "banyan", x: MEETS + 150, y: 585 }];
	for (let x = 240; x < LONG; x += 380 + random() * 200) {
		if (Math.abs(x - MEETS - 60) < 420) continue;
		far.push({ kind: KINDS[Math.floor(random() * KINDS.length)], x, y: 520 + random() * 50 });
	}
	const near = [0.1, 0.27, 0.72].map((part) => ({ kind: KINDS[Math.floor(random() * 3)], x: LONG * part, y: 965 }));
	return { far: far.sort((a, b) => a.y - b.y), near };
}

export class Roadside {
	readonly trees: ReturnType<typeof treesOf>;
	private readonly pieces = new Map<number, HTMLCanvasElement>();
	private readonly drawn = new Set<TreeKind>();
	private readonly now = Date.now();
	/** What is being painted now. */
	private work: Iterator<undefined, void> | null = null;

	constructor(
		private readonly from: LearnPaliPlace,
		private readonly to: LearnPaliPlace,
		private readonly dark: boolean,
		/** Pixels for each unit of the road. */
		private readonly sharp: number,
	) {
		this.trees = treesOf([from.id, to.id].sort().join());
	}

	/** Paints what comes next, for a few milliseconds. True once all that is in sight is there. */
	paint(left: number, wide: number): boolean {
		for (const [at, canvas] of this.pieces) {
			if ((at + 1) * PIECE > left - 60) continue;
			// Phones have little room for canvases, and give it back late.
			canvas.width = canvas.height = 0;
			this.pieces.delete(at);
		}
		const isThere = () => !this.missing(left, left + wide);
		const until = performance.now() + (isThere() ? EASY : HASTE);
		do {
			this.work ??= this.next(left, left + wide + AHEAD);
			if (!this.work) break;
			if (this.work.next().done) this.work = null;
		} while (performance.now() < until);
		return isThere();
	}

	/** Draws the road from `left` on. The pencil stands at the start of the road. */
	draw(g: CanvasRenderingContext2D, left: number, wide: number): void {
		for (const [at, canvas] of [...this.pieces].sort(([a], [b]) => a - b)) {
			const x = at * PIECE;
			if (x < left + wide && x + PIECE + LAP > left) g.drawImage(canvas, x, 0, PIECE + LAP, TALL);
		}
	}

	/** A tall screen sees over the top of the painted land, into more of the same sky. */
	drawAbove(g: CanvasRenderingContext2D, left: number, height: number): void {
		g.save();
		g.translate(left - FIELD.left, 0);
		paintSkyAbove(g, height, this.dark, this.now);
		g.restore();
	}

	end(): void {
		for (const canvas of this.pieces.values()) canvas.width = canvas.height = 0;
		this.pieces.clear();
		this.work = null;
	}

	/** The first piece or tree that a stretch of the road still lacks. */
	private missing(left: number, right: number): { piece: number } | { tree: TreeKind } | undefined {
		const last = Math.min(Math.ceil(LONG / PIECE) - 1, Math.floor(right / PIECE));
		for (let piece = Math.max(0, Math.floor(left / PIECE)); piece <= last; piece++) {
			if (!this.pieces.has(piece)) return { piece };
		}
		const { far, near } = this.trees;
		const tree = [...far, ...near.map((one) => ({ ...one, x: one.x * NEARER - left * (NEARER - 1) }))].find(
			({ kind, x }) => !this.drawn.has(kind) && x > left - 400 && x < right + 400,
		);
		return tree && { tree: tree.kind };
	}

	private next(left: number, right: number): Iterator<undefined, void> | null {
		const lacks = this.missing(left, right);
		if (!lacks) return null;
		return "piece" in lacks ? this.paintPiece(lacks.piece) : this.paintTree(lacks.tree);
	}

	private *paintTree(kind: TreeKind): Generator<undefined, void> {
		roadTree(kind);
		this.drawn.add(kind);
	}

	private *paintPiece(piece: number): Generator<undefined, void> {
		const { dark, now, sharp } = this;
		const [start, end] = [piece * PIECE, (piece + 1) * PIECE + LAP];
		const land = ({ scene }: LearnPaliPlace, shift: number) =>
			paintWildLand(scene, dark, now, [start - shift + FIELD.left, end - shift + FIELD.left], sharp);
		const first = start < TURNS + FADES ? yield* land(this.from, 0) : null;
		const second = end > TURNS ? yield* land(this.to, TURNS) : null;
		const canvas = first ?? second;
		const g = canvas?.getContext("2d");
		if (!canvas || !g) return;
		g.setTransform(sharp, 0, 0, sharp, -start * sharp, 0);
		if (first && second) {
			const fade = second.getContext("2d");
			if (fade) {
				fade.setTransform(sharp, 0, 0, sharp, -start * sharp, 0);
				fade.globalCompositeOperation = "destination-in";
				const edge = fade.createLinearGradient(TURNS, 0, TURNS + FADES, 0);
				edge.addColorStop(0, "transparent");
				edge.addColorStop(1, "#000");
				fade.fillStyle = edge;
				fade.fillRect(start, 0, end - start, TALL);
			}
			g.drawImage(second, start, 0, end - start, TALL);
			second.width = second.height = 0;
		}
		yield;
		const track = (y: number, width: number, color: string) => {
			g.strokeStyle = color;
			g.lineWidth = width;
			g.lineCap = "butt";
			g.beginPath();
			for (let x = start - 20; x <= end + 20; x += 20) g.lineTo(x, y + bend(x));
			g.stroke();
		};
		const [edge, sand, rut] = dark ? ["#5d5138", "#7d6d4b", "#6b5d40"] : ["#b99a63", "#dcc08a", "#cfb078"];
		track(ROAD + 6, 92, edge);
		track(ROAD, 84, sand);
		track(ROAD - 14, 6, rut);
		track(ROAD + 18, 6, rut);
		this.pieces.set(piece, canvas);
	}
}
