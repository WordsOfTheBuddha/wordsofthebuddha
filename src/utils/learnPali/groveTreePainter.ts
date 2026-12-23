/** Keeps a picture of every tree that stands in the grove. Each is drawn once, and again only when it changes. */
import type { TreeKind } from "./groveState";
import { momentOf, type Life, type LifeMoment } from "./groveGrowing";
import { drawMoment } from "./groveTrees";
import type { TreeAsked, TreeDrawn } from "./groveTreeWorker";

type Picture = { image: CanvasImageSource; at: number };
type Job = TreeAsked & { done: (image: CanvasImageSource) => void };

/** A picture that is ready fades in over this long. */
const APPEAR_MS = 280;
/** Pictures of trees as they once were are let go after this many. */
const KEEP = 60;

export class TreePainter {
	private readonly pictures = new Map<string, Picture>();
	private readonly jobs = new Map<string, Job>();
	private worker: Worker | null = null;
	private at: string | null = null;

	/** `changed` is called when there is something new to show. */
	constructor(private readonly changed: () => void) {
		try {
			this.worker = new Worker(new URL("./groveTreeWorker.ts", import.meta.url), { type: "module" });
			this.worker.addEventListener("message", ({ data }: MessageEvent<TreeDrawn>) => {
				this.finish(data.key, data.image);
			});
			this.worker.addEventListener("error", () => this.goOnHere());
		} catch {
			this.worker = null;
		}
	}

	/** Whether every tree that was asked for has been drawn. */
	get isIdle(): boolean {
		return !this.jobs.size;
	}

	/** A tree's picture and how far it has faded in, or null while it is being drawn. */
	picture(
		kind: TreeKind,
		life: Life,
		shape: number,
		sharp: number,
		now: number,
	): { image: CanvasImageSource; shown: number } | null {
		const look = [kind, life.stage, life.torn, shape].join();
		// Twice the pixels only where they can be seen.
		const [scale, other] = sharp > 1 ? [2, 1] : [1, 2];
		const key = `${look} ${scale}`;
		const spare = this.pictures.get(`${look} ${other}`);
		const hit = this.pictures.get(key);
		if (!hit) {
			const moment = { ...momentOf(life.stage, Number(life.torn)), shape };
			this.ask({ key, kind, moment, scale, done: (image) => this.keep(key, image, spare?.at) });
		}
		const found = hit ?? spare;
		return found ? { image: found.image, shown: Math.min(1, Math.max(0, now - found.at) / APPEAR_MS) } : null;
	}

	/** Draw one moment of a growing tree, before anything else that waits. */
	moment(kind: TreeKind, moment: LifeMoment, scale: number, done: (image: CanvasImageSource) => void): void {
		this.ask({ key: "growing", kind, moment, scale, done }, true);
	}

	private keep(key: string, image: CanvasImageSource, at = performance.now()): void {
		this.pictures.set(key, { image, at });
		if (this.pictures.size > KEEP) this.pictures.delete(this.pictures.keys().next().value as string);
	}

	private ask(job: Job, first = false): void {
		if (this.jobs.has(job.key) && !first) return;
		this.jobs.set(job.key, job);
		if (!this.at) this.begin(job);
	}

	private begin({ done: _, ...asked }: Job): void {
		this.at = asked.key;
		if (this.worker) this.worker.postMessage(asked);
		else window.setTimeout(() => this.drawHere(asked));
	}

	private drawHere({ key, kind, moment, scale }: TreeAsked): void {
		const canvas = document.createElement("canvas");
		drawMoment(canvas, kind, moment, scale);
		this.finish(key, canvas);
	}

	/** Without a worker, the page draws the trees itself, one at a time. */
	private goOnHere(): void {
		this.worker?.terminate();
		this.worker = null;
		const job = this.at && this.jobs.get(this.at);
		if (job) this.drawHere(job);
	}

	private finish(key: string, image: CanvasImageSource): void {
		const job = this.jobs.get(key);
		this.jobs.delete(key);
		this.at = null;
		job?.done(image);
		const next = this.jobs.get("growing") ?? this.jobs.values().next().value;
		if (next && !this.at) this.begin(next);
		this.changed();
	}
}
