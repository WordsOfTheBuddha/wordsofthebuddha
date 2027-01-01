/**
 * What a page itself says of a Pāli word on it. The drafts of the Vinaya carry
 * the sense each word has in the translation beside it, so that a tap always
 * opens a meaning, and the one meant there comes first.
 */
import { ASK_WORD, esc, said, titleRow } from "./views";

export type PageWord = {
	/** The sense in this place. */
	here: string;
	/** What the word is made of, as `upari + bhojana + pi`. */
	parts?: string;
	/** The word it is a form of, where the same letters are also another word's. */
	word?: string;
	/** Its senses elsewhere in the same texts. */
	also?: string[];
};

const ALSO = " | ";

/** As attributes of the word's `.pali-word`. */
export const pageWordAttributes = ({ here, parts, word, also }: PageWord): Record<string, string> => ({
	"data-here": here,
	...(parts ? { "data-parts": parts } : {}),
	...(word ? { "data-word": word } : {}),
	...(also?.length ? { "data-also": also.join(ALSO) } : {}),
});

export function readPageWord(el?: Element | null): PageWord | null {
	const here = el?.getAttribute("data-here");
	if (!el || !here) return null;
	return {
		here,
		parts: el.getAttribute("data-parts") ?? undefined,
		word: el.getAttribute("data-word") ?? undefined,
		also: el.getAttribute("data-also")?.split(ALSO),
	};
}

const capital = (s: string) => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

/** The short view of a word that has no entry of its own yet. */
export function pageWordView(head: string, { here, parts, word, also }: PageWord, back: string | null): string {
	const { lead, gist, rest } = said(here);
	const more = [gist, rest].filter(Boolean).join(" ");
	const line = (html: string) => `<p class="pd-form">${html}</p>`;
	return `<div class="pd pd-short${back == null ? "" : " is-nested"}"><div>
		${titleRow(back, `<b lang="pi">${esc(head)}</b>`)}
		${lead ? `<p class="pd-lead${lead.length > 40 ? " is-long" : ""}">${esc(capital(lead))}</p>` : ""}
		${more ? `<p class="pd-gist">${esc(capital(more))}</p>` : ""}
		${word ? line(`From <b lang="pi">${esc(word)}</b>`) : ""}
		${parts ? line(`Made of <b lang="pi">${esc(parts)}</b>`) : ""}
		${also?.length ? line(`In other passages: ${esc(also.join("; "))}`) : ""}
	</div>
	<div class="pd-more"><button type="button" class="pd-pill" data-pd="page-dictionaries">Dictionaries</button><span class="pd-count">Draft sense</span><button type="button" class="pd-flag" data-pd="ask">${ASK_WORD}</button></div></div>`;
}
