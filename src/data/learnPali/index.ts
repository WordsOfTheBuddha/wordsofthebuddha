import { knowWords } from "../../utils/learnPali/normalize";
import { BADGES } from "./badges";
import { FIELD_DUKKHA, FIELDS, PATH_FIELDS } from "./fields";
import { GRAMMAR_GUIDES as ALL_GUIDES } from "./grammar";
import { GROVE_GUIDES } from "./groveGuides";
import { NEXT_STEPS } from "./nextSteps";
import { PLACES, WRITTEN_PLACES, type LearnPaliPlace } from "./places";
import { READING_QUESTIONS } from "./readingQuestions";
import { SEEDS as PASSAGES } from "./seeds";
import { THEMES as ALL_THEMES } from "./themes";
import type {
	GrammarPhrase,
	GrammarRule,
	LearnPaliField,
	LearnPaliGrammarGuide,
	LearnPaliItem,
	LearnPaliSeed,
	LearnPaliTheme,
	RecallItem,
} from "./types";

/** What the course has when these places are open. Guides written for the other places wait with them. */
export function courseWith(places: LearnPaliPlace[]) {
	const waiting = new Set(
		WRITTEN_PLACES.filter((place) => !places.includes(place)).flatMap(({ seedIds }) => seedIds),
	);
	/** Without the passages that wait. */
	const ready = <T extends { seedIds: string[] }>(entry: T): T => ({
		...entry,
		seedIds: entry.seedIds.filter((id) => !waiting.has(id)),
	});
	return {
		seeds: PASSAGES.filter(({ id }) => !waiting.has(id)).map(
			(seed): LearnPaliSeed => ({
				...seed,
				...NEXT_STEPS[seed.id],
				reading: READING_QUESTIONS[seed.id],
			}),
		),
		guides: ALL_GUIDES.filter(
			(guide) => !GROVE_GUIDES.includes(guide) || guide.seedIds.some((id) => !waiting.has(id)),
		).map(ready),
		themes: ALL_THEMES.map(ready).filter(({ seedIds }) => seedIds.length),
	};
}

const { seeds: SEEDS, guides: GRAMMAR_GUIDES, themes: THEMES } = courseWith(PLACES);

export {
	BADGES,
	FIELD_DUKKHA,
	FIELDS,
	GRAMMAR_GUIDES,
	PATH_FIELDS,
	SEEDS,
	THEMES,
};
export type * from "./types";

// Typed in place of each other, two words of the course are never a slip of the finger.
knowWords(
	SEEDS.flatMap((seed) => [
		seed.pali,
		seed.newLine?.pali ?? "",
		...seed.items.flatMap((item) => (item.kind === "cloze" ? [item.display, ...(item.wordBank ?? [])] : [])),
	]),
);

const seedById = new Map(SEEDS.map((seed) => [seed.id, seed]));
const themeById = new Map(THEMES.map((theme) => [theme.id, theme]));
const fieldById = new Map(FIELDS.map((field) => [field.id, field]));
const grammarById = new Map(GRAMMAR_GUIDES.map((guide) => [guide.id, guide]));
const grammarRuleById = new Map<
	string,
	{ guide: LearnPaliGrammarGuide; rule: GrammarRule }
>();
for (const guide of GRAMMAR_GUIDES) {
	for (const rule of guide.rules) {
		grammarRuleById.set(rule.id, { guide, rule });
	}
}
const itemById = new Map<string, { seed: LearnPaliSeed; item: LearnPaliItem }>();
for (const seed of SEEDS) {
	for (const item of allItems(seed)) {
		itemById.set(item.id, { seed, item });
	}
}

/** Every question a passage has: its reviews, its parts, recall, further steps and reading. */
export function allItems(seed: LearnPaliSeed): LearnPaliItem[] {
	return [
		...seed.items,
		...(seed.parts ?? []).flatMap((part) => part.items),
		...recallItems(seed),
		...(seed.newLine?.items ?? []),
		...(seed.ownWords ? [seed.ownWords] : []),
		...(seed.dailyLife ?? []),
		...(seed.reading ?? []),
	];
}

/** What is recalled in one go: a part of a longer passage, a verse, or the whole of a short passage. */
function linesOf(seed: LearnPaliSeed): { id: string; pali: string; english: string }[] {
	if (seed.parts) return seed.parts;
	const english = seed.english.split("\n\n");
	const verses = seed.pali.split("\n\n");
	if (verses.length !== english.length) return [{ id: "1", pali: seed.pali, english: seed.english }];
	return verses.map((pali, i) => ({ id: String(i + 1), pali, english: english[i] }));
}

/** One recall from memory, typed or said aloud, for each of those lines. */
export function recallItems(seed: LearnPaliSeed): RecallItem[] {
	return linesOf(seed).map((part) => ({
		id: `${seed.id}-recall-${part.id}`,
		kind: "recall",
		skill: "production",
		prompt: `Type or say this from memory: “${part.english.replace(/[.,;:]$/, "").replace(/“/g, "‘").replace(/”/g, "’")}”`,
		line: part.pali,
		passage: seed.pali,
		hints: [`It begins with ${part.pali.replace(/^“/, "").split(/[\s,—”]+/)[0]}.`],
		explanation: "Each time you recall a line without looking, it stays with you longer.",
		grammarRuleIds: [],
	}));
}

export function getSeed(id: string): LearnPaliSeed | undefined {
	return seedById.get(id);
}

export function getTheme(id: string): LearnPaliTheme | undefined {
	return themeById.get(id);
}

export function getField(id: string): LearnPaliField | undefined {
	return fieldById.get(id);
}

export function getItem(
	id: string,
): { seed: LearnPaliSeed; item: LearnPaliItem } | undefined {
	return itemById.get(id);
}

export function seedsForTheme(themeId: string | null | undefined): LearnPaliSeed[] {
	if (!themeId) return [];
	const theme = themeById.get(themeId);
	if (!theme) return [];
	return theme.seedIds
		.map((seedId) => seedById.get(seedId))
		.filter((seed): seed is LearnPaliSeed => Boolean(seed));
}

export function seedsForField(fieldId: string): LearnPaliSeed[] {
	const field = fieldById.get(fieldId);
	if (!field) return [];
	return field.seedIds
		.map((seedId) => seedById.get(seedId))
		.filter((seed): seed is LearnPaliSeed => Boolean(seed));
}

/** Canonical page for a discourse passage on the site. */
export function discourseHref(suttaId: string): string {
	return `/${suttaId}`;
}

/** Deep link to the specific paragraph containing a grammar phrase. */
export function grammarPhraseHref(phrase: GrammarPhrase): string {
	return `/${phrase.suttaId}#${phrase.paragraph}`;
}

export function getGrammarGuide(id: string): LearnPaliGrammarGuide | undefined {
	return grammarById.get(id);
}

export function getGrammarRule(
	id: string,
): { guide: LearnPaliGrammarGuide; rule: GrammarRule } | undefined {
	return grammarRuleById.get(id);
}

export function grammarGuidesForSeed(seedId: string): LearnPaliGrammarGuide[] {
	return GRAMMAR_GUIDES.filter((guide) => guide.seedIds.includes(seedId));
}

export function grammarGuidanceForSeed(
	seedId: string,
): Array<{ guide: LearnPaliGrammarGuide; rule: GrammarRule }> {
	const seed = seedById.get(seedId);
	if (!seed) return [];
	return seed.grammarRuleIds
		.map((ruleId) => grammarRuleById.get(ruleId))
		.filter(
			(
				entry,
			): entry is { guide: LearnPaliGrammarGuide; rule: GrammarRule } =>
				Boolean(entry),
		);
}

export function grammarGuidanceForItem(
	item: LearnPaliItem,
): Array<{ guide: LearnPaliGrammarGuide; rule: GrammarRule }> {
	return item.grammarRuleIds
		.map((ruleId) => grammarRuleById.get(ruleId))
		.filter(
			(
				entry,
			): entry is { guide: LearnPaliGrammarGuide; rule: GrammarRule } =>
				Boolean(entry),
		);
}
