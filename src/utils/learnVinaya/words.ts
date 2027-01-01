/**
 * What each Pāli word means in the passages of Learn Vinaya, from the drafts'
 * own English. `words.json` has a row `[sense, parts?, word?]` for a form, and
 * under `places` another for a paragraph (`kd1-12.1`) or for its nth use there
 * (`kd1-54.3#2`). Forms without a row have an entry in Padadīpa that fits.
 */
import WORDS from "../../data/learnVinaya/words.json";
import { paliWordsHtml, paliWordsOf } from "../paliWords";
import { pageWordAttributes, type PageWord } from "../padadipa/pageWord";
import type { Passage } from "./passages";

type Row = string[];
const words = WORDS.words as Record<string, Row>;
const places = WORDS.places as Record<string, Record<string, Row>>;

/** The sense alone, without the brackets and explanations that help in one place. */
const bare = (sense: string) =>
	sense.replace(/\s*\([^)]*\)/g, "").replace(/^(?!with |than )([^:]+):.*$/, "$1").trim();

const sensesOf = (form: string): string[] => [
	...new Set([words[form], ...Object.values(places[form] ?? {})].filter(Boolean).map(([sense]) => bare(sense))),
];

/** The words of a paragraph, each with its sense there or null. */
export function wordsIn(id: string, at: number, pali: string): { form: string; said: PageWord | null }[] {
	const seen = new Map<string, number>();
	return paliWordsOf(pali).map((word) => {
		const form = word.toLowerCase();
		const nth = (seen.get(form) ?? 0) + 1;
		seen.set(form, nth);
		const own = places[form]?.[`${id}.${at}#${nth}`] ?? places[form]?.[`${id}.${at}`];
		const row = own ?? words[form];
		if (!row) return { form, said: null };
		const [here, parts, ofWord] = row;
		return {
			form,
			said: {
				here,
				parts: parts || words[form]?.[1] || undefined,
				word: ofWord || undefined,
				also: sensesOf(form).filter((sense) => sense !== bare(here)).slice(0, 3),
			},
		};
	});
}

/** A paragraph's Pāli, each word with its sense for the drawer. */
export function paliOf({ id, pali }: Passage, at: number): string {
	const row = wordsIn(id, at, pali[at]);
	return paliWordsHtml(pali[at], (nth) => row[nth].said && pageWordAttributes(row[nth].said));
}

/** Every sense once, under the first passage that uses it, to check beside the text. */
export function sensesByPassage(passages: Passage[]): { passage: Passage; rows: [form: string, said: PageWord][] }[] {
	const listed = new Set<string>();
	return passages.map((passage) => ({
		passage,
		rows: passage.pali.flatMap((pali, at) =>
			wordsIn(passage.id, at, pali).flatMap(({ form, said }): [string, PageWord][] => {
				if (!said || listed.has(`${form} ${said.here}`)) return [];
				listed.add(`${form} ${said.here}`);
				return [[form, said]];
			}),
		),
	}));
}
