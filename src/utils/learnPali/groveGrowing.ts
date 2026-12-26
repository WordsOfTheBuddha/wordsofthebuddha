/**
 * How far along its life a tree is, and which trees have moved on since the learner last saw them. The rules of
 * growth are in groveRules.ts. This only remembers, on this device, the last stage that was shown.
 */
import type { TreeState } from "./groveRules";

type Grown = Pick<TreeState, "size" | "fruit" | "broken"> & Partial<Pick<TreeState, "full">>;
/** 1 seedling, 2 young, 3 grown, 4 in flower, 5 in fruit, and anything between. */
export type Life = { stage: number; torn: boolean };

/** What to draw between two stages: size from 0 to 1, and how far its flowers, fruit and torn branch are. */
export type LifeMoment = { a: number; bloom: number; fruit: number; torn: number; shape?: number };
/** A stage below zero has a torn branch. */
export type SeenTrees = Record<string, number>;

const SIZES = [0, 0.1, 0.52, 1];
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function lifeOf({ size, fruit, broken, full = 0 }: Grown): Life {
	const stage = size < 3 ? size : fruit === "fruit" ? 5 : fruit === "bloom" ? 4 : 3;
	return { stage: size && stage < 5 ? stage + full : stage, torn: broken };
}

/** A few natural shapes, so that trees of one kind differ. A tree keeps its own. */
export const SHAPES = 6;
export function shapeOf(id: string): number {
	let sum = 7;
	for (let i = 0; i < id.length; i++) sum = (sum * 31 + id.charCodeAt(i)) % 9973;
	return sum % SHAPES;
}

export function momentOf(stage: number, torn = 0): LifeMoment {
	const low = Math.min(2, Math.floor(stage));
	const a = stage >= 3 ? 1 : SIZES[low] + (SIZES[low + 1] - SIZES[low]) * (stage - low);
	return { a, bloom: clamp(stage - 3), fruit: clamp(stage - 4), torn };
}

/** From what the learner saw last to how it is now. */
export function between(from: Life, to: Life, part: number): LifeMoment {
	const torn = Number(from.torn) + (Number(to.torn) - Number(from.torn)) * part;
	return momentOf(from.stage + (to.stage - from.stage) * part, torn);
}

const noted = ({ stage, torn }: Life) => (torn ? -stage : stage);
const read = (note: number): Life => ({ stage: Math.abs(note), torn: note < 0 });

/** The stage it was last seen at, if it has grown on since. A tree this device has never shown simply stands there. */
export function grownFrom(seen: SeenTrees, id: string, now: Life): Life | null {
	const last = seen[id];
	if (!last || now.torn) return null;
	const from = read(last);
	return now.stage > from.stage || (from.torn && now.stage === from.stage) ? from : null;
}

export function noteSeen(seen: SeenTrees, id: string, now: Life): SeenTrees {
	return seen[id] === noted(now) ? seen : { ...seen, [id]: noted(now) };
}
