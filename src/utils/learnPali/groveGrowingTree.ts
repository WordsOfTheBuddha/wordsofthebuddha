/** A tree that grows before the learner's eyes, from the stage they saw last to the one it has reached. */
import type { TreeKind } from "./groveState";
import { between, type Life } from "./groveGrowing";
import type { TreePainter } from "./groveTreePainter";
import type { Ctx } from "./groveTrees";

/** How long it takes to grow by one stage. */
const STAGE_MS = 2200;
/** Each moment fades into the next over at least this long. A tree is a lot to draw, so there are only a few a second. */
const FADE_MS = 120;

type Growing = { id: string; kind: TreeKind; shape: number; from: Life; to: Life; sharp: number };

export class GrowingTree {
	private next: CanvasImageSource | null = null;
	/** When `next` came, how long it takes to fade in, and whether it is the last one. */
	private came = 0;
	private fade = FADE_MS;
	private last = false;
	private stopped = false;
	private readonly startedAt = performance.now();
	private askedAt = 0;
	private asked = 0;
	private readonly takes: number;

	constructor(
		readonly tree: Growing,
		private readonly painter: TreePainter,
		/** How it looks before it begins. */
		private old: CanvasImageSource,
	) {
		this.takes = STAGE_MS * Math.max(0.5, tree.to.stage - tree.from.stage);
		this.ask(FADE_MS);
	}

	/** How far it has come, from 0 to 1. */
	part(now: number): number {
		return Math.min(1, Math.max(0, now - this.startedAt) / this.takes);
	}

	/** The moment that will be due once it has been drawn. */
	private ask(ahead: number): void {
		const { kind, shape, from, to, sharp } = this.tree;
		this.askedAt = performance.now();
		this.asked = this.part(this.askedAt + ahead);
		this.painter.moment(kind, { ...between(from, to, this.asked), shape }, sharp, (image) =>
			this.take(image),
		);
	}

	private take(image: CanvasImageSource): void {
		if (this.stopped) return;
		const now = performance.now();
		if (this.next) this.old = this.next;
		this.next = image;
		this.came = now;
		this.fade = Math.max(FADE_MS, now - this.askedAt);
		if (this.asked < 1) this.ask(this.fade);
		else this.last = true;
	}

	stop(): void {
		this.stopped = true;
	}

	/** Draws it, and says whether it is still growing. */
	draw(g: Ctx, x: number, y: number, width: number, height: number, now: number): boolean {
		const part = this.next ? Math.min(1, Math.max(0, now - this.came) / this.fade) : 0;
		if (part < 1) g.drawImage(this.old, x, y, width, height);
		if (this.next) {
			g.globalAlpha = part;
			g.drawImage(this.next, x, y, width, height);
			g.globalAlpha = 1;
		}
		return part < 1 || !this.last;
	}
}
