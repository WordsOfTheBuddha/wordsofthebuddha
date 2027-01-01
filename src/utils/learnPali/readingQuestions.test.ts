import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { WRITTEN_PLACES } from "../../data/learnPali/places";
import { SEEDS as PASSAGES } from "../../data/learnPali/seeds";
import { GRAMMAR_GUIDES } from "../../data/learnPali/grammar";
import { READING_QUESTIONS } from "../../data/learnPali/readingQuestions";
import { allItems, courseWith } from "../../data/learnPali";
import { reviewItemsFor } from "./parts";
import type { SeedProgress } from "./progress";

/** Letters only, so that a line may be cut at a comma or run over a line break. */
const letters = (text: string) => text.toLowerCase().normalize("NFC").replace(/[^\p{L}]+/gu, " ").trim();
const source = (suttaId: string) =>
	letters(readFileSync(new URL(`../../content/pli/${suttaId.match(/^[a-z]+/)![0]}/${suttaId}.md`, import.meta.url), "utf8"));

test("every line is in its sutta, word for word", () => {
	for (const question of Object.values(READING_QUESTIONS).flat())
		assert.ok(source(question.from).includes(letters(question.line)), question.id);
});

test("reading questions are whole, and belong to their passage", () => {
	const rules = new Set(GRAMMAR_GUIDES.flatMap((guide) => guide.rules.map(({ id }) => id)));
	// A question on an ending with several jobs may point to the guide on them, also when the passage doesn’t open it.
	const jobs = new Set(GRAMMAR_GUIDES.find(({ id }) => id === "one-ending-several-jobs")?.rules.map(({ id }) => id));
	const ids = new Set<string>();
	for (const [seedId, questions] of Object.entries(READING_QUESTIONS)) {
		const seed = PASSAGES.find(({ id }) => id === seedId);
		assert.ok(seed, seedId);
		for (const item of questions) {
			assert.ok(item.id.startsWith(`${seedId}-`) && !ids.has(item.id), item.id);
			ids.add(item.id);
			assert.ok(item.hints.length && item.explanation, item.id);
			for (const rule of item.grammarRuleIds) assert.ok(rules.has(rule) && (seed.grammarRuleIds.includes(rule) || (item.asks === "same-ending" && jobs.has(rule))), `${item.id}: ${rule}`);
			if (item.kind === "single") {
				assert.ok(item.options.some(({ id }) => id === item.correct), item.id);
				for (const { id, why } of item.options) assert.equal(Boolean(why), id !== item.correct, `${item.id}: ${id}`);
			}
			if (item.kind === "tap") {
				assert.ok(item.correct.every((at) => item.words[at]), item.id);
				assert.ok(letters(item.line).includes(letters(item.words.join(" "))), item.id);
			}
		}
	}
});

test("a review with reading questions is as long as one without", () => {
	const saved = { recalls: 1 } as SeedProgress;
	for (const seed of courseWith(WRITTEN_PLACES).seeds.filter(({ reading }) => reading?.length)) {
		const plain = { ...seed, reading: undefined };
		for (const parts of seed.parts ? [undefined, {}] : [undefined])
			for (const recalls of [0, 1])
				for (const mixed of [false, true]) {
					const seen = new Set<string>();
					for (let reviewCount = 0; reviewCount < 12; reviewCount++) {
						const now = { ...saved, parts, recalls, reviewCount } as SeedProgress;
						const items = reviewItemsFor(seed, now, mixed);
						assert.equal(items.length, reviewItemsFor(plain, now, mixed).length, seed.id);
						const reading = items.filter((item) => seed.reading!.some(({ id }) => id === item.id));
						assert.ok(reading.length <= 1, seed.id);
						for (const { id } of reading) seen.add(id);
					}
					assert.equal(seen.size, seed.reading!.length, `${seed.id} asks each of them`);
				}
		assert.ok(allItems(seed).length > allItems(plain).length);
	}
});
