/** Passage text split for display, shared by gloss, theme and simile pages. */

import type { EncyclopediaPassage } from "../types/encyclopedia";

export interface PassageSegment {
	text: string;
	marked: boolean;
}

/** Paragraphs of a passage, with the highlighted words kept apart. */
export function passageParagraphs(passage: EncyclopediaPassage): PassageSegment[][] {
	const marks = (
		passage.marks?.length ? passage.marks : passage.mark ? [passage.mark] : []
	)
		.filter(([start, end]) => end > start)
		.sort((a, b) => a[0] - b[0]);
	const paragraphs: PassageSegment[][] = [];
	let offset = 0;
	for (const part of passage.english.split("\n\n")) {
		const start = offset;
		const end = offset + part.length;
		const segments: PassageSegment[] = [];
		let cursor = start;
		for (const [rawStart, rawEnd] of marks) {
			const markStart = Math.max(start, rawStart);
			const markEnd = Math.min(end, rawEnd);
			if (markEnd <= markStart || markStart < cursor) continue;
			if (markStart > cursor) {
				segments.push({
					text: passage.english.slice(cursor, markStart),
					marked: false,
				});
			}
			segments.push({
				text: passage.english.slice(markStart, markEnd),
				marked: true,
			});
			cursor = markEnd;
		}
		if (cursor < end) {
			segments.push({ text: passage.english.slice(cursor, end), marked: false });
		}
		if (segments.length > 0) paragraphs.push(segments);
		offset = end + 2;
	}
	return paragraphs;
}

/** `#5` or `#5-6` on the discourse page. */
export function passageAnchor(passage: EncyclopediaPassage): string {
	const end = passage.endParagraph;
	return end && end > passage.paragraph
		? `${passage.paragraph}-${end}`
		: `${passage.paragraph}`;
}
