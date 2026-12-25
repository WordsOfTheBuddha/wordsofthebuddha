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
import type { EncyclopediaPassage } from "../types/encyclopedia";

/** Longest English passage shown whole. A longer paragraph is clipped. */
export const PASSAGE_MAX_CHARS = 460;
const CLIP_TARGET_CHARS = 340;
const IDEAL_MIN_CHARS = 70;
const IDEAL_MAX_CHARS = 320;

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

function plainMarkdown(text: string): string {
	return text
		.replace(/<[^>]+>/g, "")
		.replace(/\[\^[^\]]+\]/g, "")
		.replace(/\^\[[^\]]*\]\^/g, "")
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/^\s*>\s?/gm, "")
		.replace(/[*_`]/g, "")
		.replace(/\\$/gm, "")
		.replace(/[ \t]+/g, " ")
		.replace(/ ?\n ?/g, "\n")
		.trim();
}

/**
 * Numbered English paragraphs keyed by raw block index. Pāli is attached only
 * when both texts have the same number of numbered paragraphs; otherwise a
 * drifted pairing would show the wrong line.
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
		const own = englishParagraphNumbers(pali).filter((n) => n !== null).length;
		const wanted = enNumbers.filter((n) => n !== null).length;
		if (own === wanted) {
			paliAlignedParagraphNumbers(english, pali).forEach((n, index) => {
				if (n !== null) paliByNumber.set(n, plainMarkdown(pliRaw[index] ?? ""));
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

/** Sentences around the marked word, up to the clip length. */
function clipAroundMark(text: string): string {
	const sentences = text.split(/(?<=[.?!…;][”’"')\]]*)\s+/u);
	const at = Math.max(
		0,
		sentences.findIndex((sentence) => sentence.includes(MARK_START)),
	);
	let start = at;
	let end = at + 1;
	let length = sentences[at]?.length ?? 0;
	while (end < sentences.length && length + sentences[end]!.length < CLIP_TARGET_CHARS) {
		length += sentences[end]!.length + 1;
		end += 1;
	}
	while (start > 0 && length + sentences[start - 1]!.length < CLIP_TARGET_CHARS) {
		start -= 1;
		length += sentences[start]!.length + 1;
	}
	let clipped = sentences.slice(start, end).join(" ");
	let before = start > 0;
	let after = end < sentences.length;
	if (clipped.length > PASSAGE_MAX_CHARS) {
		const mark = Math.max(0, clipped.indexOf(MARK_START));
		const markEnd = Math.max(mark, clipped.indexOf(MARK_END));
		let from = Math.max(0, mark - CLIP_TARGET_CHARS / 2);
		let to = Math.min(clipped.length, markEnd + CLIP_TARGET_CHARS / 2);
		if (from > 0) from = clipped.indexOf(" ", from) + 1;
		if (from > mark) from = mark;
		if (to < clipped.length) to = Math.max(markEnd + 1, clipped.lastIndexOf(" ", to));
		before ||= from > 0;
		after ||= to < clipped.length;
		clipped = clipped.slice(from, to).trim();
	}
	return `${before ? "… " : ""}${clipped}${after ? " …" : ""}`;
}

function toPassage(
	marked: string,
	block: DiscourseBlock,
	source: { id: string; title: string },
): EncyclopediaPassage {
	const whole = marked.length <= PASSAGE_MAX_CHARS;
	const shown = whole ? marked : clipAroundMark(marked);
	const start = shown.indexOf(MARK_START);
	const end = shown.indexOf(MARK_END);
	const english = shown.replace(/[\u0002\u0003]/g, "");
	return {
		id: source.id,
		title: source.title,
		paragraph: block.paragraph,
		english,
		...(start >= 0 && end > start
			? { mark: [start, end - 1] as [number, number] }
			: {}),
		// A clipped paragraph has no matching Pāli sentence to show.
		...(whole && block.pali ? { pali: block.pali } : {}),
	};
}

/** The paragraph a gloss sits in, with that glossed word marked. */
export function glossPassage(
	block: DiscourseBlock,
	gloss: string,
	source: { id: string; title: string },
): EncyclopediaPassage | null {
	let marked = false;
	const text = replaceGlossMarkup(block.english, (term, tooltip) => {
		if (marked || tooltip.replace(/\s+/g, " ").trim() !== gloss) return term;
		marked = true;
		return `${MARK_START}${term}${MARK_END}`;
	});
	return marked ? toPassage(plainMarkdown(text), block, source) : null;
}

/** A paragraph for a word no gloss names: the name in English, or the Pāli form. */
export function surfacePassage(
	block: DiscourseBlock,
	surface: string,
	paliHasSurface: (pali: string) => boolean,
	source: { id: string; title: string },
): EncyclopediaPassage | null {
	const text = plainMarkdown(replaceGlossMarkup(block.english, (term) => term));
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
		);
	}
	// Without a word to mark, only a whole paragraph beside its Pāli is clear.
	if (text.length > PASSAGE_MAX_CHARS || !block.pali) return null;
	return paliHasSurface(block.pali) ? toPassage(text, block, source) : null;
}

/** Lower is better: whole, beside its Pāli, and long enough to stand alone. */
export function passageScore(passage: EncyclopediaPassage): number {
	const length = passage.english.length;
	let score = passage.pali ? 0 : 400;
	if (length < IDEAL_MIN_CHARS) score += (IDEAL_MIN_CHARS - length) * 6;
	if (length > IDEAL_MAX_CHARS) score += length - IDEAL_MAX_CHARS;
	// "What four?" introduces a list that the passage does not show.
	if (/[?:][”’"')\]]*$/u.test(passage.english)) score += 200;
	// Part of a sentence that runs across paragraphs.
	if (/^\p{Ll}|[,;]$/u.test(passage.english)) score += 250;
	return score;
}

function passageWords(passage: EncyclopediaPassage): Set<string> {
	return new Set(passage.english.toLowerCase().match(/\p{L}+/gu) ?? []);
}

/** The canon repeats stock lines with a word or two changed. */
function mostlySameWords(a: Set<string>, b: Set<string>): boolean {
	let shared = 0;
	for (const word of a) if (b.has(word)) shared += 1;
	return shared > 0.6 * (a.size + b.size - shared);
}

/** Best passages from different discourses, without stock lines repeated. */
export function pickPassages(
	candidates: readonly EncyclopediaPassage[],
	limit: number,
	taken: readonly EncyclopediaPassage[] = [],
): EncyclopediaPassage[] {
	const ids = new Set(taken.map((passage) => passage.id));
	const texts = taken.map(passageWords);
	const picked: EncyclopediaPassage[] = [];
	const ranked = candidates
		.map((passage) => ({ passage, score: passageScore(passage) }))
		.sort((a, b) => a.score - b.score);
	for (const { passage } of ranked) {
		if (picked.length >= limit) break;
		if (ids.has(passage.id)) continue;
		const words = passageWords(passage);
		if (texts.some((other) => mostlySameWords(words, other))) continue;
		ids.add(passage.id);
		texts.push(words);
		picked.push(passage);
	}
	return picked;
}
