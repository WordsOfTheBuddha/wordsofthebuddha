/**
 * Which meaning a word has in the reader's own paragraph. A paragraph is known
 * by its Pāli letters alone, so its key stays the same whatever page quotes it
 * and however it is punctuated, and changes only when its words do.
 */
import { formKey } from "./entries";
import { WORDS_BASE } from "./wordFiles";

/**
 * Paragraph key to a line of picks: `dhammaṁ 12.0;dhammā 12.4,-,12.1`. With a
 * `~` behind it, the meaning is glossed in another paragraph of the discourse.
 */
export type Picks = Record<string, string>;
export type HereFile = {
	version: 1;
	/** The words the picks name by their place in this list. */
	words: string[];
	picks: Picks;
};
/** A word and one of its senses, by its place in the entry. */
export type Pick = { word: string; sense: number; nearby?: boolean };

export const HERE_BASE = `${WORDS_BASE}/here`;

const PRIME = 0x100000001b3n;
const MASK = 0xffffffffffffffffn;

/** FNV-1a, 64 bits, over the UTF-8 of the paragraph's letters: 12 hex digits. */
export function paragraphKey(pali: string): string {
	let hash = 0xcbf29ce484222325n;
	for (const byte of new TextEncoder().encode(formKey(pali))) {
		hash = ((hash ^ BigInt(byte)) * PRIME) & MASK;
	}
	return hash.toString(16).padStart(16, "0").slice(0, 12);
}

/** The Pāli words of a paragraph as the page wraps them. */
export const pageWords = (pali: string) =>
	pali.split(/[\s—–]+/u).filter((token) => /\p{L}/u.test(token));

/** `dhammo”ti` is `dhammo`, with the end of a quotation behind it. */
export const pickForm = (token: string) =>
	formKey(token.split(/[’']?[”"“]+[’']?/).find((part) => formKey(part)) ?? token);

/** The file a paragraph's picks are in. */
export const shardOf = (key: string) => key.slice(0, 2);

/** What a paragraph's line says of the nth use of a form in it. */
export function readPick(line: string, form: string, nth: number): [word: number, sense: number, nearby: boolean] | null {
	for (const part of line.split(";")) {
		const [name, uses] = part.split(" ");
		if (name !== form || !uses) continue;
		const each = uses.split(",");
		const pick = each.length === 1 ? each[0] : each[nth];
		const found = /^(\d+)\.(\d+)(~?)$/.exec(pick ?? "");
		return found && [Number(found[1]), Number(found[2]), !!found[3]];
	}
	return null;
}

/** One paragraph's line. `uses` holds each form's picks in order, null where unsure. */
export function writePicks(uses: Map<string, (string | null)[]>): string {
	return [...uses]
		.filter(([, picks]) => picks.some(Boolean))
		.map(([form, picks]) => {
			const all = picks.every((pick) => pick === picks[0]);
			return `${form} ${all ? picks[0] : picks.map((pick) => pick ?? "-").join(",")}`;
		})
		.join(";");
}

export function createHere(fetchJson: (url: string) => Promise<unknown>) {
	const files = new Map<string, Promise<HereFile | null>>();

	/** The meaning of the word at `at` among a paragraph's words, if we know it. */
	async function at(words: string[], at: number): Promise<Pick | null> {
		if (at < 0) return null;
		const key = paragraphKey(words.join(""));
		const shard = shardOf(key);
		if (!files.has(shard)) {
			files.set(
				shard,
				(fetchJson(`${HERE_BASE}/${shard}.json`) as Promise<HereFile>).catch(() => {
					files.delete(shard);
					return null;
				}),
			);
		}
		const file = await files.get(shard)!;
		const line = file?.picks[key];
		if (!file || !line) return null;
		const forms = words.map(pickForm);
		const nth = forms.slice(0, at).filter((form) => form === forms[at]).length;
		const pick = readPick(line, forms[at], nth);
		return pick && file.words[pick[0]]
			? { word: file.words[pick[0]], sense: pick[1], nearby: pick[2] }
			: null;
	}

	return { at };
}
