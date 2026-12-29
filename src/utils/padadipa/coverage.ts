/**
 * How much of the running Pāli opens an entry, for the chart on /padadipa.
 * Worked out from the site's own files while it builds: the written entries
 * carry a count of their uses, and a gathered word is found by its endings.
 * Without a dictionary some forms are missed, so the shares err on the low side.
 */
import { formKey } from "./entries";
import { GATHERED, WRITTEN, type WordRow } from "./wordFiles";

export type Coverage = {
	/** Percent of running words, adding up to 100. */
	written: number;
	gathered: number;
	dictionaries: number;
	/** How many words have a written entry. */
	entries: number;
};

const NOUN: Record<string, string> = {
	a: "a ā o aṁ e ena assa āya asmā amhā asmiṁ amhi ānaṁ esu ehi ebhi āni ato aso",
	ā: "ā aṁ āya āyaṁ āyo ānaṁ āsu āhi e",
	i: "i iṁ ī ayo inā ino issa ismiṁ imhi īnaṁ īsu īhi iyā iyaṁ iyo",
	ī: "ī i iṁ iniṁ ino inā issa ismiṁ imhi īnaṁ īsu īhi iyā iyaṁ iyo",
	u: "u uṁ ū avo unā uno ussa usmiṁ umhi ūnaṁ ūsu ūhi ave",
	ū: "ū u uṁ uno unā ūnaṁ ūhi ūsu",
};
const VERB: Record<string, string> = {
	ati: "ati anti asi atha āmi āma atu antu eyya eyyuṁ eyyāsi eyyātha eyyaṁ eyyāma i iṁsu issati issanti issāmi issāma",
	eti: "eti enti esi etha emi ema etu entu eyya eyyuṁ esuṁ essati essanti essāmi",
	āti: "āti anti āsi ātha āmi āma ātu antu eyya eyyuṁ eyyāsi eyyaṁ eyyāma",
	oti: "oti onti osi otha omi oma otu ontu",
};

/** The forms a dictionary word takes most often. */
export function endingsOf(word: string): string[] {
	const key = formKey(word);
	const swap = (end: string, others: string) =>
		others.split(" ").map((x) => key.slice(0, key.length - end.length) + x);
	if (/\s/.test(key)) return [key];
	const last = key.slice(-1);
	const out = [key];
	if (key.length > 2 && NOUN[last]) out.push(...swap(last, NOUN[last]));
	// `sugati`, a good destination, only looks like a verb; it takes both sets.
	for (const [end, others] of Object.entries(VERB))
		if (key.endsWith(end) && key.length > end.length + 1) out.push(...swap(end, others));
	return out;
}

/** Each written form with how often the texts have it. */
export function countForms(texts: Iterable<string>): Map<string, number> {
	const count = new Map<string, number>();
	for (const text of texts) {
		const plain = text.replace(/<[^>]+>/g, " ").replace(/^#+ .*$/gm, "");
		for (const [word] of plain.matchAll(/[\p{L}\p{M}]+(?:[’'][\p{L}\p{M}]+)*/gu)) {
			const key = formKey(word);
			// After a closing quotation mark, `ti` belongs to the word before it.
			if (key !== "ti") count.set(key, (count.get(key) ?? 0) + 1);
		}
	}
	return count;
}

/** `itthattāyāti`, "for this state" and a closing quote, is `itthattāya`. */
const unquoted = (form: string) =>
	form.replace(/([āīū])ti$/u, (_, v: string) => ({ ā: "a", ī: "i", ū: "u" })[v]!);

export function coverage(
	count: ReadonlyMap<string, number>,
	written: { word: string; uses: number; forms: Iterable<string> }[],
	rows: WordRow[],
	settled: Record<string, string>,
): Coverage {
	const own = new Set<string>();
	for (const { word, forms } of written)
		for (const form of [...endingsOf(word), ...[...forms].map(formKey)]) own.add(form);
	const gathered = new Set<string>();
	const names = new Set<string>();
	for (const [, word, , kind, ...forms] of rows) {
		if (kind === WRITTEN) forms.forEach((form) => own.add(formKey(form)));
		if (kind !== GATHERED) continue;
		names.add(word);
		for (const form of [word, ...forms]) endingsOf(form).forEach((x) => gathered.add(x));
	}
	for (const [form, word] of Object.entries(settled))
		(names.has(word) ? gathered : own).add(formKey(form));

	let total = 0;
	let glossed = 0;
	for (const [form, n] of count) {
		total += n;
		const bare = unquoted(form);
		if (!own.has(form) && !own.has(bare) && (gathered.has(form) || gathered.has(bare))) glossed += n;
	}
	const share = (n: number) => Math.floor((100 * n) / Math.max(1, total));
	const parts = {
		written: share(written.reduce((sum, { uses }) => sum + uses, 0)),
		gathered: share(glossed),
	};
	return {
		...parts,
		dictionaries: 100 - parts.written - parts.gathered,
		entries: written.length,
	};
}
