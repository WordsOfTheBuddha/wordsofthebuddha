import type { LearnPaliItem } from "../../data/learnPali/types";
import { orderPieces } from "./normalize";

/** Fisher–Yates on a copy. */
export function shuffled<T>(
	list: readonly T[],
	random: () => number = Math.random,
): T[] {
	const out = [...list];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/** Display order for a question: option ids, words, meanings or piece numbers. */
export function choiceOrder(
	item: LearnPaliItem,
	random: () => number = Math.random,
): string[] {
	switch (item.kind) {
		case "cloze":
			return shuffled(item.wordBank ?? [], random);
		case "single":
		case "multi":
			return shuffled(item.options.map((option) => option.id), random);
		case "match":
			return shuffled(item.pairs.map(([, meaning]) => meaning), random);
		case "order": {
			const pieces = orderPieces(item).map((_, index) => String(index));
			const mixed = shuffled(pieces, random);
			// Never show the line already solved.
			return mixed.every((piece, index) => piece === pieces[index])
				? mixed.reverse()
				: mixed;
		}
		case "sort":
			return shuffled(item.cards.map((_, index) => String(index)), random);
		default:
			return [];
	}
}

/**
 * Questions for one passage in a review. Typed recall always comes first, so
 * no earlier question can show the answer. A mixed review adds one other
 * question, rotating between reviews.
 */
export function reviewItems(
	items: readonly LearnPaliItem[],
	options: { mixed: boolean; reviewCount: number },
): LearnPaliItem[] {
	const typed = items.filter((item) => item.kind === "cloze");
	const others = items.filter((item) => item.kind !== "cloze");
	if (!options.mixed) return [...typed, ...others];
	const other = others[options.reviewCount % others.length];
	return other ? [...typed, other] : typed;
}
