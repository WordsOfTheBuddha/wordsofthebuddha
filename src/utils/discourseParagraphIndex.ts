/**
 * Paragraph numbers for search snippets.
 *
 * Discourse pages anchor English paragraphs at `#1`, `#2`, … using the same
 * block walk as `processBlocks` in contentParser: blank-line blocks, skipping
 * imports, section-toc comments, components, and standalone HTML. Headings
 * and code fences consume a Pāli slot but do not receive a number.
 */
import { isMdxSectionTocLine } from "./mdxSectionToc";

type EnglishBlockKind = "skip" | "plain" | "other";

function isFilteredBlock(trimmed: string): boolean {
	return trimmed.length === 0 || trimmed.startsWith("---");
}

/** Same keep/skip/number decisions as contentParser's English block walk. */
function classifyEnglishBlock(trimmed: string): EnglishBlockKind {
	if (isFilteredBlock(trimmed)) return "skip";
	if (trimmed.startsWith("import ")) return "skip";
	if (isMdxSectionTocLine(trimmed)) return "skip";
	if (/^<[A-Z]/.test(trimmed)) return "skip";
	if (
		/^<(?!collapse)[a-z][a-z0-9]*[\s/>]/i.test(trimmed) &&
		!trimmed.startsWith("<collapse")
	) {
		return "skip";
	}
	const plain =
		!trimmed.startsWith("#") &&
		(!trimmed.startsWith("<") || trimmed.startsWith("<collapse>")) &&
		!trimmed.startsWith("```");
	return plain ? "plain" : "other";
}

interface KeptBlock {
	rawIndex: number;
	text: string;
	kind: EnglishBlockKind;
}

function keptBlocks(text: string): KeptBlock[] {
	const blocks: KeptBlock[] = [];
	text.split(/\n\n+/).forEach((block, rawIndex) => {
		const trimmed = block.trim();
		if (isFilteredBlock(trimmed)) return;
		blocks.push({
			rawIndex,
			text: trimmed,
			kind: classifyEnglishBlock(trimmed),
		});
	});
	return blocks;
}

/**
 * Paragraph id for each raw `split(/\n\n+/)` block of an English discourse.
 * `null` when that block is not a numbered paragraph on the page.
 */
export function englishParagraphNumbers(text: string): Array<number | null> {
	const raw = text.split(/\n\n+/);
	const numbers: Array<number | null> = raw.map(() => null);
	let n = 1;
	raw.forEach((block, rawIndex) => {
		if (classifyEnglishBlock(block.trim()) !== "plain") return;
		numbers[rawIndex] = n;
		n += 1;
	});
	return numbers;
}

/**
 * Paragraph id for each raw block of a Pāli text, aligned to the English
 * paragraph it is shown beside. Headings and unpaired blocks are `null`.
 */
export function paliAlignedParagraphNumbers(
	english: string,
	pali: string,
): Array<number | null> {
	const pliRaw = pali.split(/\n\n+/);
	const numbers: Array<number | null> = pliRaw.map(() => null);
	const enBlocks = keptBlocks(english);
	const pliBlocks = keptBlocks(pali);

	let paliIndex = 0;
	let n = 1;
	for (const block of enBlocks) {
		if (block.kind === "skip") continue;
		const paliBlock = pliBlocks[paliIndex];
		if (
			block.kind === "plain" &&
			paliBlock &&
			!paliBlock.text.startsWith("#")
		) {
			numbers[paliBlock.rawIndex] = n;
		}
		if (block.kind === "plain") n += 1;
		paliIndex += 1;
	}
	return numbers;
}

/** Lookup used while picking a search snippet's scroll target. */
export function paragraphNumberLookup(
	text: string,
	alignToEnglish?: string,
): (rawIndex: number) => number | null {
	const numbers = alignToEnglish
		? paliAlignedParagraphNumbers(alignToEnglish, text)
		: englishParagraphNumbers(text);
	return (rawIndex) => numbers[rawIndex] ?? null;
}
