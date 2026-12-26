import type { Exercise } from "../../../data/learnPali/secondTruth";
import { normalizePaliAnswer } from "../normalize";

const word = (text: string) => normalizePaliAnswer(text.replace(/[^\p{L}\p{M}]+/gu, ""));

export function words(line: string): string[] {
	return line.split(/[\s—–]+/).filter((part) => word(part));
}

export type Marked = { word: string; status: "ok" | "missed" | "extra" };

/** Lines the two up in order, so one skipped word does not fail all the rest. */
export function compareLine(line: string, typed: string): Marked[] {
	const want = words(line);
	const got = words(typed);
	const table = Array.from({ length: want.length + 1 }, () =>
		new Array<number>(got.length + 1).fill(0),
	);
	for (let i = want.length - 1; i >= 0; i--)
		for (let j = got.length - 1; j >= 0; j--)
			table[i][j] =
				word(want[i]) === word(got[j])
					? table[i + 1][j + 1] + 1
					: Math.max(table[i + 1][j], table[i][j + 1]);
	const out: Marked[] = [];
	let i = 0;
	let j = 0;
	while (i < want.length || j < got.length) {
		if (i < want.length && j < got.length && word(want[i]) === word(got[j])) {
			out.push({ word: want[i], status: "ok" });
			i++;
			j++;
		} else if (i < want.length && (j >= got.length || table[i + 1][j] >= table[i][j + 1])) {
			out.push({ word: want[i++], status: "missed" });
		} else {
			out.push({ word: got[j++], status: "extra" });
		}
	}
	return out;
}

/** Response: a string, or the chosen items in order for multi, order and match. */
export function isCorrect(exercise: Exercise, response: string | string[]): boolean {
	const list = Array.isArray(response) ? response : [];
	const text = typeof response === "string" ? response : "";
	switch (exercise.kind) {
		case "choose":
			return text === exercise.answer;
		case "multi":
			return (
				list.length === exercise.answers.length &&
				exercise.answers.every((answer) => list.includes(answer))
			);
		case "fill":
		case "type":
			return word(text) === word(exercise.answer);
		case "order":
			return list.join(" ") === exercise.chunks.join(" ");
		case "match":
			return (
				list.length === exercise.pairs.length &&
				exercise.pairs.every(([, meaning], i) => list[i] === meaning)
			);
		case "recall":
			return compareLine(exercise.line, text).every((mark) => mark.status === "ok");
		case "gloss":
		case "own":
			return true;
	}
}

/** True when only the last letters differ, so the feedback can point at the ending. */
export function endingSlip(answer: string, typed: string): boolean {
	const a = word(answer);
	const b = word(typed);
	if (!b || a === b) return false;
	let same = 0;
	while (same < a.length && a[same] === b[same]) same++;
	return same >= 3 && a.length - same <= 2 && b.length - same <= 2;
}
