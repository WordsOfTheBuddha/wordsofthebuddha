import assert from "node:assert/strict";
import { test } from "node:test";
import { GRAMMAR_GUIDES, SEEDS, allItems } from "../../data/learnPali";
import { QUESTS } from "../../data/learnPali/quests";
import { READINGS } from "../../data/learnPali/readings";
import type { LearnPaliItem, OrderItem, SortItem, TapItem } from "../../data/learnPali/types";
import { isItemCorrect, orderPieces } from "./normalize";
import { emptySelection, isAnswerReady, questionBody, tapAnswer, type Ask } from "./question";
import { allQuestItems } from "./parts";
import { choiceOrder } from "./session";

const base = {
	id: "x",
	skill: "form" as const,
	prompt: "?",
	hints: [],
	explanation: "!",
	grammarRuleIds: [],
};
const ask = (item: LearnPaliItem): Ask => ({
	order: choiceOrder(item),
	selection: emptySelection(item),
	matchRow: null,
	checked: false,
});
/** Taps one after another, as a learner would. */
const tapping = (item: LearnPaliItem, ...taps: [action: string, value: string][]): Ask =>
	taps.reduce(
		(state, [action, value]) => ({ ...state, ...tapAnswer(item, state, action, value) }),
		ask(item),
	);

test("one word to tap moves, and several gather", () => {
	const one: TapItem = { ...base, kind: "tap", words: ["na", "labhati"], correct: [0] };
	const moved = tapping(one, ["tap-word", "1"], ["tap-word", "0"]);
	assert.deepEqual(moved.selection, ["0"]);
	assert.ok(isItemCorrect(one, moved.selection));

	const two: TapItem = { ...one, correct: [0, 1] };
	assert.ok(!isItemCorrect(two, tapping(two, ["tap-word", "1"]).selection));
	assert.ok(isItemCorrect(two, tapping(two, ["tap-word", "1"], ["tap-word", "0"]).selection));
	assert.deepEqual(tapping(two, ["tap-word", "1"], ["tap-word", "1"]).selection, []);
});

test("cards go to the group that is tapped, and can be taken back", () => {
	const item: SortItem = {
		...base,
		kind: "sort",
		groups: ["one", "many"],
		cards: [
			["dhammo", 0],
			["dhammā", 1],
		],
	};
	const right = tapping(item, ["pick-card", "1"], ["pick-group", "1"], ["pick-group", "0"]);
	assert.deepEqual(right.selection, ["0", "1"]);
	assert.ok(isAnswerReady(item, right.selection) && isItemCorrect(item, right.selection));
	// With every card placed, a tap on a group changes nothing.
	assert.deepEqual({ ...right, ...tapAnswer(item, right, "pick-group", "0") }.selection, ["0", "1"]);
	const back = { ...right, ...tapAnswer(item, right, "pick-card", "0") };
	assert.deepEqual([back.selection, back.matchRow], [["", "1"], 0]);
	assert.ok(!isAnswerReady(item, back.selection));
});

test("a line with pieces that do not belong is right only without them", () => {
	const item: OrderItem = {
		...base,
		kind: "order",
		lang: "en",
		chunks: ["Craving", "should be", "abandoned"],
		extra: ["remembered"],
	};
	assert.equal(orderPieces(item).length, 4);
	const put = (...pieces: string[]) =>
		tapping(item, ...pieces.map((piece): [string, string] => ["place-piece", piece])).selection;
	assert.ok(isItemCorrect(item, put("0", "1", "2")));
	assert.ok(!isItemCorrect(item, put("0", "1", "3")));
	assert.ok(!isItemCorrect(item, put("0", "1", "2", "3")));
	assert.ok(isAnswerReady(item, put("0")) && !isAnswerReady({ ...item, extra: undefined }, put("0")));
});

test("what a learner writes is shown as text, never as part of the page", () => {
	const item: LearnPaliItem = { ...base, kind: "own" };
	const html = questionBody(item, { ...ask(item), selection: "</textarea><img src=x>" });
	assert.ok(!html.includes("<img"));
});

test("every question can be answered", () => {
	const all = [
		...SEEDS.flatMap(allItems),
		...Object.values(QUESTS).flatMap(allQuestItems),
		...READINGS.flatMap(({ lines }) => lines.flatMap(({ items }) => items)),
		...GRAMMAR_GUIDES.flatMap(({ checks }) =>
			checks.map((check) => ({ ...base, kind: "single", ...check }) as LearnPaliItem),
		),
	];
	const answerTo = (item: LearnPaliItem) => {
		switch (item.kind) {
			case "single":
			case "multi":
				return item.correct;
			case "cloze":
				return item.display;
			case "order":
				return item.chunks.map((_, index) => String(index));
			case "tap":
				return item.correct.map(String);
			case "sort":
				return item.cards.map(([, group]) => String(group));
			case "match":
				return item.pairs.map(([, meaning]) => meaning);
			case "recall":
				return item.line;
			case "own":
				return "In my words";
		}
	};
	for (const item of all) {
		assert.ok(item.prompt.trim() && item.explanation.trim(), item.id);
		assert.ok(isAnswerReady(item, answerTo(item)) && isItemCorrect(item, answerTo(item)), item.id);
		assert.ok(!isItemCorrect(item, emptySelection(item)), `${item.id} accepts no answer`);
		if (item.kind === "single" || item.kind === "multi") {
			const ids = item.options.map(({ id }) => id);
			assert.equal(new Set(ids).size, ids.length, item.id);
			assert.ok(
				[item.correct].flat().every((id) => ids.includes(id)),
				item.id,
			);
		}
		if (item.kind === "tap")
			assert.ok(item.correct.length && item.correct.every((at) => item.words[at]), item.id);
		if (item.kind === "sort") {
			assert.ok(
				item.groups.every((_, at) => item.cards.some(([, group]) => group === at)),
				`${item.id} has an empty group`,
			);
			assert.ok(
				item.cards.every(([, group]) => item.groups[group]),
				item.id,
			);
		}
		if (item.kind === "match") {
			const meanings = item.pairs.map(([, meaning]) => meaning);
			assert.equal(new Set(meanings).size, meanings.length, `${item.id} has two of one meaning`);
		}
	}
});
