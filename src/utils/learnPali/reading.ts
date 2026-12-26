import { replaceGlossMarkup } from "../glossDisplay";

/** Plain words, or a term with the note that explains it. */
export type ReadingRun = string | [term: string, note: string];

export type ReadingParagraph = {
	heading?: true;
	pali: string;
	english: ReadingRun[];
};

/** A discourse as the grove shows it: each paragraph in English with its Pāli. */
export type Reading = {
	title: string;
	paliTitle: string;
	paragraphs: ReadingParagraph[];
};

const TERM = "\u0001";
const NOTE = "\u0002";
const END = "\u0003";

const paragraphs = (body: string): string[] =>
	body
		.split(/\n\s*\n/)
		.map((text) => text.trim())
		.filter(Boolean);

const HEADING = /^#{1,6}\s+/;

/** Drops tags such as `<collapse>`, and the marks of bold and italic text. */
const plain = (text: string): string =>
	text
		.replace(HEADING, "")
		.replace(/<\/?[a-z][^>]*>/gi, "")
		.replace(/\*+([^*\n]+)\*+/g, "$1");

function runs(text: string): ReadingRun[] {
	return replaceGlossMarkup(plain(text), (term, note) => `${TERM}${term}${NOTE}${note}${END}`)
		.split(TERM)
		.flatMap((piece, i): ReadingRun[] => {
			if (i === 0) return piece ? [piece] : [];
			const [term, rest] = piece.split(NOTE);
			const [note, after] = rest.split(END);
			return after ? [[term, note], after] : [[term, note]];
		});
}

/** Pairs the two texts by paragraph, as the discourse pages do. */
export function readingOf(title: string, pali: string, english: string): Reading {
	const inPali = paragraphs(pali);
	const [paliTitle, englishTitle] = title.split(" - ");
	return {
		title: englishTitle ?? paliTitle,
		paliTitle: englishTitle ? paliTitle : "",
		paragraphs: paragraphs(english).map((text, i) => ({
			...(HEADING.test(text) ? { heading: true as const } : {}),
			pali: plain(inPali[i] ?? ""),
			english: runs(text),
		})),
	};
}
