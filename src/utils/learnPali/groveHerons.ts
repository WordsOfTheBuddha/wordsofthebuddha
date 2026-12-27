/** Herons that come to a river, and to the stream that runs from it. They change nothing. */
import type { Actor } from "./groveAnimals";
import { Flight } from "./groveFlight";
import { feetOf, jointOf, smooth, type Gait } from "./groveGait";
import { RIVER } from "./groveHorizon";
import { GROVE_SETTINGS, depth, streamX, type Land } from "./groveRules";
import { FIELD } from "./groveState";
import { dot, oval, type Ctx } from "./groveTrees";
import { gap, type Spot } from "./groveWays";

const COATS = [
	{ body: "#f7f4ea", wing: "#e2ddcf", under: "#cfc9b8", bill: "#e3a83f", legs: "#4b4640", crest: null },
	{
		body: "#c3c9cc",
		wing: "#8896a1",
		under: "#6d7b87",
		bill: "#d9a04a",
		legs: "#7b6a4c",
		crest: "#39424d",
	},
];

type HeronPose = {
	/** From -1 to 1 while it flies, or null when it stands. */
	flap: number | null;
	/** From 0, legs trailing in flight, to 1, legs down to land. */
	lands?: number;
	/** From 0 to 1, stretches its neck down to the water. */
	stoop?: number;
	/** Strides it has waded, and from 0 to 1 how much it wades just then. */
	phase?: number;
	go?: number;
	/** Rings spread in the water, from 0 to 1. */
	ring?: number;
	right?: boolean;
	size?: number;
	coat?: number;
};

/** It lifts each foot high out of the water, and is never in a hurry. */
const WADE: Gait = { stride: 34, down: 0.66, lift: 11, beats: [0, 0.5, 0, 0.5] };
const WADING = { walk: WADE, fast: WADE };

/** One leg in one piece, from hip over the joint to the foot, with its width at each. */
function drawLimb(
	g: Ctx,
	points: readonly (readonly [x: number, y: number])[],
	widths: readonly number[],
	color: string,
): void {
	const last = points.length - 1;
	const sides = points.map(([x, y], i) => {
		const [ax, ay] = points[Math.max(0, i - 1)];
		const [bx, by] = points[Math.min(last, i + 1)];
		const far = Math.hypot(bx - ax, by - ay) || 1;
		const [nx, ny] = [((by - ay) / far) * widths[i] * 0.5, (-(bx - ax) / far) * widths[i] * 0.5];
		return [
			[x + nx, y + ny],
			[x - nx, y - ny],
		] as const;
	});
	const [[a, b], [c, d], [e, f]] = sides;
	g.fillStyle = color;
	g.beginPath();
	g.moveTo(...a);
	g.quadraticCurveTo(...c, ...e);
	g.lineTo(...f);
	g.quadraticCurveTo(...d, ...b);
	g.closePath();
	g.fill();
	g.beginPath();
	g.arc(points[0][0], points[0][1], widths[0] / 2, 0, Math.PI * 2);
	g.fill();
}

/** Feet at (x, y), looking left. */
export function drawHeron(
	g: Ctx,
	x: number,
	y: number,
	{ flap, lands = 0, stoop = 0, phase = 0, go = 0, ring = 0, right = false, size = 1, coat = 0 }: HeronPose,
): void {
	const { body, wing, under, bill, legs, crest } = COATS[coat % COATS.length];
	const flies = flap !== null;
	g.save();
	g.translate(x, y);
	if (!flies) {
		// The water closes round its legs.
		g.strokeStyle = "rgba(235,248,250,.75)";
		g.lineWidth = 1.6 * size;
		if (ring > 0 && ring < 1) {
			g.globalAlpha = 1 - ring;
			g.beginPath();
			g.ellipse(
				(right ? 1 : -1) * 22 * size,
				0,
				(4 + 20 * ring) * size,
				(1.4 + 6 * ring) * size,
				0,
				0,
				Math.PI * 2,
			);
			g.stroke();
			g.globalAlpha = 1;
		}
		oval(g, 0, 0, 13 * size, 2.6 * size, "rgba(230,245,247,.55)");
	}
	g.scale(right ? -size : size, size);
	g.lineCap = "round";
	g.lineJoin = "round";
	const line = (color: string, width: number, path: string) => {
		g.strokeStyle = color;
		g.lineWidth = width;
		g.stroke(new Path2D(path));
	};
	// In flight the body rises a little with each beat down.
	const lift = flies ? flap * 2.4 : 0;
	/** An inner part and an outer one, which follows a little later. */
	const drawWing = (beat: number, color: string, at: number) => {
		const [wrist, tip] = [-beat * 21, -beat * 37 - 3];
		g.fillStyle = color;
		g.beginPath();
		g.moveTo(at - 8, -38);
		g.quadraticCurveTo(at - 9, -39 + wrist * 0.7, at - 2, -40 + wrist);
		g.quadraticCurveTo(at + 8, -40 + (wrist + tip) * 0.56, at + 22, -38 + tip);
		// Its long feathers part a little at the tip.
		g.quadraticCurveTo(at + 26, -37 + tip * 0.96, at + 24, -37 + tip * 0.86);
		g.quadraticCurveTo(at + 23, -37 + tip * 0.62, at + 28, -36 + wrist * 0.62);
		g.quadraticCurveTo(at + 27, -36 + wrist * 0.2, at + 20, -32);
		g.quadraticCurveTo(at + 6, -29, at - 8, -38);
		g.fill();
	};
	if (flies) {
		g.translate(0, lift);
		drawWing(flap * 0.92 + 0.06, under, -7);
		const swing = smooth(lands);
		for (const by of [0, 3]) {
			const end = [42 - swing * 40 + by, -29 + swing * 27];
			const knee = [27 - swing * 18 + by, -30 + swing * 15];
			line(legs, 2, `M12 -32 L${knee[0]} ${knee[1]} L${end[0]} ${end[1]}`);
		}
	} else {
		feetOf(WADING, { phase, go })
			.slice(0, 2)
			.forEach(({ x: back, up, tip }, i) => {
				const hip = [i ? 5 : 1, -30] as const;
				const foot = [(i ? 5 : 0) + back * go + (i ? 1 : -1) * (1 - go), -up * go] as const;
				const knee = jointOf(hip, foot, 15, 16.5, false);
				drawLimb(g, [hip, knee, foot], [3, 2.2, 1.8], legs);
				if (up * go > 1)
					line(
						legs,
						1.6,
						`M${foot[0]} ${foot[1]} L${foot[0] - 4 + tip * 3} ${foot[1] + 1 + tip * 3}`,
					);
			});
	}
	// It leans with its neck, and strides with its head held still.
	const nod = flies ? 0 : Math.sin(phase * Math.PI * 4) * 2.2 * go;
	oval(g, 4, -34, 17, 9, body, flies ? 0.12 * lands : 0.42 - stoop * 0.22);
	// The neck: folded in flight, an S when it stands, and straight down to the water.
	const headX = flies ? -21 : -13 - stoop * 13 + nod;
	const headY = flies ? -40 - lands * 6 : -66 + stoop * 50;
	const bend = flies
		? "-24 -28 -10 -32"
		: `${-2 - stoop * 20} ${-52 + stoop * 8} ${-20 + stoop * 2} ${-54 + stoop * 22}`;
	line(body, 5.4, `M-8 -38 C${bend} ${headX} ${headY}`);
	oval(g, headX - 1, headY, 5.4, 4, body, -stoop * 0.8);
	if (crest) line(crest, 1.8, `M${headX - 1} ${headY - 3} L${headX + 9} ${headY - 1 - stoop * 5}`);
	line(bill, 2.6, `M${headX - 5} ${headY} L${headX - 18 + stoop * 8} ${headY + 2 + stoop * 13}`);
	dot(g, headX - 3, headY - 1, 1, "#22201d");
	if (flies) drawWing(flap, wing, 0);
	else oval(g, 8, -33, 14, 6.4, wing, 0.5 - stoop * 0.2);
	g.restore();
}

/** It wades to another spot, or stands there and waits for a fish. */
type Wade = { from: Spot; to: Spot; at: number; until: number; phase: number; right: boolean };
type Stay = { comes: Flight; goes: Flight; wades: Wade[]; size: number };

const between = ([low, high]: readonly number[]) => (low + Math.random() * (high - low)) * 1000;
const FLIGHT = { pace: 190, climb: 170 };
/** Field units a second. */
const WADES = 13;
/** One wait for a fish: it stands, leans, strikes and comes up again. */
const FISHES_MS = 9000;
const STRIKE = 0.84;

/** How far down its neck is at this part of the wait, and the rings where it struck. */
function fishing(part: number): { stoop: number; ring: number } {
	const leans = smooth((part - 0.6) / 0.2) * 0.56;
	const strikes = smooth((part - STRIKE) / 0.016) * 0.44;
	const up = 1 - smooth((part - STRIKE - 0.05) / 0.07);
	return { stoop: (leans + strikes) * up, ring: part > STRIKE ? (part - STRIKE) / 0.14 : 0 };
}

/** The flowers in the stream stand here, as parts of the clearing's height from its middle. */
const LOTUSES = [-0.42, 0.14, 0.62];

export type Shallows = {
	land: Land;
	/** The stream runs, and the lotuses stand in it. */ stream: boolean;
	lotus: boolean;
};

/** One or two of them stand in the shallows for a while, wade on, fly off, and come again. */
export class Herons {
	private stays: (Stay | null)[] = COATS.map(() => null);
	private nextAt: number[] = [];

	/** Sends each one when it is time. */
	move(shallows: Shallows, inSight: (spot: Spot) => boolean, now: number): void {
		const { heronAfter, heronAgainAfter, heronStreamChance } = GROVE_SETTINGS;
		if (!this.nextAt.length) this.nextAt = COATS.map((_, i) => now + 1000 * heronAfter[i]);
		this.stays.forEach((stay, i) => {
			if (stay && now > stay.goes.until) {
				this.nextAt[i] = now + between(heronAgainAfter);
				this.stays[i] = null;
			} else if (!stay && now >= this.nextAt[i]) {
				this.send(i, shallows, shallows.stream && Math.random() < heronStreamChance, inSight, now);
			}
		});
	}

	/** One comes to the stream, or to the river. */
	send(
		i: number,
		shallows: Shallows,
		toStream: boolean,
		inSight: (spot: Spot) => boolean,
		now: number,
	): void {
		const others = this.stays.flatMap((stay, k) =>
			stay && k !== i ? stay.wades.map(({ to }) => to) : [],
		);
		const isFree = (spot: Spot) =>
			(toStream ? isStreamOpen(shallows, spot) : isRiverOpen(shallows.land, spot)) &&
			others.every((other) => gap(other, spot) > 70);
		const [, cy, , ry] = shallows.land;
		const spots = Array.from({ length: 32 }, () => {
			if (!toStream) {
				return {
					x: FIELD.left + 60 + Math.random() * (FIELD.right - FIELD.left - 120),
					y: RIVER.top + 14 + Math.random() * (RIVER.low - RIVER.top - 14),
				};
			}
			return inStream(cy + (Math.random() * 1.7 - 0.85) * ry);
		}).filter(isFree);
		const spot = spots.find(inSight) ?? spots[0];
		if (!spot) return;
		const side = Math.random() < 0.5 ? -1 : 1;
		const comes = new Flight(spot, side, now, "in", FLIGHT);
		const leaves = comes.until + between(GROVE_SETTINGS.heronStays);
		const wades: Wade[] = [
			{ from: spot, to: spot, at: comes.until, until: comes.until, phase: 0.33, right: comes.right },
		];
		// By the river seen from far, it is drawn a little larger, or it would hardly show.
		const size = Math.max(0.62, 0.78 * depth(spot.y));
		for (let at = comes.until; ;) {
			at += between(GROVE_SETTINGS.heronWades);
			const last = wades[wades.length - 1];
			const to = this.wadeOn(last, toStream, isFree);
			const far = gap(last.to, to);
			const until = at + (far / WADES) * 1000;
			if (until > leaves - 2500) break;
			const right = Math.abs(to.x - last.to.x) > 5 ? to.x > last.to.x : last.right;
			wades.push({
				from: last.to,
				to,
				at,
				until,
				phase: last.phase + gap(last.from, last.to) / (WADE.stride * size),
				right,
			});
			at = until;
		}
		const last = wades[wades.length - 1].to;
		const goes = new Flight(last, Math.random() < 0.7 ? -side : side, leaves, "out", FLIGHT);
		this.stays[i] = { comes, goes, wades, size };
	}

	/** A few steps on through the water. */
	private wadeOn({ to }: Wade, inStream_: boolean, isFree: (spot: Spot) => boolean): Spot {
		for (let i = 0; i < 12; i++) {
			const by = (22 + Math.random() * 44) * (Math.random() < 0.5 ? -1 : 1);
			const next = inStream_
				? inStream(to.y + by * 0.62)
				: {
						x: to.x + by,
						y: Math.min(
							RIVER.low - 3,
							Math.max(RIVER.top + 12, to.y + (Math.random() - 0.5) * 10),
						),
					};
			if (isFree(next)) return next;
		}
		return to;
	}

	get present(): boolean {
		return this.stays.some(Boolean);
	}

	/** Whether one flies, wades or strikes just then. */
	isMoving(now: number): boolean {
		return this.stays.some((stay, i) => {
			if (!stay) return false;
			const { comes, goes, wades } = stay;
			if (now < comes.until || now > goes.at) return true;
			return wades.some(({ at, until }) => now > at && now < until) || partOf(i, now) > 0.58;
		});
	}

	wait(now: number): number {
		return this.present ? 0 : Math.min(...this.nextAt, Infinity) - now;
	}

	actors(now: number): Actor[] {
		return this.stays.flatMap((stay, coat): Actor[] => {
			if (!stay) return [];
			const { comes, goes, wades, size } = stay;
			if (now < comes.until || now > goes.at) {
				const flight = now > goes.at ? goes : comes;
				const { x, up, away } = flight.placeAt(now);
				const near = 1 - Math.min(1, away / 130);
				// Coming down, it glides, and holds its wings against the air at the end.
				const glides = flight === comes && away > 40 && away < 420;
				const beats = Math.sin(now / 95);
				const flap = glides ? 0.32 + beats * 0.06 : beats * (0.8 + 0.2 * near);
				const { y } = flight.spot;
				return [
					{
						y,
						draw: (g) =>
							drawHeron(g, x, y - up, { flap, lands: near, right: flight.right, size, coat }),
					},
				];
			}
			const wade = wades.filter(({ at }) => at <= now).at(-1) ?? wades[0];
			const part = wade.until > wade.at ? Math.min(1, (now - wade.at) / (wade.until - wade.at)) : 1;
			const eased = part < 1 ? part + Math.sin(part * Math.PI * 2) * -0.05 : 1;
			const { from, to, phase, right } = wade;
			const [x, y] = [from.x + (to.x - from.x) * eased, from.y + (to.y - from.y) * eased];
			const go = part < 1 ? Math.min(1, (now - wade.at) / 400, (wade.until - now) / 400) : 0;
			// It only fishes where it stands, and has the time to.
			const next = wades.find(({ at }) => at > now)?.at ?? goes.at;
			const begins = now - partOf(coat, now) * FISHES_MS;
			const waits = part === 1 && begins > wade.until - 3000 && begins + FISHES_MS < next + 400;
			const { stoop, ring } = waits ? fishing(partOf(coat, now)) : { stoop: 0, ring: 0 };
			return [
				{
					y,
					draw: (g) =>
						drawHeron(g, x, y, {
							flap: null,
							stoop,
							ring,
							go,
							phase: phase + (gap(from, to) * eased) / (WADE.stride * size),
							right,
							size,
							coat,
						}),
				},
			];
		});
	}
}

const partOf = (i: number, now: number): number => ((now + i * 4100) % FISHES_MS) / FISHES_MS;

/** A spot in the stream, a little to one side of its middle. */
const inStream = (y: number): Spot => ({ x: streamX(y) + Math.sin(y / 17) * 8, y });

/** Clear of the wall, and of the flowers in the water. One that stood right before a flower would hide it. */
const isStreamOpen = ({ land: [, cy, , ry], lotus }: Shallows, { y }: Spot): boolean =>
	Math.abs(y - cy) < ry * 0.86 &&
	!(lotus && LOTUSES.some((part) => y - cy - ry * part > -20 && y - cy - ry * part < 42));

/** Whether the cleared ground leaves this spot of the river to be seen. */
export const isRiverOpen = ([cx, cy, rx, ry]: Land, { x, y }: Spot): boolean =>
	((x - cx) / (rx + 40)) ** 2 + ((y - cy) / (ry + 30)) ** 2 > 1;
