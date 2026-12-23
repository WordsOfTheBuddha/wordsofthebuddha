/** Which exercises a sitting contains. */
import {
	OWN_WORDS,
	PARTS,
	REVIEW_MEANING,
	REVIEW_RECALL,
	REVIEW_TYPE,
	type Exercise,
	type PartId,
} from "../../../data/learnPali/secondTruth";
import type { LearningRecord } from "./record";
import type { Next } from "./rules";

export type Stage = "warmup" | "meet" | "words" | "shape" | "own" | "keep";
export type Step = { stage: Stage; exercise: Exercise; part?: PartId };

export const STAGE_NAMES: Record<Stage, string> = {
	warmup: "Look back",
	meet: "Meet it",
	words: "Words",
	shape: "Shape",
	own: "Own words",
	keep: "Keeping",
};

const pick = <T>(list: T[], n: number) => list[n % list.length];

export function buildSteps(next: Next, record: LearningRecord): Step[] {
	if (next.kind === "part") {
		const part = PARTS[next.index];
		const steps: Step[] = [];
		if (next.index > 0) {
			steps.push({ stage: "warmup", exercise: REVIEW_RECALL[next.index - 1] });
		}
		for (const stage of ["meet", "words", "shape"] as const) {
			for (const exercise of part[stage]) steps.push({ stage, exercise, part: part.id });
		}
		return steps;
	}
	if (next.kind === "own") return [{ stage: "own", exercise: OWN_WORDS }];
	// Reviews rotate through the pools, so no two in a row are the same.
	const n = record.step;
	const list = [
		pick(REVIEW_MEANING, n),
		pick(REVIEW_TYPE, n),
		pick(REVIEW_TYPE, n + 2),
		pick(REVIEW_RECALL, n),
	];
	if (n >= 3) list.push(pick(REVIEW_RECALL, n + 1));
	return list.map((exercise) => ({ stage: "keep", exercise }));
}
