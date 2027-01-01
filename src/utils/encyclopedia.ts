/**
 * Pure encyclopedia helpers: gloss hits, human/automation merge, and queries.
 * File IO lives in generateEncyclopedia.ts and encyclopediaIndex.ts.
 */

import matter from "gray-matter";
import { splitPaliTerms } from "./extractTooltipPaliTerms";
import { GLOSS_RE, resolveGlossForDisplay } from "./glossDisplay";
import { automationKeyForText } from "./encyclopediaKey";
import { memoizeText } from "./memoizeText";
import { findHeadwordNorm } from "./encyclopediaHeadwords";
import type {
	EncyclopediaEntry,
	EncyclopediaIndexFile,
	EncyclopediaItem,
	EncyclopediaKind,
	EncyclopediaListItem,
	EncyclopediaManualPassage,
	EncyclopediaMeta,
	EncyclopediaOccurrence,
	EncyclopediaOrigin,
	EncyclopediaRelated,
	EncyclopediaSource,
	EncyclopediaStatus,
} from "../types/encyclopedia";

export const ENCYCLOPEDIA_DEFAULT_LIMIT = 40;
export const ENCYCLOPEDIA_MAX_LIMIT = 500;

/** Visible focus ring for filter pills and links on the dark surface. */
export const ENCYCLOPEDIA_FOCUS =
	"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background-color)]";

const KIND_PILL_TONE: Record<EncyclopediaKind, string> = {
	topic: "border-blue-400 text-blue-800 dark:text-blue-300",
	quality: "border-amber-400 text-amber-800 dark:text-amber-300",
	person: "border-emerald-600 text-emerald-800 dark:text-emerald-300",
	simile: "border-violet-400 text-violet-800 dark:text-violet-300",
	place: "border-stone-400 text-stone-700 dark:text-stone-300",
	term: "border-[var(--border-color)] text-[var(--text-color)]",
};

export function encyclopediaKindLabel(kind: EncyclopediaKind): string {
	return kind.charAt(0).toUpperCase() + kind.slice(1);
}

export function encyclopediaStatusLabel(status: EncyclopediaStatus): string {
	return status.charAt(0).toUpperCase() + status.slice(1);
}

/** Colored pill matching the qualities index tags. */
export function kindPillClass(kind: EncyclopediaKind): string {
	return `inline-flex items-center px-2 py-0.5 text-xs font-normal rounded-full border-2 ${KIND_PILL_TONE[kind]}`;
}

export function discourseCountLabel(count: number): string {
	const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
	return n === 1 ? "1 discourse" : `${n} discourses`;
}

/**
 * The drawer line is worth showing when it says more than the English head.
 * "desire" next to a definition of "desire" is the same gloss twice.
 */
export function glossLineDistinctFromLabel(
	label: string | undefined,
	definition: string,
): boolean {
	const line = definition.trim();
	if (!line) return false;
	const head = (label ?? "").trim();
	if (!head) return true;
	return automationKeyForText(line) !== automationKeyForText(head);
}

const KINDS: readonly EncyclopediaKind[] = [
	"term",
	"topic",
	"quality",
	"person",
	"simile",
	"place",
];

const MAP_KINDS = ["topic", "quality", "person", "simile"] as const;

const SOURCES: readonly EncyclopediaSource[] = [
	"tooltip",
	"topic",
	"quality",
	"person",
	"simile",
	"dictionary",
	"editor",
];

const STATUSES: readonly EncyclopediaStatus[] = ["raw", "seeded", "reviewed"];

/** English tokens that must not join a simile or person name onto a headword. */
const TOKEN_STOP = new Set([
	"a",
	"an",
	"the",
	"of",
	"and",
	"or",
	"in",
	"on",
	"to",
	"vs",
	"for",
	"with",
	"from",
	"by",
	"its",
	"his",
	"her",
	"their",
	"into",
	"than",
	"that",
	"this",
]);

export interface GlossHit {
	norm: string;
	pali: string;
	label: string;
	gloss: string;
	discourseId: string;
	discourseTitle: string;
	/** Index of the blank-line block the gloss sits in. */
	blockIndex: number;
}

export function isEncyclopediaKind(value: string | null | undefined): value is EncyclopediaKind {
	return !!value && (KINDS as readonly string[]).includes(value);
}

export function isEncyclopediaStatus(
	value: string | null | undefined,
): value is EncyclopediaStatus {
	return !!value && (STATUSES as readonly string[]).includes(value);
}

export function isMapKind(
	value: string,
): value is EncyclopediaRelated["kind"] {
	return (MAP_KINDS as readonly string[]).includes(value);
}

export { automationKeyForText };

/**
 * URL segment for `/on/:slug`. Same folding as `canonicalOnSlug` in
 * discover-data.ts (non-ASCII letters are dropped, not transliterated).
 * Person and simile slugs are already folded before this runs.
 */
export function onSlug(value: string): string {
	return value
		.toLowerCase()
		.replace(/\s+/g, "-")
		.replace(/[^a-z0-9-]/g, "");
}


/**
 * A bracketed token worth its own headword.
 * English phrases (spaces, no diacritics, no `+`) are not Pāli forms.
 * `kāyagata + sati` stays one headword; lemmata are not guessed.
 */
export function isPaliHeadword(surface: string): boolean {
	const term = surface.trim();
	if (term.length < 2 || term.length > 80) return false;
	if (!/\p{L}/u.test(term)) return false;
	if (
		/\s/.test(term) &&
		!term.includes("+") &&
		!/[^\u0000-\u007f]/.test(term)
	) {
		return false;
	}
	return true;
}

export function cleanPaliToken(raw: string): string {
	return raw
		.trim()
		.replace(/^[\s"'“”‘’([<]+/u, "")
		.replace(/[\s"'“”‘’)\].;:,>]+$/u, "")
		.trim();
}

/** Bracketed Pāli in a tooltip. Markdown links `[label](href)` are not Pāli. */
export function paliTermsInTooltip(tooltip: string): string[] {
	const terms: string[] = [];
	const bracketRe = /\[([^\]]+)\]/g;
	for (const match of tooltip.matchAll(bracketRe)) {
		const index = match.index ?? 0;
		const after = tooltip[index + match[0].length];
		if (after === "(") continue;
		for (const part of splitPaliTerms(match[1] ?? "")) {
			const term = cleanPaliToken(part);
			if (!isPaliHeadword(term)) continue;
			if (/https?:|\/\w/i.test(term)) continue;
			terms.push(term);
		}
	}
	return terms;
}

/**
 * Gloss hits from one English MDX document.
 * Vocatives (`|Bhikkhus,::::|`) are omitted. Discourse id prefers frontmatter `slug`.
 */
export function extractGlossHits(mdxSource: string, fallbackId = ""): GlossHit[] {
	let body = mdxSource;
	let discourseId = fallbackId;
	let discourseTitle = fallbackId;
	try {
		const parsed = matter(mdxSource);
		body = parsed.content;
		const slug = parsed.data?.slug;
		const title = parsed.data?.title;
		if (typeof slug === "string" && slug.trim()) discourseId = slug.trim();
		if (typeof title === "string" && title.trim()) discourseTitle = title.trim();
	} catch {
		body = mdxSource;
	}
	if (!discourseTitle) discourseTitle = discourseId;

	const hits: GlossHit[] = [];
	// A gloss never spans a line, so walking blocks finds the same matches.
	const matches = body.split(/\n\n+/).flatMap((block, blockIndex) =>
		[...block.matchAll(new RegExp(GLOSS_RE.source, "g"))].map((match) => ({
			match,
			blockIndex,
		})),
	);
	for (const { match, blockIndex } of matches) {
		const visible = match[1] ?? "";
		const rest = match[2] ?? "";
		const resolved = resolveGlossForDisplay(visible, rest);
		if (resolved.kind !== "tooltip") continue;
		const gloss = resolved.tooltip.replace(/\s+/g, " ").trim();
		if (!gloss) continue;
		const label = visible.replace(/\s+/g, " ").trim();
		for (const pali of paliTermsInTooltip(gloss)) {
			const norm = automationKeyForText(pali);
			if (norm.length < 2) continue;
			hits.push({
				norm,
				pali,
				label,
				gloss,
				discourseId,
				discourseTitle,
				blockIndex,
			});
		}
	}
	return hits;
}

/** One-line definition: drawer gloss with the Pāli bracket and markdown links removed. */
export function glossDefinition(gloss: string): string {
	return gloss
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
		.replace(/\s*\[[^\]]+\]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

export function entrySenses(entry: EncyclopediaEntry): EncyclopediaItem[] {
	return entry.items.filter(
		(item) => typeof item.gloss === "string" && item.gloss.trim().length > 0,
	);
}

export interface EncyclopediaSenseGroup {
	/** English head shared by the senses, or the headword itself. */
	head: string;
	/** Definition used most often under this head. Empty when it only repeats the head. */
	definition: string;
	/** Other wordings of the same head, most used first. */
	variants: string[];
	/** Pāli spelling in the gloss when it differs from the headword. */
	form?: string;
	keys: string[];
	occurrences: EncyclopediaOccurrence[];
}

function glossForm(entry: EncyclopediaEntry, gloss: string): string | undefined {
	const forms = paliTermsInTooltip(gloss).filter(
		(term) => automationKeyForText(term) === entry.norm,
	);
	const plain = (value: string) =>
		value.normalize("NFC").toLowerCase().replace(/ṃ/g, "ṁ");
	return forms.length > 0 &&
		!forms.some((form) => plain(form) === plain(entry.pali))
		? forms[0]
		: undefined;
}

function definitionPhrases(text: string): string[] {
	return text
		.split(/[,;]/u)
		.map((part) => automationKeyForText(part))
		.filter(Boolean);
}

/**
 * True when every phrase in a variant already appears in the definition, as in
 * "fading of desire, absence of lust" vs "fading of desire".
 */
function definitionCoversVariant(definition: string, variant: string): boolean {
	if (!definition) return false;
	const covered = new Set(definitionPhrases(definition));
	const phrases = definitionPhrases(variant);
	return phrases.length > 0 && phrases.every((phrase) => covered.has(phrase));
}

/**
 * Senses joined by English head: "Mindfulness" and "mindfulness" are one row,
 * and small differences in the gloss become variants. A reviewed sense leads.
 */
export function senseGroups(entry: EncyclopediaEntry): EncyclopediaSenseGroup[] {
	const groups = new Map<string, EncyclopediaSenseGroup & { human: boolean }>();
	const senses = entrySenses(entry);
	const ordered = [
		...senses.filter((sense) => sense.origin === "human"),
		...senses.filter((sense) => sense.origin !== "human"),
	];
	// A gloss on another written form ("dhamme") joins the row its head already has.
	const usesHeadword = (gloss: string) =>
		paliTermsInTooltip(gloss).some((term) => automationKeyForText(term) === entry.norm);
	// Only drop grammatical prefixes when the shorter label is itself attested
	// on this entry. Never infer a sense from a prepositional phrase alone.
	const labels = new Map<string, string>();
	for (const { label } of ordered) {
		if (label && !labels.has(label.toLowerCase())) labels.set(label.toLowerCase(), label);
	}
	const headOf = (sense: EncyclopediaItem) => {
		if (!sense.label || sense.origin === "human") return sense.label || entry.pali;
		const bare = sense.label.replace(
			/^(?:(?:of|by|with|from|in|to|for|is|are|was|were|be)\s+)?(?:(?:the|an?)\s+)?/iu,
			"",
		);
		return labels.get(bare.toLowerCase()) ?? sense.label;
	};
	const headKey = (sense: EncyclopediaItem) => automationKeyForText(headOf(sense));
	const formByHead = new Map<string, string | undefined>();
	for (const sense of ordered) {
		const gloss = sense.gloss ?? "";
		if (formByHead.has(headKey(sense)) || !usesHeadword(gloss)) continue;
		formByHead.set(headKey(sense), glossForm(entry, gloss));
	}
	for (const sense of ordered) {
		const head = headOf(sense);
		const gloss = sense.gloss ?? "";
		const form = usesHeadword(gloss)
			? glossForm(entry, gloss)
			: formByHead.get(headKey(sense));
		const key = `${headKey(sense)}|${form ?? ""}`;
		const text = glossDefinition(gloss);
		const definition = glossLineDistinctFromLabel(head, text) ? text : "";
		let group = groups.get(key);
		if (!group) {
			group = {
				head,
				definition,
				variants: [],
				...(form ? { form } : {}),
				keys: [],
				occurrences: [],
				human: sense.origin === "human",
			};
			groups.set(key, group);
		} else if (definition && !group.definition) {
			group.definition = definition;
		} else if (
			definition &&
			![group.definition, ...group.variants].some(
				(line) => automationKeyForText(line) === automationKeyForText(definition),
			)
		) {
			group.variants.push(definition);
		}
		group.keys.push(sense.automationKey);
		const seen = new Map(group.occurrences.map((occurrence) => [occurrence.id, occurrence]));
		for (const occurrence of sense.occurrences ?? []) {
			const existing = seen.get(occurrence.id);
			if (!existing) {
				const copy = { ...occurrence };
				seen.set(copy.id, copy);
				group.occurrences.push(copy);
			} else if (occurrence.paragraphs?.length) {
				existing.paragraphs = [...new Set([
					...(existing.paragraphs ?? []), ...occurrence.paragraphs,
				])].sort((a, b) => a - b);
			}
		}
	}
	return [...groups.values()]
		.sort(
			(a, b) =>
				Number(b.human) - Number(a.human) ||
				b.occurrences.length - a.occurrences.length,
		)
		.map(({ human: _human, ...group }) => ({
			...group,
			variants: group.variants.filter(
				(variant) => !definitionCoversVariant(group.definition, variant),
			),
		}));
}

/** Collection ids and names in canon order. */
export const COLLECTION_NAMES: ReadonlyArray<[string, string]> = [
	["dn", "Long Discourses"],
	["mn", "Middle Length Discourses"],
	["sn", "Connected Discourses"],
	["an", "Numerical Discourses"],
	["kp", "Minor Passages"],
	["dhp", "The Path of Dhamma"],
	["ud", "Inspired Utterances"],
	["iti", "As It Was Said"],
	["snp", "The Buddha’s Ancient Discourses"],
	["thag", "Verses of the Elder Bhikkhus"],
	["thig", "Verses of the Elder Bhikkhunīs"],
	["kd", "The Great Chapter"],
];

/** Canonical collection id (`dn`, `mn`, `sn`, …) for a discourse slug. */
export function discourseCollection(id: string): string {
	return id.match(/^[a-z]+/i)?.[0]?.toLowerCase() ?? "";
}

/** Canonical order of a discourse's collection; unknown collections go last. */
export function collectionRank(id: string): number {
	const collection = discourseCollection(id);
	const at = COLLECTION_NAMES.findIndex(([prefix]) => prefix === collection);
	return at < 0 ? COLLECTION_NAMES.length : at;
}

export function collectionName(collection: string): string {
	return COLLECTION_NAMES.find(([prefix]) => prefix === collection)?.[1] ?? "Other";
}

export interface EncyclopediaCollectionGroup {
	id: string;
	name: string;
	occurrences: EncyclopediaOccurrence[];
}

/** Every discourse on the entry, once, under its collection in canon order. */
export function collectionGroups(
	entry: EncyclopediaEntry,
): EncyclopediaCollectionGroup[] {
	const byId = new Map<string, EncyclopediaOccurrence>();
	for (const item of entry.items) {
		for (const occurrence of item.occurrences ?? []) {
			if (!byId.has(occurrence.id)) byId.set(occurrence.id, occurrence);
		}
	}
	const groups = new Map<string, EncyclopediaOccurrence[]>();
	for (const occurrence of sortOccurrences([...byId.values()])) {
		const prefix = occurrence.id.match(/^[a-z]+/i)?.[0]?.toLowerCase() ?? "";
		groups.set(prefix, [...(groups.get(prefix) ?? []), occurrence]);
	}
	const rank = (collection: string) => {
		const at = COLLECTION_NAMES.findIndex(([prefix]) => prefix === collection);
		return at < 0 ? COLLECTION_NAMES.length : at;
	};
	return [...groups]
		.sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
		.map(([id, occurrences]) => ({
			id,
			name: COLLECTION_NAMES[rank(id)]?.[1] ?? "Other",
			occurrences,
		}));
}

/**
 * A person whose name happens to be an ordinary word ("citta", mind) must not
 * turn that word into a person. The glosses decide: at least half have to name
 * the headword. An entry with no gloss is the person.
 */
export function glossesNamePerson(
	norm: string,
	labelCounts: ReadonlyMap<string, number>,
): boolean {
	const compact = (value: string) => value.replace(/\s+/g, "");
	let named = 0;
	let total = 0;
	for (const [label, count] of labelCounts) {
		total += count;
		if (compact(automationKeyForText(label)).includes(compact(norm))) {
			named += count;
		}
	}
	return named * 2 >= total;
}

/** First letter of the headword without its accent, for A to Z browsing. */
export function entryLetter(entry: { norm: string }): string {
	return entry.norm.match(/[a-z]/)?.[0] ?? "";
}

/**
 * The person page a gloss address leads to: the gloss only links to one person
 * and has no text of its own. A name shared by several people keeps its page,
 * because it is where a reader tells them apart.
 */
export function personPageOfGloss(entry: EncyclopediaEntry): string | null {
	if (entry.kind !== "person" || entry.related.length !== 1) return null;
	if (entry.items.some((item) => item.gloss?.trim() || item.note?.trim())) return null;
	const [link] = entry.related;
	return link?.kind === "person" ? link.slug : null;
}

export function discourseCount(entry: EncyclopediaEntry): number {
	const ids = new Set<string>();
	for (const item of entry.items) {
		for (const occurrence of item.occurrences ?? []) ids.add(occurrence.id);
	}
	return ids.size;
}

/**
 * Person discourses belong on the headword that is that person
 * (`canki` for Brahmin Caṅkī), not on every token the display name shares.
 */
export function personDiscoursesAttachToNorm(
	norm: string,
	link: { onSlug: string; seedNorms: readonly string[] },
): boolean {
	return link.onSlug === norm || link.seedNorms.includes(norm);
}

/**
 * Quality and topic Pāli occurrences belong on the seeded headword itself,
 * not on every English token the map title shares.
 */
export function mapDiscoursesAttachToNorm(
	norm: string,
	link: {
		source: string;
		onSlug: string;
		seedNorms: readonly string[];
	},
): boolean {
	if (link.source === "person") {
		return personDiscoursesAttachToNorm(norm, link);
	}
	if (link.source === "quality" || link.source === "topic") {
		return link.seedNorms.includes(norm);
	}
	return false;
}

export interface PersonDiscourseGroup {
	title: string;
	occurrences: EncyclopediaOccurrence[];
}

const MAP_DISCOURSE_SOURCES = new Set(["person", "quality", "topic"]);

/** Map-record discourses that a gloss sense does not already list. */
export function mapDiscourseGroups(
	entry: EncyclopediaEntry,
): PersonDiscourseGroup[] {
	const seen = new Set<string>();
	for (const sense of entrySenses(entry)) {
		for (const occurrence of sense.occurrences ?? []) seen.add(occurrence.id);
	}
	const groups: PersonDiscourseGroup[] = [];
	for (const item of entry.items) {
		if (!MAP_DISCOURSE_SOURCES.has(item.source) || !item.occurrences?.length) {
			continue;
		}
		const occurrences = item.occurrences.filter((occurrence) => {
			if (seen.has(occurrence.id)) return false;
			seen.add(occurrence.id);
			return true;
		});
		if (occurrences.length === 0) continue;
		const title =
			entry.related.find(
				(related) =>
					related.kind === item.source && related.slug === item.onSlug,
			)?.title ?? entry.pali;
		groups.push({ title, occurrences });
	}
	return groups;
}

/** Person-record discourses that a gloss sense does not already list. */
export function personDiscourseGroups(
	entry: EncyclopediaEntry,
): PersonDiscourseGroup[] {
	return mapDiscourseGroups({
		...entry,
		items: entry.items.filter((item) => item.source === "person" || item.gloss),
	});
}

const PALI_FINAL_VOWEL = /[aāiīuūeo]$/u;
const PALI_ENDING =
	/^(?:ṁ|ṃ|m|a|ā|i|ī|u|ū|e|o|aṁ|aṃ|iṁ|iṃ|uṁ|uṃ|ya|yā|ssa|smiṁ|smiṃ|mhi|hi|su|naṁ|naṃ|no|ni|ti|si|mi|ma|tha|to|so|ena|āya|ehi|esu|ānaṁ|ānaṃ|assa|asmiṁ|asmiṃ)?$/u;

/** NFC Pāli with `ṃ` folded to `ṁ`. */
export function normalizePaliSurface(value: string): string {
	return value.normalize("NFC").toLowerCase().replace(/ṃ/g, "ṁ");
}

export const paliSurfaceTokens: (text: string) => readonly string[] = memoizeText(
	(text) =>
		normalizePaliSurface(text)
			.split(/[^\p{L}]+/u)
			.filter((token) => token.length >= 2),
);

const paliLemmaParts: (surface: string) => readonly string[] = memoizeText(
	(surface) =>
		normalizePaliSurface(surface)
			.replace(/\s*\+\s*/g, " ")
			.trim()
			.split(/\s+/)
			.filter(Boolean),
);

/**
 * Letters every match of a lemma contains: the stem, less the short `a` that
 * sandhi can swallow. Checking for them first rules out nearly every token.
 */
const lemmaCore = memoizeText((lemma) => {
	const stem = lemma.replace(PALI_FINAL_VOWEL, "");
	return lemma.startsWith("a") ? stem.slice(1) : stem;
});

function wholeWordHasLemma(token: string, lemma: string): boolean {
	if (token === lemma) return true;
	if (
		token.startsWith(lemma) &&
		PALI_ENDING.test(token.slice(lemma.length))
	) {
		return true;
	}
	const stem = lemma.replace(PALI_FINAL_VOWEL, "");
	if (stem.length < 4 || !token.startsWith(stem)) return false;
	const rest = token.slice(stem.length);
	return rest.length <= 4 && PALI_ENDING.test(rest);
}

const INFLECTED_FORMS = new Map<string, string[]>();

function inflectedForms(lemma: string): string[] {
	const cached = INFLECTED_FORMS.get(lemma);
	if (cached) return cached;
	const forms = new Set<string>([lemma]);
	const stem = lemma.replace(PALI_FINAL_VOWEL, "");
	if (stem.length >= 4) {
		for (const ending of ["a", "ā", "aṁ", "o", "i", "ī", "ū", ""]) {
			forms.add(stem + ending);
		}
	}
	const list = [...forms];
	INFLECTED_FORMS.set(lemma, list);
	return list;
}

function tokenEndsWithForm(token: string, form: string): boolean {
	if (form.length < 6 || !token.endsWith(form) || token.length < form.length + 3) {
		return false;
	}
	// `paccuṭṭhāna` and `pariyuṭṭhāna` end with `uṭṭhāna` after a consonant.
	// A true compound member is joined after a vowel, as in `kamma` + `ārāmatā`.
	if (/^[iīuūeo]/u.test(form)) {
		const before = token[token.length - form.length - 1] ?? "";
		return PALI_FINAL_VOWEL.test(before);
	}
	return true;
}

/** Lemma sits inside a compound after a vowel-final member: dhamma + vicaya + sambojjhaṅga. */
function tokenHasInternalForm(token: string, form: string): boolean {
	if (form.length < 6 || token.length < form.length + 3) return false;
	let from = 1;
	while (from <= token.length - form.length - 1) {
		const index = token.indexOf(form, from);
		if (index < 1 || index + form.length >= token.length) return false;
		const before = token[index - 1] ?? "";
		if (PALI_FINAL_VOWEL.test(before)) return true;
		from = index + 1;
	}
	return false;
}

function compoundHasLemma(token: string, lemma: string): boolean {
	if (lemma.length < 6) return false;
	if (token.startsWith(lemma) && token.length >= lemma.length + 3) return true;
	const stem = lemma.replace(PALI_FINAL_VOWEL, "");
	if (stem.length >= 6 && token.startsWith(stem) && token.length >= stem.length + 3) {
		return true;
	}
	// Suffix and internal matching are skipped for lemmas that start with short `a`.
	// `chandasamādhi` ends with `asamādhi` only because `chanda` already ends in `a`.
	if (!lemma.startsWith("a")) {
		for (const form of inflectedForms(lemma)) {
			if (tokenEndsWithForm(token, form) || tokenHasInternalForm(token, form)) {
				return true;
			}
		}
		return false;
	}
	// Vowel sandhi: manasā + anupekkhitā → manasānupekkhitā.
	const sandhi = lemma.slice(1);
	if (sandhi.length < 8) return false;
	for (const form of inflectedForms(sandhi)) {
		if (tokenEndsWithForm(token, form)) return true;
	}
	return false;
}

function tokenHasLemma(token: string, lemma: string): boolean {
	return (
		token.includes(lemmaCore(lemma)) &&
		(wholeWordHasLemma(token, lemma) || compoundHasLemma(token, lemma))
	);
}

export function paliTokensHaveLemma(
	tokens: readonly string[],
	text: string,
	surface: string,
): boolean {
	const parts = paliLemmaParts(surface);
	if (parts.length === 0) return false;
	if (parts.length === 1) {
		return tokens.some((token) => tokenHasLemma(token, parts[0]!));
	}
	const compact = parts.join("");
	const phrase = parts.join(" ");
	const haystack = normalizePaliSurface(text);
	if (haystack.includes(phrase) || haystack.includes(compact)) return true;
	if (tokens.some((token) => tokenHasLemma(token, compact))) return true;
	return parts.every((part) =>
		tokens.some((token) => tokenHasLemma(token, part)),
	);
}

/**
 * `paliTokensHaveLemma` for many forms over the same texts: each distinct token
 * is tried once per form, however many texts it occurs in. The function
 * returned gives the positions in `texts`, in order, where a form occurs.
 */
export function paliLemmaFinder(
	texts: readonly string[],
): (surface: string) => number[] {
	const haystacks = texts.map(normalizePaliSurface);
	const textsByToken = new Map<string, number[]>();
	texts.forEach((text, at) => {
		for (const token of new Set(paliSurfaceTokens(text))) {
			const list = textsByToken.get(token);
			if (list) list.push(at);
			else textsByToken.set(token, [at]);
		}
	});
	const withLemma = memoizeText((lemma) => {
		const found = new Set<number>();
		for (const [token, list] of textsByToken) {
			if (tokenHasLemma(token, lemma)) for (const at of list) found.add(at);
		}
		return found;
	});
	return (surface) => {
		const parts = paliLemmaParts(surface);
		if (parts.length === 0) return [];
		if (parts.length === 1) return [...withLemma(parts[0]!)].sort((a, b) => a - b);
		const compact = parts.join("");
		const phrase = parts.join(" ");
		return haystacks.flatMap((haystack, at) =>
			haystack.includes(phrase) ||
			haystack.includes(compact) ||
			withLemma(compact).has(at) ||
			parts.every((part) => withLemma(part).has(at))
				? [at]
				: [],
		);
	};
}

/**
 * True when a Pāli surface form occurs in a discourse.
 * Whole-word matches allow case endings. Longer lemmas also match as
 * compound members (`ānāpāna` in `ānāpānassati`, `vicaya` in
 * `dhammavicayasambojjhaṅga`, `ārāmatā` in `kammārāmatā`).
 */
export function paliTextHasLemma(text: string, surface: string): boolean {
	return paliTokensHaveLemma(paliSurfaceTokens(text), text, surface);
}

/** True when a Pāli surface form occurs as a whole word, not only in compounds. */
export function paliTextHasStandaloneLemma(
	text: string,
	surface: string,
): boolean {
	const parts = paliLemmaParts(surface);
	if (parts.length !== 1) return paliTextHasLemma(text, surface);
	const lemma = parts[0]!;
	return paliSurfaceTokens(text).some((token) =>
		wholeWordHasLemma(token, lemma),
	);
}

/**
 * True when the form is the subject/object of a definition, not an oblique
 * modifier such as `dukkhassa vipāko` ("the result of suffering").
 */
export function paliTextHasDefiniendumLemma(
	text: string,
	surface: string,
): boolean {
	const parts = paliLemmaParts(surface);
	if (parts.length !== 1) return paliTextHasStandaloneLemma(text, surface);
	const lemma = parts[0]!;
	const stem = lemma.replace(PALI_FINAL_VOWEL, "");
	return paliSurfaceTokens(text).some((token) => {
		if (!wholeWordHasLemma(token, lemma)) return false;
		if (token.startsWith(lemma)) {
			return /^(?:ṁ|ṃ|m|a|ā|i|ī|u|ū|e|o|aṁ|aṃ|ya|yā)?$/u.test(
				token.slice(lemma.length),
			);
		}
		return /^(?:a|ā|aṁ|aṃ|o|i|ī|u|ū|e|ya|yā)?$/u.test(
			token.slice(stem.length),
		);
	});
}

/** Count Pāli tokens matching a single-word lemma, for term frequency. */
export function paliTokensLemmaCount(
	tokens: readonly string[],
	surface: string,
): number {
	const parts = paliLemmaParts(surface);
	if (parts.length !== 1) return 0;
	const lemma = parts[0]!;
	let count = 0;
	for (const token of tokens) {
		if (tokenHasLemma(token, lemma)) count += 1;
	}
	return count;
}

function mergeKey(item: EncyclopediaItem): string {
	const key = item.automationKey?.trim();
	return key ? key : `id:${item.id}`;
}

/**
 * Automation may add a new key and replace an item it previously wrote.
 * An `origin: human` item with the same key is left as written, occurrences included.
 * `existing` is the human overlay plus any automation already on the entry.
 */
export function mergeEncyclopediaItems(
	automated: EncyclopediaItem[],
	existing: EncyclopediaItem[],
): EncyclopediaItem[] {
	const result: EncyclopediaItem[] = [];
	const indexByKey = new Map<string, number>();

	for (const item of existing) {
		const key = mergeKey(item);
		if (indexByKey.has(key)) continue;
		indexByKey.set(key, result.length);
		result.push(item);
	}

	for (const item of automated) {
		const key = mergeKey(item);
		const at = indexByKey.get(key);
		if (at === undefined) {
			indexByKey.set(key, result.length);
			result.push(item);
			continue;
		}
		const prev = result[at];
		if (prev.origin === "human") continue;
		result[at] = { ...item, id: prev.id || item.id };
	}

	return result;
}

function asString(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function parseOccurrences(value: unknown): EncyclopediaOccurrence[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const occurrences: EncyclopediaOccurrence[] = [];
	for (const row of value) {
		if (!row || typeof row !== "object") continue;
		const record = row as Record<string, unknown>;
		const id = asString(record.id);
		if (!id) continue;
		const title = asString(record.title) || id;
		occurrences.push({ id, title });
	}
	return occurrences.length > 0 ? occurrences : undefined;
}

function parseManualPassages(value: unknown): EncyclopediaManualPassage[] {
	if (!Array.isArray(value)) return [];
	const passages: EncyclopediaManualPassage[] = [];
	for (const row of value) {
		if (!row || typeof row !== "object") continue;
		const record = row as Record<string, unknown>;
		const id = asString(record.id) || asString(record.slug);
		const paragraphRaw = record.paragraph;
		const paragraph =
			typeof paragraphRaw === "number"
				? paragraphRaw
				: Number(asString(paragraphRaw));
		if (!id || !Number.isInteger(paragraph) || paragraph < 1) continue;
		const endRaw = record.end;
		const end =
			endRaw == null || endRaw === ""
				? undefined
				: typeof endRaw === "number"
					? endRaw
					: Number(asString(endRaw));
		const last =
			typeof end === "number" && Number.isInteger(end) && end >= paragraph
				? end
				: undefined;
		passages.push({
			id: id.trim(),
			paragraph,
			...(last && last > paragraph ? { end: last } : {}),
		});
	}
	return passages;
}

/** Manual passage overrides from one YAML document. */
export function manualPassagesFromDocument(
	doc: unknown,
	fallbackNorm: string,
): { norm: string; passages: EncyclopediaManualPassage[] } | null {
	if (!doc || typeof doc !== "object") return null;
	const record = doc as Record<string, unknown>;
	const norm = automationKeyForText(asString(record.norm) || fallbackNorm);
	if (!norm) return null;
	const passages = parseManualPassages(record.passages);
	return passages.length > 0 ? { norm, passages } : null;
}

/** One YAML document, keyed by `norm`, into human items. Origin is always human. */
export function overlayItemsFromDocument(
	doc: unknown,
	fallbackNorm: string,
): {
	norm: string;
	items: EncyclopediaItem[];
	passages?: EncyclopediaManualPassage[];
} | null {
	if (!doc || typeof doc !== "object") return null;
	const record = doc as Record<string, unknown>;
	const norm = automationKeyForText(asString(record.norm) || fallbackNorm);
	if (!norm) return null;
	if (!Array.isArray(record.items)) return null;

	const items: EncyclopediaItem[] = [];
	record.items.forEach((row, index) => {
		if (!row || typeof row !== "object") return;
		const raw = row as Record<string, unknown>;
		const gloss = asString(raw.gloss);
		const note = asString(raw.note);
		const label = asString(raw.label);
		const keySource = asString(raw.automationKey) || gloss || note;
		if (!keySource) return;
		const sourceRaw = asString(raw.source);
		const source: EncyclopediaSource = (SOURCES as readonly string[]).includes(
			sourceRaw,
		)
			? (sourceRaw as EncyclopediaSource)
			: "editor";
		const kindRaw = asString(raw.kind);
		const kind = isEncyclopediaKind(kindRaw) ? kindRaw : undefined;
		const onSlugRaw = asString(raw.onSlug);
		const id = asString(raw.id) || `human:${norm}:${index + 1}`;
		const item: EncyclopediaItem = {
			id,
			origin: "human" satisfies EncyclopediaOrigin,
			source,
			automationKey: automationKeyForText(keySource),
			...(gloss ? { gloss } : {}),
			...(label ? { label } : {}),
			...(note ? { note } : {}),
			...(kind ? { kind } : {}),
			...(onSlugRaw ? { onSlug: onSlugRaw } : {}),
		};
		const occurrences = parseOccurrences(raw.occurrences);
		if (occurrences) item.occurrences = occurrences;
		items.push(item);
	});

	if (items.length === 0) return null;
	const passages = parseManualPassages(record.passages);
	return { norm, items, ...(passages.length > 0 ? { passages } : {}) };
}

export function entryFromHuman(
	norm: string,
	items: EncyclopediaItem[],
): EncyclopediaEntry {
	const labels: string[] = [];
	for (const item of items) {
		if (item.label && !labels.includes(item.label)) labels.push(item.label);
	}
	const gloss = items.find((item) => item.gloss)?.gloss;
	const pali = (gloss && paliTermsInTooltip(gloss)[0]) || norm;
	const humanKind = items.find((item) => item.kind)?.kind;
	return {
		norm,
		pali,
		labels,
		kind: humanKind ?? "term",
		status: "reviewed",
		related: [],
		dictionary: null,
		items,
	};
}

/** Apply the YAML overlay. Human items replace any automated item with the same key. */
export function mergeHumanOverlay(
	entry: EncyclopediaEntry,
	humanItems: EncyclopediaItem[],
): EncyclopediaEntry {
	if (humanItems.length === 0) return entry;
	const automated = entry.items.filter((item) => item.origin !== "human");
	const items = mergeEncyclopediaItems(automated, humanItems);
	const labels = [...entry.labels];
	for (const item of humanItems) {
		if (item.label && !labels.includes(item.label)) labels.unshift(item.label);
	}
	const humanKind = humanItems.find((item) => item.kind)?.kind;
	return {
		...entry,
		items,
		labels,
		kind: humanKind ?? entry.kind,
		status: "reviewed",
	};
}

export function mergeOverlayIntoIndex(
	index: EncyclopediaIndexFile,
	overlay: Map<string, EncyclopediaItem[]>,
): EncyclopediaIndexFile {
	const entries: Record<string, EncyclopediaEntry> = { ...index.entries };
	for (const [norm, humanItems] of overlay) {
		const existing = entries[norm];
		entries[norm] = existing
			? mergeHumanOverlay(existing, humanItems)
			: entryFromHuman(norm, humanItems);
	}
	return { version: 1, entries };
}

export function emptyEncyclopediaMeta(): EncyclopediaMeta {
	return {
		version: 1,
		entries: 0,
		byStatus: { raw: 0, seeded: 0, reviewed: 0 },
		byKind: {
			term: 0,
			topic: 0,
			quality: 0,
			person: 0,
			simile: 0,
			place: 0,
		},
	};
}

export function summarizeEncyclopedia(index: EncyclopediaIndexFile): EncyclopediaMeta {
	const meta = emptyEncyclopediaMeta();
	for (const entry of Object.values(index.entries)) {
		meta.entries += 1;
		meta.byStatus[entry.status] += 1;
		meta.byKind[entry.kind] += 1;
	}
	return meta;
}

export function mostCommonForm(
	counts: Map<string, number>,
	fallback: string,
): string {
	let best: string | null = null;
	let bestCount = -1;
	for (const [form, count] of counts) {
		if (!form) continue;
		if (
			best == null ||
			count > bestCount ||
			(count === bestCount && formBeats(form, best))
		) {
			best = form;
			bestCount = count;
		}
	}
	return best ?? fallback;
}

function formBeats(form: string, best: string): boolean {
	const formDia = /[^\u0000-\u007f]/.test(form);
	const bestDia = /[^\u0000-\u007f]/.test(best);
	if (formDia !== bestDia) return formDia;
	return form.localeCompare(best) < 0;
}

export function sortOccurrences(
	occurrences: EncyclopediaOccurrence[],
): EncyclopediaOccurrence[] {
	return [...occurrences].sort((a, b) =>
		a.id.localeCompare(b.id, undefined, {
			numeric: true,
			sensitivity: "base",
		}),
	);
}

function entryMatchesQuery(entry: EncyclopediaEntry, qNorm: string): boolean {
	if (entry.norm.includes(qNorm)) return true;
	if (automationKeyForText(entry.pali).includes(qNorm)) return true;
	if (entry.forms?.some((form) => automationKeyForText(form).includes(qNorm))) {
		return true;
	}
	if (entry.labels.some((label) => automationKeyForText(label).includes(qNorm))) {
		return true;
	}
	if (
		entry.related.some(
			(related) =>
				related.slug.includes(qNorm) ||
				automationKeyForText(related.title).includes(qNorm),
		)
	) {
		return true;
	}
	return entry.items.some(
		(item) =>
			(item.gloss && automationKeyForText(item.gloss).includes(qNorm)) ||
			(item.note && automationKeyForText(item.note).includes(qNorm)) ||
			(item.label && automationKeyForText(item.label).includes(qNorm)),
	);
}

function compareEntries(a: EncyclopediaEntry, b: EncyclopediaEntry): number {
	const byPali = a.pali.localeCompare(b.pali, "en", { sensitivity: "base" });
	if (byPali !== 0) return byPali;
	return a.norm.localeCompare(b.norm);
}

export function toListItem(entry: EncyclopediaEntry): EncyclopediaListItem {
	return {
		norm: entry.norm,
		pali: entry.pali,
		kind: entry.kind,
		status: entry.status,
		label: entry.labels[0] ?? null,
		senseCount: entrySenses(entry).length,
		discourseCount: discourseCount(entry),
	};
}

export interface EncyclopediaQuery {
	q?: string;
	kind?: string | null;
	status?: string | null;
	/** First letter, accents ignored. Lists that letter alphabetically. */
	letter?: string | null;
	limit?: number;
	/** 1-based. Out of range clamps to the last page. */
	page?: number;
}

export interface EncyclopediaQueryResult {
	q: string;
	kind: EncyclopediaKind | null;
	status: EncyclopediaStatus | null;
	letter: string | null;
	limit: number;
	page: number;
	pageCount: number;
	offset: number;
	total: number;
	counts: EncyclopediaMeta;
	results: EncyclopediaListItem[];
}

function clampLimit(limit: number | undefined): number {
	if (limit == null || !Number.isFinite(limit)) return ENCYCLOPEDIA_DEFAULT_LIMIT;
	return Math.min(
		ENCYCLOPEDIA_MAX_LIMIT,
		Math.max(1, Math.floor(limit)),
	);
}

function clampPage(page: number | undefined, pageCount: number): number {
	if (page == null || !Number.isFinite(page)) return 1;
	const floored = Math.floor(page);
	if (floored < 1) return 1;
	return Math.min(floored, pageCount);
}

export function queryEncyclopedia(
	index: EncyclopediaIndexFile,
	query: EncyclopediaQuery = {},
): EncyclopediaQueryResult {
	const q = (query.q ?? "").trim();
	const qNorm = q ? automationKeyForText(q) : "";
	const kind = isEncyclopediaKind(query.kind) ? query.kind : null;
	const status = isEncyclopediaStatus(query.status) ? query.status : null;
	const letter = /^[a-z]$/i.test(query.letter ?? "")
		? query.letter!.toLowerCase()
		: null;
	const limit = clampLimit(query.limit);
	const counts = summarizeEncyclopedia(index);
	const matched: EncyclopediaEntry[] = [];
	for (const entry of Object.values(index.entries)) {
		if (kind && entry.kind !== kind) continue;
		if (status && entry.status !== status) continue;
		if (letter && entryLetter(entry) !== letter) continue;
		if (qNorm && !entryMatchesQuery(entry, qNorm)) continue;
		matched.push(entry);
	}
	if (letter) {
		matched.sort(compareEntries);
	} else {
		// An exact headword first, then the words the discourses use most.
		const uses = new Map(
			matched.map((entry) => [entry.norm, discourseCount(entry)]),
		);
		matched.sort(
			(a, b) =>
				Number(b.norm === qNorm) - Number(a.norm === qNorm) ||
				(uses.get(b.norm) ?? 0) - (uses.get(a.norm) ?? 0) ||
				compareEntries(a, b),
		);
	}
	const total = matched.length;
	const pageCount = Math.max(1, Math.ceil(total / limit));
	const page = clampPage(query.page, pageCount);
	const offset = (page - 1) * limit;
	return {
		q,
		kind,
		status,
		letter,
		limit,
		page,
		pageCount,
		offset,
		total,
		counts,
		results: matched.slice(offset, offset + limit).map(toListItem),
	};
}

export function resolveEncyclopediaNorm(
	raw: string,
	entries: Record<string, EncyclopediaEntry>,
): string | null {
	let decoded = raw;
	try {
		decoded = decodeURIComponent(raw);
	} catch {
		decoded = raw;
	}
	decoded = decoded.trim();
	if (!decoded) return null;
	if (Object.hasOwn(entries, decoded)) return decoded;
	return findHeadwordNorm(decoded, entries);
}

/** Significant tokens of a display name, for joining a map onto an existing norm. */
export function displayNameNorms(name: string): string[] {
	const norms = new Set<string>();
	const full = automationKeyForText(name);
	if (full.length >= 2) norms.add(full);
	for (const token of name.split(/[\s,;/]+/)) {
		const cleaned = cleanPaliToken(token);
		const norm = automationKeyForText(cleaned);
		if (norm.length < 3 || TOKEN_STOP.has(norm)) continue;
		norms.add(norm);
	}
	return [...norms];
}
