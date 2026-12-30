/**
 * Squirrels that come down a trunk for fruit that has already fallen. They live in the trees, so no wall
 * concerns them, and they pick nothing: the trees and what the learner has done stay as they are.
 */
import type { Actor } from "./groveAnimals";
import { trunkSide } from "./groveBranching";
import { smooth, strideOf, GAITS } from "./groveGait";
import { GROVE_SETTINGS, depth } from "./groveRules";
import { drawFallen, drawSquirrel, drawSquirrelEating, isFruitKind, type FruitKind } from "./groveSquirrel";
import type { TreeKind } from "./groveState";
import { rng } from "./groveTrees";
import { gap, type Spot } from "./groveWays";

/** A tree in fruit: where its foot is, how large it is drawn, and which of the shapes of its kind it has. */
export type Host = Spot & { id: string; kind: TreeKind; scale: number; shape: number };
/** Whether a squirrel can go there. */
type Open = (spot: Spot) => boolean;

export type Fallen = Spot & { key: string; host: string; kind: FruitKind; size: number };

/** In field units a second, for a squirrel at full size. */
const PACE = { run: 128, down: 74, up: 96 };
const HOP_MS = 230;
/** How far its mouth is ahead of its middle. */
const MOUTH = 23;
/** It sits up, and comes down again, in this long. */
const RISES_MS = 200;

type Pose = Spot & { right: boolean; turn: number };
type Step = {
	does: "climb" | "hop" | "run" | "look" | "eat";
	from: Pose;
	to: Pose;
	at: number;
	until: number;
	/** Ground covered before it, and on it. */
	since: number;
	far: number;
	/** The bends of a trunk between its two ends. */
	bends?: Pose[];
	/** The fruit it eats here, or takes along. */
	eats?: Fallen;
	carries?: FruitKind;
};
type Squirrel = { host: Host; size: number; steps: Step[]; odd: number };

const between = ([low, high]: readonly number[]) => (low + Math.random() * (high - low)) * 1000;
const sizeAt = (y: number) => depth(y);

/** The fruit that lies under a tree on one day, where there is room for it. */
export function fallenUnder(host: Host, day: number, open: Open): Fallen[] {
	const { id, kind, x, y, scale } = host;
	if (!isFruitKind(kind)) return [];
	const random = rng(
		[...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 99_991, day % 9973),
	);
	const size = sizeAt(y);
	const found: Fallen[] = [];
	for (let i = 0; i < 80 && found.length < GROVE_SETTINGS.fallenFruit; i++) {
		// To either side in turn, under the leaves and in front of the trunk.
		const side = i % 2 ? 1 : -1;
		const isEnough =
			found.filter((other) => other.x > x === side > 0).length * 2 >= GROVE_SETTINGS.fallenFruit;
		if (isEnough && i < 40) continue;
		const foot = trunkSide(kind, host.shape, side)[0][0] * scale;
		const spot = {
			x: Math.round(x + foot + side * (44 + random() * 78) * size),
			y: Math.round(y + (12 + random() * 34) * size),
		};
		const isApart = found.every((other) => gap(other, spot) > 38 * size);
		if (isApart && open(spot) && isClear({ x: x + foot, y: spot.y }, spot, host, open))
			found.push({
				...spot,
				key: `${id} ${day} ${spot.x} ${spot.y}`,
				host: id,
				kind,
				size: 0.95 * size,
			});
	}
	return found;
}

/** Nothing but its own tree stands between two spots. */
function isClear(a: Spot, b: Spot, host: Host, open: Open): boolean {
	const parts = Math.max(1, Math.ceil(gap(a, b) / 10));
	for (let i = 0; i <= parts; i++) {
		const spot = { x: a.x + ((b.x - a.x) * i) / parts, y: a.y + ((b.y - a.y) * i) / parts };
		const isByTrunk = Math.hypot((spot.x - host.x) / 62, (spot.y - host.y) / 34) < 1;
		if (!isByTrunk && !open(spot)) return false;
	}
	return true;
}

/** Puts together what one squirrel does, one step after another. */
class Plan {
	readonly steps: Step[] = [];
	private far = 0;

	constructor(
		private now: number,
		private pose: Pose,
		private readonly size: number,
	) {}

	get at(): Pose {
		return this.pose;
	}

	private add(does: Step["does"], to: Pose, lasts: number, far = 0, more: Partial<Step> = {}): this {
		const { now, pose } = this;
		this.steps.push({ does, from: pose, to, at: now, until: now + lasts, since: this.far, far, ...more });
		this.now += lasts;
		this.far += far;
		this.pose = to;
		return this;
	}

	look(lasts: number, carries?: FruitKind): this {
		return this.add("look", this.pose, lasts, 0, { carries });
	}

	climb(bends: Pose[], pace: number, carries?: FruitKind): this {
		const long = lengthOf([this.pose, ...bends]);
		const to = bends[bends.length - 1];
		return this.add("climb", to, (long / (pace * this.size)) * 1000 + 160, long, { bends, carries });
	}

	hop(to: Pose, carries?: FruitKind): this {
		const long = Math.hypot(to.x - this.pose.x, to.y - this.pose.y);
		return this.add("hop", to, HOP_MS, long, { carries });
	}

	/** In dashes, with a look round after each but the last. */
	run(to: Spot, carries?: FruitKind): this {
		const right = to.x > this.pose.x;
		const { x, y } = this.pose;
		const long = gap(this.pose, to);
		const dashes = long > 100 * this.size ? 2 : 1;
		for (let i = 1; i <= dashes; i++) {
			const part = i === dashes ? 1 : 0.45 + Math.random() * 0.2;
			const there = { x: x + (to.x - x) * part, y: y + (to.y - y) * part, right, turn: 0 };
			const far = gap(this.pose, there);
			this.add("run", there, (far / (PACE.run * this.size)) * 1000 + 160, far, { carries });
			if (i < dashes) this.look(260 + Math.random() * 520, carries);
		}
		return this;
	}

	eat(eats: Fallen, lasts: number): this {
		return this.add("eat", this.pose, lasts, 0, { eats });
	}
}

const lengthOf = (line: readonly Spot[]) =>
	line.slice(1).reduce((sum, { x, y }, i) => sum + Math.hypot(x - line[i].x, y - line[i].y), 0);

/** How high up behind the leaves nothing of it can be seen any more, in the units a tree is drawn in. */
const HIDDEN: Record<FruitKind, number> = { mango: 285, jambu: 300, bodhi: 270, banyan: 255 };

/** Up the side of the trunk with its feet on the bark, and on behind the leaves until they hide it. */
function barkOf({ kind, x, y, scale, shape }: Host, side: -1 | 1): Spot[] {
	const line = trunkSide(kind as FruitKind, shape, side);
	const [topX, topY] = line[line.length - 1];
	const more = HIDDEN[kind as FruitKind] + topY;
	const on = [0.33, 0.67, 1].map((part) => [topX * (1 - part * 0.6), topY - more * part] as const);
	return [...line, ...on]
		.map(([dx, dy]) => ({ x: x + dx * scale, y: y + dy * scale }))
		.filter((spot) => spot.y < y - 9 * scale);
}

/** The same way, with where it looks: along it, and with its feet towards the trunk. */
function along(line: readonly Spot[], side: -1 | 1, isUp: boolean): Pose[] {
	return line.map((spot, i) => {
		const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
		// How far the trunk leans out to this side as it goes up.
		const up = a.y > b.y ? 1 : -1;
		const lean = Math.atan2((b.x - a.x) * side * up, Math.abs(b.y - a.y));
		return isUp
			? { ...spot, right: side < 0, turn: Math.PI / 2 + lean }
			: { ...spot, right: side > 0, turn: -Math.PI / 2 + lean };
	});
}

export class Squirrels {
	private hosts: Host[] = [];
	private fruit: Fallen[] = [];
	private open: Open = () => true;
	private visit: Squirrel[] = [];
	private nextAt = Infinity;
	private isStill = false;

	/** `taken` keeps what they have eaten today, also while the learner looks at another grove. */
	constructor(private readonly taken = new Set<string>()) {}

	/** Call it with every new view: the trees in fruit, what day it is, and where there is room. */
	see(hosts: Host[], day: number, open: Open, now: number, still: boolean): void {
		Object.assign(this, { open, isStill: still });
		this.hosts = hosts.filter(({ kind }) => isFruitKind(kind));
		this.fruit = this.hosts.flatMap((host) => fallenUnder(host, day, open));
		// A tree that elephants came for has nothing left to come down for.
		this.visit = this.visit.filter(({ host }) => hosts.some(({ id }) => id === host.id));
		if (!this.lying.length) this.nextAt = Infinity;
		else if (this.nextAt === Infinity) this.nextAt = now + between(GROVE_SETTINGS.squirrelAfter);
	}

	/** What is left of the fruit under the trees. */
	get lying(): Fallen[] {
		return this.fruit.filter(({ key }) => !this.taken.has(key));
	}

	get present(): boolean {
		return this.visit.length > 0;
	}

	/** In milliseconds, until there is something to draw again. */
	wait(now: number): number {
		return this.present ? 0 : this.nextAt - now;
	}

	/** Sends one when it is time, to a tree that can be seen from here. */
	move(inSight: (spot: Spot) => boolean, now: number): void {
		this.visit = this.visit.filter(({ steps }) => now < steps[steps.length - 1].until);
		if (this.present || now < this.nextAt) return;
		const lying = this.lying;
		const hosts = this.hosts.filter(({ id }) => lying.some(({ host }) => host === id));
		const seen = hosts.filter(inSight);
		if (seen.length) this.send(seen[Math.floor(Math.random() * seen.length)], now);
		const over = Math.max(now, ...this.visit.map(({ steps }) => steps[steps.length - 1].until));
		// Where none can be seen, it is looked for again soon.
		this.nextAt = hosts.length
			? over + (seen.length ? between(GROVE_SETTINGS.squirrelAgainAfter) : 4000)
			: Infinity;
	}

	/** One comes down to a tree’s fruit, and perhaps a second one down the other side. */
	send(host: Host, now: number, pair = Math.random() < GROVE_SETTINGS.squirrelPairChance): void {
		const mine = this.lying.filter((fruit) => fruit.host === host.id);
		const bySide = ([-1, 1] as const)
			.map((side) => ({ side, fruit: mine.filter(({ x }) => x > host.x === side > 0) }))
			.filter(({ fruit }) => fruit.length)
			.sort((a, b) => b.fruit.length - a.fruit.length || Math.random() - 0.5);
		this.visit = bySide
			.slice(0, pair ? 2 : 1)
			.map(({ side, fruit }, i) =>
				this.planFor(host, side, fruit, now + i * (3200 + Math.random() * 2600)),
			);
	}

	private planFor(host: Host, side: -1 | 1, fruit: Fallen[], now: number): Squirrel {
		const size = sizeAt(host.y);
		const bark = barkOf(host, side);
		const down = along([...bark].reverse(), side, false);
		const middle = Math.max(1, Math.round(down.length * 0.55));
		const foot = {
			x: bark[0].x + side * 24 * size,
			y: host.y + 7 * size,
			right: side > 0,
			turn: 0,
		};
		const beside = ({ x, y }: Spot, from: Spot): Spot => ({
			x: x - Math.sign(x - from.x || side) * MOUTH * size,
			y: y + 1,
		});
		const plan = new Plan(now, down[0], size)
			.climb(down.slice(1, middle + 1), PACE.down)
			.look(700 + Math.random() * 900)
			.climb(down.slice(middle + 1), PACE.down)
			.hop(foot);
		const [first, second] = [...fruit].sort((a, b) => gap(a, foot) - gap(b, foot));
		plan.run(beside(first, foot)).eat(first, between(GROVE_SETTINGS.squirrelEats));
		let carries: FruitKind | undefined;
		if (second && Math.random() < GROVE_SETTINGS.squirrelTakesChance) {
			const there = beside(second, plan.at);
			if (isClear(plan.at, there, host, this.open)) {
				carries = second.kind;
				plan.look(300).run(there).look(350);
				plan.steps[plan.steps.length - 1].eats = second;
			}
		}
		plan.look(250, carries).run(foot, carries);
		const [low, ...up] = along(bark, side, true);
		plan.hop(low, carries).climb(up, PACE.up, carries);
		return { host, size, steps: plan.steps, odd: Math.random() * 9 };
	}

	/** Those that are to be seen, and the fruit in the grass. */
	actors(now: number): Actor[] {
		for (const { steps } of this.visit)
			for (const { eats, at } of steps) if (eats && now >= at) this.taken.add(eats.key);
		const fruit = this.lying.map(({ x, y, kind, size }): Actor => ({
			y,
			draw: (g) => drawFallen(g, kind, x, y, size),
		}));
		if (this.isStill) return [...fruit, ...this.resting()];
		return [
			...fruit,
			...this.visit.flatMap((squirrel) => {
				const step = squirrel.steps.find(({ at, until }) => now >= at && now < until);
				return step ? [this.actorOf(squirrel, step, now)] : [];
			}),
		];
	}

	/** For someone who wants nothing to move, one sits beside its fruit. */
	private resting(): Actor[] {
		const [fruit] = this.lying;
		const host = this.hosts.find(({ id }) => id === fruit?.host);
		if (!host) return [];
		const right = fruit.x < host.x;
		const size = sizeAt(host.y);
		const x = fruit.x + (right ? -1 : 1) * 30 * size;
		const pose = { size, right, kind: fruit.kind, left: 1, chew: 0, flick: 0, rise: 1 };
		return [{ y: fruit.y, draw: (g) => drawSquirrelEating(g, x, fruit.y, pose) }];
	}

	/** Where each of them is now, and what it does. */
	places(now: number): (Pose & { does: Step["does"]; phase: number })[] {
		return this.visit.flatMap(({ steps, size }) => {
			const step = steps.find(({ at, until }) => now >= at && now < until);
			return step ? [{ ...placeOn(step, now, size), does: step.does }] : [];
		});
	}

	private actorOf({ host, size, odd }: Squirrel, step: Step, now: number): Actor {
		const { does, at, until, eats, carries = null } = step;
		const { x, y, right, turn, phase, gathers, ahead, sinks } = placeOn(step, now, size);
		const time = now / 1000 + odd;
		if (does === "eat" && eats) {
			const part = (now - at) / (until - at);
			// It bites for a while, then holds still and listens.
			const bites = Math.sin(time * 1.7) > -0.72;
			const pose = {
				size,
				right,
				kind: eats.kind,
				left: part < 0.94 ? 1 - 0.95 * smooth(part / 0.94) : 0,
				chew: bites ? 0.5 + 0.5 * Math.sin(time * 16) : 0,
				flick: bites ? Math.sin(time * 2.3) * 0.6 : Math.sin(time * 13),
				rise: smooth(Math.min(now - at, until - now) / RISES_MS),
			};
			return { y, draw: (g) => drawSquirrelEating(g, x, y, pose) };
		}
		const isOnTrunk = turn !== 0;
		const pose = {
			size,
			right,
			turn,
			carries,
			motion: { phase, go: 1 - gathers, gathers, ahead, sinks },
			flick: does === "look" ? 0.5 + 0.5 * Math.sin(time * 13) : 0,
			shadow: !isOnTrunk,
		};
		// On the trunk it is drawn before its tree, so that the bark and the leaves cover what is behind them.
		return {
			y: isOnTrunk ? host.y - 0.5 : Math.max(y, host.y + 0.5),
			draw: (g) => drawSquirrel(g, x, y, pose),
		};
	}
}

/** Where it is on one step, how its feet go, and how it is turned. */
function placeOn(
	{ does, from, to, at, until, since, far, bends }: Step,
	now: number,
	size: number,
): Pose & { phase: number; gathers: number; ahead: number; sinks: number } {
	const part = Math.min(1, Math.max(0, (now - at) / (until - at)));
	const stride = strideOf(GAITS.squirrel) * size;
	const moves = does === "climb" || does === "run";
	// Quick off the mark, even after that, and quick to stop.
	const ease = Math.min(0.5, 160 / (until - at));
	const even = (t: number) =>
		(t < ease
			? (t * t) / (2 * ease)
			: t > 1 - ease
				? 1 - ease - (1 - t) ** 2 / (2 * ease)
				: t - ease / 2) /
		(1 - ease);
	const gone = moves ? even(part) : part;
	const phase = (since + far * gone) / stride;
	const gathers = moves ? smooth(1 - Math.min(now - at, until - now) / 150) : does === "hop" ? 0 : 1;
	const still = { phase, gathers, ahead: 1, sinks: 0 };
	if (does === "climb" && bends) {
		const line = [from, ...bends];
		let left = gone * far;
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1], line[i]];
			const long = Math.hypot(b.x - a.x, b.y - a.y);
			if (left <= long || i === line.length - 1) {
				const t = long ? Math.min(1, left / long) : 1;
				const mix = (key: "x" | "y" | "turn") => a[key] + (b[key] - a[key]) * t;
				return { x: mix("x"), y: mix("y"), turn: mix("turn"), right: b.right, ...still };
			}
			left -= long;
		}
	}
	if (does === "hop") {
		// It turns between the bark and the ground, a little off both.
		const x = from.x + (to.x - from.x) * part;
		const y = from.y + (to.y - from.y) * part - Math.sin(part * Math.PI) * 5 * size;
		// Coming down it lands facing away from the trunk. Going up it faces the bark.
		const right = from.turn ? from.right : to.right;
		const turn = from.turn ? from.turn * (1 - smooth(part)) : to.turn * smooth(part);
		return { x, y, right, turn, ...still, phase: phase % 1 };
	}
	const x = from.x + (to.x - from.x) * gone;
	const y = from.y + (to.y - from.y) * gone;
	const long = far || 1;
	const across = Math.abs(to.x - from.x) / long;
	const sinks = (to.y - from.y) / long;
	return {
		x,
		y,
		right: to.right,
		turn: to.turn,
		phase,
		gathers,
		ahead: does === "run" ? across : 1,
		sinks: does === "run" ? sinks : 0,
	};
}
