import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countForms, coverage, endingsOf } from "./coverage";

describe("the share of Pāli words that open an entry", () => {
	it("knows a word by its endings", () => {
		assert.ok(endingsOf("dhamma").includes("dhammesu"));
		assert.ok(endingsOf("viharati").includes("viharanti"));
		assert.ok(endingsOf("sugati").includes("sugatiṁ"));
		assert.ok(!endingsOf("dhamma").includes("dhammika"));
	});
	it("counts a word every time it's used, and no heading or closing quote", () => {
		const count = countForms(["# Dhamma\n\nDhammo dhammo “dhamman”ti."]);
		assert.equal(count.get("dhammo"), 2);
		assert.equal(count.get("ti"), undefined);
		assert.equal(count.get("dhamma"), undefined);
	});
	it("adds up to a hundred, and counts no word twice", () => {
		const count = new Map([["dhammo", 5], ["ārāme", 2], ["ārāmāti", 1], ["kho", 2]]);
		assert.deepEqual(
			coverage(
				count,
				[{ word: "dhamma", uses: 5, forms: ["dhammo"] }],
				[
					["arama", "ārāma", "monastery", 0],
					["dhamma", "dhamma", "the teaching", 1, "dhammo"],
				],
				{},
			),
			{ written: 50, gathered: 30, dictionaries: 20, entries: 1 },
		);
	});
});
