import { GRAMMAR_GUIDES as ALL_GUIDES } from "../../data/learnPali/grammar";
import { openTerms, termsOfGuide } from "../../data/learnPali/grammarTerms";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BADGES,
	FIELD_DUKKHA,
	FIELDS,
	GRAMMAR_GUIDES,
	PATH_FIELDS,
	SEEDS,
	THEMES,
	allItems,
	discourseHref,
	getGrammarGuide,
	getGrammarRule,
	getItem,
	getSeed,
	getTheme,
	grammarGuidanceForItem,
	grammarGuidanceForSeed,
	grammarGuidesForSeed,
	grammarPhraseHref,
} from "../../data/learnPali";
import { PLACES } from "../../data/learnPali/places";
import { QUESTS } from "../../data/learnPali/quests";
import { READINGS } from "../../data/learnPali/readings";
import { allQuestItems } from "./parts";

const repoRoot = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../../..",
);

function normalizePaliText(value: string): string {
	return value
		.toLowerCase()
		.replace(/[\u2018\u2019]/g, "'")
		.replace(/[\u201c\u201d]/g, '"')
		.replace(/\s+/g, " ")
		.trim();
}

function sourcePathFor(suttaId: string): string {
	const collection = suttaId.match(/^[a-z]+/)?.[0];
	assert.ok(collection, `suttaId ${suttaId} should start with a collection prefix`);
	return path.join(repoRoot, "src", "content", "pli", collection, `${suttaId}.md`);
}

const sourceCache = new Map<string, string>();
function sourceText(suttaId: string): string {
	const cached = sourceCache.get(suttaId);
	if (cached) return cached;
	const file = sourcePathFor(suttaId);
	assert.ok(existsSync(file), `missing source file for ${suttaId}: ${file}`);
	const text = normalizePaliText(readFileSync(file, "utf8"));
	sourceCache.set(suttaId, text);
	return text;
}

function stripFrontmatter(raw: string): string {
	return raw.replace(/^---\n[\s\S]*?\n---\n/, "");
}

function contentBlocks(raw: string): string[] {
	return stripFrontmatter(raw)
		.split(/\n\n+/)
		.map((block) => block.trim())
		.filter((block) => block.length > 0 && !block.startsWith("---"));
}

function paragraphPairsFor(
	suttaId: string,
): Array<{ paragraph: number; english: string; pali: string }> {
	const collection = suttaId.match(/^[a-z]+/)?.[0];
	assert.ok(collection, `suttaId ${suttaId} should start with a collection prefix`);
	const paliFile = path.join(
		repoRoot,
		"src",
		"content",
		"pli",
		collection,
		`${suttaId}.md`,
	);
	const englishFile = path.join(
		repoRoot,
		"src",
		"content",
		"en",
		collection,
		`${suttaId}.mdx`,
	);
	assert.ok(existsSync(paliFile), `missing Pali source for ${suttaId}: ${paliFile}`);
	assert.ok(existsSync(englishFile), `missing English source for ${suttaId}: ${englishFile}`);
	const paliBlocks = contentBlocks(readFileSync(paliFile, "utf8"));
	const englishBlocks = contentBlocks(readFileSync(englishFile, "utf8"));
	assert.equal(
		englishBlocks.length,
		paliBlocks.length,
		`${suttaId} Pali/English block counts should align for paragraph numbering`,
	);
	const pairs: Array<{ paragraph: number; english: string; pali: string }> = [];
	let paragraph = 1;
	englishBlocks.forEach((block, index) => {
		// Matches processBlocks: only plain English paragraphs increment the
		// displayed paragraph number.
		const isPlain =
			!block.startsWith("#") &&
			(!block.startsWith("<") || block.startsWith("<collapse>")) &&
			!block.startsWith("```") &&
			!block.startsWith("import ");
		if (!isPlain) return;
		pairs.push({
			paragraph,
			english: block,
			pali: paliBlocks[index] ?? "",
		});
		paragraph += 1;
	});
	return pairs;
}

test("pilot field has six seeds and twenty-four items", () => {
	assert.equal(FIELD_DUKKHA.seedIds.length, 6);
	const items = FIELD_DUKKHA.seedIds.flatMap((seedId) => {
		const seed = SEEDS.find((entry) => entry.id === seedId);
		assert.ok(seed, `field references missing seed ${seedId}`);
		return seed.items;
	});
	assert.equal(items.length, 24);
	assert.deepEqual(
		FIELDS.map((field) => field.id),
		["dukkha"],
	);
});

test("default path plans four fields grounded in the four noble truths", () => {
	assert.equal(PATH_FIELDS.length, 4);
	assert.deepEqual(
		PATH_FIELDS.map((field) => field.id),
		["dukkha", "samudaya", "nirodha", "magga"],
	);
	assert.equal(PATH_FIELDS[0].status, "pilot");
	assert.equal(
		PATH_FIELDS.filter((field) => field.status === "planned").length,
		3,
	);
});

test("seed and item ids are unique and structurally valid", () => {
	const seedIds = new Set<string>();
	const itemIds = new Set<string>();
	for (const seed of SEEDS) {
		assert.ok(!seedIds.has(seed.id), `duplicate seed id ${seed.id}`);
		seedIds.add(seed.id);
		assert.ok(seed.title.trim().length > 0, `${seed.id} needs a title`);
		assert.ok(seed.pali.trim().length > 0, `${seed.id} needs Pali`);
		assert.ok(seed.english.trim().length > 0, `${seed.id} needs English`);
		assert.ok(
			!seed.english.includes("|") && !seed.english.includes("::"),
			`${seed.id} English should be plain translation text`,
		);
		assert.ok(seed.contextNote.trim().length > 0, `${seed.id} needs context`);
		assert.ok(seed.paliKey.plain.trim().length > 0, `${seed.id} needs a Pali key`);
		assert.ok(seed.items.length >= 3, `${seed.id} needs at least three items`);
		assert.ok(
			discourseHref(seed.suttaId) === `/${seed.suttaId}`,
			`${seed.id} should cross-link to its discourse`,
		);

		for (const item of seed.items) {
			assert.ok(!itemIds.has(item.id), `duplicate item id ${item.id}`);
			itemIds.add(item.id);
			assert.ok(item.prompt.trim().length > 0, `${item.id} needs a prompt`);
			assert.ok(item.explanation.trim().length > 0, `${item.id} needs an explanation`);
			assert.ok(item.hints.length >= 1, `${item.id} needs at least one hint`);
			assert.ok(
				["meaning", "form", "function", "context", "production"].includes(
					item.skill,
				),
				`${item.id} has invalid skill`,
			);

			if (item.kind === "single" || item.kind === "multi") {
				const optionIds = item.options.map((option) => option.id);
				assert.ok(optionIds.length >= 2, `${item.id} needs options`);
				assert.equal(
					new Set(optionIds).size,
					optionIds.length,
					`${item.id} has duplicate option ids`,
				);
				if (item.kind === "single") {
					assert.ok(optionIds.includes(item.correct), `${item.id} correct id missing`);
				} else {
					assert.ok(item.correct.length > 0, `${item.id} needs correct options`);
					for (const id of item.correct) {
						assert.ok(optionIds.includes(id), `${item.id} correct id ${id} missing`);
					}
				}
			} else if (item.kind === "cloze") {
				assert.ok(item.answers.length > 0, `${item.id} needs answers`);
				assert.ok(item.display.trim().length > 0, `${item.id} needs display form`);
				assert.ok(
					item.answers.includes(item.display),
					`${item.id} display should be an accepted answer`,
				);
				if (item.wordBank) {
					assert.ok(
						item.wordBank.includes(item.display),
						`${item.id} word bank should include the answer`,
					);
				}
			}
		}
	}
});

test("every Pali line is verbatim from the repository source (case-insensitive first letter)", () => {
	for (const seed of SEEDS) {
		const source = sourceText(seed.suttaId);
		const lines = seed.pali
			.split("\n")
			.map((line) => normalizePaliText(line))
			.filter(Boolean);
		assert.ok(lines.length > 0, `${seed.id} has no Pali lines`);
		for (const line of lines) {
			assert.ok(
				source.includes(line),
				`${seed.id} Pali line not found in ${seed.suttaId}: ${line}`,
			);
		}

		for (const item of seed.items) {
			if (item.kind !== "cloze") continue;
			for (const answer of item.answers) {
				const filled = normalizePaliText(
					`${item.before}${answer}${item.after}`,
				);
				assert.ok(
					source.includes(filled),
					`${seed.id}/${item.id} cloze is not a verbatim passage: ${filled}`,
				);
			}
		}
	}
});

test("cloze display word appears in the seed passage", () => {
	for (const seed of SEEDS) {
		const passage = normalizePaliText(seed.pali);
		for (const item of seed.items) {
			if (item.kind !== "cloze") continue;
			assert.ok(
				passage.includes(normalizePaliText(item.display)),
				`${seed.id}/${item.id} answer ${item.display} not in passage`,
			);
		}
	}
});

test("themes and seed theme links are reciprocal and valid", () => {
	const seedIds = new Set(SEEDS.map((seed) => seed.id));
	const themeIds = new Set(THEMES.map((theme) => theme.id));
	assert.equal(themeIds.size, THEMES.length, "theme ids should be unique");

	for (const theme of THEMES) {
		assert.ok(theme.seedIds.length > 0, `theme ${theme.id} has no seeds`);
		assert.ok(theme.description.trim().length > 0, `theme ${theme.id} needs a description`);
		for (const seedId of theme.seedIds) {
			assert.ok(seedIds.has(seedId), `theme ${theme.id} references missing seed ${seedId}`);
			const seed = SEEDS.find((entry) => entry.id === seedId)!;
			assert.ok(
				seed.themeIds.includes(theme.id),
				`seed ${seedId} should include theme ${theme.id}`,
			);
		}
	}

	for (const seed of SEEDS) {
		assert.ok(seed.themeIds.length > 0, `seed ${seed.id} has no themes`);
		for (const themeId of seed.themeIds) {
			const theme = getTheme(themeId);
			assert.ok(theme, `seed ${seed.id} references missing theme ${themeId}`);
			assert.ok(
				theme.seedIds.includes(seed.id),
				`theme ${themeId} should include seed ${seed.id}`,
			);
		}
	}

	const interestPacks = ["sati", "loving-kindness", "heedfulness"];
	for (const id of interestPacks) {
		const theme = getTheme(id);
		assert.ok(theme, `missing interest pack ${id}`);
		assert.ok(
			theme.seedIds.length >= 2 && theme.seedIds.length <= 3,
			`interest pack ${id} should have 2–3 seeds`,
		);
	}
});

test("badges are unique and non-empty", () => {
	const ids = BADGES.map((badge) => badge.id);
	assert.equal(new Set(ids).size, ids.length);
	for (const badge of BADGES) {
		assert.ok(badge.title.trim().length > 0);
		assert.ok(badge.description.trim().length > 0);
	}
});

test("grammar guides and rules are unique, valid, and linked reciprocally", () => {
	const seedIds = new Set(SEEDS.map((seed) => seed.id));
	const guideIds = new Set<string>();
	const ruleIds = new Set<string>();
	assert.ok(GRAMMAR_GUIDES.length >= 6);
	for (const guide of GRAMMAR_GUIDES) {
		assert.ok(guide.id.trim().length > 0);
		assert.ok(!guideIds.has(guide.id), `duplicate grammar guide id ${guide.id}`);
		guideIds.add(guide.id);
		assert.ok(guide.title.trim().length > 0);
		assert.ok(guide.summary.trim().length > 0);
		assert.ok(guide.rules.length >= 3, `${guide.id} should have at least 3 rules`);
		// The later guides belong to passages that are not written yet.
		if (guide.order <= 6) assert.ok(guide.seedIds.length >= 1, `${guide.id} should link to at least 1 seed`);
		for (const seedId of guide.seedIds) {
			assert.ok(seedIds.has(seedId), `${guide.id} references missing seed ${seedId}`);
			const seed = getSeed(seedId)!;
			assert.ok(
				seed.grammarRuleIds.some((ruleId) =>
					guide.rules.some((rule) => rule.id === ruleId),
				),
				`${guide.id} seed ${seedId} should reference a rule from this guide`,
			);
			assert.ok(
				grammarGuidesForSeed(seedId).some((entry) => entry.id === guide.id),
				`grammarGuidesForSeed(${seedId}) should include ${guide.id}`,
			);
		}
		for (const rule of guide.rules) {
			assert.ok(rule.id.trim().length > 0);
			assert.ok(!ruleIds.has(rule.id), `duplicate grammar rule id ${rule.id}`);
			ruleIds.add(rule.id);
			assert.ok(rule.pattern.trim().length > 0, `${rule.id} needs a pattern`);
			assert.ok(rule.role.trim().length > 0, `${rule.id} needs a role`);
			const phrase = rule.phrase;
			assert.ok(phrase.gloss.trim().length > 0, `${rule.id} phrase needs a gloss`);
			assert.ok(phrase.passageLabel.trim().length > 0, `${rule.id} phrase needs a label`);
			assert.ok(Number.isInteger(phrase.paragraph) && phrase.paragraph > 0);
			assert.ok(phrase.segments.length >= 1, `${rule.id} phrase needs segments`);
			assert.ok(
				phrase.segments.some((segment) => segment.focus === true),
				`${rule.id} phrase needs a bold focus segment`,
			);
			assert.ok(
				phrase.segments.some((segment) => segment.text.trim().length > 0),
				`${rule.id} phrase needs text`,
			);
			assert.equal(
				grammarPhraseHref(phrase),
				`/${phrase.suttaId}#${phrase.paragraph}`,
				`${rule.id} source link should point to its paragraph`,
			);
			const phraseText = normalizePaliText(
				phrase.segments.map((segment) => segment.text).join(""),
			);
			const source = sourceText(phrase.suttaId);
			assert.ok(
				source.includes(phraseText),
				`${rule.id} phrase is not verbatim in ${phrase.suttaId}: ${phraseText}`,
			);
			const pairs = paragraphPairsFor(phrase.suttaId);
			const target = pairs.find((pair) => pair.paragraph === phrase.paragraph);
			assert.ok(target, `${rule.id} references missing paragraph ${phrase.paragraph}`);
			assert.ok(
				normalizePaliText(target!.pali).includes(phraseText),
				`${rule.id} phrase not found in ${phrase.suttaId} paragraph ${phrase.paragraph}: ${phraseText}`,
			);
		}
		assert.ok(guide.checks.length >= 1, `${guide.id} has no questions`);
		assert.equal(new Set(guide.checks.map(({ id }) => id)).size, guide.checks.length);
	}
	for (const ruleId of ruleIds) {
		assert.ok(getGrammarRule(ruleId), `missing grammar rule lookup ${ruleId}`);
	}
	for (const guideId of guideIds) {
		assert.ok(getGrammarGuide(guideId), `missing grammar guide lookup ${guideId}`);
	}
});

test("the usual terms belong to guides on the site, with examples the course has", () => {
	const known = normalizePaliText(
		[
			...SEEDS.map(({ pali }) => pali),
			...GRAMMAR_GUIDES.flatMap(({ rules, checks }) => [
				...rules.map(({ phrase }) => phrase.segments.map(({ text }) => text).join("")),
				JSON.stringify(checks),
			]),
		].join(" "),
	);
	const open = openTerms((id) => Boolean(getGrammarGuide(id)));
	for (const { title, rows } of open) {
		assert.ok(title && rows.length, title);
		for (const { plain, pali, guides } of rows) {
			assert.ok(guides.length && guides.every((id) => ALL_GUIDES.some((guide) => guide.id === id)), `${plain} names a missing guide`);
			for (const piece of pali.split(" … ")) {
				assert.ok(known.includes(normalizePaliText(piece)), `${plain}: ${piece} is not in the course`);
			}
		}
	}
	for (const { id } of ALL_GUIDES) assert.ok(termsOfGuide(id).length, `${id} has no terms`);
});

test("seeds and items map to valid grammar rules from their guides", () => {
	const ruleIds = new Set(
		GRAMMAR_GUIDES.flatMap((guide) => guide.rules.map((rule) => rule.id)),
	);
	for (const seed of SEEDS) {
		assert.ok(
			seed.grammarRuleIds.length >= 1 && seed.grammarRuleIds.length <= 3,
			`${seed.id} should map to 1–3 grammar rules`,
		);
		assert.equal(
			new Set(seed.grammarRuleIds).size,
			seed.grammarRuleIds.length,
			`${seed.id} has duplicate grammar rule ids`,
		);
		for (const ruleId of seed.grammarRuleIds) {
			assert.ok(ruleIds.has(ruleId), `${seed.id} references missing grammar rule ${ruleId}`);
			const entry = getGrammarRule(ruleId)!;
			assert.ok(
				entry.guide.seedIds.includes(seed.id),
				`guide ${entry.guide.id} should list seed ${seed.id}`,
			);
		}
		assert.equal(
			grammarGuidanceForSeed(seed.id).length,
			seed.grammarRuleIds.length,
			`${seed.id} grammar guidance should resolve every rule`,
		);
		for (const item of seed.items) {
			assert.ok(item.grammarRuleIds.length >= 1, `${item.id} needs grammar rule mapping`);
			for (const ruleId of item.grammarRuleIds) {
				assert.ok(ruleIds.has(ruleId), `${item.id} references missing grammar rule ${ruleId}`);
				assert.ok(
					seed.grammarRuleIds.includes(ruleId),
					`${item.id} rule ${ruleId} should belong to seed ${seed.id}`,
				);
			}
			assert.equal(
				grammarGuidanceForItem(item).length,
				item.grammarRuleIds.length,
				`${item.id} grammar guidance should resolve every rule`,
			);
			assert.ok(getItem(item.id)?.item.id === item.id);
		}
	}
});

test("parts are the passage itself, and their lines are verbatim", () => {
	for (const seed of SEEDS) {
		if (!seed.parts) continue;
		const oneLine = (text: string) => text.replace(/\s+/g, " ");
		assert.equal(oneLine(seed.parts.map((part) => part.pali).join(" ")), oneLine(seed.pali));
		assert.ok(seed.ownWords, `${seed.id} needs an own-words step`);
		const source = sourceText(seed.suttaId);
		const plain = (text: string) => normalizePaliText(text).replace(/[.,;—]/g, "");
		const ids = allItems(seed).map((item) => item.id);
		assert.equal(new Set(ids).size, ids.length, `${seed.id} has duplicate item ids`);
		for (const part of seed.parts) {
			for (const item of part.items) {
				assert.ok(item.hints.length >= 1, `${item.id} needs a hint`);
				for (const ruleId of item.grammarRuleIds) {
					assert.ok(seed.grammarRuleIds.includes(ruleId), `${item.id}: ${ruleId}`);
				}
				for (const word of item.focus ?? []) {
					assert.ok(normalizePaliText(part.pali).includes(word), `${item.id}: ${word}`);
				}
				if (item.kind === "cloze") {
					assert.ok(
						source.includes(normalizePaliText(`${item.before}${item.display}${item.after}`)),
						`${item.id} is not verbatim`,
					);
				}
				if (item.kind === "order") {
					assert.ok(plain(source).includes(plain(item.chunks.join(" "))), `${item.id} is not verbatim`);
				}
			}
		}
	}
});

test("new lines are verbatim, on the paragraph they link to, and not from the passage itself", () => {
	const plain = (text: string) => normalizePaliText(text.replace(/::[^|]*|[|*_]/g, ""));
	const lines = [
		...SEEDS.map(({ id, pali, newLine, dailyLife = [] }) => ({ id, pali: [pali], newLine, items: dailyLife })),
		...Object.entries(QUESTS).map(([id, { needs, tasks, newLine, items }]) => ({
			id,
			pali: needs.map((seedId) => getSeed(seedId)?.pali ?? ""),
			newLine,
			items: [...tasks.items, ...items].filter(({ kind }) => kind !== "own"),
		})),
	];
	for (const { id, pali, newLine, items } of lines) {
		if (newLine) {
			if (newLine.guide) assert.ok(getGrammarGuide(newLine.guide), `${id} names a missing guide`);
			assert.ok(sourceText(newLine.suttaId).includes(normalizePaliText(newLine.pali)), `${id} new line`);
			const pair = paragraphPairsFor(newLine.suttaId)[newLine.paragraph - 1];
			assert.ok(normalizePaliText(pair.pali).includes(normalizePaliText(newLine.pali)), `${id} Pali paragraph`);
			assert.ok(plain(pair.english).includes(plain(newLine.english)), `${id} English paragraph`);
			assert.ok(pali.every((known) => !normalizePaliText(known).includes(normalizePaliText(newLine.pali))));
		}
		for (const item of [...(newLine?.items ?? []), ...items]) {
			assert.ok(item.hints.length && item.explanation, item.id);
		}
	}
	const ids = [...SEEDS.flatMap(allItems), ...Object.values(QUESTS).flatMap(allQuestItems), ...READINGS.flatMap(({ lines }) => lines.flatMap(({ items }) => items))].map(({ id }) => id);
	assert.equal(new Set(ids).size, ids.length, "question ids are unique");
});

test("a line shown beside a question is verbatim, and not one the learner has already", () => {
	const plain = (text: string) => normalizePaliText(text.replace(/::[^|]*|[|*_]/g, ""));
	let checked = 0;
	for (const seed of SEEDS) {
		for (const { id, beside } of allItems(seed)) {
			if (!beside) continue;
			checked += 1;
			const pair = paragraphPairsFor(beside.from).find(({ pali }) => normalizePaliText(pali).includes(normalizePaliText(beside.pali)));
			assert.ok(pair, `${id}: ${beside.pali}`);
			assert.ok(plain(pair.english).includes(plain(beside.english)), `${id}: ${beside.english}`);
			for (const known of [seed.pali, seed.newLine?.pali ?? ""]) {
				assert.ok(!normalizePaliText(known).includes(normalizePaliText(beside.pali)), `${id} shows a line twice`);
			}
		}
	}
	assert.ok(checked, "some question shows a line beside it");
});

test("longer readings are verbatim, line by line, and ask something of each line", () => {
	const plain = (text: string) => normalizePaliText(text.replace(/::[^|]*|[|*_]/g, ""));
	for (const { id, place, suttaId, needs, method, lines } of READINGS) {
		assert.ok(PLACES.some((entry) => entry.id === place), id);
		assert.ok(needs.length && needs.every((guide) => getGrammarGuide(guide)), `${id} names a missing guide`);
		assert.ok(method.length && lines.length, id);
		const pairs = paragraphPairsFor(suttaId);
		for (const { pali, english, paragraph, items } of lines) {
			assert.ok(items.length, `${id}: “${pali}” has no question`);
			assert.ok(normalizePaliText(pairs[paragraph - 1].pali).includes(normalizePaliText(pali)), `${id}: ${pali}`);
			assert.ok(plain(pairs[paragraph - 1].english).includes(plain(english)), `${id}: ${english}`);
		}
	}
});
