/**
 * Passages for an encyclopedia entry: the English paragraph a gloss sits in,
 * with the Pāli paragraph shown beside it on the discourse page.
 * Pure helpers; generateEncyclopedia.ts does the file IO.
 */

import {
	englishParagraphNumbers,
	paliAlignedParagraphNumbers,
} from "./discourseParagraphIndex";
import { replaceGlossMarkup } from "./glossDisplay";
import { collectionRank, discourseCollection } from "./encyclopedia";
import { memoizeText } from "./memoizeText";
import type { EncyclopediaPassage } from "../types/encyclopedia";

/** Longest English passage shown whole. A longer paragraph is clipped. */
export const PASSAGE_MAX_CHARS = 460;
const CLIP_TARGET_CHARS = 340;
const IDEAL_MIN_CHARS = 70;
const IDEAL_MAX_CHARS = 320;
/** Soft penalty for another passage from a collection already represented. */
export const COLLECTION_REPEAT_PENALTY = 100;
/** Small preference for passages from another sense when filling slots. */
export const SECONDARY_SENSE_BONUS = 30;

const MARK_START = "\u0002";
const MARK_END = "\u0003";

export interface DiscourseBlock {
	/** Raw English markup of the paragraph. */
	english: string;
	/** Aligned Pāli paragraph, or null when the two texts do not pair up. */
	pali: string | null;
	/** Paragraph anchor on the discourse page. */
	paragraph: number;
}

/** English heads and Pāli form used to find and mark a term. */
export interface PassageTermTarget {
	labels?: string[];
	pali?: string;
	/** Exact tooltip string, used when a gloss hit already names the sense. */
	gloss?: string;
	paliHasTerm?: (pali: string) => boolean;
	/** Whole-word Pāli match, used to avoid compound-only definition hits. */
	paliHasStandaloneTerm?: (pali: string) => boolean;
}

export interface TermPassageOptions {
	markAll?: boolean;
	/** Set false to keep a long paragraph whole instead of clipping. */
	clip?: boolean;
	/** Default true. False lets a manual override resolve an unmarked range. */
	requireTerm?: boolean;
	/** Show the paragraph even when neither English nor Pāli contains it. */
	allowUnmarked?: boolean;
	/** When the English has no word to mark, keep a whole paragraph with Pāli. */
	allowPaliOnly?: boolean;
}

export interface PassageBuild {
	passage: EncyclopediaPassage;
	/** True when the term was found in the English or Pāli text. */
	matched: boolean;
}

const plainMarkdown = memoizeText((text) =>
	text
		.replace(/<[^>]+>/g, "")
		.replace(/\[\^[^\]]+\]/g, "")
		.replace(/\^\[[^\]]*\]\^/g, "")
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/^\s*>\s?/gm, "")
		.replace(/[*_`]/g, "")
		.replace(/\\$/gm, "")
		.replace(/[ \t]+/g, " ")
		.replace(/ ?\n ?/g, "\n")
		.trim(),
);

/**
 * Numbered English paragraphs keyed by raw block index. Pāli is attached only
 * when every numbered paragraph in the aligned portion pairs up. Some Pāli
 * headings are plain numbered text; a final ordinal may be untranslated.
 */
export function discourseBlocks(
	english: string,
	pali: string | null,
): Map<number, DiscourseBlock> {
	const enRaw = english.split(/\n\n+/);
	const enNumbers = englishParagraphNumbers(english);
	const paliByNumber = new Map<number, string>();
	if (pali) {
		const pliRaw = pali.split(/\n\n+/);
		const aligned = paliAlignedParagraphNumbers(english, pali);
		const wanted = enNumbers.filter((n) => n !== null).length;
		const last = pliRaw.findLastIndex((block) => block.trim() !== "");
		const closingOrdinal = /^(?:paṭhama|dutiya|tatiya|catuttha|pañcama|chaṭṭha|sattama|aṭṭhama|navama|dasama)[ṁṃ]\.$/iu;
		const extraProse = englishParagraphNumbers(pali).some((n, index) => {
			if (n === null || aligned[index] !== null) return false;
			const text = pliRaw[index]!.trim();
			return !/^\d+(?:\.\d+)*\.\s/u.test(text) && !(index === last && closingOrdinal.test(text));
		});
		if (!extraProse && aligned.filter((n) => n !== null).length === wanted) {
			aligned.forEach((n, index) => {
				if (n === null) return;
				paliByNumber.set(n, plainMarkdown(pliRaw[index] ?? ""));
			});
		}
	}
	const blocks = new Map<number, DiscourseBlock>();
	enNumbers.forEach((n, index) => {
		if (n === null) return;
		blocks.set(index, {
			english: enRaw[index] ?? "",
			pali: paliByNumber.get(n) || null,
			paragraph: n,
		});
	});
	return blocks;
}

/** The block with the next numbered paragraph, if the discourse has one. */
export function nextParagraphBlock(
	blocks: ReadonlyMap<number, DiscourseBlock>,
	afterParagraph: number,
): DiscourseBlock | null {
	for (const block of blocks.values()) {
		if (block.paragraph === afterParagraph + 1) return block;
	}
	return null;
}

const DIRECT_DEFINITION_RE =
	/\b(?:is|are)\s+(?:called|known as|termed|defined as|referred to as)\b|\bthis\b[^.!?]{0,30}\bis\s+the\s+noble\s+truth\b|\b(?:means|refers to|consists of)\b/iu;
const QUESTION_DEFINITION_RE =
	/\bwhat(?:\s*,\s*[^,.?!]{1,24},)?\s+(?:is|are)\s+(?!the\s+(?:two|three|four|five|six|seven|eight|nine|ten)\b)/iu;

const PALI_IDAM_KHO_PANA_RE = /\bida[\u1e41\u1e43]\s+kho\s+pana\b/iu;

/** Pāli vuccati forms ("is called") and idaṁ kho pana mark definitions. */
export function hasPaliDefinition(pali: string | null | undefined): boolean {
	return Boolean(pali) && paliTextDefines(pali!);
}

const paliTextDefines = memoizeText(
	(pali) => /\bvucca\p{L}*/iu.test(pali) || PALI_IDAM_KHO_PANA_RE.test(pali),
);

/** Gloss markup stripped to the readable English, for definition and mark cues. */
export const definitionSignalText = memoizeText((english) =>
	plainMarkdown(replaceGlossMarkup(english, (term) => term)),
);

const CLAUSE_BREAK = /(?<=[.?!…;][”’"')\]]*)\s+/u;

function clauseEnding(text: string): string {
	return text.match(/(\.{3}|[.?!…;])[”’"')\]]*$/u)?.[1]?.replace("...", "…") ?? "";
}

/** Only pair complete clauses with matching boundaries and a lexical anchor
 * in the marked clause itself. Never estimate offsets from character ratios. */
function clipAroundMark(
	text: string,
	pali?: string | null,
	hasTerm?: (text: string) => boolean,
): { text: string; pali?: string } {
	const sentences = text.split(CLAUSE_BREAK);
	const firstMarked = sentences.findIndex((sentence) =>
		sentence.includes(MARK_START),
	);
	let at = Math.max(0, firstMarked);
	const direct = sentences.findIndex(
		(sentence) =>
			sentence.includes(MARK_START) &&
			DIRECT_DEFINITION_RE.test(sentence),
	);
	const question = sentences.findIndex(
		(sentence) =>
			sentence.includes(MARK_START) && QUESTION_DEFINITION_RE.test(sentence),
	);
	if (direct >= 0) at = direct;
	else if (question >= 0) at = question;
	let start = at;
	let end = at + 1;
	let length = sentences[at]?.length ?? 0;
	while (end < sentences.length && length + sentences[end]!.length < CLIP_TARGET_CHARS) {
		length += sentences[end]!.length + 1;
		end += 1;
	}
	// Do not strand a question without the sentence that answers it.
	let clipped = sentences.slice(start, end).join(" ");
	if (
		/\?[”’"')\]]*$/u.test(clipped.trim()) &&
		end < sentences.length &&
		clipped.length + 1 + sentences[end]!.length <= PASSAGE_MAX_CHARS
	) {
		length += sentences[end]!.length + 1;
		end += 1;
		clipped = sentences.slice(start, end).join(" ");
	}
	while (start > 0 && length + sentences[start - 1]!.length < CLIP_TARGET_CHARS) {
		start -= 1;
		length += sentences[start]!.length + 1;
	}
	clipped = sentences.slice(start, end).join(" ");
	let before = start > 0;
	let after = end < sentences.length;
	let source: string | undefined;
	if (clipped.length > PASSAGE_MAX_CHARS) {
		const mark = Math.max(0, clipped.indexOf(MARK_START));
		const markEnd = Math.max(mark, clipped.indexOf(MARK_END));
		let focus = mark;
		const directMatch = DIRECT_DEFINITION_RE.exec(clipped);
		if (directMatch) focus = directMatch.index + Math.min(40, directMatch[0].length);
		let from = Math.max(0, focus - CLIP_TARGET_CHARS / 2);
		let to = Math.min(clipped.length, focus + CLIP_TARGET_CHARS / 2);
		if (from > 0) from = clipped.indexOf(" ", from) + 1;
		if (focus === mark && from > mark) from = mark;
		if (to < clipped.length) to = Math.max(markEnd + 1, clipped.lastIndexOf(" ", to));
		if (to <= focus) to = Math.min(clipped.length, focus + CLIP_TARGET_CHARS / 2);
		before ||= from > 0;
		after ||= to < clipped.length;
		clipped = clipped.slice(from, to).trim();
	} else if (pali && hasTerm && firstMarked >= 0) {
		const parts = pali.split(CLAUSE_BREAK);
		if (
			parts.length === sentences.length &&
			parts.every((part, i) => clauseEnding(part) === clauseEnding(sentences[i]!)) &&
			hasTerm(parts[at]!)
		) {
			const excerpt = parts.slice(start, end).join(" ");
			if (excerpt.length <= PASSAGE_MAX_CHARS && excerpt.length <= clipped.length * 1.5) {
				source = excerpt;
			}
		}
	}
	const surround = (value: string) => `${before ? "… " : ""}${value}${after ? " …" : ""}`;
	return { text: surround(clipped), pali: source && surround(source) };
}

function extractMarks(marked: string): {
	text: string;
	marks: Array<[number, number]>;
} {
	let text = "";
	const marks: Array<[number, number]> = [];
	let open = -1;
	for (const ch of marked) {
		if (ch === MARK_START) {
			open = text.length;
		} else if (ch === MARK_END) {
			if (open >= 0 && text.length > open) {
				marks.push([open, text.length]);
			}
			open = -1;
		} else {
			text += ch;
		}
	}
	return { text, marks };
}

function insertMarks(text: string, marks: readonly [number, number][]): string {
	if (marks.length === 0) return text;
	let out = "";
	let cursor = 0;
	for (const [start, end] of [...marks].sort((a, b) => a[0] - b[0])) {
		if (start < cursor || end <= start) continue;
		out += `${text.slice(cursor, start)}${MARK_START}${text.slice(start, end)}${MARK_END}`;
		cursor = end;
	}
	return out + text.slice(cursor);
}

function passageMarks(passage: EncyclopediaPassage): Array<[number, number]> {
	if (passage.marks?.length) return passage.marks;
	return passage.mark ? [passage.mark] : [];
}

function toPassage(
	marked: string,
	block: DiscourseBlock,
	source: { id: string; title: string },
	hasTerm: (text: string) => boolean,
): EncyclopediaPassage {
	const whole = marked.length <= PASSAGE_MAX_CHARS;
	const shown = whole ? { text: marked, pali: block.pali } : clipAroundMark(marked, block.pali, hasTerm);
	const { text: english, marks } = extractMarks(shown.text);
	const first = marks[0];
	return {
		id: source.id,
		title: source.title,
		paragraph: block.paragraph,
		english,
		...(first
			? {
					mark: first,
					...(marks.length > 1 ? { marks } : {}),
				}
			: {}),
		...(shown.pali ? { pali: shown.pali } : {}),
		...(!whole ? { clipped: true } : {}),
	};
}

function compactWhitespace(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

const foldMatch = memoizeText((text) =>
	text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
);

function tooltipMatchesTarget(
	tooltip: string,
	target: PassageTermTarget,
): boolean {
	if (target.gloss && compactWhitespace(tooltip) === compactWhitespace(target.gloss)) {
		return true;
	}
	if (!target.pali) return false;
	const wanted = foldMatch(target.pali.trim());
	if (!wanted) return false;
	for (const match of tooltip.matchAll(/\[([^\]]+)\]/g)) {
		const inside = match[1] ?? "";
		for (const raw of inside.split(/[,+;/]/u)) {
			const part = raw.replace(/\([^)]*\)/g, "").trim();
			if (foldMatch(part) === wanted) return true;
		}
		if (foldMatch(compactWhitespace(inside)) === wanted) return true;
	}
	return false;
}

function cleanLabels(labels: readonly string[] | undefined): readonly string[] {
	if (!labels?.length) return [];
	return cleanJoinedLabels(
		labels.filter((label) => typeof label === "string").join("\u0000"),
	);
}

const cleanJoinedLabels = memoizeText((joined): readonly string[] => {
	const seen = new Set<string>();
	const cleaned: string[] = [];
	for (const raw of joined.split("\u0000")) {
		const label = compactWhitespace(raw)
			.replace(/^\[[^\]]*\]\s*/u, "")
			.trim();
		if (label.length < 2) continue;
		const key = label.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		cleaned.push(label);
	}
	return cleaned.sort((a, b) => b.length - a.length);
});

function escapeRegex(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const labelPattern = memoizeText(
	(label) => new RegExp(escapeRegex(label), "giu"),
);

function labelRanges(text: string, labels: readonly string[]): Array<[number, number]> {
	const hits: Array<[number, number]> = [];
	for (const label of cleanLabels(labels)) {
		for (const match of text.matchAll(labelPattern(label))) {
			const start = match.index ?? 0;
			const end = start + match[0].length;
			const before = text[start - 1] ?? "";
			const after = text[end] ?? "";
			if (/\p{L}/u.test(before) || /\p{L}/u.test(after)) continue;
			hits.push([start, end]);
		}
	}
	hits.sort((a, b) => a[0] - b[0] || b[1] - b[0] - (a[1] - a[0]));
	const nonOverlapping: Array<[number, number]> = [];
	let lastEnd = -1;
	for (const hit of hits) {
		if (hit[0] < lastEnd) continue;
		nonOverlapping.push(hit);
		lastEnd = hit[1];
	}
	return nonOverlapping;
}

/** How many times an English head or the Pāli form appears in plain text. */
export function countTermMentions(
	text: string,
	target: Pick<PassageTermTarget, "labels">,
): number {
	return labelRanges(text, target.labels ?? []).length;
}

interface BlockMark {
	text: string;
	marks: Array<[number, number]>;
	paliMatched: boolean;
}

function markBlock(
	block: DiscourseBlock,
	target: PassageTermTarget,
	options: { markAll?: boolean } = {},
): BlockMark {
	const markAll = options.markAll ?? false;
	let glossFound = false;
	let glossSeen = 0;
	const marked = replaceGlossMarkup(block.english, (term, tooltip) => {
		if (!tooltipMatchesTarget(tooltip, target)) return term;
		glossFound = true;
		glossSeen += 1;
		if (!markAll && glossSeen > 1) return term;
		return `${MARK_START}${term}${MARK_END}`;
	});
	if (glossFound) {
		const parsed = extractMarks(plainMarkdown(marked));
		return {
			...parsed,
			paliMatched: false,
		};
	}
	const plain = definitionSignalText(block.english);
	const ranges = labelRanges(plain, target.labels ?? []);
	const marks = markAll ? ranges : ranges.slice(0, 1);
	const paliMatched = Boolean(
		target.pali &&
			block.pali &&
			target.paliHasTerm?.(block.pali),
	);
	return { text: plain, marks, paliMatched };
}

function passageFromBlock(
	mark: BlockMark,
	block: DiscourseBlock,
	source: { id: string; title: string },
	hasTerm: PassageTermTarget["paliHasTerm"],
	options: TermPassageOptions = {},
): PassageBuild | null {
	const matched = mark.marks.length > 0 || mark.paliMatched;
	if (!matched && (options.requireTerm ?? true)) return null;
	const hasEnglishMark = mark.marks.length > 0;
	if (!hasEnglishMark) {
		if (!options.allowUnmarked) {
			if (
				!(options.allowPaliOnly ?? true) ||
				!mark.paliMatched ||
				!block.pali
			) {
				return null;
			}
			if (mark.text.length > PASSAGE_MAX_CHARS) return null;
		}
	}
	const clip = options.clip !== false;
	const whole = !clip || mark.text.length <= PASSAGE_MAX_CHARS;
	let text = mark.text;
	let marks = mark.marks;
	let pali: string | null | undefined = block.pali;
	if (!whole && hasEnglishMark) {
		const shown = clipAroundMark(insertMarks(text, marks), pali, hasTerm);
		pali = shown.pali;
		const parsed = extractMarks(shown.text);
		text = parsed.text;
		marks = parsed.marks;
	}
	const first = marks[0];
	return {
		matched,
		passage: {
			id: source.id,
			title: source.title,
			paragraph: block.paragraph,
			english: text,
			...(first
				? {
						mark: first,
						...(marks.length > 1 ? { marks } : {}),
					}
				: {}),
			...(pali ? { pali } : {}),
			...(!whole && hasEnglishMark ? { clipped: true } : {}),
		},
	};
}

/** A paragraph containing the term, marked where it appears in English. */
function termMarkAll(
	block: DiscourseBlock,
	options: TermPassageOptions,
): boolean {
	if (options.markAll) return true;
	return (
		block.english.length > PASSAGE_MAX_CHARS &&
		isDefinitionalPassage(block.english, block.pali)
	);
}

export function termPassage(
	block: DiscourseBlock,
	target: PassageTermTarget,
	source: { id: string; title: string },
	options: TermPassageOptions = {},
): EncyclopediaPassage | null {
	const mark = markBlock(block, target, {
		markAll: termMarkAll(block, options),
	});
	return passageFromBlock(mark, block, source, target.paliHasTerm, options)?.passage ?? null;
}

/** Like termPassage, but also reports whether the term was actually found. */
export function buildTermPassage(
	block: DiscourseBlock,
	target: PassageTermTarget,
	source: { id: string; title: string },
	options: TermPassageOptions = {},
): PassageBuild | null {
	const mark = markBlock(block, target, {
		markAll: termMarkAll(block, options),
	});
	return passageFromBlock(mark, block, source, target.paliHasTerm, options);
}

/** The paragraph a gloss sits in, with that glossed word marked. */
export function glossPassage(
	block: DiscourseBlock,
	gloss: string,
	source: { id: string; title: string },
	hasTerm?: (text: string) => boolean,
): EncyclopediaPassage | null {
	const mark = markBlock(block, { gloss }, { markAll: false });
	if (mark.marks.length === 0) return null;
	return passageFromBlock(mark, block, source, hasTerm, { allowPaliOnly: false })?.passage ?? null;
}

/** A paragraph for a word no gloss names: the name in English, or the Pāli form. */
export function surfacePassage(
	block: DiscourseBlock,
	surface: string,
	paliHasSurface: (pali: string) => boolean,
	source: { id: string; title: string },
): EncyclopediaPassage | null {
	const text = definitionSignalText(block.english);
	const at = text.toLowerCase().indexOf(surface.toLowerCase());
	const bounded =
		at >= 0 &&
		!/\p{L}/u.test(text[at - 1] ?? "") &&
		!/\p{L}/u.test(text[at + surface.length] ?? "");
	if (bounded) {
		const end = at + surface.length;
		return toPassage(
			`${text.slice(0, at)}${MARK_START}${text.slice(at, end)}${MARK_END}${text.slice(end)}`,
			block,
			source,
			paliHasSurface,
		);
	}
	// Without a word to mark, only a whole paragraph beside its Pāli is clear.
	if (text.length > PASSAGE_MAX_CHARS || !block.pali) return null;
	return paliHasSurface(block.pali) ? toPassage(text, block, source, paliHasSurface) : null;
}

/** Join a question and its answer into one passage. */
export function combinePassages(
	first: EncyclopediaPassage,
	second: EncyclopediaPassage,
): EncyclopediaPassage {
	const shift = first.english.length + 2;
	const marks: Array<[number, number]> = [
		...passageMarks(first),
		...passageMarks(second).map(
			([start, end]) => [start + shift, end + shift] as [number, number],
		),
	];
	const firstMark = marks[0];
	const last = Math.max(
		first.endParagraph ?? first.paragraph,
		second.endParagraph ?? second.paragraph,
	);
	return {
		id: first.id,
		title: first.title,
		paragraph: first.paragraph,
		...(last > first.paragraph ? { endParagraph: last } : {}),
		english: `${first.english}\n\n${second.english}`,
		...(first.clipped || second.clipped ? { clipped: true } : {}),
		...(firstMark
			? {
					mark: firstMark,
					...(marks.length > 1 ? { marks } : {}),
				}
			: {}),
		...(first.pali && second.pali
			? { pali: `${first.pali}\n\n${second.pali}` }
			: {}),
	};
}

/** Resolve an explicit paragraph range into a passage (manual overrides). */
export function rangePassage(
	blocks: ReadonlyMap<number, DiscourseBlock>,
	start: number,
	end: number,
	target: PassageTermTarget,
	source: { id: string; title: string },
	options: TermPassageOptions = {},
): EncyclopediaPassage | null {
	const last = Math.max(start, end);
	const selected = [...blocks.values()]
		.filter((block) => block.paragraph >= start && block.paragraph <= last)
		.sort((a, b) => a.paragraph - b.paragraph);
	if (selected.length === 0) return null;
	const pieces: string[] = [];
	const marks: Array<[number, number]> = [];
	const paliParts: string[] = [];
	let allPali = true;
	let anyMatched = false;
	let offset = 0;
	for (const block of selected) {
		const mark = markBlock(block, target, {
			markAll: options.markAll ?? true,
		});
		if (!mark.text) continue;
		if (mark.marks.length > 0 || mark.paliMatched) anyMatched = true;
		for (const [startAt, endAt] of mark.marks) {
			marks.push([startAt + offset, endAt + offset]);
		}
		pieces.push(mark.text);
		offset += mark.text.length + 2;
		if (block.pali) paliParts.push(block.pali);
		else allPali = false;
	}
	if (pieces.length === 0) return null;
	if ((options.requireTerm ?? true) && !anyMatched) return null;
	let english = pieces.join("\n\n");
	let finalMarks = marks;
	const clip = options.clip !== false;
	const clipped = clip && english.length > PASSAGE_MAX_CHARS && marks.length > 0;
	let pali = allPali && paliParts.length === selected.length ? paliParts.join("\n\n") : undefined;
	if (clipped) {
		const shown = clipAroundMark(insertMarks(english, marks), pali, target.paliHasTerm);
		pali = shown.pali;
		const parsed = extractMarks(shown.text);
		english = parsed.text;
		finalMarks = parsed.marks;
	}
	const firstBlock = selected[0]!;
	const lastBlock = selected[selected.length - 1]!;
	const first = finalMarks[0];
	return {
		id: source.id,
		title: source.title,
		paragraph: firstBlock.paragraph,
		...(lastBlock.paragraph > firstBlock.paragraph
			? { endParagraph: lastBlock.paragraph }
			: {}),
		english,
		...(first
			? {
					mark: first,
					...(finalMarks.length > 1 ? { marks: finalMarks } : {}),
				}
			: {}),
		...(clipped ? { clipped: true } : {}),
		...(pali ? { pali } : {}),
	};
}

/** True when the passage closes on a question rather than an answer. */
export function isQuestionEnding(text: string): boolean {
	return /\?[”’"')\]]*$/u.test(text.trim());
}

/** A direct definition cue: "is called…", "this is the noble truth of…", Pāli vuccati. */
export function isDirectDefinitionalPassage(
	english: string,
	pali?: string | null,
): boolean {
	if (hasPaliDefinition(pali)) return true;
	const text = definitionSignalText(english).trim();
	return Boolean(text && DIRECT_DEFINITION_RE.test(text));
}

const hasEnglishDefinition = memoizeText((english) => {
	const text = definitionSignalText(english).trim();
	return DIRECT_DEFINITION_RE.test(text) || QUESTION_DEFINITION_RE.test(text);
});

/** A definition-style signal: "what is…", "is called…", "consists of…". */
export function isDefinitionalPassage(
	english: string,
	pali?: string | null,
): boolean {
	return hasPaliDefinition(pali) || hasEnglishDefinition(english);
}

const sentenceChunks = memoizeText((text): readonly string[] =>
	text
		.split(/(?<=[.?!…;][”’"')\]]*)\s+/u)
		.map((sentence) => sentence.trim())
		.filter(Boolean),
);

/** Every cue the sentence checks for a target look for. */
const ENGLISH_CUE_RE =
	/\b(?:is|are)\s+(?:called|known as|termed|defined as|referred to as)\b|\bis\s+the\s+noble\s+truth\s+of\b|\b(?:means|refers to|consists of)\b/iu;

/** The sentences that could define something, whatever the target is. */
const cueSentences = memoizeText((text) =>
	sentenceChunks(text).filter(
		(sentence) =>
			ENGLISH_CUE_RE.test(sentence) || QUESTION_DEFINITION_RE.test(sentence),
	),
);

/** "It is said" and "is spoken of": reported speech, not a definition. */
const isReportative = memoizeText(
	(text) =>
		/\b(?:it|this|that)\s+(?:is|was)\s+said\b/iu.test(text) ||
		/\b(?:is|was|are|were)\b[^.!?]{0,40}\bspoken\s+of\b/iu.test(text),
);

function isQuestionSentence(sentence: string): boolean {
	return /\?[”’"')\]]*$/u.test(sentence.trim());
}

const QUALIFIER_WORDS = new Set([
	"awakened",
	"awakening",
	"complete",
	"direct",
	"eightfold",
	"eighth",
	"fifth",
	"first",
	"fourth",
	"good",
	"great",
	"ninth",
	"noble",
	"right",
	"second",
	"seventh",
	"sixth",
	"supreme",
	"tenth",
	"third",
	"true",
	"unwholesome",
	"wholesome",
]);
const SUPPORT_HEADS = new Set([
	"awakening factor",
	"cultivation",
	"establishment",
	"faculty",
	"factor",
	"knowledge",
	"path",
	"perception",
	"power",
	"practice",
	"vision",
	"way",
]);

function normalizeDefinedPhrase(raw: string): string {
	return raw
		.replace(/[“”"'‘’`.,;:!?()[\]]/gu, " ")
		.replace(/^[\s—–-]+/u, "")
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase()
		.replace(/^(?:the|a|an)\s+/u, "")
		.replace(/^noble\s+truth\s+of\s+(?:the\s+)?/u, "")
		.trim();
}

/** Does a defined phrase name the target as its head (or a supported phrase)? */
function definedPhraseMatchesTarget(
	rawPhrase: string,
	labels: readonly string[],
): boolean {
	const phrase = normalizeDefinedPhrase(rawPhrase);
	if (!phrase) return false;
	for (const label of cleanLabels(labels)) {
		const wanted = label.toLowerCase();
		const re = new RegExp(`(?:^|\\b)${escapeRegex(wanted)}(?:\\b|$)`, "u");
		if (!re.test(phrase)) continue;
		// "the name of this bhikkhu" asks for an appellation, not what a name is.
		if (wanted === "name" && phrase.startsWith("name of ")) continue;
		if (phrase.startsWith(wanted)) {
			const rest = phrase.slice(wanted.length).trim();
			// "a mind that is fixated" names a kind of mind, not what mind is.
			if (
				!/^(?:that|which|who)\b/u.test(rest) &&
				!/\b(?:that|which|who)\s+(?:\p{L}+\s+){0,2}(?:is|are|was|were|has|have|had|can|will|would|does|do|did)\b/u.test(
					rest,
				)
			) {
				return true;
			}
			continue;
		}
		const match = re.exec(phrase);
		if (!match) continue;
		const prefix = phrase.slice(0, match.index).trim();
		if (!prefix) return true;
		const words = prefix.split(/\s+/u);
		if (words.every((word) => QUALIFIER_WORDS.has(word))) return true;
		const ofHead = /^(.*?)\s+of\s+(?:the\s+)?$/u.exec(`${prefix} `);
		if (ofHead && SUPPORT_HEADS.has(ofHead[1]!.trim())) return true;
	}
	return false;
}

function phraseMentionsAnyLabel(
	rawPhrase: string,
	labels: readonly string[],
): boolean {
	const phrase = normalizeDefinedPhrase(rawPhrase);
	if (!phrase) return false;
	return cleanLabels(labels).some((label) =>
		new RegExp(
			`(?:^|\\b)${escapeRegex(label.toLowerCase())}(?:\\b|$)`,
			"u",
		).test(phrase),
	);
}

/**
 * Does this sentence directly define one of the target labels? `mismatched`
 * means it names the target inside a definition of some other phrase, e.g.
 * "this is called association with the disliked that is suffering".
 */
function englishDirectDefinitionForTarget(
	sentence: string,
	target: Pick<PassageTermTarget, "labels">,
): { matched: boolean; mismatched: boolean } {
	const result = { matched: false, mismatched: false };
	if (isQuestionSentence(sentence)) return result;
	const labels = target.labels ?? [];
	const check = (at: number) => {
		const phrase = sentence.slice(at);
		if (definedPhraseMatchesTarget(phrase, labels)) result.matched = true;
		else if (phraseMentionsAnyLabel(phrase, labels)) result.mismatched = true;
	};
	for (const called of sentence.matchAll(
		/\b(?:is|are)\s+(?:called|known as|termed|defined as|referred to as)\b/giu,
	)) {
		const subject = sentence.slice(0, called.index ?? 0);
		// "That which is called X rises and falls" describes X, not defines it.
		if (/\b(?:that|those)\s+which\s*$/iu.test(subject)) continue;
		check((called.index ?? 0) + called[0].length);
	}
	for (const noble of sentence.matchAll(
		/\bis\s+the\s+noble\s+truth\s+of\b/giu,
	)) {
		check((noble.index ?? 0) + noble[0].length);
	}
	for (const explained of sentence.matchAll(
		/\b(?:means|refers to|consists of)\b/giu,
	)) {
		check((explained.index ?? 0) + explained[0].length);
	}
	return result;
}

/** Does this sentence ask what one of the target labels is? */
function englishQuestionDefinitionForTarget(
	sentence: string,
	target: Pick<PassageTermTarget, "labels">,
): boolean {
	const labels = target.labels ?? [];
	for (const match of sentence.matchAll(
		new RegExp(QUESTION_DEFINITION_RE.source, "giu"),
	)) {
		const at = (match.index ?? 0) + match[0].length;
		if (definedPhraseMatchesTarget(sentence.slice(at), labels)) return true;
	}
	return false;
}

/** A question that uses "is called X?" to ask what X is. */
function englishQuestionCueForTarget(
	sentence: string,
	target: Pick<PassageTermTarget, "labels">,
): boolean {
	if (!isQuestionSentence(sentence)) return false;
	const labels = target.labels ?? [];
	for (const called of sentence.matchAll(
		/\b(?:is|are)\s+(?:called|known as|termed|defined as|referred to as)\b/giu,
	)) {
		const subject = sentence.slice(0, called.index ?? 0);
		if (/\b(?:that|those)\s+which\s*$/iu.test(subject)) continue;
		if (
			definedPhraseMatchesTarget(
				sentence.slice((called.index ?? 0) + called[0].length),
				labels,
			)
		) {
			return true;
		}
	}
	return false;
}

/** Characters around a Pāli definition cue that belong to the definition itself. */
const PALI_DEFINITION_WINDOW = 90;

function paliDefinesTarget(
	pali: string | null | undefined,
	target: Pick<
		PassageTermTarget,
		"paliHasTerm" | "paliHasStandaloneTerm"
	>,
): boolean {
	const hasTerm = target.paliHasStandaloneTerm ?? target.paliHasTerm;
	if (!hasTerm || !hasPaliDefinition(pali) || !pali) return false;
	for (const sentence of sentenceChunks(pali)) {
		for (const match of sentence.matchAll(/\bvucca\p{L}*/giu)) {
			const at = match.index ?? 0;
			const before = sentence.slice(
				Math.max(0, at - PALI_DEFINITION_WINDOW),
				at,
			);
			// In "...suvimuttanti vuccati" the quoted term before vuccati is
			// "suvimutta", not some earlier noun in the clause.
			const quoted = /([“‘'"]?\p{L}+(?:[”’'"]ti|nti))\s*$/u.exec(before);
			if (quoted) {
				const token = quoted[1]!
					.replace(/[“‘'"’”]/gu, "")
					.replace(/(?:nti|ti)$/u, "");
				if (hasTerm(token)) return true;
				continue;
			}
			// The defined phrase follows vuccati ("this is called X"); a term
			// earlier in a long sentence may belong to another clause.
			const after = sentence.slice(
				at + match[0].length,
				at + match[0].length + PALI_DEFINITION_WINDOW,
			);
			if (hasTerm(after)) return true;
		}
		for (const match of sentence.matchAll(
			new RegExp(PALI_IDAM_KHO_PANA_RE.source, "giu"),
		)) {
			const at = (match.index ?? 0) + match[0].length;
			const window = sentence
				.slice(at, at + PALI_DEFINITION_WINDOW)
				.split(/[;.!?]/u)[0];
			if (hasTerm(window ?? "")) return true;
		}
	}
	return false;
}

export function definitionalSignalsForTarget(
	english: string,
	pali: string | null | undefined,
	target: Pick<
		PassageTermTarget,
		"labels" | "paliHasTerm" | "paliHasStandaloneTerm"
	>,
): { definitional: boolean; directDefinitional: boolean } {
	let directDefinitional = false;
	let questionDefinitional = false;
	let englishMisdirectsTarget = false;
	const plain = definitionSignalText(english);
	for (const sentence of cueSentences(plain)) {
		const direct = englishDirectDefinitionForTarget(sentence, target);
		if (direct.matched) {
			directDefinitional = true;
			break;
		}
		if (direct.mismatched) englishMisdirectsTarget = true;
		if (
			englishQuestionDefinitionForTarget(sentence, target) ||
			englishQuestionCueForTarget(sentence, target)
		) {
			questionDefinitional = true;
		}
	}
	// "‘Nibbāna,’ it is said" renders vuccati as reportative speech, not a
	// definition; trust the English when it explicitly says so.
	const englishReportative = isReportative(plain);
	if (
		!directDefinitional &&
		!englishMisdirectsTarget &&
		!englishReportative &&
		paliDefinesTarget(pali, target)
	) {
		directDefinitional = true;
	}
	const definitional = directDefinitional || questionDefinitional;
	return { definitional, directDefinitional };
}

export interface PassageRelevance {
	containsTerm?: boolean;
	/** The passage falls in a hand-picked Word of the Buddha selection. */
	curated?: boolean;
	/** A question paired with its answer. */
	qa?: boolean;
	/** A definition-style passage (direct or question-led). */
	definitional?: boolean;
	/** A direct definition: "is called…", noble truth, or Pāli vuccati. */
	directDefinitional?: boolean;
	/** The passage contains the entry's primary label. */
	primaryTerm?: boolean;
	/** The discourse frontmatter tags this term (qualities / theme). */
	tagged?: boolean;
	/** The discourse title names the term. */
	title?: boolean;
	/** A very short anaphoric block ("This is called…") needs its context. */
	contextDependent?: boolean;
	termHits?: number;
	paliHits?: number;
	wordCount?: number;
}

/** Higher is better. Term-specific signals only; priority is not included. */
export function passageRelevanceScore(signals: PassageRelevance): number {
	let score = 0;
	if (signals.containsTerm) score += 100;
	if (signals.curated) score += 90;
	if (signals.qa) score += 80;
	if (signals.directDefinitional) score += 280;
	else if (signals.definitional) score += 80;
	if (signals.primaryTerm) score += 100;
	if (signals.tagged) score += 60;
	if (signals.title) score += 70;
	if (signals.contextDependent) score -= 160;
	const termHits = Math.max(0, signals.termHits ?? 0);
	const paliHits = Math.max(0, signals.paliHits ?? 0);
	score += Math.min(4, termHits) * 12;
	score += Math.min(4, paliHits) * 8;
	if (termHits > 0 && signals.wordCount && signals.wordCount > 0) {
		const density = Math.round((termHits / signals.wordCount) * 300);
		score += Math.min(30, Math.max(0, density));
	}
	return score;
}

/** Lower is better: whole, beside its Pāli, and long enough to stand alone. */
export function passageScore(passage: EncyclopediaPassage): number {
	const length = passage.english.length;
	let score = passage.pali && !passage.clipped ? 0 : 400;
	if (length < IDEAL_MIN_CHARS) score += (IDEAL_MIN_CHARS - length) * 6;
	if (length > IDEAL_MAX_CHARS) score += length - IDEAL_MAX_CHARS;
	// "What four?" introduces a list that the passage does not show.
	if (/[?:][”’"')\]]*$/u.test(passage.english)) score += 200;
	// Part of a sentence that runs across paragraphs.
	if (/^\p{Ll}|[,;]$/u.test(passage.english)) score += 250;
	return score;
}

/** A passage plus the metadata used only while ranking (not serialized). */
export interface PassageCandidate {
	passage: EncyclopediaPassage;
	relevance?: number;
	priority?: number;
	/** Manual or curated picks are never penalized for repeating a collection. */
	curated?: boolean;
	/** Definitional passages may keep a shared stock definition from another discourse. */
	definitional?: boolean;
	unresolvedQuestion?: boolean;
}

function isCandidate(
	value: EncyclopediaPassage | PassageCandidate,
): value is PassageCandidate {
	return Boolean(
		value &&
			typeof value === "object" &&
			"passage" in value &&
			value.passage &&
			typeof value.passage === "object",
	);
}

function toCandidate(
	value: EncyclopediaPassage | PassageCandidate,
): PassageCandidate {
	return isCandidate(value) ? value : { passage: value };
}

function canonicalCompare(a: PassageCandidate, b: PassageCandidate): number {
	const ar = collectionRank(a.passage.id);
	const br = collectionRank(b.passage.id);
	if (ar !== br) return ar - br;
	const first = a.passage;
	const second = b.passage;
	const byId = first.id.localeCompare(second.id, "en", {
		numeric: true,
		sensitivity: "base",
	});
	if (byId !== 0) return byId;
	if (first.paragraph !== second.paragraph) {
		return first.paragraph - second.paragraph;
	}
	const firstEnd = first.endParagraph ?? first.paragraph;
	const secondEnd = second.endParagraph ?? second.paragraph;
	if (firstEnd !== secondEnd) return firstEnd - secondEnd;
	return first.english.localeCompare(second.english);
}

function comparePriority(a: PassageCandidate, b: PassageCandidate): number {
	const ap = a.priority ?? Number.NEGATIVE_INFINITY;
	const bp = b.priority ?? Number.NEGATIVE_INFINITY;
	if (ap !== bp) return bp - ap;
	return 0;
}

function compareRanked(
	a: PassageCandidate,
	aRelevance: number,
	aQuality: number,
	b: PassageCandidate,
	bRelevance: number,
	bQuality: number,
): number {
	const relevance = bRelevance - aRelevance;
	if (relevance !== 0) return relevance;
	if (aQuality !== bQuality) return aQuality - bQuality;
	const priority = comparePriority(a, b);
	if (priority !== 0) return priority;
	return canonicalCompare(a, b);
}

const wordsOfText = memoizeText(
	(text) => new Set(text.toLowerCase().match(/\p{L}+/gu) ?? []),
);

function passageWords(passage: EncyclopediaPassage): Set<string> {
	return wordsOfText(passage.english);
}

/** Jaccard overlap of two passages' word sets. */
function wordOverlap(a: Set<string>, b: Set<string>): number {
	let shared = 0;
	for (const word of a) if (b.has(word)) shared += 1;
	const union = a.size + b.size - shared;
	return union > 0 ? shared / union : 0;
}

/**
 * Best passages from different discourses, without stock lines repeated.
 * Relevance ranks first, then paragraph quality, then editorial priority only
 * as a tiebreak, then canonical collection/discourse order. A soft repeat-
 * collection penalty favours variety for later automatic picks.
 */
export function pickPassages(
	candidates: readonly (EncyclopediaPassage | PassageCandidate)[],
	limit: number,
	taken: readonly EncyclopediaPassage[] = [],
): EncyclopediaPassage[] {
	if (limit <= 0) return [];
	const ids = new Set(taken.map((passage) => passage.id));
	const texts = taken.map(passageWords);
	const textDefinitional = taken.map(() => false);
	const collectionCounts = new Map<string, number>();
	for (const passage of taken) {
		const collection = discourseCollection(passage.id);
		collectionCounts.set(collection, (collectionCounts.get(collection) ?? 0) + 1);
	}
	const pool = candidates.map(toCandidate);
	const picked: EncyclopediaPassage[] = [];
	while (picked.length < limit) {
		const eligible = pool.filter((candidate) => {
			if (ids.has(candidate.passage.id)) return false;
			const words = passageWords(candidate.passage);
			return !texts.some((other, index) => {
				// Definitions of one term can share much of their wording (name and
				// name-and-form); only exact stock lines suppress each other.
				const limit =
					candidate.definitional && textDefinitional[index] ? 0.85 : 0.6;
				return wordOverlap(words, other) > limit;
			});
		});
		if (eligible.length === 0) break;
		// Keep unresolved questions only when there is nothing else to show.
		const answered = eligible.filter(
			(candidate) =>
				!candidate.unresolvedQuestion &&
				!isQuestionEnding(candidate.passage.english),
		);
		const choices = answered.length > 0 ? answered : eligible;
		let best = choices[0]!;
		let bestRelevance = adjustedRelevance(best);
		let bestQuality = passageScore(best.passage);
		for (let i = 1; i < choices.length; i += 1) {
			const candidate = choices[i]!;
			const relevance = adjustedRelevance(candidate);
			const quality = passageScore(candidate.passage);
			if (
				compareRanked(
					candidate,
					relevance,
					quality,
					best,
					bestRelevance,
					bestQuality,
				) < 0
			) {
				best = candidate;
				bestRelevance = relevance;
				bestQuality = quality;
			}
		}
		ids.add(best.passage.id);
		texts.push(passageWords(best.passage));
		textDefinitional.push(Boolean(best.definitional));
		const collection = discourseCollection(best.passage.id);
		collectionCounts.set(collection, (collectionCounts.get(collection) ?? 0) + 1);
		picked.push(best.passage);

		function adjustedRelevance(candidate: PassageCandidate): number {
			const relevance = candidate.relevance ?? 0;
			if (candidate.curated) return relevance;
			const collection = discourseCollection(candidate.passage.id);
			return (
				relevance -
				(collectionCounts.get(collection) ?? 0) * COLLECTION_REPEAT_PENALTY
			);
		}
	}
	return picked;
}
