import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { PLACES } from "../../data/learnPali/places";
import { readingOf, type ReadingRun } from "./reading";

const text = (runs: ReadingRun[]) => runs.map((run) => (typeof run === "string" ? run : run[0])).join("");

test("a paragraph keeps its notes, and drops the marks and the repeated address", () => {
	const { title, paliTitle, paragraphs } = readingOf(
		"Paṭhama sutta - The First",
		"### Eka\n\nIdha, bhikkhave, bhikkhu.",
		"### One\n\n“|Bhikkhus,::::| here a |bhikkhu::monk [bhikkhu]| <collapse>is *mindful*</collapse>.",
	);
	assert.deepEqual([title, paliTitle], ["The First", "Paṭhama sutta"]);
	assert.deepEqual(paragraphs, [
		{ heading: true, pali: "Eka", english: ["One"] },
		{
			pali: "Idha, bhikkhave, bhikkhu.",
			english: ["“Here a ", ["bhikkhu", "monk [bhikkhu]"], " is mindful."],
		},
	]);
});

const source = (folder: string, id: string) => {
	const path = `src/content/${folder}/${id.match(/^[a-z]+/)?.[0]}/${id}${folder === "en" ? ".mdx" : ".md"}`;
	assert.ok(existsSync(path), path);
	const [, front, ...body] = readFileSync(path, "utf8").split(/^---$/m);
	return { title: front.match(/^title: (.+)$/m)?.[1] ?? "", body: body.join("---") };
};

test("every discourse in a story can be read in the grove, beside its Pāli", () => {
	for (const { events } of PLACES) {
		for (const { suttaId, part, pali, title } of events) {
			const english = source("en", suttaId);
			const reading = readingOf(english.title, source("pli", suttaId).body, english.body);
			const { paragraphs } = reading;
			assert.ok(reading.title && paragraphs.length > 1, suttaId);
			for (const paragraph of paragraphs) {
				assert.ok(paragraph.pali, `${suttaId} has a paragraph without Pāli`);
				assert.doesNotMatch(text(paragraph.english) + paragraph.pali, /[|<>*#]|::/, suttaId);
			}
			const [from, to] = part ?? [1, paragraphs.length];
			assert.ok(from >= 1 && from <= to && to <= paragraphs.length, title);
			const letters = (words: string) => words.toLowerCase().replace(/[^\p{L}]+/gu, "");
			if (pali) {
				const said = letters(
					paragraphs
						.slice(from - 1, to)
						.map((paragraph) => paragraph.pali)
						.join(" "),
				);
				assert.ok(said.includes(letters(pali)), `${title}: its line is not in the part shown`);
			}
		}
	}
});
