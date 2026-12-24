/** Herons that come to a river. They change nothing. */
import type { Actor } from "./groveAnimals";
import { RIVER } from "./groveHorizon";
import { GROVE_SETTINGS, type Land } from "./groveRules";
import { FIELD } from "./groveState";
import { dot, oval, type Ctx } from "./groveTrees";

const COATS = [
	{ body: "#f7f4ea", wing: "#e2ddcf", bill: "#e3a83f", legs: "#4b4640", crest: null },
	{ body: "#c3c9cc", wing: "#8896a1", bill: "#d9a04a", legs: "#7b6a4c", crest: "#39424d" },
];

type HeronPose = {
	/** From -1 to 1 while it flies, or null when it stands. */
	flap: number | null;
	/** From 0 to 1, stretches its neck down to the water. */
	stoop?: number;
	right?: boolean;
	size?: number;
	coat?: number;
};

/** Feet at (x, y), looking left. */
export function drawHeron(
	g: Ctx,
	x: number,
	y: number,
	{ flap, stoop = 0, right = false, size = 1, coat = 0 }: HeronPose,
): void {
	const { body, wing, bill, legs, crest } = COATS[coat % COATS.length];
	g.save();
	g.translate(x, y);
	g.scale(right ? -size : size, size);
	g.lineCap = "round";
	g.lineJoin = "round";
	const line = (color: string, width: number, path: string) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.stroke(new Path2D(path));
	};
	const flies = flap !== null;
	if (flies) line(legs, 2, "M12 -32 L42 -29");
	else {
		oval(g, 0, 0, 13, 2.6, "rgba(230,245,247,.55)");
		line(legs, 2, "M-1 -26 L-3 -13 L-1 0 M5 -26 L6 -13 L7 0");
	}
	oval(g, 4, -34, 17, 9, body, flies ? 0 : 0.42);
	// The neck: folded in flight, an S when it stands, and straight down to the water.
	const headX = flies ? -21 : -13 - stoop * 13;
	const headY = flies ? -40 : -66 + stoop * 50;
	const bend = flies
		? "-24 -28 -10 -32"
		: `${-2 - stoop * 20} ${-52 + stoop * 8} ${-20 + stoop * 2} ${-54 + stoop * 22}`;
	line(body, 5.4, `M-8 -38 C${bend} ${headX} ${headY}`);
	oval(g, headX - 1, headY, 5.4, 4, body, -stoop * 0.8);
	if (crest) line(crest, 1.8, `M${headX - 1} ${headY - 3} L${headX + 9} ${headY - 1 - stoop * 5}`);
	line(bill, 2.6, `M${headX - 5} ${headY} L${headX - 18 + stoop * 8} ${headY + 2 + stoop * 13}`);
	dot(g, headX - 3, headY - 1, 1, "#22201d");
	if (flies) oval(g, 6, -38 - flap * 15, 12, 4 + Math.abs(flap) * 15, wing, 0.3);
	else oval(g, 8, -33, 14, 6.4, wing, 0.5);
	g.restore();
}

type Stay = { x: number; y: number; side: number; at: number; arrives: number; leaves: number; gone: number };

const FLIGHT_MS = 5200;
const between = ([low, high]: readonly number[]) => (low + Math.random() * (high - low)) * 1000;

/** One or two of them stand in the shallows for a while, fly off, and come again. */
export class Herons {
	private stays: (Stay | null)[] = COATS.map(() => null);
	private nextAt: number[] = [];

	/** Sends each one when it is time. */
	move(land: Land, inSight: (spot: { x: number; y: number }) => boolean, now: number): void {
		const { heronAfter, heronStays, heronAgainAfter } = GROVE_SETTINGS;
		if (!this.nextAt.length) this.nextAt = COATS.map((_, i) => now + 1000 * heronAfter[i]);
		this.stays = this.stays.map((stay, i) => {
			if (stay && now > stay.gone) {
				this.nextAt[i] = now + between(heronAgainAfter);
				return null;
			}
			if (stay || now < this.nextAt[i]) return stay;
			const other = this.stays.find((one) => one !== null);
			const spots = Array.from({ length: 24 }, () => ({
				x: FIELD.left + 60 + Math.random() * (FIELD.right - FIELD.left - 120),
				y: RIVER.top + 14 + Math.random() * (RIVER.low - RIVER.top - 14),
			})).filter((spot) => isRiverOpen(land, spot) && (!other || Math.abs(other.x - spot.x) > 70));
			const spot = spots.find(inSight) ?? spots[0];
			if (!spot) return null;
			const arrives = now + FLIGHT_MS;
			const leaves = arrives + between(heronStays);
			const side = Math.random() < 0.5 ? -1 : 1;
			return { ...spot, side, at: now, arrives, leaves, gone: leaves + FLIGHT_MS };
		});
	}

	get present(): boolean {
		return this.stays.some(Boolean);
	}

	/** Whether one is on the wing. */
	isFlying(now: number): boolean {
		return this.stays.some((stay) => stay && (now < stay.arrives || now > stay.leaves));
	}

	wait(now: number): number {
		return this.present ? 0 : Math.min(...this.nextAt, Infinity) - now;
	}

	actors(now: number): Actor[] {
		return this.stays.flatMap((stay, coat) => {
			if (!stay) return [];
			const { x, y, side, at, arrives, leaves, gone } = stay;
			const leaving = now > leaves;
			const away = leaving ? (now - leaves) / (gone - leaves) : Math.max(0, 1 - (now - at) / (arrives - at));
			const way = leaving ? -side : side;
			// It stands still for long, and now and then stabs at a fish.
			const beat = ((now + coat * 4100) % 9000) / 9000;
			const stoop = away || beat < 0.7 ? 0 : Math.sin(((beat - 0.7) / 0.3) * Math.PI) ** 2;
			return [
				{
					y,
					draw: (g) =>
						drawHeron(g, x + way * 620 * away, y - 150 * away ** 1.3, {
							flap: away ? Math.sin(now / 130) : null,
							stoop,
							right: side < 0,
							size: 0.62,
							coat,
						}),
				},
			];
		});
	}
}

/** Whether the cleared ground leaves this spot of the river to be seen. */
export const isRiverOpen = ([cx, cy, rx, ry]: Land, { x, y }: { x: number; y: number }): boolean =>
	((x - cx) / (rx + 40)) ** 2 + ((y - cy) / (ry + 30)) ** 2 > 1;
