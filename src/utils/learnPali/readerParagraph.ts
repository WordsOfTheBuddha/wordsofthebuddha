/** One paragraph of a text as the courses show it: the English, then its Pāli. */
import { button, make } from "./make";
import type { ReadingParagraph } from "./reading";

/** `paliHtml` is the same Pāli with its words tappable (paliWords.ts). */
export function readerParagraph({ heading, pali, english }: ReadingParagraph, paliHtml?: string): HTMLElement {
	const inPali = make("p", "lp-reader-pali", pali);
	if (paliHtml !== undefined) inPali.innerHTML = paliHtml;
	inPali.lang = "pi";
	const said = make(heading ? "h3" : "p", "lp-reader-text");
	const note = make("p", "lp-reader-note");
	note.setAttribute("role", "status");
	let open: HTMLButtonElement | null = null;
	for (const run of english) {
		if (typeof run === "string") {
			said.append(run);
			continue;
		}
		const [term, meaning] = run;
		const word = button(term, "lp-reader-word", () => {
			open?.setAttribute("aria-expanded", "false");
			open = open === word ? null : word;
			open?.setAttribute("aria-expanded", "true");
			note.replaceChildren(...(open ? [make("b", "", `${term}:`), ` ${meaning}`] : []));
		});
		word.setAttribute("aria-expanded", "false");
		said.append(word);
	}
	return make("div", "", said, note, ...(pali ? [inPali] : []));
}
